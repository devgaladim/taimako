import { Injectable, NotFoundException } from '@nestjs/common';
import { NitaProvider } from './nita.provider';
import { AirtelProvider } from './airtel.provider';
import { AlizzaProvider, BukataProvider, MoovProvider, ZamaniProvider } from './generic-ussd.provider';
import { PaymentProvider } from './provider.interface';

/**
 * Registre central. Ajouter un opérateur = un provider + une ligne ici + une entrée
 * dans le PaymentsModule "providers".
 */
@Injectable()
export class ProvidersRegistry {
  private readonly providers: Map<string, PaymentProvider>;

  constructor(
    nita: NitaProvider,
    airtel: AirtelProvider,
    moov: MoovProvider,
    zamani: ZamaniProvider,
    bukata: BukataProvider,
    alizza: AlizzaProvider,
  ) {
    this.providers = new Map<string, PaymentProvider>([
      [nita.code, nita],
      [airtel.code, airtel],
      [moov.code, moov],
      [zamani.code, zamani],
      [bukata.code, bukata],
      [alizza.code, alizza],
    ]);
  }

  get(code: string): PaymentProvider {
    const p = this.providers.get(code);
    if (!p) throw new NotFoundException(`Moyen de paiement inconnu : ${code}`);
    return p;
  }

  has(code: string): boolean {
    return this.providers.has(code);
  }

  /** Métadonnées d'affichage pour le mobile/web. */
  list() {
    return Array.from(this.providers.values()).map((p) => ({
      code: p.code,
      label: p.label,
      initials: p.logoInitials,
      color: p.color,
      bg: p.bgColor,
      supportsPayout: p.supportsPayout,
    }));
  }
}
