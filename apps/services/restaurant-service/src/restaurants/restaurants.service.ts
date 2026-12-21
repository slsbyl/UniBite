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

  /**
   * Restaurant profile: my restaurant data + data I fetch myself from two teammates' services.
   *  - review-service (Salsabyl): rating summary  -> GET /reviews/restaurant/:id/summary
   *  - promotion-service (Safa):  active offers   -> GET /promotions/active
   * Both calls run in parallel and are best-effort: if a teammate service is down or slow (> 3 s),
   * the profile still returns, with that block marked available: false.
   */
  async profile(id: string) {
    const restaurant = await this.findOne(id); // 404 if it does not exist, before calling anyone
    const [rating, promos] = await Promise.all([
      this.fromTeammate(`${URLS.review}/reviews/restaurant/${id}/summary`),
      this.fromTeammate(`${URLS.promotion}/promotions/active`),
    ]);
    return {
      restaurant,
      rating: rating
        ? { available: true, source: 'review-service', average: rating.average, count: rating.count, distribution: rating.distribution }
        : { available: false, source: 'review-service', average: 0, count: 0 },
      promotions: Array.isArray(promos)
        ? { available: true, source: 'promotion-service', items: promos }
        : { available: false, source: 'promotion-service', items: [] },
    };
  }

  /** GET on a teammate service with a 3 s cap; resolves to null instead of throwing. */
  private fromTeammate(url: string): Promise<any | null> {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000));
    return Promise.race([internalSafe('GET', url), timeout]);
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
