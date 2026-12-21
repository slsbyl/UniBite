import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Timetable, TimetableDocument } from './schemas/timetable.schema';
import { SaveTimetableDto } from './dto/timetable.dto';
import { campusNow, fromMin, toMin } from '../common/time.util';
import { internal, internalSafe } from '../common/internal-client';
import { URLS } from '../common/services';
import axios from 'axios';

@Injectable()
export class TimetableService {
  constructor(@InjectModel(Timetable.name) private model: Model<TimetableDocument>) {}

  save(userId: string, dto: SaveTimetableDto) {
    return this.model.findOneAndUpdate({ userId }, { userId, lectures: dto.lectures, walkMinutes: dto.walkMinutes ?? 5 }, { upsert: true, new: true });
  }
  async get(userId: string) { return (await this.model.findOne({ userId })) || { userId, lectures: [], walkMinutes: 5 }; }

  /** Free gaps (>= 15 min) between today's lectures, plus the time after the last lecture. */
  private breaksFor(lectures: Timetable['lectures'], day: number) {
    const today = lectures.filter((l) => l.day === day).sort((a, b) => toMin(a.start) - toMin(b.start));
    const out: { from: string; to: string; afterLecture: string; final?: boolean }[] = [];
    for (let i = 0; i < today.length; i++) {
      const next = today[i + 1];
      if (next) {
        if (toMin(next.start) - toMin(today[i].end) >= 15) out.push({ from: today[i].end, to: next.start, afterLecture: today[i].courseName });
      } else out.push({ from: today[i].end, to: '18:00', afterLecture: today[i].courseName, final: true });
    }
    return out;
  }

  /** nowOverride ("HH:mm") and dayOverride (0-6) exist so you can demo the feature at any time of day. */
  async nextBreak(userId: string, nowOverride?: string, dayOverride?: number) {
    const tt = await this.get(userId);
    const now = campusNow();
    const time = nowOverride || now.time, day = dayOverride ?? now.day;
    const br = this.breaksFor(tt.lectures as any, day).find((b) => toMin(b.to) > toMin(time));
    if (!br) return { date: now.date, now: time, break: null, message: 'No more breaks today 🎉' };
    const from = toMin(time) > toMin(br.from) ? time : br.from;
    return { date: now.date, now: time, break: { ...br, from, minutes: toMin(br.to) - toMin(from) }, walkMinutes: tt.walkMinutes };
  }

  /**
   * Integration with restaurant-service (ETA) and slot-service (availability):
   * picks the earliest free pickup slot that (a) starts after you walk there, (b) is after the kitchen ETA,
   * and (c) ends before your next lecture (5 min buffer).
   */
  async suggestSlot(userId: string, restaurantId: string, nowOverride?: string, dayOverride?: number) {
    const nb: any = await this.nextBreak(userId, nowOverride, dayOverride);
    if (!nb.break) return { ...nb, suggested: null, alternatives: [] };
    const [restaurant, slotsRes] = await Promise.all([
      internal('GET', `${URLS.restaurant}/restaurants/${restaurantId}`),
      axios.get(`${URLS.slot}/slots`, { params: { restaurantId, date: nb.date }, timeout: 6000 }),
    ]);
    const slots: any[] = slotsRes.data?.data ?? [];
    const minStart = Math.max(toMin(nb.break.from) + nb.walkMinutes, toMin(nb.now) + restaurant.etaMinutes);
    const maxStart = toMin(nb.break.to) - 5;
    const fits = slots.filter((s) => s.available > 0 && toMin(s.startTime) >= minStart && toMin(s.startTime) <= maxStart);
    return {
      ...nb, restaurant: { id: restaurantId, name: restaurant.name, etaMinutes: restaurant.etaMinutes, crowdLevel: restaurant.crowdLevel },
      window: { earliest: fromMin(minStart), latest: fromMin(maxStart) },
      suggested: fits[0] || null, alternatives: fits.slice(1, 4),
    };
  }
}
