import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsMongoId, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';

export class AddItemDto {
  @IsMongoId() itemId: string;
  @IsInt() @Min(1) @Max(20) qty: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() replace?: boolean; // clear the cart if it holds another restaurant's items
}
export class UpdateQtyDto { @IsInt() @Min(0) @Max(20) qty: number; }
export class CreateGroupDto { @IsMongoId() restaurantId: string; }
export class GroupLineDto {
  @IsMongoId() itemId: string;
  @IsInt() @Min(1) @Max(20) qty: number;
}
export class SetGroupItemsDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => GroupLineDto) items: GroupLineDto[];
}
