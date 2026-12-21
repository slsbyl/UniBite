import { IsBoolean, IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreateRestaurantDto {
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() building?: string;
  @IsOptional() @IsString() emoji?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100) capacityPerSlot?: number;
  @IsOptional() @IsInt() @Min(1) @Max(120) avgPrepMinutes?: number;
}
export class UpdateRestaurantDto extends PartialType(CreateRestaurantDto) {}
export class SetOpenDto { @IsBoolean() isOpen: boolean; }
export class SetLoadDto { @IsInt() @Min(0) activeOrders: number; }
