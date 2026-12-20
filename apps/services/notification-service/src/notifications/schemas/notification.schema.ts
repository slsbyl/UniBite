import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Notification {
  /** a user id, or "all" for a broadcast (e.g. a new promotion) */
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ type: String, enum: ['order_status', 'promo', 'points', 'system'], default: 'system' }) type: string;
  @Prop({ required: true }) title: string;
  @Prop({ default: '' }) body: string;
  @Prop() orderId?: string;
  @Prop({ default: false }) isRead: boolean;
  /** for broadcasts: who already read it */
  @Prop({ type: [String], default: [] }) readBy: string[];
}
export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ createdAt: -1 });
