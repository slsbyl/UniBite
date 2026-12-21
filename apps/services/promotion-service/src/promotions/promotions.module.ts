import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PromotionsController } from './promotions.controller';
import { PromotionsService } from './promotions.service';
import { DeliverySchema, Promotion, PromotionSchema, SubscriptionSchema, WebhookDelivery, WebhookSubscription } from './schemas/promotion.schema';
import { RolesGuard } from '../common/roles.guard';

@Module({
  imports: [MongooseModule.forFeature([
    { name: Promotion.name, schema: PromotionSchema },
    { name: WebhookSubscription.name, schema: SubscriptionSchema },
    { name: WebhookDelivery.name, schema: DeliverySchema },
  ])],
  controllers: [PromotionsController],
  providers: [PromotionsService, RolesGuard],
})
export class PromotionsModule {}
