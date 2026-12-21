import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const ORDER_STATUSES = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Completed', 'Cancelled', 'NoShow'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ACTIVE_STATUSES: OrderStatus[] = ['Pending', 'Accepted', 'Preparing'];

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true }) orderNumber: string;
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ default: '' }) userName: string;
  @Prop({ required: true, index: true }) restaurantId: string;
  @Prop({ default: '' }) restaurantName: string;
  @Prop({ type: [{ itemId: String, name: String, price: Number, qty: Number, emoji: String }], default: [] }) items: any[];
  @Prop({ default: 0 }) subtotal: number;
  @Prop({ default: 0 }) discount: number;
  @Prop({ default: 0 }) pointsDiscount: number;
  @Prop({ default: 0 }) pointsUsed: number;
  @Prop({ default: 0 }) total: number;
  @Prop() pickupDate: string;
  @Prop() pickupTime: string;
  @Prop() slotId: string;
  @Prop() reservationId: string;
  @Prop({ type: String, enum: ORDER_STATUSES, default: 'Pending', index: true }) status: OrderStatus;
  @Prop({ type: [{ status: String, at: Date }], default: [] }) statusHistory: { status: string; at: Date }[];
  @Prop({ required: true }) qrToken: string;
  @Prop({ default: 0 }) etaMinutes: number;
  @Prop() groupCode?: string;
  @Prop() promoCode?: string;
  @Prop({ default: 'cash_on_pickup' }) paymentMethod: string;
  @Prop({ type: Date }) readyAt?: Date;
}
export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
