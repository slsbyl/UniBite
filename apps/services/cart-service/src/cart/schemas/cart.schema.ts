import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

const LineProp = { type: [{ itemId: String, name: String, price: Number, qty: Number, notes: String, emoji: String }], default: [] };

@Schema({ timestamps: true })
export class Cart {
  @Prop({ required: true, unique: true }) userId: string;
  @Prop({ type: String, default: null }) restaurantId: string | null;
  @Prop(LineProp) items: any[];
}
export type CartDocument = HydratedDocument<Cart>;
export const CartSchema = SchemaFactory.createForClass(Cart);

@Schema({ timestamps: true })
export class GroupCart {
  @Prop({ required: true, unique: true }) code: string;
  @Prop({ required: true }) ownerId: string;
  @Prop({ required: true }) ownerName: string;
  @Prop({ required: true }) restaurantId: string;
  @Prop({ type: [{ userId: String, name: String, items: LineProp }], default: [] }) members: any[];
  @Prop({ type: String, enum: ['open', 'locked', 'ordered'], default: 'open' }) status: string;
  @Prop({ type: Date, index: { expires: 0 } }) expiresAt: Date;
}
export type GroupCartDocument = HydratedDocument<GroupCart>;
export const GroupCartSchema = SchemaFactory.createForClass(GroupCart);
