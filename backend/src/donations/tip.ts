/**
 * Soutien à Taimako : le donateur choisit 2, 3, 5, 10 ou 30 % du don (3 % par défaut),
 * ajoutés au montant du don. Identique côté mobile.
 */
export const TIP_PERCENTS = [2, 3, 5, 10, 30];
export const DEFAULT_TIP_PERCENT = 3;

export function computeTip(amount: number, percent = DEFAULT_TIP_PERCENT): number {
  return Math.round((amount * percent) / 100);
}
