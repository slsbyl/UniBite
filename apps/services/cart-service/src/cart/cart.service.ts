import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cart, CartDocument, GroupCart, GroupCartDocument } from './schemas/cart.schema';
import { AddItemDto } from './dto/cart.dto';
import { downstreamMessage, internal, internalSafe } from '../common/internal-client';
import { URLS } from '../common/services';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name) private carts: Model<CartDocument>,
    @InjectModel(GroupCart.name) private groups: Model<GroupCartDocument>,
  ) {}

  private total(items: any[]) { return items.reduce((s, i) => s + i.price * i.qty, 0); }
  private view(c: any) { const o = c.toObject ? c.toObject() : c; return { ...o, total: this.total(o.items || []) }; }

  /** Integration with menu-service: price, name and availability always come from the menu, never from the client. */
  private async validate(lines: { itemId: string; qty: number }[]) {
    try {
      return await internal('POST', `${URLS.menu}/menu/internal/validate`, { items: lines });
    } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
  }

  async getCart(userId: string) {
    const c = (await this.carts.findOne({ userId })) || (await this.carts.create({ userId, items: [] }));
    return this.view(c);
  }

  async addItem(userId: string, dto: AddItemDto) {
    const v = await this.validate([{ itemId: dto.itemId, qty: dto.qty }]);
    if (!v.valid) throw new BadRequestException(v.errors.join(', '));
    const line = v.items[0];
    const cart = (await this.carts.findOne({ userId })) || (await this.carts.create({ userId, items: [] }));
    if (cart.items.length && cart.restaurantId && cart.restaurantId !== line.restaurantId) {
      if (!dto.replace) throw new ConflictException('Your cart has items from another restaurant');
      cart.items = [] as any;
    }
    cart.restaurantId = line.restaurantId;
    const existing = cart.items.find((i) => i.itemId === dto.itemId);
    if (existing) existing.qty = Math.min(existing.qty + dto.qty, 20);
    else cart.items.push({ itemId: line.itemId, name: line.name, price: line.price, qty: dto.qty, notes: dto.notes, emoji: line.emoji } as any);
    await cart.save();
    return this.view(cart);
  }

  async setQty(userId: string, itemId: string, qty: number) {
    const cart = await this.carts.findOne({ userId });
    if (!cart) throw new NotFoundException('Cart is empty');
    if (qty === 0) cart.items = cart.items.filter((i) => i.itemId !== itemId) as any;
    else {
      const it = cart.items.find((i) => i.itemId === itemId);
      if (!it) throw new NotFoundException('Item not in cart');
      it.qty = qty;
    }
    if (!cart.items.length) cart.restaurantId = null;
    await cart.save();
    return this.view(cart);
  }

  async clear(userId: string) {
    const cart = await this.carts.findOneAndUpdate({ userId }, { items: [], restaurantId: null }, { new: true, upsert: true });
    return this.view(cart);
  }

  // ----------------------------- group cart -----------------------------
  private async newCode(): Promise<string> {
    const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    for (let i = 0; i < 10; i++) {
      const code = Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
      if (!(await this.groups.exists({ code }))) return code;
    }
    throw new ConflictException('Could not generate a group code, try again');
  }

  async createGroup(user: any, restaurantId: string) {
    const g = await this.groups.create({
      code: await this.newCode(), ownerId: user.id, ownerName: user.name, restaurantId,
      members: [{ userId: user.id, name: user.name, items: [] }],
      expiresAt: new Date(Date.now() + 3 * 3600 * 1000),
    });
    return this.groupView(g);
  }

  private async findGroup(code: string) {
    const g = await this.groups.findOne({ code: code.toUpperCase() });
    if (!g) throw new NotFoundException('Group not found or expired');
    return g;
  }

  private groupView(g: GroupCartDocument) {
    const o: any = g.toObject();
    o.members = o.members.map((m) => ({ ...m, subtotal: this.total(m.items || []) }));
    o.total = o.members.reduce((s, m) => s + m.subtotal, 0);
    return o;
  }

  getGroup(code: string) { return this.findGroup(code).then((g) => this.groupView(g)); }

  async joinGroup(code: string, user: any) {
    const g = await this.findGroup(code);
    if (g.status !== 'open') throw new ConflictException('This group is no longer accepting members');
    if (!g.members.some((m) => m.userId === user.id)) g.members.push({ userId: user.id, name: user.name, items: [] });
    await g.save();
    return this.pushUpdate(g);
  }

  async setMyItems(code: string, user: any, lines: { itemId: string; qty: number }[]) {
    const g = await this.findGroup(code);
    if (g.status !== 'open') throw new ConflictException('The group cart is locked');
    const m = g.members.find((x) => x.userId === user.id);
    if (!m) throw new ForbiddenException('Join the group first');
    let items = [];
    if (lines.length) {
      const v = await this.validate(lines);
      if (!v.valid) throw new BadRequestException(v.errors.join(', '));
      if (v.items.some((i) => i.restaurantId !== g.restaurantId)) throw new BadRequestException('Items must belong to the group restaurant');
      items = v.items.map((i) => ({ itemId: i.itemId, name: i.name, price: i.price, qty: i.qty, emoji: i.emoji }));
    }
    m.items = items;
    g.markModified('members');
    await g.save();
    return this.pushUpdate(g);
  }

  async lock(code: string, user: any) {
    const g = await this.findGroup(code);
    if (g.ownerId !== user.id) throw new ForbiddenException('Only the organizer can lock the cart');
    g.status = 'locked';
    await g.save();
    return this.pushUpdate(g);
  }

  /** Tells order-service to broadcast the new group state through its WebSocket gateway. */
  private async pushUpdate(g: GroupCartDocument) {
    const view = this.groupView(g);
    void internalSafe('POST', `${URLS.order}/orders/internal/group-update`, { code: g.code, group: view });
    return view;
  }

  // ----------------------------- internal API (order-service) -----------------------------
  async internalGroup(code: string) { return this.getGroup(code); }
  async internalMarkOrdered(code: string) { await this.groups.updateOne({ code: code.toUpperCase() }, { status: 'ordered' }); return { ok: true }; }
}
