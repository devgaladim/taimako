import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CampaignStatus, Donation, DonationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CampaignsService } from '../campaigns/campaigns.service';
import { ProvidersRegistry } from '../payments/providers/providers.registry';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateDonationDto } from './dto/donation.dto';
import { computeTip, DEFAULT_TIP_PERCENT } from './tip';

@Injectable()
export class DonationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly campaigns: CampaignsService,
    private readonly registry: ProvidersRegistry,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateDonationDto, donorUserId?: string) {
    // Provider valide ?
    if (!this.registry.has(dto.providerCode)) {
      throw new BadRequestException(`Moyen de paiement inconnu : ${dto.providerCode}`);
    }

    // Cagnotte active ?
    const campaign = await this.prisma.campaign.findUnique({
      where: { shortId: dto.campaignShortId },
    });
    if (!campaign) throw new NotFoundException('Cagnotte introuvable.');
    if (campaign.status !== CampaignStatus.active) {
      throw new BadRequestException('Cette cagnotte n\'accepte plus de dons.');
    }

    // Calculé par le serveur : le client n'envoie que le pourcentage
    const tipAmount = computeTip(dto.amount, dto.tipPercent ?? DEFAULT_TIP_PERCENT);

    // Création du don en "pending"
    const donation = await this.prisma.donation.create({
      data: {
        campaignId: campaign.id,
        donorId: donorUserId ?? null,
        donorName: dto.donorName,
        donorPhone: dto.donorPhone,
        isAnonymous: dto.isAnonymous ?? false,
        message: dto.message,
        amount: dto.amount,
        tipAmount,
        providerCode: dto.providerCode,
        status: DonationStatus.pending,
      },
      include: { campaign: true },
    });

    // Appel de l'opérateur
    const provider = this.registry.get(dto.providerCode);
    const result = await provider.initiate(donation);

    // Statut initial
    const nextStatus = result.status === 'failed'    ? DonationStatus.failed
                     : result.status === 'success'   ? DonationStatus.success
                     : result.status === 'processing' ? DonationStatus.processing
                     : DonationStatus.pending;

    await this.prisma.donation.update({
      where: { id: donation.id },
      data: { status: nextStatus, providerRef: result.reference },
    });

    // Si succès immédiat (rare mais possible avec certains providers), on notifie
    if (nextStatus === DonationStatus.success) {
      await this.campaigns.recomputeTotals(campaign.id);
      await this.notifications.notifyDonationSuccess(donation.id);
    }

    return {
      donation: {
        id: donation.id,
        amount: Number(donation.amount),
        tipAmount: Number(donation.tipAmount),
        totalCharged: Number(donation.amount) + Number(donation.tipAmount),
        status: nextStatus,
      },
      payment: {
        status: nextStatus,
        reference: result.reference,
        instructions: result.instructions,
      },
    };
  }

  /** Liste publique des dons réussis d'une cagnotte (respecte l'anonymat). */
  async publicList(shortId: string) {
    const campaign = await this.prisma.campaign.findUnique({ where: { shortId } });
    if (!campaign) throw new NotFoundException('Cagnotte introuvable');
    const donations = await this.prisma.donation.findMany({
      where: { campaignId: campaign.id, status: DonationStatus.success },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return donations.map((d) => ({
      id: d.id,
      amount: Number(d.amount),
      displayName: d.isAnonymous ? 'Anonyme' : (d.donorName || 'Donateur'),
      message: d.message,
      providerCode: d.providerCode,
      createdAt: d.createdAt,
    }));
  }
}
