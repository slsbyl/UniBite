import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LoyaltyController } from './loyalty.controller';
import { LoyaltyService } from './loyalty.service';
import { Account, AccountSchema, PointTransaction, TransactionSchema, WebhookLog, WebhookLogSchema } from './schemas/loyalty.schema';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [MongooseModule.forFeature([
    { name: Account.name, schema: AccountSchema },
    { name: PointTransaction.name, schema: TransactionSchema },
    { name: WebhookLog.name, schema: WebhookLogSchema },
  ])],
  controllers: [LoyaltyController],
  providers: [LoyaltyService, RolesGuard],
})
export class LoyaltyModule {}
