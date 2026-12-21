import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString() @MinLength(2) name: string;
  @IsEmail() email: string;
  @IsString() @MinLength(6) password: string;
  @IsOptional() @IsString() studentId?: string;
}
export class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
}
export class CreateUserDto extends RegisterDto {
  @IsIn(['student', 'restaurant', 'admin']) role: string;
  @IsOptional() @IsString() restaurantId?: string;
}
