import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { randomBytes } from 'crypto';
import { ACTIVE_STATUSES, Order, OrderDocument, OrderStatus } from './schemas/order.schema';
import { CreateOrderDto } from './dto/order.dto';
import { OrdersGateway } from './orders.gateway';
import { WebhookClient } from './webhook.client';
import { downstreamMessage, internal, internalSafe } from '../common/internal-client';
import { URLS } from '../common/services';

/** Allowed status transitions (the restaurant dashboard can only move an order forward). */
const FLOW: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Accepted', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Ready', 'Cancelled'],
  Ready: ['Completed', 'NoShow'],
  Completed: [], Cancelled: [], NoShow: [],
};
const MESSAGES: Record<string, [string, string]> = {
  Accepted: ['Order accepted ✅', 'The restaurant accepted your order.'],
  Preparing: ['Being prepared 👩‍🍳', 'Your food is on the stove.'],
  Ready: ['Your order is ready! 🎉', 'Show your QR code at the pickup counter.'],
  Completed: ['Enjoy your meal 🍽️', 'Pickup confirmed. Points are on the way!'],
  Cancelled: ['Order cancelled', 'Your order was cancelled.'],
  NoShow: ['Order expired', 'You did not pick up in time. A few points were deducted.'],
};

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  constructor(
    @InjectModel(Order.name) private model: Model<OrderDocument>,
    private gateway: OrdersGateway,
    private webhooks: WebhookClient,
  ) {}

  private view(o: OrderDocument) { const x: any = o.toObject(); x.id = String(x._id); return x; }

  // ------------------------------------------------------------------ create
  async create(dto: CreateOrderDto, user: any) {
    // 1) where do the items come from? (own list or the group cart)
    let items: { itemId: string; qty: number }[] = dto.items || [];
    if (dto.groupCode) {
      let g: any;
      try { g = await internal('GET', `${URLS.cart}/cart/internal/group/${dto.groupCode}`); } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
      if (g.ownerId !== user.id) throw new ForbiddenException('Only the group organizer can place the order');
      if (g.status === 'ordered') throw new ConflictException('This group already ordered');
      if (g.restaurantId !== dto.restaurantId) throw new BadRequestException('Group restaurant mismatch');
      const merged = new Map<string, number>();
      for (const m of g.members) for (const i of m.items) merged.set(i.itemId, (merged.get(i.itemId) || 0) + i.qty);
      items = [...merged].map(([itemId, qty]) => ({ itemId, qty }));
    }
    if (!items.length) throw new BadRequestException('Your order has no items');

    // 2) integration with menu-service: authoritative prices + availability
    let v: any;
    try { v = await internal('POST', `${URLS.menu}/menu/internal/validate`, { items }); } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
    if (!v.valid) throw new BadRequestException(v.errors.join(', '));
    if (v.items.some((i) => i.restaurantId !== dto.restaurantId)) throw new BadRequestException('All items must come from the same restaurant');

    // 3) integration with restaurant-service
    let r: any;
    try { r = await internal('GET', `${URLS.restaurant}/restaurants/${dto.restaurantId}`); } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
    if (!r.isOpen) throw new BadRequestException(`${r.name} is closed right now`);

    // 4) promotions + loyalty points (preview only; committed after everything else succeeded)
    let discount = 0, pointsDiscount = 0;
    if (dto.promoCode) {
      try {
        const p = await internal('POST', `${URLS.promotion}/promotions/internal/apply`, { code: dto.promoCode, subtotal: v.subtotal, restaurantId: dto.restaurantId, commit: false });
        discount = p.discount;
      } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
    }
    if (dto.redeemPoints) {
      try {
        const p = await internal('POST', `${URLS.loyalty}/loyalty/internal/redeem`, { userId: user.id, points: dto.redeemPoints, commit: false });
        pointsDiscount = p.discount;
      } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
    }
    const total = Math.max(0, v.subtotal - discount - pointsDiscount);

    // 5) create the order, then reserve the pickup slot (slot-service)
    const count = await this.model.countDocuments();
    const order = await this.model.create({
      orderNumber: `UB-${1001 + count}-${randomBytes(1).toString('hex').toUpperCase()}`,
      userId: user.id, userName: user.name, restaurantId: dto.restaurantId, restaurantName: r.name,
      items: v.items.map((i) => ({ itemId: i.itemId, name: i.name, price: i.price, qty: i.qty, emoji: i.emoji })),
      subtotal: v.subtotal, discount, pointsDiscount, pointsUsed: dto.redeemPoints || 0, total,
      status: 'Pending', statusHistory: [{ status: 'Pending', at: new Date() }],
      qrToken: randomBytes(12).toString('hex'), etaMinutes: r.etaMinutes,
      groupCode: dto.groupCode?.toUpperCase(), promoCode: dto.promoCode?.toUpperCase(), paymentMethod: dto.paymentMethod || 'cash_on_pickup',
      slotId: dto.slotId,
    });
    try {
      const res = await internal('POST', `${URLS.slot}/slots/internal/reserve`, { slotId: dto.slotId, restaurantId: dto.restaurantId, userId: user.id, orderId: order.id });
      order.pickupDate = res.date; order.pickupTime = res.startTime; order.reservationId = res.reservationId;
    } catch (e) {
      await order.deleteOne();
      throw new ConflictException(downstreamMessage(e));
    }
    try {
      await internal('POST', `${URLS.menu}/menu/internal/decrement`, { items });
    } catch (e) {
      await internalSafe('POST', `${URLS.slot}/slots/internal/release`, { orderId: order.id });
      await order.deleteOne();
      throw new ConflictException(downstreamMessage(e));
    }
    await order.save();

    // 6) commit side effects (best effort) and notify everybody
    if (dto.promoCode) void internalSafe('POST', `${URLS.promotion}/promotions/internal/apply`, { code: dto.promoCode, subtotal: v.subtotal, restaurantId: dto.restaurantId, commit: true });
    if (dto.redeemPoints) void internalSafe('POST', `${URLS.loyalty}/loyalty/internal/redeem`, { userId: user.id, points: dto.redeemPoints, commit: true, orderId: order.id });
    if (dto.groupCode) void internalSafe('POST', `${URLS.cart}/cart/internal/group/${dto.groupCode}/ordered`);
    else void internalSafe('DELETE', `${URLS.cart}/cart/internal/user/${user.id}`);
    await this.refreshLoad(order.restaurantId);
    this.gateway.emitNew(this.view(order));
    void this.notify(order.userId, 'order_status', 'Order placed 🧾', `${order.orderNumber} - pickup at ${order.pickupTime}`, order.id);
    return this.view(order);
  }

  // ------------------------------------------------------------------ status flow
  async updateStatus(id: string, status: OrderStatus, user: any) {
    const order = await this.model.findById(id);
    if (!order) throw new NotFoundException('Order not found');
    if (user.role === 'restaurant' && user.restaurantId !== order.restaurantId) throw new ForbiddenException('Not your restaurant');
    if (user.role === 'student') throw new ForbiddenException();
    return this.applyStatus(order, status);
  }

  private async applyStatus(order: OrderDocument, status: OrderStatus) {
    if (!FLOW[order.status].includes(status)) throw new BadRequestException(`Cannot move an order from ${order.status} to ${status}`);
    order.status = status;
    order.statusHistory.push({ status, at: new Date() });
    if (status === 'Ready') order.readyAt = new Date();
    await order.save();
    const out = this.view(order);
    this.gateway.emitStatus(out);                                           // WebSockets (M2)
    const m = MESSAGES[status];
    if (m) void this.notify(order.userId, 'order_status', m[0], `${order.orderNumber}: ${m[1]}`, order.id);  // notification-service (M5)

    if (status === 'Completed') void this.webhooks.send(`${URLS.loyalty}/loyalty/webhooks/order-completed`, 'order.completed', `order.completed:${order.id}`, { userId: order.userId, orderId: order.id, total: order.total });
    if (status === 'NoShow') void this.webhooks.send(`${URLS.loyalty}/loyalty/webhooks/order-noshow`, 'order.noshow', `order.noshow:${order.id}`, { userId: order.userId, orderId: order.id });
    if (status === 'Cancelled' || status === 'NoShow') {
      void internalSafe('POST', `${URLS.slot}/slots/internal/release`, { orderId: order.id });
      void internalSafe('POST', `${URLS.menu}/menu/internal/restock`, { items: order.items.map((i) => ({ itemId: i.itemId, qty: i.qty })) });
    }
    await this.refreshLoad(order.restaurantId);
    return out;
  }

  async cancel(id: string, user: any) {
    const order = await this.model.findById(id);
    if (!order || order.userId !== user.id) throw new NotFoundException('Order not found');
    if (order.status !== 'Pending') throw new BadRequestException('Only pending orders can be cancelled');
    return this.applyStatus(order, 'Cancelled');
  }

  /** Restaurant scans the student's QR code (or types the order number) to hand over the food. */
  async verifyQr(qrToken: string, user: any) {
    const order = await this.model.findOne({ $or: [{ qrToken }, { orderNumber: qrToken.toUpperCase() }] });
    if (!order) throw new NotFoundException('No order matches this code');
    if (user.role === 'restaurant' && user.restaurantId !== order.restaurantId) throw new ForbiddenException('This order belongs to another restaurant');
    if (order.status !== 'Ready') throw new BadRequestException(`Order is ${order.status}, not Ready`);
    return this.applyStatus(order, 'Completed');
  }

  /** Every minute: orders left in "Ready" for more than 15 minutes become NoShow. */
  @Cron(CronExpression.EVERY_MINUTE)
  async expireNoShows() {
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const stale = await this.model.find({ status: 'Ready', readyAt: { $lt: cutoff } }).limit(50);
    for (const o of stale) await this.applyStatus(o, 'NoShow').catch((e) => this.logger.warn(e.message));
  }

  // ------------------------------------------------------------------ queries
  async my(userId: string) { return (await this.model.find({ userId }).sort({ createdAt: -1 }).limit(50)).map((o) => this.view(o)); }

  async byRestaurant(restaurantId: string, user: any, all = false) {
    if (user.role === 'restaurant' && user.restaurantId !== restaurantId) throw new ForbiddenException('Not your restaurant');
    const filter: any = { restaurantId };
    if (!all) filter.status = { $in: ['Pending', 'Accepted', 'Preparing', 'Ready'] };
    return (await this.model.find(filter).sort({ createdAt: 1 }).limit(200)).map((o) => this.view(o));
  }

  async getOne(id: string, user: any) {
    const o = await this.model.findById(id);
    if (!o) throw new NotFoundException('Order not found');
    const allowed = user.role === 'admin' || o.userId === user.id || (user.role === 'restaurant' && user.restaurantId === o.restaurantId);
    if (!allowed) throw new ForbiddenException();
    return this.view(o);
  }
  async internalGet(id: string) {
    const o = await this.model.findById(id);
    if (!o) throw new NotFoundException('Order not found');
    return this.view(o);
  }

  async reorder(id: string, user: any) {
    const o = await this.model.findById(id);
    if (!o || o.userId !== user.id) throw new NotFoundException('Order not found');
    return { restaurantId: o.restaurantId, items: o.items.map((i) => ({ itemId: i.itemId, qty: i.qty, name: i.name })) };
  }

  /** ETA shown before ordering: restaurant queue time + small extra per item. */
  async eta(restaurantId: string, itemsCount = 1) {
    const r = await internal('GET', `${URLS.restaurant}/restaurants/${restaurantId}`);
    return { restaurantId, crowdLevel: r.crowdLevel, etaMinutes: r.etaMinutes + Math.ceil(itemsCount / 3) };
  }

  async popular() {
    return this.model.aggregate([
      { $match: { status: 'Completed' } }, { $unwind: '$items' },
      { $group: { _id: '$items.itemId', name: { $first: '$items.name' }, emoji: { $first: '$items.emoji' }, restaurantId: { $first: '$restaurantId' }, restaurantName: { $first: '$restaurantName' }, sold: { $sum: '$items.qty' } } },
      { $sort: { sold: -1 } }, { $limit: 10 },
    ]);
  }

  async summary() {
    const [byStatus, revenue] = await Promise.all([
      this.model.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      this.model.aggregate([{ $match: { status: 'Completed' } }, { $group: { _id: null, total: { $sum: '$total' }, orders: { $sum: 1 } } }]),
    ]);
    return { byStatus, revenue: revenue[0] || { total: 0, orders: 0 } };
  }

  groupUpdate(code: string, group: any) { this.gateway.emitGroup(code, group); return { ok: true }; }

  // ------------------------------------------------------------------ helpers
  private async refreshLoad(restaurantId: string) {
    const active = await this.model.countDocuments({ restaurantId, status: { $in: ACTIVE_STATUSES } });
    void internalSafe('POST', `${URLS.restaurant}/restaurants/internal/${restaurantId}/load`, { activeOrders: active });
  }
  private notify(userId: string, type: string, title: string, body: string, orderId: string) {
    return internalSafe('POST', `${URLS.notification}/notifications/internal`, { userId, type, title, body, orderId });
  }
}
