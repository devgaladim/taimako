import { Module } from '@nestjs/common';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { DonationsController } from './donations.controller';
import { DonationsService } from './donations.service';

@Module({
  imports: [CampaignsModule, PaymentsModule, NotificationsModule],
  controllers: [DonationsController],
  providers: [DonationsService],
})
export class DonationsModule {}
