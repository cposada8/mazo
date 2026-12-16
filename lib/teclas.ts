/**
 * Whether a key belongs to something other than the board (the audit,
 * 2026-12): a field, a slider, an open dialog — or Enter and Space on a
 * focused button that is not one of the board's own keys, which should press
 * that button and not send a guess.
 */
export function enUnCampo(evento: KeyboardEvent): boolean {
  if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) return true
  const objetivo = evento.target
  if (!(objetivo instanceof HTMLElement)) return false
  if (objetivo.closest('textarea, input, select, [contenteditable], [role="slider"]')) return true
  if (evento.key === 'Enter' || evento.key === ' ') {
    const boton = objetivo.closest('button, a, [role="button"]')
    if (boton && !boton.closest('[data-teclado]')) return true
  }
  return false
}
