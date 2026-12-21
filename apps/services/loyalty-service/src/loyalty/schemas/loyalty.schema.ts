import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Account {
  @Prop({ required: true, unique: true }) userId: string;
  @Prop({ default: 0 }) points: number;
  @Prop({ default: 0 }) lifetimePoints: number;
  @Prop({ type: String, enum: ['bronze', 'silver', 'gold'], default: 'bronze' }) tier: string;
}
export type AccountDocument = HydratedDocument<Account>;
export const AccountSchema = SchemaFactory.createForClass(Account);

@Schema({ timestamps: true })
export class PointTransaction {
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ type: String, enum: ['earn', 'redeem', 'penalty'], required: true }) type: string;
  @Prop({ required: true }) points: number;
  @Prop() orderId?: string;
  /** unique per webhook event -> the same event can never award points twice (idempotency) */
  @Prop({ type: String, unique: true, sparse: true }) eventId?: string;
  @Prop() note?: string;
}
export type TransactionDocument = HydratedDocument<PointTransaction>;
export const TransactionSchema = SchemaFactory.createForClass(PointTransaction);

@Schema({ timestamps: true })
export class WebhookLog {
  @Prop() eventId: string;
  @Prop() eventType: string;
  @Prop() source: string;
  @Prop() signatureValid: boolean;
  @Prop({ type: Object }) payload: any;
  @Prop() result: string;
}
export type WebhookLogDocument = HydratedDocument<WebhookLog>;
export const WebhookLogSchema = SchemaFactory.createForClass(WebhookLog);
