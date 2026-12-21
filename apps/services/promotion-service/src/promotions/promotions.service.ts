import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import axios from 'axios';
import { createHmac, randomBytes } from 'crypto';
import { DeliveryDocument, Promotion, PromotionDocument, SubscriptionDocument, WebhookDelivery, WebhookSubscription } from './schemas/promotion.schema';
import { CreatePromotionDto, CreateSubscriptionDto } from './dto/promotion.dto';
import { internalSafe } from '../common/internal-client';
import { URLS } from '../common/services';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);
  constructor(
    @InjectModel(Promotion.name) private promos: Model<PromotionDocument>,
    @InjectModel(WebhookSubscription.name) private subs: Model<SubscriptionDocument>,
    @InjectModel(WebhookDelivery.name) private deliveries: Model<DeliveryDocument>,
  ) {}

  active() {
    const now = new Date();
    return this.promos.find({ active: true, startsAt: { $lte: now }, endsAt: { $gte: now } }).sort({ endsAt: 1 });
  }
  all() { return this.promos.find().sort({ createdAt: -1 }).limit(100); }

  async create(dto: CreatePromotionDto) {
    if (new Date(dto.endsAt) <= new Date(dto.startsAt)) throw new BadRequestException('endsAt must be after startsAt');
    if (dto.type === 'percent' && dto.value > 100) throw new BadRequestException('Percent value cannot exceed 100');
    try {
      const p = await this.promos.create({ ...dto, code: dto.code?.toUpperCase() });
      // Real-time feature (M4): outbound webhooks to external subscribers + broadcast notification (M5)
      void this.dispatch('promotion.created', { promotion: p.toObject() });
      void internalSafe('POST', `${URLS.notification}/notifications/internal`, { userId: 'all', type: 'promo', title: `New offer: ${p.title} 🎁`, body: p.code ? `Use code ${p.code}` : p.description });
      return p;
    } catch (e: any) {
      if (e?.code === 11000) throw new ConflictException('This promo code already exists');
      throw e;
    }
  }

  setActive(id: string, active: boolean) { return this.promos.findByIdAndUpdate(id, { active }, { new: true }); }

  /** Checks a code. With commit=true it also consumes one use (order-service calls this after the order succeeded). */
  async apply(code: string, subtotal: number, restaurantId: string | undefined, commit: boolean) {
    const now = new Date();
    const p = await this.promos.findOne({ code: code.toUpperCase(), active: true, startsAt: { $lte: now }, endsAt: { $gte: now } });
    if (!p) throw new BadRequestException('This promo code is invalid or expired');
    if (p.restaurantId && restaurantId && p.restaurantId !== restaurantId) throw new BadRequestException('This code is for another restaurant');
    if (p.usageLimit > 0 && p.usedCount >= p.usageLimit) throw new BadRequestException('This promo code reached its usage limit');
    const raw = p.type === 'percent' ? (subtotal * p.value) / 100 : p.value;
    const discount = Math.round(Math.min(raw, subtotal) * 100) / 100;
    if (commit) await this.promos.updateOne({ _id: p._id }, { $inc: { usedCount: 1 } });
    return { code: p.code, title: p.title, discount };
  }

  // ----------------------------------------------------------- webhook subscriptions (outbound)
  async addSubscription(dto: CreateSubscriptionDto) {
    return this.subs.create({ url: dto.url, secret: dto.secret || randomBytes(16).toString('hex'), events: dto.events?.length ? dto.events : ['promotion.created'] });
  }
  listSubscriptions() { return this.subs.find().sort({ createdAt: -1 }); }
  async removeSubscription(id: string) { const r = await this.subs.findByIdAndDelete(id); if (!r) throw new NotFoundException(); return { deleted: true }; }
  listDeliveries() { return this.deliveries.find().sort({ createdAt: -1 }).limit(100); }

  /** Signed POST with 3 attempts and exponential back-off; every delivery is recorded for the admin. */
  private async dispatch(event: string, payload: any) {
    const targets = await this.subs.find({ active: true, events: event });
    for (const s of targets) {
      const eventId = `${event}:${payload.promotion?._id}:${s.id}`;
      const delivery = await this.deliveries.create({ subscriptionId: s.id, url: s.url, event, eventId });
      const body = JSON.stringify({ event, ...payload });
      const signature = 'sha256=' + createHmac('sha256', s.secret).update(body).digest('hex');
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await axios.post(s.url, body, { timeout: 5000, headers: { 'Content-Type': 'application/json', 'X-Signature': signature, 'X-Event-Id': eventId, 'X-Event-Type': event } });
          delivery.status = 'delivered'; delivery.attempts = attempt; delivery.lastError = undefined;
          break;
        } catch (e: any) {
          delivery.attempts = attempt; delivery.lastError = e?.message; delivery.status = 'failed';
          this.logger.warn(`Webhook to ${s.url} failed (attempt ${attempt}): ${e?.message}`);
          if (attempt < 3) await new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1)));
        }
      }
      await delivery.save();
      if (delivery.status === 'failed') await this.subs.updateOne({ _id: s._id }, { $inc: { failureCount: 1 } });
    }
  }
}
