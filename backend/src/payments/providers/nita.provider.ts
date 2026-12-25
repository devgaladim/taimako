import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { Donation, Payout } from '@prisma/client';
import { PaymentProvider, PaymentResult, PayoutInitResult, WebhookPayload } from './provider.interface';

/**
 * Nita — agrégateur multi-opérateurs Niger.
 * Recommandé comme provider unique au démarrage : un seul contrat couvre déjà
 * Airtel + Moov + Zamani + les autres.
 *
 * ⚠️ Les endpoints ci-dessous suivent une structure REST classique — à ajuster
 * selon la doc réelle fournie par Nita lors du contrat.
 */
@Injectable()
export class NitaProvider implements PaymentProvider {
  readonly code = 'nita';
  readonly label = 'Nita (tous opérateurs)';
  readonly logoInitials = 'N';
  readonly color = '#111827';
  readonly bgColor = '#f3f4f6';
  readonly supportsPayout = true;

  private readonly logger = new Logger(NitaProvider.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly webhookSecret: string;
  private readonly publicBase: string;

  constructor(config: ConfigService) {
    const cfg = config.get('payments.nita') as any;
    this.baseUrl = (cfg.baseUrl ?? '').replace(/\/$/, '');
    this.apiKey = cfg.apiKey ?? '';
    this.webhookSecret = cfg.webhookSecret ?? '';
    this.publicBase = config.get<string>('publicBaseUrl') ?? '';
  }

  async initiate(donation: Donation & { campaign: { title: string } }): Promise<PaymentResult> {
    if (!this.baseUrl || !this.apiKey) {
      // Mode démo (pas de contrat encore) : on considère le paiement en attente
      return {
        status: 'pending',
        instructions: {
          type: 'wait_push',
          message: 'Nita non configuré — paiement à valider manuellement.',
        },
      };
    }

    const total = Number(donation.amount) + Number(donation.tipAmount);
    try {
      const res = await fetch(`${this.baseUrl}/payments/collect`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: total,
          currency: donation.currency,
          phone: donation.donorPhone,
          external_id: donation.id,
          description: `Don pour ${donation.campaign.title}`,
          callback_url: `${this.publicBase}/api/v1/payments/webhook/nita`,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: any = await res.json();
      return {
        status: 'processing',
        reference: data.transaction_id,
        instructions: {
          type: 'wait_push',
          message: 'Validez la demande de paiement reçue sur votre téléphone.',
        },
        raw: data,
      };
    } catch (e) {
      this.logger.error(`Nita initiate failed: ${(e as Error).message}`);
      return { status: 'failed' };
    }
  }

  async payout(payout: Payout): Promise<PayoutInitResult> {
    if (!this.baseUrl || !this.apiKey) return { status: 'processing', reference: 'manual' };
    try {
      const res = await fetch(`${this.baseUrl}/payouts/send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(payout.amount),
          currency: payout.currency,
          phone: payout.destinationPhone,
          recipient_name: payout.destinationName,
          external_id: payout.id,
          callback_url: `${this.publicBase}/api/v1/payouts/webhook/nita`,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: any = await res.json();
      return { status: 'processing', reference: data.transaction_id, raw: data };
    } catch (e) {
      return { status: 'failed', failureReason: (e as Error).message };
    }
  }

  /**
   * Vérifie la signature HMAC-SHA256 envoyée par Nita dans l'en-tête X-Nita-Signature.
   * Sans cette vérification, n'importe qui pourrait marquer un don comme réussi.
   */
  verifyWebhook(req: Request): WebhookPayload | null {
    const sig = req.headers['x-nita-signature'] as string | undefined;
    if (!sig || !this.webhookSecret) return null;

    const raw = (req as any).rawBody as Buffer | undefined;
    if (!raw) return null;

    const expected = createHmac('sha256', this.webhookSecret).update(raw).digest('hex');
    if (sig.length !== expected.length) return null;
    try {
      if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    } catch { return null; }

    const p = req.body as any;
    return {
      reference: p.transaction_id,
      donationId: p.external_id_type === 'donation' ? p.external_id : undefined,
      payoutId: p.external_id_type === 'payout' ? p.external_id : p.external_id,
      amount: Number(p.amount),
      status: p.status === 'SUCCESS' ? 'success' : 'failed',
      failureReason: p.failure_reason,
    };
  }
}
