import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Restaurant {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ default: '' }) description: string;
  @Prop({ default: '' }) building: string;
  @Prop({ default: '🍽️' }) emoji: string;
  @Prop({ type: { lat: Number, lng: Number }, default: null }) location: { lat: number; lng: number };
  @Prop({ type: [{ day: Number, from: String, to: String }], default: [] }) openingHours: { day: number; from: string; to: string }[];
  @Prop({ default: 5 }) capacityPerSlot: number;
  @Prop({ default: 8 }) avgPrepMinutes: number;
  @Prop({ default: true }) isOpen: boolean;
  @Prop({ type: String, enum: ['low', 'medium', 'high'], default: 'low' }) crowdLevel: string;
  @Prop({ default: 0 }) activeOrders: number;
}
export type RestaurantDocument = HydratedDocument<Restaurant>;
export const RestaurantSchema = SchemaFactory.createForClass(Restaurant);
