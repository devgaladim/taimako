import {
  ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CampaignStatus, DonationStatus, PayoutStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreateCampaignDto, CreateUpdateDto } from './dto/campaign.dto';
import { generateShortId, progressPercent } from './campaign.utils';

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  private serialize(c: any) {
    const base = this.config.get<string>('publicBaseUrl');
    return {
      ...c,
      collectedAmount: Number(c.collectedAmount),
      goalAmount: Number(c.goalAmount),
      progressPercent: progressPercent(Number(c.collectedAmount), Number(c.goalAmount)),
      publicUrl: `${this.config.get<string>('webBaseUrl')}/c/${c.shortId}`,
      qrUrl: `${base}/api/v1/campaigns/${c.shortId}/qr.png`,
    };
  }

  private serializePublic(c: any) {
    const { beneficiaryPhone, ownerId, ...pub } = this.serialize(c);
    return pub;
  }

  // --------- Lecture ---------

  async listActive(params: { page: number; pageSize: number }) {
    const { page, pageSize } = params;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.campaign.findMany({
        where: { status: CampaignStatus.active },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { category: true, owner: { select: { fullName: true } } },
      }),
      this.prisma.campaign.count({ where: { status: CampaignStatus.active } }),
    ]);
    return { items: items.map((c) => this.serializePublic(c)), total, page, pageSize };
  }

  async listMine(userId: string) {
    const items = await this.prisma.campaign.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
      include: { category: true },
    });
    return items.map((c) => this.serialize(c));
  }

  async getByShortId(shortId: string) {
    const c = await this.prisma.campaign.findUnique({
      where: { shortId },
      include: { category: true, owner: { select: { fullName: true } } },
    });
    if (!c) throw new NotFoundException('Cagnotte introuvable');
    return this.serializePublic(c);
  }

  /**
   * Solde retirable = collecté − (retraits déjà réservés ou effectués).
   * On bloque le solde dès qu'un retrait est demandé (statut pending/processing/success)
   * pour éviter la double-dépense en cas de clics multiples ou requêtes concurrentes.
   */
  async availableBalance(campaignId: number): Promise<number> {
    const [c, agg] = await Promise.all([
      this.prisma.campaign.findUnique({ where: { id: campaignId }, select: { collectedAmount: true } }),
      this.prisma.payout.aggregate({
        where: {
          campaignId,
          status: { in: [PayoutStatus.pending, PayoutStatus.processing, PayoutStatus.success] },
        },
        _sum: { amount: true, feeAmount: true },
      }),
    ]);
    if (!c) return 0;
    const withdrawn = Number(agg._sum?.amount ?? 0) + Number(agg._sum?.feeAmount ?? 0);
    return Math.max(0, Number(c.collectedAmount) - withdrawn);
  }

  // --------- Écriture ---------

  async create(userId: string, dto: CreateCampaignDto, cover?: Express.Multer.File) {
    const coverUrl = cover ? await this.storage.upload('campaigns/covers', cover) : null;
    // Boucle "au cas où" pour la collision de shortId (probabilité ~0 mais on protège)
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const c = await this.prisma.campaign.create({
          data: { ...dto, ownerId: userId, coverUrl, shortId: generateShortId() },
          include: { category: true },
        });
        return this.serialize(c);
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
        throw e;
      }
    }
    throw new Error('Impossible de générer un identifiant court unique.');
  }

  async assertOwner(shortId: string, userId: string) {
    const c = await this.prisma.campaign.findUnique({ where: { shortId } });
    if (!c) throw new NotFoundException('Cagnotte introuvable');
    if (c.ownerId !== userId) throw new ForbiddenException('Vous n\'êtes pas propriétaire de cette cagnotte.');
    return c;
  }

  /**
   * Recalcule les totaux agrégés (montant collecté, nombre de donateurs).
   * Appelé après chaque don confirmé.
   */
  async recomputeTotals(campaignId: number) {
    const agg = await this.prisma.donation.aggregate({
      where: { campaignId, status: DonationStatus.success },
      _sum: { amount: true },
      _count: { _all: true },
    });
    await this.prisma.campaign.update({
      where: { id: campaignId },
      data: {
        collectedAmount: agg._sum?.amount ?? 0,
        donorsCount: agg._count._all,
      },
    });
  }

  // --------- Actualités (updates) ---------

  async listUpdates(shortId: string, limit = 20) {
    const c = await this.prisma.campaign.findUnique({ where: { shortId } });
    if (!c) throw new NotFoundException('Cagnotte introuvable');
    return this.prisma.campaignUpdate.findMany({
      where: { campaignId: c.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { author: { select: { fullName: true } } },
    });
  }

  async postUpdate(userId: string, shortId: string, dto: CreateUpdateDto, image?: Express.Multer.File) {
    const c = await this.assertOwner(shortId, userId);
    const imageUrl = image ? await this.storage.upload('campaigns/updates', image) : null;
    return this.prisma.campaignUpdate.create({
      data: { campaignId: c.id, authorId: userId, ...dto, imageUrl },
    });
  }
}
