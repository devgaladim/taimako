import {
  Body, Controller, DefaultValuePipe, Get, HttpCode, Param, ParseIntPipe, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PayoutStatus } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequestPayoutDto } from './dto/payout.dto';
import { PayoutsService } from './payouts.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProvidersRegistry } from '../payments/providers/providers.registry';
import { NotificationsService } from '../notifications/notifications.service';

@Controller('payouts')
export class PayoutsController {
  constructor(
    private readonly payouts: PayoutsService,
    private readonly prisma: PrismaService,
    private readonly registry: ProvidersRegistry,
    private readonly notifications: NotificationsService,
  ) {}

  /** Calcul dynamique des frais — utilisé par le mobile pour afficher le total live. */
  @Get('quote')
  @UseGuards(JwtAuthGuard)
  quote(@Query('amount', new DefaultValuePipe(0), ParseIntPipe) amount: number) {
    return this.payouts.quote(amount);
  }

  @Get('campaign/:shortId')
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: any, @Param('shortId') shortId: string) {
    return this.payouts.listForCampaign(user.id, shortId);
  }

  @Post('campaign/:shortId')
  @UseGuards(JwtAuthGuard)
  request(
    @CurrentUser() user: any,
    @Param('shortId') shortId: string,
    @Body() dto: RequestPayoutDto,
  ) {
    return this.payouts.request(user.id, shortId, dto);
  }

  /**
   * Webhook opérateur pour confirmer un retrait.
   * URL à donner aux opérateurs :
   *   https://taimako-api.onrender.com/api/v1/payouts/webhook/nita
   */
  @Post('webhook/:code')
  @HttpCode(200)
  async webhook(@Param('code') code: string, @Req() req: Request) {
    if (!this.registry.has(code)) return { ok: false };
    const provider = this.registry.get(code);
    const payload = provider.verifyWebhook(req);
    if (!payload?.payoutId) return { ok: false };

    const payout = await this.prisma.payout.findUnique({ where: { id: payload.payoutId } });
    if (!payout) return { ok: false };

    // Idempotence
    if (payout.status === PayoutStatus.success || payout.status === PayoutStatus.cancelled) {
      return { ok: true };
    }

    const nextStatus = payload.status === 'success' ? PayoutStatus.success : PayoutStatus.failed;
    const updated = await this.prisma.payout.update({
      where: { id: payout.id },
      data: {
        status: nextStatus,
        failureReason: payload.failureReason,
        completedAt: nextStatus === PayoutStatus.success ? new Date() : null,
      },
    });
    if (nextStatus === PayoutStatus.success) await this.notifications.notifyPayoutSent(updated.id);
    else await this.notifications.notifyPayoutFailed(updated.id);
    return { ok: true };
  }
}
