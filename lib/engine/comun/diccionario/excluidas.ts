/**
 * Words taken out by hand (the owner, 2026-12-15: «necesito palabras en
 * español»). The frequency cleaning (`scripts/limpiar-diccionario.ts`)
 * keeps any word the subtitles use often enough — and subtitles are full of
 * names and typos that happen to spell a rare dictionary word (LARRA, MUTO).
 * What slips through that way goes here, one line per word, with why. The
 * panel (`/panel/palabras`) keeps out more, or lets these back in, without a deploy.
 *
 * Never an answer: a test holds every answer out of this list.
 */

/** Each word with why, for the panel (Phase 147), which shows them and can let one back in. */
export const EXCLUIDAS_CON_MOTIVO: readonly { readonly palabra: string; readonly motivo: string }[] = [
  { palabra: 'ADIO', motivo: '«adiós» escrito sin la S' },
  { palabra: 'ARLA', motivo: 'un nombre en los subtítulos; «arlar» no lo dice nadie' },
  { palabra: 'LARRA', motivo: 'un apellido' },
  { palabra: 'MUTO', motivo: 'un nombre en los subtítulos; «muto» (mudo) solo en poesía' },
]

export const EXCLUIDAS: readonly string[] = EXCLUIDAS_CON_MOTIVO.map((e) => e.palabra)
