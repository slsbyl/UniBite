import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Review {
  @Prop({ required: true }) userId: string;
  @Prop({ default: 'Student' }) userName: string;
  @Prop({ required: true, index: true }) restaurantId: string;
  @Prop({ required: true, unique: true }) orderId: string; // one review per order
  @Prop({ required: true, min: 1, max: 5 }) rating: number;
  @Prop({ type: [{ itemId: String, name: String, rating: Number }], default: [] }) itemRatings: { itemId: string; name: string; rating: number }[];
  @Prop({ default: '' }) comment: string;
  @Prop({ default: true }) verified: boolean; // only completed orders can be reviewed
  @Prop() reply?: string;
}
export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);
