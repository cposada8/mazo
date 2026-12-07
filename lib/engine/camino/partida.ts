/**
 * Camino de palabras (Phase 124): Lewis Carroll's Doublets as a race on the
 * shared guessing race (`../comun/carrera.ts`). The rules are
 * `specs/camino-rules.md`.
 *
 * A race's «secret» is a ladder — a start and a goal, both common words of
 * the same length, and its par (the shortest path's steps), written
 * `INICIO>META>PAR`. Each try is a step: one letter changed in place, to a
 * real word. A word already on your path takes you back to it, dropping
 * what came after; only the path you finish with counts. Reaching the goal
 * ends the ladder, scored as steps over par.
 */

import {
  type EstadoCarrera,
  type Modo,
  type Regla,
  type TableroDe,
  type Terminada,
  empezarCarrera,
  intentarEn,
  largoDe,
} from '../comun/carrera'
import { createRng } from '../comun/random'
import { normalizar } from '../comun/diccionario/listas'
import { type Dificultad, PAR_DE } from './opciones'
import { comunesPorElCamino, distanciasDesde, esPaso, grafoDe } from './grafo'

/** A step: the word it reaches. `palabra` because the race calls every try that. */
export type IntentoCamino = { readonly palabra: string; readonly encadenado?: boolean }
export type EstadoCamino = EstadoCarrera<IntentoCamino>
export type TableroCamino = TableroDe<IntentoCamino>
export type CaminoTerminado = Terminada<IntentoCamino>

export type Escalera = { readonly inicio: string; readonly meta: string; readonly par: number }

export function escribirEscalera({ inicio, meta, par }: Escalera): string {
  return `${inicio}>${meta}>${par}`
}

export function leerEscalera(secreto: string): Escalera {
  const [inicio = '', meta = '', par = '0'] = secreto.split('>')
  return { inicio, meta, par: Number(par) }
}

/**
 * The path a list of steps has walked, start included: each new word is
 * added; a word already on it takes the path back to it.
 */
export function caminoDe(secreto: string, intentos: readonly { palabra: string }[]): string[] {
  const camino = [leerEscalera(secreto).inicio]
  for (const { palabra } of intentos) {
    const ya = camino.indexOf(palabra)
    if (ya >= 0) camino.length = ya + 1
    else camino.push(palabra)
  }
  return camino
}

/** Steps a path has taken: its words but the start. */
export function pasosDe(secreto: string, intentos: readonly { palabra: string }[]): number {
  return caminoDe(secreto, intentos).length - 1
}

export const REGLA_CAMINO: Regla<IntentoCamino> = {
  validar: (texto, estado, enJuego) => {
    const palabra = normalizar(texto)
    const largo = largoDe(estado)
    if ([...palabra].length !== largo || !/^[A-ZÑ]+$/.test(palabra)) return { ok: false, code: 'LARGO' }
    if (!grafoDe(largo).palabras.has(palabra)) return { ok: false, code: 'NO_ES_PALABRA' }
    if (!enJuego) return { ok: true, palabra }
    const camino = caminoDe(enJuego.secreto, enJuego.tablero.intentos)
    const aqui = camino[camino.length - 1]
    if (palabra === aqui) return { ok: false, code: 'YA_ESTAS' }
    // Back to a word on the path: always allowed.
    if (camino.includes(palabra)) return { ok: true, palabra }
    if (!esPaso(aqui, palabra)) return { ok: false, code: 'UNA_LETRA' }
    return { ok: true, palabra }
  },
  intento: (palabra) => ({ palabra }),
  maxIntentos: null,
  meta: (secreto) => leerEscalera(secreto).meta,
  // Golf: steps over par. Par is the real shortest path (Phase 129), so
  // never under it — but in ladders dealt before, through «known» words
  // only, a shortcut could be. Dead ends walked back out of cost time, not steps.
  puntos: (intentos, secreto) => pasosDe(secreto, intentos) - leerEscalera(secreto).par,
}

// --------------------------------------------------------------- dealing

/** Ladders for a race against the clock: far more than anyone gets through. */
const CAMINOS_CONTRA_RELOJ = 40

/** Words on a dealt ladder's best shortest path that are not common, at most (Phase 129). */
export const MAX_RARAS = 2

/**
 * n ladders from the seed at the difficulty asked: each start a common word
 * with neighbours, each goal a common word whose shortest path from it —
 * through every word — is within the difficulty's par, and whose best
 * shortest path has at most `MAX_RARAS` words that are not common: short,
 * and walkable without the dictionary. No word starts or ends two ladders.
 */
export function repartirEscaleras(opciones: {
  seed: string
  cuantas: number
  dificultad: Dificultad
  largo: number
}): Escalera[] {
  const grafo = grafoDe(opciones.largo)
  const [minimo, maximo] = PAR_DE[opciones.dificultad]
  const comunes = [...grafo.comunes].filter((p) => grafo.palabras.has(p)).sort()
  const rng = createRng(`camino:${opciones.largo}:${opciones.dificultad}:${opciones.seed}`)
  const usadas = new Set<string>()
  const escaleras: Escalera[] = []
  for (let vuelta = 0; escaleras.length < opciones.cuantas && vuelta < opciones.cuantas * 50; vuelta++) {
    const inicio = comunes[rng.nextInt(comunes.length)]
    if (usadas.has(inicio) || grafo.vecinos(inicio).length === 0) continue
    const distancia = distanciasDesde(grafo, inicio, maximo)
    const porElCamino = comunesPorElCamino(grafo, distancia)
    const metas = comunes.filter((p) => {
      const d = distancia.get(p)
      // The path's words after the start are d; the common ones among them, at best, porElCamino.
      return d !== undefined && d >= minimo && d <= maximo && !usadas.has(p) && d - porElCamino.get(p)! <= MAX_RARAS
    })
    if (metas.length === 0) continue
    const meta = metas[rng.nextInt(metas.length)]
    usadas.add(inicio)
    usadas.add(meta)
    escaleras.push({ inicio, meta, par: distancia.get(meta)! })
  }
  return escaleras
}

export function empezarCamino(opciones: {
  seed: string
  /** Ladders in «Caminos límite». */
  caminos: number
  dificultad: Dificultad
  largo: number
  asientos: readonly number[]
  ahora: number
  modo?: Modo
  minutos?: number
  /** Minutes the race waits after the first finish; 0 or absent: no limit. */
  espera?: number
}): EstadoCamino {
  const conTiempo = opciones.modo === 'tiempo'
  const escaleras = repartirEscaleras({
    seed: opciones.seed,
    cuantas: conTiempo ? CAMINOS_CONTRA_RELOJ : opciones.caminos,
    dificultad: opciones.dificultad,
    largo: opciones.largo,
  })
  return empezarCarrera<IntentoCamino>({
    ...opciones,
    bolsa: escaleras.map(escribirEscalera),
    largo: opciones.largo,
    orden: 'puntos',
    // Nothing is ever missed: a ladder is walked until its goal.
    castigo: 0,
  })
}

/** One step, or one step back, by one player. Refused ones cost nothing. */
export function darPaso(estado: EstadoCamino, asiento: number, texto: string, ahora: number) {
  return intentarEn(REGLA_CAMINO, estado, asiento, texto, ahora)
}
