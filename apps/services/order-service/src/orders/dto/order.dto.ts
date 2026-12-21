import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsMongoId, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { ORDER_STATUSES } from '../schemas/order.schema';

export class OrderItemDto {
  @IsMongoId() itemId: string;
  @IsInt() @Min(1) @Max(20) qty: number;
}
export class CreateOrderDto {
  @IsMongoId() restaurantId: string;
  @IsMongoId() slotId: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => OrderItemDto) items?: OrderItemDto[];
  @IsOptional() @IsString() groupCode?: string;
  @IsOptional() @IsString() promoCode?: string;
  @IsOptional() @IsInt() @Min(0) redeemPoints?: number;
  @IsOptional() @IsIn(['cash_on_pickup', 'wallet']) paymentMethod?: string;
}
export class UpdateStatusDto { @IsIn([...ORDER_STATUSES]) status: string; }
export class VerifyQrDto { @IsString() qrToken: string; }
export class GroupUpdateDto { @IsString() code: string; group: any; }
