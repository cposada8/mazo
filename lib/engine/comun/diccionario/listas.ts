/**
 * The word lists, by length (Phase 82, and the owner, 2026-11-15: words of
 * 5, 6, 7 and 8 letters). Each length has its answers — the only words a bag
 * is drawn from — and its accepted guesses, every real word of that length.
 *
 * In the shared half since Phase 125: Palabras draws from them and Camino de
 * palabras walks them, and one game never imports another.
 */

import { ACEPTADAS_4 } from './aceptadas-4'
import { ACEPTADAS_5 } from './aceptadas-5'
import { ACEPTADAS_6 } from './aceptadas-6'
import { ACEPTADAS_7 } from './aceptadas-7'
import { ACEPTADAS_8 } from './aceptadas-8'
import { EXCLUIDAS } from './excluidas'
/** Letters per word the lists hold: four for Camino de palabras only (Phase 127). */
export const LARGOS_DEL_DICCIONARIO = [4, 5, 6, 7, 8] as const
type Largo = (typeof LARGOS_DEL_DICCIONARIO)[number]
const LARGO_POR_DEFECTO: Largo = 5
function esLargo(valor: unknown): valor is Largo {
  return (LARGOS_DEL_DICCIONARIO as readonly unknown[]).includes(valor)
}
import { RESPUESTAS_4 } from './respuestas-4'
import { RESPUESTAS_5 } from './respuestas-5'
import { RESPUESTAS_6 } from './respuestas-6'
import { RESPUESTAS_7 } from './respuestas-7'
import { RESPUESTAS_8 } from './respuestas-8'

const RESPUESTAS: Record<Largo, readonly string[]> = {
  4: RESPUESTAS_4,
  5: RESPUESTAS_5,
  6: RESPUESTAS_6,
  7: RESPUESTAS_7,
  8: RESPUESTAS_8,
}
const ACEPTADAS: Record<Largo, readonly string[]> = {
  4: ACEPTADAS_4,
  5: ACEPTADAS_5,
  6: ACEPTADAS_6,
  7: ACEPTADAS_7,
  8: ACEPTADAS_8,
}

export function respuestasDe(largo: number): readonly string[] {
  return esLargo(largo) ? RESPUESTAS[largo] : RESPUESTAS[LARGO_POR_DEFECTO]
}

const conjuntos = new Map<number, Set<string>>()

/**
 * The panel's hand on the lists (Phase 147): words let back in, words kept
 * out, read from the database by the server (`lib/server/diccionario.ts`)
 * and set here. The version moves whenever they change, so whatever was
 * built from the lists — Camino's graphs — knows to build again.
 */
let ajustes: { readonly dentro: ReadonlySet<string>; readonly fuera: ReadonlySet<string> } = {
  dentro: new Set(),
  fuera: new Set(),
}
let version = 0

/** How many times the lists have changed in this process. */
export function versionDelDiccionario(): number {
  return version
}

export function fijarAjustesDelDiccionario(dentro: Iterable<string>, fuera: Iterable<string>): void {
  const nuevo = { dentro: new Set(dentro), fuera: new Set(fuera) }
  const igual = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((p) => b.has(p))
  if (igual(nuevo.dentro, ajustes.dentro) && igual(nuevo.fuera, ajustes.fuera)) return
  ajustes = nuevo
  version++
  conjuntos.clear()
}

/** Every word a try of this length may be; answers are always in it. */
export function aceptadasDe(largo: number): Set<string> {
  const clave = esLargo(largo) ? largo : LARGO_POR_DEFECTO
  let conjunto = conjuntos.get(clave)
  if (!conjunto) {
    conjunto = new Set([...ACEPTADAS[clave], ...RESPUESTAS[clave]])
    // Taken out by hand: names and typos the frequency cleaning let through.
    for (const palabra of EXCLUIDAS) conjunto.delete(palabra)
    // The panel's word over the code's: let in, or kept out — never an answer.
    for (const palabra of ajustes.dentro) if ([...palabra].length === clave) conjunto.add(palabra)
    const respuestas = new Set(RESPUESTAS[clave])
    for (const palabra of ajustes.fuera) if (!respuestas.has(palabra)) conjunto.delete(palabra)
    conjuntos.set(clave, conjunto)
  }
  return conjunto
}

/**
 * A word in play form: uppercase, tildes dropped, Ñ kept
 * (`palabras-rules.md`, «The words»).
 */
export function normalizar(texto: string): string {
  return texto
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/Ñ/g, 'Ñ')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC')
}
