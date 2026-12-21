import { Body, Controller, Get, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDto, LoginDto, RegisterDto } from './dto/auth.dto';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { ResponseInterceptor } from '../common/response.interceptor';

@Controller('auth')
@UseInterceptors(ResponseInterceptor)
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('register') register(@Body() dto: RegisterDto) { return this.auth.register(dto); }
  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }

  @UseGuards(JwtAuthGuard)
  @Get('me') me(@Req() req) { return this.auth.me(req.user.id); }

  /** Admin creates restaurant-owner / admin accounts */
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Post('users') createUser(@Body() dto: CreateUserDto) { return this.auth.create(dto); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('admin')
  @Get('users') list() { return this.auth.list(); }
}
