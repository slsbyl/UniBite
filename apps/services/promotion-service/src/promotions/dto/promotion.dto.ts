import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsMongoId, IsNumber, IsOptional, IsString, IsUrl, Min, MinLength } from 'class-validator';

export class CreatePromotionDto {
  @IsString() @MinLength(3) title: string;
  @IsOptional() @IsString() description?: string;
  @IsIn(['percent', 'fixed']) type: string;
  @IsNumber() @Min(1) value: number;
  @IsOptional() @IsString() @MinLength(3) code?: string;
  @IsOptional() @IsMongoId() restaurantId?: string;
  @IsDateString() startsAt: string;
  @IsDateString() endsAt: string;
  @IsOptional() @IsInt() @Min(0) usageLimit?: number;
}
export class ApplyDto {
  @IsString() code: string;
  @IsNumber() @Min(0) subtotal: number;
  @IsOptional() @IsString() restaurantId?: string;
}
export class InternalApplyDto extends ApplyDto { @IsBoolean() commit: boolean; }
export class CreateSubscriptionDto {
  @IsUrl({ require_tld: false }) url: string;
  @IsOptional() @IsString() @MinLength(8) secret?: string;
  @IsOptional() @IsArray() events?: string[];
}
