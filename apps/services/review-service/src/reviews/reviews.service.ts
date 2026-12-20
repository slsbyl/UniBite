import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Review, ReviewDocument } from './schemas/review.schema';
import { CreateReviewDto } from './dto/review.dto';
import { downstreamMessage, internal } from '../common/internal-client';
import { URLS } from '../common/services';

@Injectable()
export class ReviewsService {
  constructor(@InjectModel(Review.name) private model: Model<ReviewDocument>) {}

  /** Integration with order-service: you can only review an order that is yours AND was picked up (Completed). */
  async create(dto: CreateReviewDto, user: any) {
    let order: any;
    try { order = await internal('GET', `${URLS.order}/orders/internal/${dto.orderId}`); } catch (e) { throw new BadRequestException(downstreamMessage(e)); }
    if (order.userId !== user.id) throw new ForbiddenException('This is not your order');
    if (order.status !== 'Completed') throw new BadRequestException('You can review an order after you pick it up');
    if (await this.model.exists({ orderId: dto.orderId })) throw new ConflictException('You already reviewed this order');
    return this.model.create({ ...dto, userId: user.id, userName: user.name, restaurantId: order.restaurantId, verified: true });
  }

  byRestaurant(restaurantId: string) { return this.model.find({ restaurantId }).sort({ createdAt: -1 }).limit(50); }
  byOrder(orderId: string, userId: string) { return this.model.findOne({ orderId, userId }); }

  async summary(restaurantId: string) {
    const rows = await this.model.aggregate([
      { $match: { restaurantId } },
      { $group: { _id: '$rating', n: { $sum: 1 } } },
    ]);
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let count = 0, sum = 0;
    for (const r of rows) { distribution[r._id] = r.n; count += r.n; sum += r._id * r.n; }
    return { restaurantId, count, average: count ? Math.round((sum / count) * 10) / 10 : 0, distribution };
  }

  topRated() {
    return this.model.aggregate([
      { $group: { _id: '$restaurantId', average: { $avg: '$rating' }, count: { $sum: 1 } } },
      { $match: { count: { $gte: 1 } } },
      { $sort: { average: -1, count: -1 } }, { $limit: 10 },
      { $project: { _id: 0, restaurantId: '$_id', average: { $round: ['$average', 1] }, count: 1 } },
    ]);
  }

  topItems() {
    return this.model.aggregate([
      { $unwind: '$itemRatings' },
      { $group: { _id: '$itemRatings.itemId', name: { $first: '$itemRatings.name' }, restaurantId: { $first: '$restaurantId' }, average: { $avg: '$itemRatings.rating' }, count: { $sum: 1 } } },
      { $sort: { average: -1, count: -1 } }, { $limit: 10 },
      { $project: { _id: 0, itemId: '$_id', name: 1, restaurantId: 1, average: { $round: ['$average', 1] }, count: 1 } },
    ]);
  }

  async reply(id: string, reply: string, user: any) {
    const r = await this.model.findById(id);
    if (!r) throw new NotFoundException('Review not found');
    if (user.role === 'restaurant' && user.restaurantId !== r.restaurantId) throw new ForbiddenException('Not your restaurant');
    r.reply = reply;
    return r.save();
  }

  async remove(id: string) { await this.model.findByIdAndDelete(id); return { deleted: true }; }
}
