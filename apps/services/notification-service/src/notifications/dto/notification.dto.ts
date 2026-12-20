import { IsIn, IsOptional, IsString } from 'class-validator';

export class CreateNotificationDto {
  @IsString() userId: string;
  @IsIn(['order_status', 'promo', 'points', 'system']) type: string;
  @IsString() title: string;
  @IsOptional() @IsString() body?: string;
  @IsOptional() @IsString() orderId?: string;
}
