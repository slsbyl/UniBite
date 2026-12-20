import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Notification, NotificationDocument } from './schemas/notification.schema';
import { CreateNotificationDto } from './dto/notification.dto';

@Injectable()
export class NotificationsService {
  constructor(@InjectModel(Notification.name) private model: Model<NotificationDocument>) {}

  create(dto: CreateNotificationDto) { return this.model.create(dto); }

  private unreadFilter(userId: string) {
    return { $or: [{ userId, isRead: false }, { userId: 'all', readBy: { $ne: userId } }] };
  }
  private view(n: any, userId: string) {
    const o = n.toObject ? n.toObject() : n;
    return { id: String(o._id), type: o.type, title: o.title, body: o.body, orderId: o.orderId, createdAt: o.createdAt, isRead: o.userId === 'all' ? o.readBy.includes(userId) : o.isRead };
  }

  /**
   * REAL-TIME FEATURE (M5): HTTP short polling.
   * The client calls this every 5 seconds with `since` = serverTime of the previous answer,
   * and gets only what is new plus the total unread counter.
   */
  async unread(userId: string, since?: string) {
    const base = this.unreadFilter(userId);
    const filter: any = since ? { $and: [base, { createdAt: { $gt: new Date(since) } }] } : base;
    const [items, count] = await Promise.all([
      this.model.find(filter).sort({ createdAt: -1 }).limit(20),
      this.model.countDocuments(base),
    ]);
    return { count, items: items.map((n) => this.view(n, userId)), serverTime: new Date().toISOString() };
  }

  async list(userId: string, page = 1, limit = 20) {
    const filter = { $or: [{ userId }, { userId: 'all' }] };
    const [items, total] = await Promise.all([
      this.model.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      this.model.countDocuments(filter),
    ]);
    return { page, limit, total, items: items.map((n) => this.view(n, userId)) };
  }

  async markRead(id: string, userId: string) {
    const n = await this.model.findById(id);
    if (!n || (n.userId !== userId && n.userId !== 'all')) throw new NotFoundException('Notification not found');
    if (n.userId === 'all') await this.model.updateOne({ _id: id }, { $addToSet: { readBy: userId } });
    else await this.model.updateOne({ _id: id }, { isRead: true });
    return { ok: true };
  }

  async readAll(userId: string) {
    await this.model.updateMany({ userId, isRead: false }, { isRead: true });
    await this.model.updateMany({ userId: 'all', readBy: { $ne: userId } }, { $addToSet: { readBy: userId } });
    return { ok: true };
  }
}
