import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Category, CategoryDocument, Item, ItemDocument } from './schemas/menu.schema';
import { CreateCategoryDto, CreateItemDto, CrowdDto, LineDto, UpdateItemDto } from './dto/menu.dto';
import { MenuEventsService } from './menu-events.service';

@Injectable()
export class MenuService {
  constructor(
    @InjectModel(Category.name) private cats: Model<CategoryDocument>,
    @InjectModel(Item.name) private items: Model<ItemDocument>,
    private events: MenuEventsService,
  ) {}

  private assertOwner(restaurantId: string, user: any) {
    if (user?.role === 'restaurant' && user.restaurantId !== restaurantId) throw new ForbiddenException('Not your restaurant');
  }

  async getMenu(restaurantId: string) {
    const [categories, items] = await Promise.all([
      this.cats.find({ restaurantId }).sort({ order: 1 }).lean(),
      this.items.find({ restaurantId }).sort({ name: 1 }).lean(),
    ]);
    return { categories, items };
  }

  createCategory(dto: CreateCategoryDto, user: any) { this.assertOwner(dto.restaurantId, user); return this.cats.create(dto); }

  createItem(dto: CreateItemDto, user: any) { this.assertOwner(dto.restaurantId, user); return this.items.create(dto); }

  async updateItem(id: string, dto: UpdateItemDto, user: any) {
    const item = await this.items.findById(id);
    if (!item) throw new NotFoundException('Item not found');
    this.assertOwner(item.restaurantId, user);
    const priceChanged = dto.price !== undefined && dto.price !== item.price;
    Object.assign(item, dto);
    await item.save();
    this.events.emit({ type: priceChanged ? 'price.changed' : 'item.updated', restaurantId: item.restaurantId, data: item.toObject() });
    return item;
  }

  /** Restaurant edits stock -> availability flips automatically and the SSE event reaches all students. */
  async setStock(id: string, stock: number, user: any) {
    const item = await this.items.findById(id);
    if (!item) throw new NotFoundException('Item not found');
    this.assertOwner(item.restaurantId, user);
    const wasAvailable = item.isAvailable;
    item.stock = stock;
    item.isAvailable = stock > 0;
    await item.save();
    this.emitStock(item, wasAvailable);
    return item;
  }

  async remove(id: string, user: any) {
    const item = await this.items.findById(id);
    if (!item) throw new NotFoundException('Item not found');
    this.assertOwner(item.restaurantId, user);
    await item.deleteOne();
    this.events.emit({ type: 'item.soldout', restaurantId: item.restaurantId, data: { _id: item.id, isAvailable: false, stock: 0, removed: true } });
    return { deleted: true };
  }

  private emitStock(item: ItemDocument, wasAvailable: boolean) {
    const payload = { _id: item.id, name: item.name, stock: item.stock, isAvailable: item.isAvailable };
    const type = !item.isAvailable ? 'item.soldout' : !wasAvailable ? 'item.restocked' : 'stock.updated';
    this.events.emit({ type, restaurantId: item.restaurantId, data: payload });
  }

  emitCrowd(dto: CrowdDto) {
    this.events.emit({ type: 'crowd.updated', restaurantId: dto.restaurantId, data: dto });
    return { ok: true };
  }

  // ---------- internal API used by cart-service & order-service ----------
  async validate(lines: LineDto[]) {
    const docs = await this.items.find({ _id: { $in: lines.map((l) => l.itemId) } }).lean();
    const errors: string[] = [];
    const out = lines.map((l) => {
      const d: any = docs.find((x: any) => String(x._id) === l.itemId);
      if (!d) { errors.push(`Item ${l.itemId} not found`); return null; }
      if (!d.isAvailable || d.stock < l.qty) errors.push(`${d.name} is not available (in stock: ${d.stock})`);
      return { itemId: l.itemId, name: d.name, price: d.price, qty: l.qty, restaurantId: d.restaurantId, prepMinutes: d.prepMinutes, emoji: d.emoji };
    }).filter(Boolean);
    const subtotal = out.reduce((s, i) => s + i.price * i.qty, 0);
    return { valid: errors.length === 0, errors, items: out, subtotal };
  }

  /** Atomically decrements stock for every line; rolls back if one line cannot be satisfied. */
  async decrement(lines: LineDto[]) {
    const done: LineDto[] = [];
    for (const l of lines) {
      const before = await this.items.findOneAndUpdate({ _id: l.itemId, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty } }, { new: false });
      if (!before) {
        for (const d of done) await this.items.updateOne({ _id: d.itemId }, { $inc: { stock: d.qty } });
        throw new ConflictException('An item just ran out of stock');
      }
      done.push(l);
      const stock = before.stock - l.qty;
      if (stock === 0) await this.items.updateOne({ _id: l.itemId }, { isAvailable: false });
      this.events.emit({
        type: stock === 0 ? 'item.soldout' : 'stock.updated', restaurantId: before.restaurantId,
        data: { _id: l.itemId, name: before.name, stock, isAvailable: stock > 0 },
      });
    }
    return { ok: true };
  }

  async restock(lines: LineDto[]) {
    for (const l of lines) {
      const it = await this.items.findByIdAndUpdate(l.itemId, { $inc: { stock: l.qty }, isAvailable: true }, { new: true });
      if (it) this.events.emit({ type: 'item.restocked', restaurantId: it.restaurantId, data: { _id: it.id, name: it.name, stock: it.stock, isAvailable: true } });
    }
    return { ok: true };
  }
}
