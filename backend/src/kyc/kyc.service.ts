import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { KYCStatus, PayoutStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { SubmitKycDto } from './dto/kyc.dto';

/** Seuil au-delà duquel les retraits cumulés exigent un KYC approuvé. */
export const KYC_THRESHOLD_XOF = 500_000;

@Injectable()
export class KycService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** État courant : 'not_submitted' | 'pending' | 'approved' | 'rejected'. */
  async getStatus(userId: string) {
    const kyc = await this.prisma.kYCDocument.findUnique({ where: { userId } });
    return kyc?.status ?? 'not_submitted';
  }

  /** Somme des retraits confirmés ou en cours pour ce user (tous fonds bloqués). */
  async cumulativePayouts(userId: string): Promise<number> {
    const agg = await this.prisma.payout.aggregate({
      where: {
        requestedById: userId,
        status: { in: [PayoutStatus.pending, PayoutStatus.processing, PayoutStatus.success] },
      },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  }

  /**
   * Vérifie qu'un retrait est autorisé sous la politique KYC.
   * Appelé depuis PayoutsService.request() — throw si bloqué.
   */
  async assertPayoutAllowed(userId: string, amount: number): Promise<void> {
    const status = await this.getStatus(userId);
    if (status === 'approved') return;

    const cumulative = await this.cumulativePayouts(userId);
    const future = cumulative + amount;
    if (future <= KYC_THRESHOLD_XOF) return;

    if (status === 'pending') {
      throw new BadRequestException(
        `Ce retrait porterait votre total à ${future} FCFA. ` +
          `Votre KYC est en cours d'examen — merci de patienter.`,
      );
    }
    if (status === 'rejected') {
      throw new BadRequestException(
        `Votre dossier a été refusé. Corrigez-le depuis votre espace pour continuer à retirer.`,
      );
    }
    throw new BadRequestException(
      `Ce retrait porterait votre total à ${future} FCFA, au-delà du plafond de ${KYC_THRESHOLD_XOF} FCFA sans KYC. ` +
        `Complétez votre vérification d'identité.`,
    );
  }

  async submit(
    userId: string,
    dto: SubmitKycDto,
    files: { idFront?: Express.Multer.File[]; idBack?: Express.Multer.File[]; selfie?: Express.Multer.File[] },
  ) {
    const idFront = files.idFront?.[0];
    const selfie = files.selfie?.[0];
    if (!idFront || !selfie) {
      throw new BadRequestException('Photo recto de la pièce et selfie sont obligatoires.');
    }

    // Un dossier "pending" ne peut pas être resoumis tant qu'il n'a pas été examiné
    const existing = await this.prisma.kYCDocument.findUnique({ where: { userId } });
    if (existing?.status === KYCStatus.pending) {
      throw new BadRequestException('Un dossier est déjà en cours d\'examen.');
    }

    const [idFrontUrl, idBackUrl, selfieUrl] = await Promise.all([
      this.storage.upload('kyc', idFront),
      files.idBack?.[0] ? this.storage.upload('kyc', files.idBack[0]) : Promise.resolve(null),
      this.storage.upload('kyc', selfie),
    ]);

    return this.prisma.kYCDocument.upsert({
      where: { userId },
      update: {
        idType: dto.idType,
        idNumber: dto.idNumber,
        idFrontUrl,
        idBackUrl,
        selfieUrl,
        status: KYCStatus.pending,
        reviewerNotes: '',
        submittedAt: new Date(),
        reviewedAt: null,
      },
      create: {
        userId,
        idType: dto.idType,
        idNumber: dto.idNumber,
        idFrontUrl,
        idBackUrl,
        selfieUrl,
      },
    });
  }

  async mine(userId: string) {
    return this.prisma.kYCDocument.findUnique({ where: { userId } });
  }
}
