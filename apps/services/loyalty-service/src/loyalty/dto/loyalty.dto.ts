import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class InternalRedeemDto {
  @IsString() userId: string;
  @IsInt() @Min(100) points: number;
  @IsBoolean() commit: boolean;
  @IsOptional() @IsString() orderId?: string;
}
