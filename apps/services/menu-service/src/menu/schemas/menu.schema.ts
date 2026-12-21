import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Category {
  @Prop({ required: true, index: true }) restaurantId: string;
  @Prop({ required: true }) name: string;
  @Prop({ default: 0 }) order: number;
}
export type CategoryDocument = HydratedDocument<Category>;
export const CategorySchema = SchemaFactory.createForClass(Category);

@Schema({ timestamps: true })
export class Item {
  @Prop({ required: true, index: true }) restaurantId: string;
  @Prop({ type: String }) categoryId?: string;
  @Prop({ required: true }) name: string;
  @Prop({ default: '' }) description: string;
  @Prop({ required: true, min: 0 }) price: number;
  @Prop({ default: '🍴' }) emoji: string;
  @Prop({ default: '' }) imageUrl: string;
  @Prop({ default: 50, min: 0 }) stock: number;
  @Prop({ default: true }) isAvailable: boolean;
  @Prop({ default: 5 }) prepMinutes: number;
  @Prop({ type: [String], default: [] }) tags: string[];
}
export type ItemDocument = HydratedDocument<Item>;
export const ItemSchema = SchemaFactory.createForClass(Item);
