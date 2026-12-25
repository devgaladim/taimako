import { Module } from '@nestjs/common';
import { CampaignsModule } from '../campaigns/campaigns.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsController } from './payments.controller';
import { PaymentsWebhookService } from './webhooks.service';
import { NitaProvider } from './providers/nita.provider';
import { AirtelProvider } from './providers/airtel.provider';
import { AlizzaProvider, BukataProvider, MoovProvider, ZamaniProvider } from './providers/generic-ussd.provider';
import { ProvidersRegistry } from './providers/providers.registry';

@Module({
  imports: [CampaignsModule, NotificationsModule],
  controllers: [PaymentsController],
  providers: [
    // Un provider par opérateur
    NitaProvider, AirtelProvider, MoovProvider, ZamaniProvider, BukataProvider, AlizzaProvider,
    // Registre + service webhooks
    ProvidersRegistry,
    PaymentsWebhookService,
  ],
  exports: [ProvidersRegistry],
})
export class PaymentsModule {}
