import { ConflictException, Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { User, UserDocument } from './schemas/user.schema';
import { CreateUserDto, LoginDto, RegisterDto } from './dto/auth.dto';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  constructor(@InjectModel(User.name) private users: Model<UserDocument>) {}

  /** Seeds the first admin account so the platform can be bootstrapped. */
  async onModuleInit() {
    const email = (process.env.ADMIN_EMAIL || 'admin@unibite.edu').toLowerCase();
    if (!(await this.users.exists({ email }))) {
      await this.users.create({
        name: 'UniBite Admin', email, role: 'admin',
        passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@123', 10),
      });
      this.logger.log(`Seeded admin ${email}`);
    }
  }

  private sign(u: UserDocument) {
    return jwt.sign(
      { sub: u.id, role: u.role, email: u.email, name: u.name, restaurantId: u.restaurantId },
      process.env.JWT_SECRET || 'dev-secret',
      { expiresIn: '7d' },
    );
  }
  private publicUser(u: UserDocument) {
    return { id: u.id, name: u.name, email: u.email, role: u.role, restaurantId: u.restaurantId, studentId: u.studentId };
  }

  async register(dto: RegisterDto) {
    return this.create({ ...dto, role: 'student' } as CreateUserDto, true);
  }

  async create(dto: CreateUserDto, withToken = false) {
    if (await this.users.exists({ email: dto.email.toLowerCase() })) throw new ConflictException('Email already registered');
    const u = await this.users.create({
      name: dto.name, email: dto.email, role: dto.role, restaurantId: dto.restaurantId, studentId: dto.studentId,
      passwordHash: await bcrypt.hash(dto.password, 10),
    });
    return withToken ? { token: this.sign(u), user: this.publicUser(u) } : this.publicUser(u);
  }

  async login(dto: LoginDto) {
    const u = await this.users.findOne({ email: dto.email.toLowerCase() });
    if (!u || !(await bcrypt.compare(dto.password, u.passwordHash))) throw new UnauthorizedException('Wrong email or password');
    return { token: this.sign(u), user: this.publicUser(u) };
  }

  async me(id: string) {
    const u = await this.users.findById(id);
    if (!u) throw new UnauthorizedException();
    return this.publicUser(u);
  }

  async list() {
    return (await this.users.find().sort({ createdAt: -1 }).limit(200)).map((u) => this.publicUser(u));
  }
}
