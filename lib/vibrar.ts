/**
 * A buzz in the hand (the second redesign, 2026-12): a refused try shakes on
 * the screen and in the hand; a solved one taps twice. Only where the phone
 * offers it (Android's browsers do, iPhone's do not) and never on a computer;
 * a phone set to silence its vibration silences this too.
 */
export function vibrar(patron: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(patron)
  } catch {
    // A browser that refuses (no gesture yet, a policy) just does not buzz.
  }
}

export const VIBRA_NO = 40
export const VIBRA_SI = [18, 60, 28]
