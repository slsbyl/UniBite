import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Promotion {
  @Prop({ required: true }) title: string;
  @Prop({ default: '' }) description: string;
  @Prop({ type: String, enum: ['percent', 'fixed'], required: true }) type: string;
  @Prop({ required: true, min: 1 }) value: number;
  @Prop({ type: String, uppercase: true, unique: true, sparse: true }) code?: string;
  @Prop({ type: String }) restaurantId?: string;
  @Prop({ type: Date, required: true }) startsAt: Date;
  @Prop({ type: Date, required: true }) endsAt: Date;
  @Prop({ default: 0 }) usageLimit: number; // 0 = unlimited
  @Prop({ default: 0 }) usedCount: number;
  @Prop({ default: true }) active: boolean;
}
export type PromotionDocument = HydratedDocument<Promotion>;
export const PromotionSchema = SchemaFactory.createForClass(Promotion);

@Schema({ timestamps: true })
export class WebhookSubscription {
  @Prop({ required: true }) url: string;
  @Prop({ required: true }) secret: string;
  @Prop({ type: [String], default: ['promotion.created'] }) events: string[];
  @Prop({ default: true }) active: boolean;
  @Prop({ default: 0 }) failureCount: number;
}
export type SubscriptionDocument = HydratedDocument<WebhookSubscription>;
export const SubscriptionSchema = SchemaFactory.createForClass(WebhookSubscription);

@Schema({ timestamps: true })
export class WebhookDelivery {
  @Prop() subscriptionId: string;
  @Prop() url: string;
  @Prop() event: string;
  @Prop() eventId: string;
  @Prop({ default: 0 }) attempts: number;
  @Prop({ type: String, enum: ['pending', 'delivered', 'failed'], default: 'pending' }) status: string;
  @Prop() lastError?: string;
}
export type DeliveryDocument = HydratedDocument<WebhookDelivery>;
export const DeliverySchema = SchemaFactory.createForClass(WebhookDelivery);
