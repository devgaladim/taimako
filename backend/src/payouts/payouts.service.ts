import {
  BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { Payout, PayoutStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { KycService } from '../kyc/kyc.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProvidersRegistry } from '../payments/providers/providers.registry';
import { RequestPayoutDto } from './dto/payout.dto';

/** Politique plateforme sur les retraits. */
export const MIN_PAYOUT_AMOUNT = 500;
export const PAYOUT_FEE_RATE = 0;      // 0 % — pas de frais plateforme sur les retraits
export const PAYOUT_FEE_MIN = 0;

export function computePayoutFee(amount: number): number {
  if (PAYOUT_FEE_RATE === 0) return 0;
  return Math.max(PAYOUT_FEE_MIN, Math.round(amount * PAYOUT_FEE_RATE));
}

@Injectable()
export class PayoutsService {
  private readonly logger = new Logger(PayoutsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly campaigns: CampaignsService,
    private readonly kyc: KycService,
    private readonly registry: ProvidersRegistry,
    private readonly notifications: NotificationsService,
  ) {}

  quote(amount: number) {
    if (amount <= 0) return { amount, fee: 0, totalDebited: 0 };
    const fee = computePayoutFee(amount);
    return { amount, fee, totalDebited: amount + fee };
  }

  async listForCampaign(userId: string, shortId: string) {
    await this.campaigns.assertOwner(shortId, userId);
    const campaign = await this.prisma.campaign.findUnique({ where: { shortId } });
    return this.prisma.payout.findMany({
      where: { campaignId: campaign!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  /**
   * Crée un Payout + demande le versement au provider.
   *
   * Verrouille la campagne pendant la vérification du solde pour bloquer
   * les demandes concurrentes (deux clics rapides = un seul retrait).
   */
  async request(userId: string, shortId: string, dto: RequestPayoutDto): Promise<Payout> {
    if (!this.registry.has(dto.providerCode)) {
      throw new BadRequestException('Moyen de retrait inconnu.');
    }
    if (dto.amount < MIN_PAYOUT_AMOUNT) {
      throw new BadRequestException(`Retrait minimum : ${MIN_PAYOUT_AMOUNT} FCFA.`);
    }

    // Vérification KYC (throw si bloqué)
    await this.kyc.assertPayoutAllowed(userId, dto.amount);

    const campaign = await this.campaigns.assertOwner(shortId, userId);
    const fee = computePayoutFee(dto.amount);

    // Transaction : on relit le solde disponible et on crée le payout d'un seul coup
    const payout = await this.prisma.$transaction(async (tx) => {
      const [c, agg] = await Promise.all([
        tx.campaign.findUnique({ where: { id: campaign.id }, select: { collectedAmount: true } }),
        tx.payout.aggregate({
          where: {
            campaignId: campaign.id,
            status: { in: [PayoutStatus.pending, PayoutStatus.processing, PayoutStatus.success] },
          },
          _sum: { amount: true, feeAmount: true },
        }),
      ]);
      const withdrawn = Number(agg._sum.amount ?? 0) + Number(agg._sum.feeAmount ?? 0);
      const available = Number(c!.collectedAmount) - withdrawn;

      if (dto.amount + fee > available) {
        throw new BadRequestException(
          `Solde insuffisant. Disponible : ${available} FCFA, demandé : ${dto.amount + fee} FCFA (dont ${fee} de frais).`,
        );
      }

      return tx.payout.create({
        data: {
          campaignId: campaign.id,
          requestedById: userId,
          amount: dto.amount,
          feeAmount: fee,
          providerCode: dto.providerCode,
          destinationPhone: dto.destinationPhone,
          destinationName: dto.destinationName,
          status: PayoutStatus.pending,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    // Appel provider en dehors de la transaction (I/O externe)
    const provider = this.registry.get(dto.providerCode);
    const result = await provider.payout(payout);

    const nextStatus = result.status === 'success' ? PayoutStatus.success
                     : result.status === 'failed'  ? PayoutStatus.failed
                     : PayoutStatus.processing;

    const updated = await this.prisma.payout.update({
      where: { id: payout.id },
      data: {
        status: nextStatus,
        providerReference: result.reference,
        failureReason: result.failureReason,
        completedAt: nextStatus === PayoutStatus.success ? new Date() : null,
      },
    });

    if (nextStatus === PayoutStatus.success) await this.notifications.notifyPayoutSent(updated.id);
    if (nextStatus === PayoutStatus.failed) await this.notifications.notifyPayoutFailed(updated.id);

    return updated;
  }
}
