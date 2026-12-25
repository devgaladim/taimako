import { Donation, Payout } from '@prisma/client';
import { Request } from 'express';

export interface PaymentInstructions {
  type: 'ussd' | 'redirect' | 'wait_push';
  code?: string;                // pour USSD
  url?: string;                 // pour redirect
  message: string;
}

export interface PaymentResult {
  status: 'pending' | 'processing' | 'success' | 'failed';
  reference?: string;
  instructions?: PaymentInstructions;
  raw?: unknown;
}

export interface PayoutInitResult {
  status: 'processing' | 'success' | 'failed';
  reference?: string;
  failureReason?: string;
  raw?: unknown;
}

/**
 * Payload uniforme extrait des webhooks opérateurs.
 * Chaque provider convertit son format propriétaire vers cette forme.
 */
export interface WebhookPayload {
  reference: string;
  donationId?: string;
  payoutId?: string;
  amount?: number;
  status: 'success' | 'failed';
  failureReason?: string;
}

/**
 * Interface commune à tous les moyens de paiement Niger.
 * Un provider par opérateur : Nita (agrégateur), Airtel, Moov, Zamani, Bukata, Al Izza.
 */
export interface PaymentProvider {
  readonly code: string;             // ex: "airtel"
  readonly label: string;            // ex: "Airtel Money"
  readonly logoInitials: string;     // ex: "A"
  readonly color: string;            // ex: "#e60000"
  readonly bgColor: string;          // ex: "#fee2e2"
  readonly supportsPayout: boolean;

  initiate(donation: Donation & { campaign: { title: string } }): Promise<PaymentResult>;
  payout(payout: Payout): Promise<PayoutInitResult>;
  verifyWebhook(req: Request): WebhookPayload | null;
}
