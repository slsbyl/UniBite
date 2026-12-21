import { IsInt, IsMongoId, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class GenerateSlotsDto {
  @IsMongoId() restaurantId: string;
  @Matches(DATE) date: string;
  @Matches(TIME) from: string;
  @Matches(TIME) to: string;
  @IsInt() @Min(5) @Max(60) stepMinutes: number;
  @IsInt() @Min(1) @Max(100) capacity: number;
}
export class HoldDto { @IsMongoId() slotId: string; }
export class ReserveDto {
  @IsMongoId() slotId: string;
  @IsMongoId() restaurantId: string;
  @IsString() userId: string;
  @IsOptional() @IsString() orderId?: string;
}
export class ConfirmDto {
  @IsMongoId() reservationId: string;
  @IsString() orderId: string;
}
export class ReleaseDto {
  @IsOptional() @IsString() orderId?: string;
  @IsOptional() @IsMongoId() reservationId?: string;
}
