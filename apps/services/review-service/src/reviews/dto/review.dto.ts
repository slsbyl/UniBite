import { Type } from 'class-transformer';
import { IsArray, IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class ItemRatingDto {
  @IsString() itemId: string;
  @IsString() name: string;
  @IsInt() @Min(1) @Max(5) rating: number;
}
export class CreateReviewDto {
  @IsMongoId() orderId: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @MaxLength(500) comment?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ItemRatingDto) itemRatings?: ItemRatingDto[];
}
export class ReplyDto { @IsString() @MaxLength(300) reply: string; }
