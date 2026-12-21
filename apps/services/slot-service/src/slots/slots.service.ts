import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { EventEmitter } from 'events';
import { Reservation, ReservationDocument, Slot, SlotDocument } from './schemas/slot.schema';
import { GenerateSlotsDto, ReleaseDto, ReserveDto } from './dto/slot.dto';
import { campusNow, fromMin, toMin } from '../common/time.util';

@Injectable()
export class SlotsService {
  private readonly logger = new Logger(SlotsService.name);
  /** version counter per "restaurant:date" - changes every time availability changes (drives long polling) */
  private versions = new Map<string, number>();
  private bus = new EventEmitter().setMaxListeners(0);

  constructor(
    @InjectModel(Slot.name) private slots: Model<SlotDocument>,
    @InjectModel(Reservation.name) private reservations: Model<ReservationDocument>,
  ) {}

  private key(restaurantId: string, date: string) { return `${restaurantId}:${date}`; }
  private version(key: string) { if (!this.versions.has(key)) this.versions.set(key, Date.now()); return this.versions.get(key); }
  private bump(restaurantId: string, date: string) {
    const k = this.key(restaurantId, date);
    this.versions.set(k, this.version(k) + 1);
    this.bus.emit(k);
  }

  async list(restaurantId: string, date: string) {
    const now = campusNow();
    const docs = await this.slots.find({ restaurantId, date }).sort({ startTime: 1 }).lean();
    return docs
      .filter((s) => date !== now.date || toMin(s.startTime) > toMin(now.time))
      .map((s) => ({ ...s, id: String(s._id), available: s.capacity - s.booked }));
  }

  async snapshot(restaurantId: string, date: string) {
    return { version: this.version(this.key(restaurantId, date)), slots: await this.list(restaurantId, date) };
  }

  /**
   * REAL-TIME FEATURE (M3): Long Polling.
   * The client sends the last version it saw. If availability already changed we answer immediately;
   * otherwise the request is held open (max 25 s) until a booking/release/generate bumps the version.
   * Returns null -> controller answers 204 and the client simply asks again.
   */
  async waitForChange(restaurantId: string, date: string, clientVersion?: number) {
    const k = this.key(restaurantId, date);
    if (clientVersion === undefined || clientVersion !== this.version(k)) return this.snapshot(restaurantId, date);
    return new Promise<any>((resolve) => {
      const onChange = async () => { clearTimeout(timer); resolve(await this.snapshot(restaurantId, date)); };
      const timer = setTimeout(() => { this.bus.off(k, onChange); resolve(null); }, 25000);
      this.bus.once(k, onChange);
    });
  }

  async generate(dto: GenerateSlotsDto) {
    const from = toMin(dto.from), to = toMin(dto.to);
    if (to <= from) throw new BadRequestException('"to" must be after "from"');
    const ops = [];
    for (let t = from; t + dto.stepMinutes <= to; t += dto.stepMinutes) {
      ops.push({
        updateOne: {
          filter: { restaurantId: dto.restaurantId, date: dto.date, startTime: fromMin(t) },
          update: { $setOnInsert: { endTime: fromMin(t + dto.stepMinutes), capacity: dto.capacity, booked: 0 } },
          upsert: true,
        },
      });
    }
    await this.slots.bulkWrite(ops);
    this.bump(dto.restaurantId, dto.date);
    return { created: ops.length };
  }

  /** Atomically takes one unit of capacity (fails if the slot is full). */
  private async take(slotId: string, restaurantId: string | undefined) {
    const filter: any = { _id: slotId, $expr: { $lt: ['$booked', '$capacity'] } };
    if (restaurantId) filter.restaurantId = restaurantId;
    const slot = await this.slots.findOneAndUpdate(filter, { $inc: { booked: 1 } }, { new: true });
    if (!slot) {
      if (!(await this.slots.exists({ _id: slotId }))) throw new NotFoundException('Slot not found');
      throw new ConflictException('This pickup slot just got full, pick another one');
    }
    const now = campusNow();
    if (slot.date === now.date && toMin(slot.startTime) <= toMin(now.time)) {
      await this.slots.updateOne({ _id: slotId }, { $inc: { booked: -1 } });
      throw new BadRequestException('This slot already started');
    }
    return slot;
  }

  /** Student holds a slot for 3 minutes while checking out. */
  async hold(userId: string, slotId: string) {
    const slot = await this.take(slotId, undefined);
    const r = await this.reservations.create({ slotId, restaurantId: slot.restaurantId, userId, status: 'held', heldUntil: new Date(Date.now() + 3 * 60 * 1000) });
    this.bump(slot.restaurantId, slot.date);
    return { reservationId: r.id, heldUntil: r.heldUntil, date: slot.date, startTime: slot.startTime };
  }

  /** Internal (order-service): reserve + confirm in one atomic step. */
  async reserve(dto: ReserveDto) {
    const slot = await this.take(dto.slotId, dto.restaurantId);
    const r = await this.reservations.create({ slotId: dto.slotId, restaurantId: slot.restaurantId, userId: dto.userId, orderId: dto.orderId, status: 'confirmed' });
    this.bump(slot.restaurantId, slot.date);
    return { reservationId: r.id, date: slot.date, startTime: slot.startTime, endTime: slot.endTime };
  }

  async confirm(reservationId: string, orderId: string) {
    const r = await this.reservations.findOneAndUpdate({ _id: reservationId, status: 'held' }, { status: 'confirmed', orderId, $unset: { heldUntil: 1 } }, { new: true });
    if (!r) throw new NotFoundException('Held reservation not found (it may have expired)');
    return { ok: true };
  }

  async release(dto: ReleaseDto) {
    const filter: any = { status: { $in: ['held', 'confirmed'] } };
    if (dto.reservationId) filter._id = dto.reservationId; else if (dto.orderId) filter.orderId = dto.orderId; else throw new BadRequestException('orderId or reservationId required');
    const r = await this.reservations.findOneAndUpdate(filter, { status: 'released' }, { new: true });
    if (!r) return { released: false };
    const slot = await this.slots.findByIdAndUpdate(r.slotId, { $inc: { booked: -1 } }, { new: true });
    if (slot) this.bump(slot.restaurantId, slot.date);
    return { released: true };
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async expireHolds() {
    const expired = await this.reservations.find({ status: 'held', heldUntil: { $lt: new Date() } }).limit(100);
    for (const r of expired) await this.release({ reservationId: r.id }).catch((e) => this.logger.warn(e.message));
  }

  /** Occupancy by time of day across all restaurants (feeds the ISR "rush hours" page). */
  async rushStats() {
    const rows = await this.slots.aggregate([
      { $group: { _id: '$startTime', booked: { $sum: '$booked' }, capacity: { $sum: '$capacity' } } },
      { $sort: { _id: 1 } },
    ]);
    return rows.map((r) => ({ time: r._id, booked: r.booked, capacity: r.capacity, occupancy: r.capacity ? Math.round((r.booked / r.capacity) * 100) : 0 }));
  }
}
