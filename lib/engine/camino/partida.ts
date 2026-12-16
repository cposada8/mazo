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
  MS_CUENTA_ATRAS,
  type EstadoCarrera,
  type Modo,
  type Regla,
  type TableroDe,
  type Terminada,
  bolsaDe,
  cerrada,
  empezarCarrera,
  indiceEnJuego,
  intentarEn,
  largoDe,
  ponerEn,
  porPoner,
  tableroDe,
  termino,
} from '../comun/carrera'
import { createRng } from '../comun/random'
import { normalizar } from '../comun/diccionario/listas'
import { type Dificultad, PAR_DE } from './opciones'
import { caminoMasCorto, comunesPorElCamino, distanciasALaMeta, distanciasDesde, esPaso, grafoDe } from './grafo'

/**
 * A hint (Phase 130), asked from the word you are on: first the letter to
 * change, then the word itself (the owner, 2026-12-07 — «te faltan n pasos»
 * was no hint; how long the shortest path is shows anyway, as par).
 * Level 3 is only in races dealt before, when level 1 was the steps left.
 */
export type Pista = {
  readonly nivel: 1 | 2 | 3
  /** The word it was asked from. */
  readonly desde: string
  /** Steps from there to the goal; null when the goal cannot be reached from there. */
  readonly faltan: number | null
  /** The letter to change, 0-based. */
  readonly letra?: number
  /** Level 2: the next word of a shortest path. */
  readonly siguiente?: string
}

/**
 * A step: the word it reaches. `palabra` because the race calls every try
 * that. A hint rides among the steps, in order, as `PISTA` with its `pista`
 * — so a reload, the score and the graph all see when it was asked.
 */
export type IntentoCamino = {
  readonly palabra: string
  readonly encadenado?: boolean
  readonly pista?: Pista
  /** When it was made, ms from the race's start (Phase 131): the graph's replay. Absent before. */
  readonly en?: number
}
/**
 * «Camino a dos» (Phase 145): two players, each puts a word; the ladder is
 * the host's word to the guest's, once the search finds a path between them.
 */
export type Pareja = {
  /** The host's seat: the ladder starts at their word. */
  readonly anfitrion: number
  /** The last pair put that had no path (or was one word twice): both put another. */
  readonly sinCamino?: { readonly de: string; readonly a: string } | null
}

/** Hints on or off for the whole race (Phase 130); absent in races dealt before: off. */
export type EstadoCamino = EstadoCarrera<IntentoCamino> & {
  readonly pistas?: boolean
  /** «Camino a dos» (Phase 145); absent in every other race. */
  readonly pareja?: Pareja
}

/** What a phone sends to ask for a hint: never a word, since no word has a «?». */
export const PISTA = '?'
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
    if (palabra === PISTA) continue
    const ya = camino.indexOf(palabra)
    if (ya >= 0) camino.length = ya + 1
    else camino.push(palabra)
  }
  return camino
}

/** Hints asked on a ladder, in all (Phase 130). */
export function pistasDe(intentos: readonly { palabra: string }[]): number {
  return intentos.filter((i) => i.palabra === PISTA).length
}

/** The hints asked since the last step — from the word you are on. */
export function pistasAqui(intentos: readonly IntentoCamino[]): Pista[] {
  const aqui: Pista[] = []
  for (let i = intentos.length - 1; i >= 0 && intentos[i].pista; i--) aqui.unshift(intentos[i].pista!)
  return aqui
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
  intento: (palabra, _secreto, en) => (en === undefined ? { palabra } : { palabra, en }),
  maxIntentos: null,
  meta: (secreto) => leerEscalera(secreto).meta,
  // Golf: steps over par. Par is the real shortest path (Phase 129), so
  // never under it — but in ladders dealt before, through «known» words
  // only, a shortcut could be. Dead ends walked back out of cost time, not steps.
  // A hint costs one (Phase 130).
  puntos: (intentos, secreto) => pasosDe(secreto, intentos) - leerEscalera(secreto).par + pistasDe(intentos),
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
  /** May a player ask for a hint (Phase 130). */
  pistas?: boolean
  /** A ladder may be set aside and come back to (Phase 134). */
  pasar?: boolean
  /** «Camino a dos» (Phase 145): the host's seat; the two seats put the words, nothing is dealt. */
  pareja?: { readonly anfitrion: number }
}): EstadoCamino {
  if (opciones.pareja) {
    const carrera = empezarCarrera<IntentoCamino>({
      seed: opciones.seed,
      bolsa: [],
      asientos: opciones.asientos,
      ahora: opciones.ahora,
      espera: opciones.espera,
      puestas: true,
      largo: opciones.largo,
      orden: 'puntos',
      castigo: 0,
    })
    return { ...carrera, pistas: opciones.pistas ?? false, pareja: { anfitrion: opciones.pareja.anfitrion, sinCamino: null } }
  }
  const conTiempo = opciones.modo === 'tiempo'
  const escaleras = repartirEscaleras({
    seed: opciones.seed,
    cuantas: conTiempo ? CAMINOS_CONTRA_RELOJ : opciones.caminos,
    dificultad: opciones.dificultad,
    largo: opciones.largo,
  })
  const carrera = empezarCarrera<IntentoCamino>({
    ...opciones,
    bolsa: escaleras.map(escribirEscalera),
    largo: opciones.largo,
    orden: 'puntos',
    // Nothing is ever missed: a ladder is walked until its goal.
    castigo: 0,
  })
  return { ...carrera, pistas: opciones.pistas ?? false }
}

