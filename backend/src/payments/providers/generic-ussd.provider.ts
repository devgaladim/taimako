import { Injectable } from '@nestjs/common';
import { Request } from 'express';
import { Donation, Payout } from '@prisma/client';
import { PaymentProvider, PaymentResult, PayoutInitResult, WebhookPayload } from './provider.interface';

/**
 * Provider "générique" utilisé pour Moov Money, Zamani Cash, Bukata (Niger Telecoms)
 * et Al Izza Money — tant que leurs APIs officielles ne sont pas disponibles.
 *
 * Comportement en mode dégradé :
 * - initiate() → statut "pending", on affiche un code USSD au donateur
 * - payout()   → statut "processing", un opérateur back-office fait le virement à la main
 *                puis marque le payout success via l'admin
 * - verifyWebhook() → null (pas d'API pour l'instant)
 *
 * Dès qu'un opérateur ouvre son API, dupliquez ce fichier pour créer un provider
 * dédié (comme Nita/Airtel) et implémentez les vrais appels.
 */
abstract class GenericUssdProvider implements PaymentProvider {
  abstract readonly code: string;
  abstract readonly label: string;
  abstract readonly logoInitials: string;
  abstract readonly color: string;
  abstract readonly bgColor: string;
  abstract readonly ussdCode: string;
  readonly supportsPayout = false;

  async initiate(donation: Donation & { campaign: { title: string } }): Promise<PaymentResult> {
    const total = Number(donation.amount) + Number(donation.tipAmount);
    return {
      status: 'pending',
      instructions: {
        type: 'ussd',
        code: this.ussdCode,
        message: `Composez ${this.ussdCode} pour envoyer ${total} ${donation.currency} au marchand Taimako. Référence: ${donation.id}`,
      },
    };
  }

  async payout(_payout: Payout): Promise<PayoutInitResult> {
    return { status: 'processing', reference: 'manual' };
  }

  verifyWebhook(_req: Request): WebhookPayload | null {
    return null;
  }
}

@Injectable() export class MoovProvider extends GenericUssdProvider {
  readonly code = 'moov'; readonly label = 'Moov Money';
  readonly logoInitials = 'M'; readonly color = '#0067b1'; readonly bgColor = '#dbeafe';
  readonly ussdCode = '*555#';
}
@Injectable() export class ZamaniProvider extends GenericUssdProvider {
  readonly code = 'zamani'; readonly label = 'Zamani Cash';
  readonly logoInitials = 'Z'; readonly color = '#7c3aed'; readonly bgColor = '#ede9fe';
  readonly ussdCode = '*777#';
}
@Injectable() export class BukataProvider extends GenericUssdProvider {
  readonly code = 'bukata'; readonly label = 'Bukata (Niger Telecoms)';
  readonly logoInitials = 'B'; readonly color = '#059669'; readonly bgColor = '#d1fae5';
  readonly ussdCode = '*436#';
}
@Injectable() export class AlizzaProvider extends GenericUssdProvider {
  readonly code = 'alizza'; readonly label = 'Al Izza Money';
  readonly logoInitials = 'AI'; readonly color = '#c026d3'; readonly bgColor = '#fae8ff';
  readonly ussdCode = '*888#';
}
