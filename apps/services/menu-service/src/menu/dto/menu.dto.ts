import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsMongoId, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreateCategoryDto {
  @IsMongoId() restaurantId: string;
  @IsString() name: string;
  @IsOptional() @IsInt() order?: number;
}
export class CreateItemDto {
  @IsMongoId() restaurantId: string;
  @IsOptional() @IsMongoId() categoryId?: string;
  @IsString() name: string;
  @IsOptional() @IsString() description?: string;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsString() emoji?: string;
  @IsOptional() @IsInt() @Min(0) stock?: number;
  @IsOptional() @IsInt() @Min(1) @Max(120) prepMinutes?: number;
  @IsOptional() @IsArray() tags?: string[];
}
export class UpdateItemDto extends PartialType(CreateItemDto) {}
export class SetStockDto { @IsInt() @Min(0) stock: number; }
export class LineDto {
  @IsMongoId() itemId: string;
  @IsInt() @Min(1) @Max(50) qty: number;
}
export class LinesDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => LineDto) items: LineDto[];
}
export class CrowdDto {
  @IsMongoId() restaurantId: string;
  @IsString() crowdLevel: string;
  @IsInt() activeOrders: number;
  @IsOptional() @IsInt() etaMinutes?: number;
}
