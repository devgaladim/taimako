import { Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { ProvidersRegistry } from './providers/providers.registry';
import { PaymentsWebhookService } from './webhooks.service';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly registry: ProvidersRegistry,
    private readonly webhooks: PaymentsWebhookService,
  ) {}

  /** Liste des moyens de paiement à afficher dans le modal de don (web + mobile). */
  @Get('providers')
  providers() {
    return this.registry.list();
  }

  /**
   * Endpoint webhook appelé par les opérateurs après un paiement.
   * URL à donner à chaque opérateur :
   *   https://taimako-api.onrender.com/api/v1/payments/webhook/nita
   *   https://taimako-api.onrender.com/api/v1/payments/webhook/airtel
   */
  @SkipThrottle()
  @Post('webhook/:code')
  @HttpCode(200)
  async webhook(@Param('code') code: string, @Req() req: Request) {
    const ok = await this.webhooks.handle(code, req);
    return { ok };
  }
}
