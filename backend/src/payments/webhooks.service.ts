import { Injectable, Logger } from '@nestjs/common';
import { Request } from 'express';
import { DonationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProvidersRegistry } from './providers/providers.registry';
import { CampaignsService } from '../campaigns/campaigns.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PaymentsWebhookService {
  private readonly logger = new Logger(PaymentsWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ProvidersRegistry,
    private readonly campaigns: CampaignsService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Traitement d'un webhook paiement entrant.
   * - Vérifie la signature via le provider
   * - Retrouve le don
   * - Applique l'idempotence (les webhooks sont souvent rejoués)
   * - Recalcule les totaux + notifie
   */
  async handle(code: string, req: Request): Promise<boolean> {
    if (!this.registry.has(code)) return false;
    const provider = this.registry.get(code);

    const payload = provider.verifyWebhook(req);
    if (!payload || !payload.donationId) {
      this.logger.warn(`Webhook ${code} rejeté (signature ou payload invalide)`);
      return false;
    }

    const donation = await this.prisma.donation.findUnique({
      where: { id: payload.donationId },
      include: { campaign: true },
    });
    if (!donation) return false;

    // Idempotence : un don déjà finalisé ne change pas
    if (donation.status === DonationStatus.success || donation.status === DonationStatus.refunded) {
      return true;
    }

    const nextStatus = payload.status === 'success' ? DonationStatus.success : DonationStatus.failed;
    await this.prisma.donation.update({
      where: { id: donation.id },
      data: { status: nextStatus, providerRef: payload.reference ?? donation.providerRef },
    });

    if (nextStatus === DonationStatus.success) {
      await this.campaigns.recomputeTotals(donation.campaignId);
      await this.notifications.notifyDonationSuccess(donation.id);
    }
    return true;
  }
}
