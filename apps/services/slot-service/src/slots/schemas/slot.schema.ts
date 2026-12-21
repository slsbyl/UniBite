import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Slot {
  @Prop({ required: true }) restaurantId: string;
  @Prop({ required: true }) date: string;       // YYYY-MM-DD
  @Prop({ required: true }) startTime: string;  // HH:mm
  @Prop({ required: true }) endTime: string;
  @Prop({ required: true, min: 1 }) capacity: number;
  @Prop({ default: 0, min: 0 }) booked: number;
}
export type SlotDocument = HydratedDocument<Slot>;
export const SlotSchema = SchemaFactory.createForClass(Slot);
SlotSchema.index({ restaurantId: 1, date: 1, startTime: 1 }, { unique: true });

@Schema({ timestamps: true })
export class Reservation {
  @Prop({ required: true, index: true }) slotId: string;
  @Prop({ required: true }) restaurantId: string;
  @Prop({ required: true }) userId: string;
  @Prop({ type: String, index: true }) orderId?: string;
  @Prop({ type: String, enum: ['held', 'confirmed', 'released'], default: 'held' }) status: string;
  @Prop({ type: Date }) heldUntil?: Date;
}
export type ReservationDocument = HydratedDocument<Reservation>;
export const ReservationSchema = SchemaFactory.createForClass(Reservation);