/** The hint one more ask gives from where `intentos` stand on `secreto`. */
export function pistaPara(secreto: string, intentos: readonly IntentoCamino[], largo: number): Pista {
  const grafo = grafoDe(largo)
  const { meta } = leerEscalera(secreto)
  const camino = caminoDe(secreto, intentos)
  const desde = camino[camino.length - 1]
  const nivel = Math.min(2, pistasAqui(intentos).length + 1) as 1 | 2
  const corto = caminoMasCorto(grafo, desde, meta)
  if (!corto) return { nivel: 1, desde, faltan: null }
  const faltan = corto.length - 1
  const siguiente = corto[1]
  const letra = [...desde].findIndex((l, i) => [...siguiente][i] !== l)
  return nivel === 1 ? { nivel, desde, faltan, letra } : { nivel, desde, faltan, letra, siguiente }
}

/**
 * A hint (Phase 130): one more said from the word you are on, at a cost of
 * one. Refused when the race has hints off, as any try is refused.
 */
export function pedirPista(estado: EstadoCamino, asiento: number, ahora: number) {
  const tablero = tableroDe(estado, asiento)
  if (!tablero || tablero.retirado) return { ok: false as const, code: 'NO_JUEGAS' }
  if (porPoner(estado) || ahora < estado.inicio) return { ok: false as const, code: 'NO_EMPEZO' }
  if (termino(tablero)) return { ok: false as const, code: 'YA_TERMINASTE' }
  if (cerrada(estado, ahora)) return { ok: false as const, code: 'CERRADA' }
  if (!estado.pistas) return { ok: false as const, code: 'SIN_PISTAS' }
  const secreto = bolsaDe(estado, asiento)[indiceEnJuego(tablero)]
  const intento: IntentoCamino = {
    palabra: PISTA,
    pista: pistaPara(secreto, tablero.intentos, largoDe(estado)),
    en: ahora - estado.inicio,
  }
  const nuevo = { ...tablero, intentos: [...tablero.intentos, intento] }
  return {
    ok: true as const,
    estado: { ...estado, tableros: estado.tableros.map((t) => (t.asiento === asiento ? nuevo : t)) },
    intento,
    termino: null,
  }
}

/** One step, or one step back, by one player — or, sent as `PISTA`, a hint. Refused ones cost nothing. */
export function darPaso(estado: EstadoCamino, asiento: number, texto: string, ahora: number) {
  if (texto === PISTA) return pedirPista(estado, asiento, ahora)
  return intentarEn(REGLA_CAMINO, estado, asiento, texto, ahora)
}

/**
 * «Camino a dos» (Phase 145): put your word. Once both are in, the search
 * decides: a path from the host's word to the guest's makes the race's one
 * ladder, its par the shortest path, and the 3-2-1 starts; no path — or the
 * same word twice — and both words are cleared for another pair, the one
 * that failed kept so both are told.
 */
export function ponerEnCamino(estado: EstadoCamino, asiento: number, texto: string, ahora: number) {
  if (!estado.pareja) return { ok: false as const, code: 'NO_SE_PONE' }
  const puesto = ponerEn(REGLA_CAMINO, estado, asiento, texto, ahora)
  if (!puesto.ok) return puesto
  const nuevo = { ...(puesto.estado as EstadoCamino), pareja: estado.pareja }
  if (porPoner(nuevo)) return { ok: true as const, estado: nuevo }
  const { anfitrion } = estado.pareja
  const palabraDe = (cual: (a: number) => boolean) => nuevo.puestas!.find((p) => cual(p.asiento))!.secreto!
  const de = palabraDe((a) => a === anfitrion)
  const a = palabraDe((otro) => otro !== anfitrion)
  const par = de === a ? undefined : distanciasALaMeta(grafoDe(largoDe(nuevo)), a).get(de)
  if (par === undefined) {
    return {
      ok: true as const,
      estado: {
        ...nuevo,
        inicio: 0,
        puestas: nuevo.puestas!.map((p) => ({ ...p, secreto: null })),
        pareja: { anfitrion, sinCamino: { de, a } },
      } satisfies EstadoCamino,
    }
  }
  // A path: the race becomes an ordinary race of one ladder, the same for both.
  const abierta: EstadoCamino = { ...nuevo }
  delete (abierta as { puestas?: unknown }).puestas
  return {
    ok: true as const,
    estado: {
      ...abierta,
      bolsa: [escribirEscalera({ inicio: de, meta: a, par })],
      inicio: ahora + MS_CUENTA_ATRAS,
      pareja: { anfitrion, sinCamino: null },
    } satisfies EstadoCamino,
  }
}
