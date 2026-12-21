import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { createHmac, timingSafeEqual } from 'crypto';
import { Account, AccountDocument, PointTransaction, TransactionDocument, WebhookLog, WebhookLogDocument } from './schemas/loyalty.schema';
import { internalSafe } from '../common/internal-client';
import { URLS } from '../common/services';

const MULTIPLIER = { bronze: 1, silver: 1.25, gold: 1.5 };
const tierFor = (lifetime: number) => (lifetime >= 500 ? 'gold' : lifetime >= 200 ? 'silver' : 'bronze');

@Injectable()
export class LoyaltyService {
  private readonly logger = new Logger(LoyaltyService.name);
  constructor(
    @InjectModel(Account.name) private accounts: Model<AccountDocument>,
    @InjectModel(PointTransaction.name) private txs: Model<TransactionDocument>,
    @InjectModel(WebhookLog.name) private logs: Model<WebhookLogDocument>,
  ) {}

  async account(userId: string) {
    return (await this.accounts.findOne({ userId })) || (await this.accounts.create({ userId }));
  }
  async me(userId: string) {
    const a = await this.account(userId);
    const next = a.tier === 'bronze' ? { tier: 'silver', at: 200 } : a.tier === 'silver' ? { tier: 'gold', at: 500 } : null;
    return { ...a.toObject(), next, multiplier: MULTIPLIER[a.tier] };
  }
  transactions(userId: string) { return this.txs.find({ userId }).sort({ createdAt: -1 }).limit(50); }

  /** 100 points = 10 EGP. */
  preview(points: number) {
    if (points % 100 !== 0 || points <= 0) throw new BadRequestException('Points must be a multiple of 100');
    return { points, discount: points / 10 };
  }

  /** Called by order-service at checkout. commit=false only validates and returns the discount. */
  async internalRedeem(userId: string, points: number, commit: boolean, orderId?: string) {
    const { discount } = this.preview(points);
    const a = await this.account(userId);
    if (a.points < points) throw new BadRequestException(`You only have ${a.points} points`);
    if (commit) {
      const upd = await this.accounts.findOneAndUpdate({ userId, points: { $gte: points } }, { $inc: { points: -points } }, { new: true });
      if (!upd) throw new BadRequestException('Not enough points');
      await this.txs.create({ userId, type: 'redeem', points: -points, orderId, note: `Redeemed at checkout (-${discount} EGP)` });
    }
    return { discount, points };
  }

  // ---------------------------------------------------------------- WEBHOOK RECEIVER (M4 real-time feature)
  /**
   * 1. verify X-Signature (HMAC-SHA256 of the raw body with WEBHOOK_SECRET)
   * 2. drop duplicates using X-Event-Id (retries are normal for webhooks)
   * 3. apply the business effect and write a log row (visible to the admin)
   */
  async receive(kind: 'completed' | 'noshow', rawBody: Buffer, signature: string, eventId: string, eventType: string) {
    const raw = rawBody?.toString('utf8') || '';
    const expected = 'sha256=' + createHmac('sha256', process.env.WEBHOOK_SECRET || 'dev-webhook-secret').update(raw).digest('hex');
    const a = Buffer.from(expected), b = Buffer.from(signature || '');
    const valid = a.length === b.length && timingSafeEqual(a, b);
    let payload: any = {};
    try { payload = JSON.parse(raw || '{}'); } catch { /* ignored */ }
    if (!valid) {
      await this.logs.create({ eventId, eventType, source: 'order-service', signatureValid: false, payload, result: 'rejected: bad signature' });
      throw new UnauthorizedException('Invalid signature');
    }
    if (!eventId) throw new BadRequestException('Missing X-Event-Id');
    if (await this.txs.exists({ eventId })) {
      await this.logs.create({ eventId, eventType, source: 'order-service', signatureValid: true, payload, result: 'duplicate ignored' });
      return { duplicate: true };
    }
    const { userId, orderId, total } = payload;
    if (!userId) throw new BadRequestException('userId missing');
    const acc = await this.account(userId);

    if (kind === 'completed') {
      const pts = Math.floor(((total || 0) / 10) * MULTIPLIER[acc.tier]);
      await this.txs.create({ userId, type: 'earn', points: pts, orderId, eventId, note: `Order completed (${total} EGP)` });
      acc.points += pts; acc.lifetimePoints += pts; acc.tier = tierFor(acc.lifetimePoints);
      await acc.save();
      await this.logs.create({ eventId, eventType, source: 'order-service', signatureValid: true, payload, result: `+${pts} points` });
      void internalSafe('POST', `${URLS.notification}/notifications/internal`, { userId, type: 'points', title: `+${pts} points ⭐`, body: `You are now ${acc.tier.toUpperCase()} with ${acc.points} points.`, orderId });
      return { awarded: pts };
    }
    const penalty = Math.min(10, acc.points);
    await this.txs.create({ userId, type: 'penalty', points: -penalty, orderId, eventId, note: 'No-show' });
    acc.points -= penalty; await acc.save();
    await this.logs.create({ eventId, eventType, source: 'order-service', signatureValid: true, payload, result: `-${penalty} points (no-show)` });
    return { penalty };
  }

  webhookLogs() { return this.logs.find().sort({ createdAt: -1 }).limit(100); }
}
