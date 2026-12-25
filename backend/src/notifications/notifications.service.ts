import { Injectable } from '@nestjs/common';
import { KYCStatus, SmsKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from './sms.service';

/**
 * Façade métier des notifications.
 * Les services (payments, payouts, kyc) appellent ces helpers, jamais le SmsService
 * directement — pour garder les templates de message au même endroit.
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
  ) {}

  async notifyDonationSuccess(donationId: string): Promise<void> {
    const donation = await this.prisma.donation.findUnique({
      where: { id: donationId },
      include: { campaign: { include: { owner: true } } },
    });
    if (!donation) return;

    // SMS bénéficiaire
    const to = donation.campaign.beneficiaryPhone || donation.campaign.owner.phone;
    if (to) {
      const displayName = donation.isAnonymous ? 'Anonyme' : (donation.donorName || 'Donateur');
      await this.sms.enqueue({
        kind: SmsKind.donation_received,
        to,
        body:
          `Taimako: don de ${Number(donation.amount)} FCFA de ${displayName} ` +
          `pour '${donation.campaign.title.slice(0, 40)}'. ` +
          `Total: ${Number(donation.campaign.collectedAmount)} FCFA.`,
        dedupeKey: `donation_received:${donation.id}`,
      });
    }

    // Remerciement au donateur
    if (donation.donorPhone) {
      await this.sms.enqueue({
        kind: SmsKind.donation_thanks,
        to: donation.donorPhone,
        body:
          `Merci pour votre don de ${Number(donation.amount)} FCFA à ` +
          `'${donation.campaign.title.slice(0, 40)}' via Taimako. ` +
          `Ref: ${donation.id.slice(0, 8)}`,
        dedupeKey: `donation_thanks:${donation.id}`,
      });
    }
  }

  async notifyPayoutSent(payoutId: string): Promise<void> {
    const p = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!p) return;
    await this.sms.enqueue({
      kind: SmsKind.payout_sent,
      to: p.destinationPhone,
      body: `Taimako: retrait de ${Number(p.amount)} FCFA envoye au ${p.destinationPhone}. Ref: ${p.id.slice(0, 8)}`,
      dedupeKey: `payout_sent:${p.id}`,
    });
  }

  async notifyPayoutFailed(payoutId: string): Promise<void> {
    const p = await this.prisma.payout.findUnique({
      where: { id: payoutId },
      include: { requestedBy: true },
    });
    if (!p) return;
    await this.sms.enqueue({
      kind: SmsKind.payout_failed,
      to: p.requestedBy.phone,
      body:
        `Taimako: votre retrait de ${Number(p.amount)} FCFA a echoue. ` +
        `Motif: ${(p.failureReason || 'inconnu').slice(0, 80)}. ` +
        `Reessayez depuis votre espace.`,
      dedupeKey: `payout_failed:${p.id}`,
    });
  }

  async notifyKycResult(kycId: string): Promise<void> {
    const k = await this.prisma.kYCDocument.findUnique({
      where: { id: kycId },
      include: { user: true },
    });
    if (!k) return;
    const isApproved = k.status === KYCStatus.approved;
    await this.sms.enqueue({
      kind: isApproved ? SmsKind.kyc_approved : SmsKind.kyc_rejected,
      to: k.user.phone,
      body: isApproved
        ? `Taimako: votre identite a ete verifiee. Vous pouvez retirer sans plafond.`
        : `Taimako: votre dossier d'identite a ete refuse. Motif: ${(k.reviewerNotes || 'non precise').slice(0, 100)}`,
      dedupeKey: `kyc:${k.id}:${k.status}`,
    });
  }
}
