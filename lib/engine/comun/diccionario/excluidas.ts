/**
 * Words taken out by hand (the owner, 2026-12-15: «necesito palabras en
 * español»). The frequency cleaning (`scripts/limpiar-diccionario.ts`)
 * keeps any word the subtitles use often enough — and subtitles are full of
 * names and typos that happen to spell a rare dictionary word (LARRA, MUTO).
 * What slips through that way goes here, one line per word, with why.
 *
 * Never an answer: a test holds every answer out of this list.
 */

export const EXCLUIDAS: readonly string[] = [
  'ADIO', // «adiós» typed without its S
  'ARLA', // a name in the subtitles; «arlar» nobody says
  'LARRA', // a surname
  'MUTO', // a name in the subtitles; «muto» (mudo) only in poetry
]
