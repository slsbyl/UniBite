import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Restaurant, RestaurantDocument } from './schemas/restaurant.schema';
import { CreateRestaurantDto, UpdateRestaurantDto } from './dto/restaurant.dto';
import { internalSafe } from '../common/internal-client';
import { URLS } from '../common/services';

@Injectable()
export class RestaurantsService {
  constructor(@InjectModel(Restaurant.name) private model: Model<RestaurantDocument>) {}

  /** ETA grows with the number of active orders relative to the kitchen capacity. */
  private withEta(r: RestaurantDocument) {
    const o: any = r.toObject();
    o.id = String(o._id);
    o.etaMinutes = Math.round(o.avgPrepMinutes * (1 + o.activeOrders / Math.max(o.capacityPerSlot, 1)));
    return o;
  }

  async findAll() { return (await this.model.find().sort({ name: 1 })).map((r) => this.withEta(r)); }

  async findOne(id: string) {
    const r = await this.model.findById(id);
    if (!r) throw new NotFoundException('Restaurant not found');
    return this.withEta(r);
  }

  create(dto: CreateRestaurantDto) { return this.model.create(dto); }

  async update(id: string, dto: UpdateRestaurantDto, user: any) {
    this.assertOwner(id, user);
    const r = await this.model.findByIdAndUpdate(id, dto, { new: true });
    if (!r) throw new NotFoundException('Restaurant not found');
    return this.withEta(r);
  }

  async setOpen(id: string, isOpen: boolean, user: any) {
    this.assertOwner(id, user);
    const r = await this.model.findByIdAndUpdate(id, { isOpen }, { new: true });
    if (!r) throw new NotFoundException('Restaurant not found');
    return this.withEta(r);
  }

  /** Break Mode: restaurants that can have the food ready within the student's free minutes (5 min pickup buffer). */
  async breakMode(minutes: number) {
    const all = await this.findAll();
    return all
      .filter((r) => r.isOpen && r.etaMinutes <= Math.max(minutes - 5, 0))
      .sort((a, b) => a.etaMinutes - b.etaMinutes);
  }

  /** Called by order-service whenever the number of active orders changes. Recomputes the crowd level. */
  async setLoad(id: string, activeOrders: number) {
    const r = await this.model.findById(id);
    if (!r) throw new NotFoundException('Restaurant not found');
    const ratio = activeOrders / Math.max(r.capacityPerSlot, 1);
    r.activeOrders = activeOrders;
    r.crowdLevel = ratio < 0.5 ? 'low' : ratio < 1.2 ? 'medium' : 'high';
    await r.save();
    const out = this.withEta(r);
    // Integration with menu-service (M1 <-> M1): push the crowd level to every student watching the SSE stream
    void internalSafe('POST', `${URLS.menu}/menu/internal/crowd`, {
      restaurantId: id, crowdLevel: out.crowdLevel, activeOrders, etaMinutes: out.etaMinutes,
    });
    return out;
  }

  private assertOwner(id: string, user: any) {
    if (user?.role === 'restaurant' && user.restaurantId !== id) throw new ForbiddenException('Not your restaurant');
  }
}
