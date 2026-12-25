/**
 * ID court style Kopar (ex: "gf7fvs0d") — 8 caractères alphanumériques minuscules.
 * Assez court pour tenir dans une URL/QR, assez large (36^8 ≈ 2 800 milliards) pour ne jamais collisionner.
 */
export function generateShortId(len = 8): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

export function progressPercent(collected: number, goal: number): number {
  if (!goal) return 0;
  return Math.min(100, Math.floor((collected / goal) * 100));
}
