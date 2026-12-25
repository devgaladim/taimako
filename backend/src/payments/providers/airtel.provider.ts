import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { Donation, Payout } from '@prisma/client';
import { PaymentProvider, PaymentResult, PayoutInitResult, WebhookPayload } from './provider.interface';

/**
 * Airtel Money — API Airtel Africa (OAuth2 + push STK).
 * Doc : https://developers.airtel.africa/
 */
@Injectable()
export class AirtelProvider implements PaymentProvider {
  readonly code = 'airtel';
  readonly label = 'Airtel Money';
  readonly logoInitials = 'A';
  readonly color = '#e60000';
  readonly bgColor = '#fee2e2';
  readonly supportsPayout = true;

  private readonly logger = new Logger(AirtelProvider.name);
  private readonly cfg: any;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(config: ConfigService) {
    this.cfg = config.get('payments.airtel');
  }

  private async accessToken(): Promise<string> {
    if (this.token && Date.now() < this.token.expiresAt - 60_000) return this.token.value;
    const res = await fetch(`${this.cfg.baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.cfg.clientId,
        client_secret: this.cfg.clientSecret,
        grant_type: 'client_credentials',
      }),
    });
    if (!res.ok) throw new Error(`Airtel auth: HTTP ${res.status}`);
    const data: any = await res.json();
    this.token = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
    return this.token.value;
  }

  private msisdn(phone: string): string {
    const s = phone.replace(/\D/g, '');
    return s.startsWith('227') ? s.slice(-8) : s;
  }

  async initiate(donation: Donation & { campaign: { title: string } }): Promise<PaymentResult> {
    if (!this.cfg.baseUrl || !this.cfg.clientId) {
      return { status: 'pending', instructions: { type: 'wait_push', message: 'Airtel non configuré.' } };
    }
    try {
      const token = await this.accessToken();
      const total = Number(donation.amount) + Number(donation.tipAmount);
      const res = await fetch(`${this.cfg.baseUrl}/merchant/v1/payments/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Country': this.cfg.country,
          'X-Currency': this.cfg.currency,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reference: donation.id,
          subscriber: {
            country: this.cfg.country,
            currency: this.cfg.currency,
            msisdn: this.msisdn(donation.donorPhone),
          },
          transaction: {
            amount: total,
            country: this.cfg.country,
            currency: this.cfg.currency,
            id: donation.id,
          },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: any = await res.json();
      return {
        status: 'processing',
        reference: data?.data?.transaction?.id,
        instructions: {
          type: 'wait_push',
          message: 'Une demande a été envoyée sur votre Airtel Money. Composez votre code PIN pour valider.',
        },
        raw: data,
      };
    } catch (e) {
      this.logger.error(`Airtel initiate: ${(e as Error).message}`);
      return { status: 'failed' };
    }
  }

  async payout(payout: Payout): Promise<PayoutInitResult> {
    if (!this.cfg.baseUrl) return { status: 'processing', reference: 'manual' };
    try {
      const token = await this.accessToken();
      const res = await fetch(`${this.cfg.baseUrl}/standard/v1/disbursements/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Country': this.cfg.country,
          'X-Currency': this.cfg.currency,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          payee: { msisdn: this.msisdn(payout.destinationPhone) },
          reference: payout.id,
          transaction: { amount: Number(payout.amount), id: payout.id },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: any = await res.json();
      return { status: 'processing', reference: data?.data?.transaction?.id, raw: data };
    } catch (e) {
      return { status: 'failed', failureReason: (e as Error).message };
    }
  }

  verifyWebhook(req: Request): WebhookPayload | null {
    // Refusé tant qu'aucun secret n'est configuré : sans contrôle, n'importe qui
    // pourrait déclarer un don payé. URL de rappel : .../webhook/airtel?token=<secret>
    // (à remplacer par la signature officielle Airtel une fois le contrat signé).
    if (!this.cfg.webhookSecret || req.query.token !== this.cfg.webhookSecret) return null;

    // Airtel envoie transaction.id + transaction.status_code
    const tx = (req.body as any)?.transaction;
    if (!tx?.id) return null;
    return {
      reference: tx.id,
      donationId: tx.id,   // on a passé notre id de don en 'transaction.id' — Airtel le renvoie
      payoutId: tx.id,
      amount: Number(tx.amount),
      status: tx.status_code === 'TS' ? 'success' : 'failed',
    };
  }
}
