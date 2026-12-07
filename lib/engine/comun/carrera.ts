/**
 * A guessing race (Phase 99): what Palabras and Punto y Fama share.
 *
 * Everyone gets the same list of secrets — words, numbers — in the same
 * order, each on their own board at their own pace. A race is won by
 * getting through n of them first, or by getting the most in x minutes.
 * Late joiners race on the same clock; a missed secret may cost time or a
 * life; a race closes when everyone is done, when the host says, when the
 * time is up, or after a wait. None of that knows what is being guessed.
 *
 * What a game brings is its `Regla`: how a try is checked, how it is scored
 * against the secret, and how many tries a secret allows. Pure, like every
 * engine here, and it owns no clock — `ahora` is always handed in.
 */

/** The 3, 2, 1 before the first secret opens for everybody. */
export const MS_CUENTA_ATRAS = 3_000
/** What a missed secret adds when a race does not say (Palabras' default). */
export const MS_CASTIGO = 2 * 60_000
/** The wait after the first finish in races dealt before it was a choice. */
export const MS_HASTA_CERRAR = 30 * 60_000

/**
 * Two ways to race: n secrets against the clock (`'palabras'` — the name it
 * was stored under before there was a second game), or x minutes for the
 * most secrets (`'tiempo'`).
 */
export const MODOS = ['palabras', 'tiempo'] as const
export type Modo = (typeof MODOS)[number]
export function modoValido(valor: unknown): Modo {
  return valor === 'tiempo' ? 'tiempo' : 'palabras'
}

/** Every try carries what was guessed; the rest is the game's. */
export type IntentoBase = {
  readonly palabra: string
  /** Played for the player: the secret before, opening this one. */
  readonly encadenado?: boolean
}

/** A secret a player has ended — got, or its tries spent. */
export type Terminada<I extends IntentoBase> = {
  /** The secret itself. */
  readonly palabra: string
  readonly acertada: boolean
  readonly intentos: readonly I[]
  /** Ms from the race's start to the try that ended it. */
  readonly en?: number
  /** Built by the view only: the secret a player was on when the race closed. */
  readonly sinTerminar?: boolean
  /** «Cada uno pone uno» (Phase 112): the seat that set this secret. */
  readonly autor?: number
  /** A game's score for it, lower better (Camino de palabras: steps over par). */
  readonly puntos?: number
  /**
   * Its place in this player's list, 0-based (Phase 134). With passing, the
   * secrets are ended out of order; absent in races before: its place among
   * the ended ones is its place in the list.
   */
  readonly indice?: number
}

/** A secret set aside (Phase 134), with the tries it had. */
export type Apartada<I extends IntentoBase> = {
  readonly indice: number
  readonly intentos: readonly I[]
}

/** One player's secret for the others in «cada uno pone uno»; null until set. */
export type Puesta = {
  readonly asiento: number
  readonly secreto: string | null
}

export type TableroDe<I extends IntentoBase> = {
  readonly asiento: number
  /** The secrets already ended, in order. Its length is the one in play. */
  readonly terminadas: readonly Terminada<I>[]
  /** The tries on the secret in play. */
  readonly intentos: readonly I[]
  /** Ms from the race's start to the moment this player was done. */
  readonly terminoEn: number | null
  /** Left on purpose: ranked with what they finished, waited for by nobody. */
  readonly retirado: boolean
  /**
   * Passing (Phase 134). The secret in play, by its place in the list —
   * absent: the one after the ended ones, as before there was passing; the
   * ones set aside, with their tries; and how many of the list have been
   * opened, so the next new one is known.
   */
  readonly enJuego?: number
  readonly apartadas?: readonly Apartada<I>[]
  readonly abiertas?: number
}

export type EstadoCarrera<I extends IntentoBase> = {
  readonly seed: string
  readonly bolsa: readonly string[]
  /** Epoch ms when the first secret opens for everybody — after the 3-2-1. */
  readonly inicio: number
  readonly tableros: readonly TableroDe<I>[]
  /** Epoch ms the race was closed by the host, if it was. */
  readonly cerradaEn: number | null
  /** How this race is won. Absent in races dealt before: n secrets. */
  readonly modo?: Modo
  /** The time mode's length, ms from `inicio`. */
  readonly msLimite?: number
  /** The time mode's lives per player; null or absent: none to lose. */
  readonly vidas?: number | null
  /** What a missed secret adds, ms. Absent in older races: two minutes. */
  readonly msCastigo?: number
  /** The wait after the first finish, ms; null is «sin límite»; absent: half an hour. */
  readonly msEspera?: number | null
  /** Each secret opens with the one before as its first try. */
  readonly encadenadas?: boolean
  /**
   * «Cada uno pone uno» (Phase 112): every player sets one secret, and each
   * one's list is everyone else's — never their own. Absent: the list is
   * `bolsa`, the same for all. While any is null the race has not opened
   * and `inicio` means nothing.
   */
  readonly puestas?: readonly Puesta[]
  /** Characters per secret, for races whose `bolsa` is empty (the sets). */
  readonly largo?: number
  /**
   * How finishers are ranked: by time (absent), by fewer tries first, or by
   * the lowest score in all, then time (`'puntos'`, Camino de palabras).
   */
  readonly orden?: Orden
  /**
   * May a player set a secret aside and come back to it (Phase 134) — the
   * host's choice, off by default; never against the clock nor chained.
   */
  readonly pasar?: boolean
}

export type Orden = 'intentos' | 'puntos'

/** What a game brings to a race. */
export type Regla<I extends IntentoBase> = {
  /**
   * Read what was typed: the try in play form, or why it is refused. A try
   * is given the board and its secret; a secret being set, neither.
   */
  readonly validar: (
    texto: string,
    estado: EstadoCarrera<I>,
    enJuego?: { readonly tablero: TableroDe<I>; readonly secreto: string },
  ) => { readonly ok: true; readonly palabra: string } | { readonly ok: false; readonly code: string }
  /**
   * A try scored against its secret. `en` is when it was made, ms from the
   * race's start — kept by the games that replay a path (Camino, Phase 131).
   */
  readonly intento: (palabra: string, secreto: string, en?: number) => I
  /** Tries a secret allows before it counts as missed; null for no limit. */
  readonly maxIntentos: number | null
  /**
   * The try that ends a secret as got; the secret itself when absent. In
   * Camino de palabras the secret is a ladder and this is its goal.
   */
  readonly meta?: (secreto: string) => string
  /** A secret's score once ended, lower better; stored as `puntos`. */
  readonly puntos?: (intentos: readonly I[], secreto: string) => number
}

export type ErrorDeCarrera =
  | 'NO_JUEGAS'
  | 'NO_EMPEZO'
  | 'YA_TERMINASTE'
  | 'CERRADA'
  | 'YA_PUSISTE'
  | 'NO_SE_PONE'
  | 'SIN_PASAR'
  | 'NADA_MAS'

export type ResultadoDeIntentoEn<I extends IntentoBase> =
  | {
      readonly ok: true
      readonly estado: EstadoCarrera<I>
      readonly intento: I
      /** The secret in play ended with this try. */
      readonly termino: Terminada<I> | null
    }
  | { readonly ok: false; readonly code: string }

// --------------------------------------------------------------- dealing

export function tableroNuevo<I extends IntentoBase>(asiento: number): TableroDe<I> {
  return { asiento, terminadas: [], intentos: [], terminoEn: null, retirado: false }
}

/** A race over a list already drawn. The settings of the other mode are left out. */
export function empezarCarrera<I extends IntentoBase>(opciones: {
  seed: string
  bolsa: readonly string[]
  asientos: readonly number[]
  /** When the race is dealt; the first secret opens a 3-2-1 later. */
  ahora: number
  modo?: Modo
  /** The time mode's minutes. */
  minutos?: number
  /** The time mode's lives; 0 or absent is none to lose. */
  vidas?: number
  /** Minutes a missed secret adds in the n-secrets race; two when not said. */
  castigo?: number
  /** Minutes the n-secrets race waits after the first finish; 0 or absent: no limit. */
  espera?: number
  encadenadas?: boolean
  /**
   * «Cada uno pone uno»: the players set the secrets, `bolsa` is ignored,
   * and the race opens once all are in. Always n secrets, never the clock.
   */
  puestas?: boolean
  /** Characters per secret; needed when the players set them. */
  largo?: number
  orden?: Orden
  /** Passing on (Phase 134); ignored against the clock and when chained. */
  pasar?: boolean
}): EstadoCarrera<I> {
  const puestas = opciones.puestas === true
  const conTiempo = opciones.modo === 'tiempo' && !puestas
  return {
    seed: opciones.seed,
    bolsa: puestas ? [] : opciones.bolsa,
    // The sets open their 3-2-1 when the last secret is in (`ponerEn`).
    inicio: puestas ? 0 : opciones.ahora + MS_CUENTA_ATRAS,
    tableros: opciones.asientos.map((asiento) => tableroNuevo<I>(asiento)),
    cerradaEn: null,
    ...(opciones.encadenadas ? { encadenadas: true } : {}),
    ...(puestas
      ? { puestas: opciones.asientos.map((asiento) => ({ asiento, secreto: null })) }
      : {}),
    ...(opciones.largo !== undefined ? { largo: opciones.largo } : {}),
    ...(opciones.orden ? { orden: opciones.orden } : {}),
    ...(opciones.pasar && !conTiempo && !opciones.encadenadas ? { pasar: true } : {}),
    ...(conTiempo
      ? {
          modo: 'tiempo' as const,
          msLimite: (opciones.minutos ?? 5) * 60_000,
          vidas: opciones.vidas ? opciones.vidas : null,
        }
      : {
          msCastigo: (opciones.castigo ?? 2) * 60_000,
          msEspera: opciones.espera ? opciones.espera * 60_000 : null,
        }),
  }
}

/** A player joining a race already running: the race's clock, so they start behind. */
export function sumarJugador<I extends IntentoBase>(
  estado: EstadoCarrera<I>,
  asiento: number,
): EstadoCarrera<I> {
  if (estado.tableros.some((t) => t.asiento === asiento)) return estado
  // Nobody joins the sets late: their secret would be missing from every list.
  if (estado.puestas) return estado
  return { ...estado, tableros: [...estado.tableros, tableroNuevo<I>(asiento)] }
}

// ----------------------------------------------------------------- reading

export function modoDe(estado: EstadoCarrera<IntentoBase>): Modo {
  return estado.modo ?? 'palabras'
}

/** Epoch ms when a time-limit race stops for everyone; null for n secrets. */
export function finDelTiempo(estado: EstadoCarrera<IntentoBase>): number | null {
  return modoDe(estado) === 'tiempo' && estado.msLimite ? estado.inicio + estado.msLimite : null
}

/** How long this race's secrets are, in characters. */
export function largoDe(estado: EstadoCarrera<IntentoBase>): number {
  return estado.largo ?? [...estado.bolsa[0]].length
}

/** True while some player of «cada uno pone uno» has still to set theirs. */
export function porPoner(estado: EstadoCarrera<IntentoBase>): boolean {
  return estado.puestas !== undefined && estado.puestas.some((p) => p.secreto === null)
}

/**
 * The seats whose secrets this player guesses, in order: in «cada uno pone
 * uno», the seat after theirs and round the table (Mazo's call — nobody
 * chases the same secret as their neighbour at the same moment), never
 * their own. Empty in a race with one list.
 */
export function autoresDe(estado: EstadoCarrera<IntentoBase>, asiento: number): number[] {
  if (!estado.puestas) return []
  const orden = [...estado.puestas].map((p) => p.asiento).sort((a, b) => a - b)
  const despues = orden.filter((a) => a > asiento)
  const antes = orden.filter((a) => a < asiento)
  return [...despues, ...antes]
}

/** This player's list of secrets: the race's, or everyone else's. */
export function bolsaDe(estado: EstadoCarrera<IntentoBase>, asiento: number): readonly string[] {
  if (!estado.puestas) return estado.bolsa
  return autoresDe(estado, asiento).map(
    (autor) => estado.puestas!.find((p) => p.asiento === autor)!.secreto ?? '',
  )
}

export function tableroDe<I extends IntentoBase>(
  estado: EstadoCarrera<I>,
  asiento: number,
): TableroDe<I> | null {
  return estado.tableros.find((t) => t.asiento === asiento) ?? null
}

/** The place in the list of the secret this player is on (Phase 134). */
export function indiceEnJuego(tablero: TableroDe<IntentoBase>): number {
  return tablero.enJuego ?? tablero.terminadas.length
}

/** How many of the list this player has opened: every new one before the next. */
export function abiertasDe(tablero: TableroDe<IntentoBase>): number {
  return tablero.abiertas ?? tablero.terminadas.length + 1
}

/** Where each ended secret sits in the list: its own `indice`, or its place among them. */
export function indiceDe(terminada: { readonly indice?: number }, posicion: number): number {
  return terminada.indice ?? posicion
}

/** May a secret be set aside in this race (Phase 134). */
export function sePuedePasar(estado: EstadoCarrera<IntentoBase>): boolean {
  return estado.pasar === true && modoDe(estado) !== 'tiempo' && !estado.encadenadas
}

export function termino(tablero: TableroDe<IntentoBase>): boolean {
  return tablero.terminoEn !== null
}

/** This player can play no more: done, or the race is over for everyone. */
export function yaTermino(
  estado: EstadoCarrera<IntentoBase>,
  tablero: TableroDe<IntentoBase>,
  ahora: number,
): boolean {
  return termino(tablero) || cerrada(estado, ahora)
}

export function fallosDe(tablero: TableroDe<IntentoBase>): number {
  return tablero.terminadas.filter((p) => !p.acertada).length
}

export function acertadasDe(tablero: TableroDe<IntentoBase>): number {
  return tablero.terminadas.filter((p) => p.acertada).length
}

export function intentosTotales(tablero: TableroDe<IntentoBase>): number {
  return (
    tablero.terminadas.reduce((suma, p) => suma + p.intentos.length, 0) +
    tablero.intentos.length +
    (tablero.apartadas ?? []).reduce((suma, p) => suma + p.intentos.length, 0)
  )
}

/** When this player got their most recent secret, ms from the start. */
export function ultimaAcertadaEn(tablero: TableroDe<IntentoBase>): number | null {
  const acertadas = tablero.terminadas.filter((p) => p.acertada && p.en !== undefined)
  return acertadas.length > 0 ? acertadas[acertadas.length - 1].en! : null
}

/**
 * A player's time. n secrets: when they finished, plus the penalty per
 * missed one. Against the clock: when they got their last secret.
 */
export function tiempoDe(
  tablero: TableroDe<IntentoBase>,
  modo: Modo = 'palabras',
  msCastigo: number = MS_CASTIGO,
): number | null {
  if (modo === 'tiempo') return ultimaAcertadaEn(tablero)
  if (tablero.terminoEn === null) return null
  return tablero.terminoEn + fallosDe(tablero) * msCastigo
}

/** What a missed secret adds in this race, ms. */
export function castigoDe(estado: EstadoCarrera<IntentoBase>): number {
  return estado.msCastigo ?? MS_CASTIGO
}

/** Lives left in the time mode, or null when there are none to lose. */
export function vidasDe(
  estado: EstadoCarrera<IntentoBase>,
  tablero: TableroDe<IntentoBase>,
): number | null {
  if (modoDe(estado) !== 'tiempo' || !estado.vidas) return null
  return Math.max(0, estado.vidas - fallosDe(tablero))
}

/** How long this race waits after the first finish, ms; null for «sin límite». */
export function esperaDe(estado: EstadoCarrera<IntentoBase>): number | null {
  return estado.msEspera === undefined ? MS_HASTA_CERRAR : estado.msEspera
}

/**
 * Closed when every player still racing is done, when the host closed it,
 * when the time is up, or the wait after the first finish has passed.
 */
export function cerrada(estado: EstadoCarrera<IntentoBase>, ahora: number): boolean {
  if (estado.cerradaEn !== null) return true
  // The sets have not opened: nothing to close but by leaving (`retirarJugador`).
  if (porPoner(estado)) return false
  const fin = finDelTiempo(estado)
  if (fin !== null && ahora >= fin) return true
  const enCarrera = estado.tableros.filter((t) => !t.retirado)
  if (enCarrera.length > 0 && enCarrera.every(termino)) return true
  if (estado.tableros.length > 0 && estado.tableros.every((t) => t.retirado || termino(t))) {
    return true
  }
  // The wait for stragglers is the n-secrets race's; time has its own end.
  if (fin !== null) return false
  const espera = esperaDe(estado)
  if (espera === null) return false
  const primero = Math.min(
    ...estado.tableros.filter(termino).map((t) => estado.inicio + t.terminoEn!),
  )
  return Number.isFinite(primero) && ahora >= primero + espera
}

// ----------------------------------------------------------------- moving

export function cerrar<I extends IntentoBase>(estado: EstadoCarrera<I>, ahora: number): EstadoCarrera<I> {
  return estado.cerradaEn !== null ? estado : { ...estado, cerradaEn: ahora }
}

export function retirarJugador<I extends IntentoBase>(
  estado: EstadoCarrera<I>,
  asiento: number,
  ahora: number = Date.now(),
): EstadoCarrera<I> {
  let nuevo: EstadoCarrera<I> = {
    ...estado,
    tableros: estado.tableros.map((t) => (t.asiento === asiento ? { ...t, retirado: true } : t)),
  }
  if (!nuevo.puestas) return nuevo
  // «Cada uno pone uno»: leaving before it opens takes your secret with you,
  // and may be what the others were waiting for.
  if (porPoner(estado)) {
    nuevo = { ...nuevo, puestas: nuevo.puestas!.filter((p) => p.asiento !== asiento) }
    if (!porPoner(nuevo) && nuevo.puestas!.length >= 2) {
      nuevo = { ...nuevo, inicio: ahora + MS_CUENTA_ATRAS }
    }
  }
  // Once it is open your secret stays in the others' lists. With one player
  // left there is nobody to guess against: it closes, and they win (the
  // duel's rule).
  const quedan = nuevo.tableros.filter((t) => !t.retirado && nuevo.puestas!.some((p) => p.asiento === t.asiento))
  if (quedan.length < 2) nuevo = cerrar(nuevo, ahora)
  return nuevo
}

/**
 * Set your secret for the others, checked by the game's rule like a try.
 * Once every player has set theirs, the 3-2-1 starts.
 */
export function ponerEn<I extends IntentoBase>(
  regla: Regla<I>,
  estado: EstadoCarrera<I>,
  asiento: number,
  texto: string,
  ahora: number,
): { readonly ok: true; readonly estado: EstadoCarrera<I> } | { readonly ok: false; readonly code: string } {
  if (!estado.puestas) return { ok: false, code: 'NO_SE_PONE' }
  const tablero = tableroDe(estado, asiento)
  const puesta = estado.puestas.find((p) => p.asiento === asiento)
  if (!tablero || tablero.retirado || !puesta) return { ok: false, code: 'NO_JUEGAS' }
  if (estado.cerradaEn !== null) return { ok: false, code: 'CERRADA' }
  if (puesta.secreto !== null) return { ok: false, code: 'YA_PUSISTE' }
  const leido = regla.validar(texto, estado)
  if (!leido.ok) return leido
  let nuevo: EstadoCarrera<I> = {
    ...estado,
    puestas: estado.puestas.map((p) => (p.asiento === asiento ? { ...p, secreto: leido.palabra } : p)),
  }
  if (!porPoner(nuevo)) nuevo = { ...nuevo, inicio: ahora + MS_CUENTA_ATRAS }
  return { ok: true, estado: nuevo }
}

/** One try by one player, under a game's rule. Refused tries cost nothing. */
export function intentarEn<I extends IntentoBase>(
  regla: Regla<I>,
  estado: EstadoCarrera<I>,
  asiento: number,
  texto: string,
  ahora: number,
): ResultadoDeIntentoEn<I> {
  const tablero = tableroDe(estado, asiento)
  if (!tablero || tablero.retirado) return { ok: false, code: 'NO_JUEGAS' }
  if (porPoner(estado) || ahora < estado.inicio) return { ok: false, code: 'NO_EMPEZO' }
  if (termino(tablero)) return { ok: false, code: 'YA_TERMINASTE' }
  if (cerrada(estado, ahora)) return { ok: false, code: 'CERRADA' }

  const bolsa = bolsaDe(estado, asiento)
  const autores = autoresDe(estado, asiento)
  const enJuego = indiceEnJuego(tablero)
  const secreto = bolsa[enJuego]
  const leido = regla.validar(texto, estado, { tablero, secreto })
  if (!leido.ok) return leido
  const { palabra } = leido

  const intento = regla.intento(palabra, secreto, ahora - estado.inicio)
  const intentos = [...tablero.intentos, intento]
  const acerto = palabra === (regla.meta ? regla.meta(secreto) : secreto)
  const fin = acerto || (regla.maxIntentos !== null && intentos.length >= regla.maxIntentos)

  let nuevo: TableroDe<I> = { ...tablero, intentos }
  let terminada: Terminada<I> | null = null
  if (fin) {
    const autor = autores[enJuego]
    terminada = {
      palabra: secreto,
      acertada: acerto,
      intentos,
      en: ahora - estado.inicio,
      indice: enJuego,
      ...(autor !== undefined ? { autor } : {}),
      ...(regla.puntos ? { puntos: regla.puntos(intentos, secreto) } : {}),
    }
    const terminadas = [...tablero.terminadas, terminada]
    nuevo = {
      ...tablero,
      terminadas,
      intentos: [],
      terminoEn: terminadas.length === bolsa.length ? ahora - estado.inicio : null,
    }
    // Passing (Phase 134): the next new one, or — every one seen — the first set aside.
    if (sePuedePasar(estado) && nuevo.terminoEn === null) {
      nuevo = abrirSiguiente({ ...nuevo, abiertas: abiertasDe(tablero) }, bolsa.length)
    }
    // The last life gone: this player's race is over, with what they got.
    if (vidasDe(estado, nuevo) === 0) nuevo = { ...nuevo, terminoEn: ahora - estado.inicio }
    // Chained: the next secret opens with this one already played — solved
    // or missed — scored against the new one. Never the answer, since a list
    // never repeats. (Never with passing: chained races do not pass.)
    const siguiente = bolsa[terminadas.length]
    if (estado.encadenadas && nuevo.terminoEn === null && siguiente) {
      nuevo = { ...nuevo, intentos: [{ ...regla.intento(secreto, siguiente), encadenado: true }] }
    }
  }

  return {
    ok: true,
    estado: {
      ...estado,
      tableros: estado.tableros.map((t) => (t.asiento === asiento ? nuevo : t)),
    },
    intento,
    termino: terminada,
  }
}

/**
 * The next secret a board opens once the one in play is ended or set aside
 * (Phase 134): the next one never opened, or — every one opened — the first
 * set aside, with its tries back.
 */
function abrirSiguiente<I extends IntentoBase>(tablero: TableroDe<I>, total: number): TableroDe<I> {
  const abiertas = abiertasDe(tablero)
  if (abiertas < total) return { ...tablero, enJuego: abiertas, abiertas: abiertas + 1, intentos: [] }
  const [primera, ...resto] = tablero.apartadas ?? []
  if (!primera) return tablero
  return { ...tablero, enJuego: primera.indice, apartadas: resto, intentos: primera.intentos }
}

/**
 * Pass (Phase 134): set the secret in play aside, its tries kept, and open
 * the next — a new one, or the first set aside — or, with `hacia`, the one
 * set aside at that place in the list. Refused in a race without passing,
 * and when there is nothing else to open.
 */
export function pasarEn<I extends IntentoBase>(
  estado: EstadoCarrera<I>,
  asiento: number,
  ahora: number,
  hacia?: number,
): { readonly ok: true; readonly estado: EstadoCarrera<I> } | { readonly ok: false; readonly code: string } {
  const tablero = tableroDe(estado, asiento)
  if (!tablero || tablero.retirado) return { ok: false, code: 'NO_JUEGAS' }
  if (porPoner(estado) || ahora < estado.inicio) return { ok: false, code: 'NO_EMPEZO' }
  if (termino(tablero)) return { ok: false, code: 'YA_TERMINASTE' }
  if (cerrada(estado, ahora)) return { ok: false, code: 'CERRADA' }
  if (!sePuedePasar(estado)) return { ok: false, code: 'SIN_PASAR' }
  const total = bolsaDe(estado, asiento).length
  const actual = indiceEnJuego(tablero)
  const apartadas = tablero.apartadas ?? []
  if (hacia !== undefined && !apartadas.some((a) => a.indice === hacia)) return { ok: false, code: 'NADA_MAS' }
  if (hacia === undefined && abiertasDe(tablero) >= total && apartadas.length === 0) {
    return { ok: false, code: 'NADA_MAS' }
  }
  const aparte: TableroDe<I> = {
    ...tablero,
    abiertas: abiertasDe(tablero),
    apartadas: [...apartadas, { indice: actual, intentos: tablero.intentos }],
  }
  let nuevo: TableroDe<I>
  if (hacia !== undefined) {
    const elegida = apartadas.find((a) => a.indice === hacia)!
    nuevo = { ...aparte, enJuego: hacia, intentos: elegida.intentos, apartadas: aparte.apartadas!.filter((a) => a.indice !== hacia) }
  } else nuevo = abrirSiguiente(aparte, total)
  return { ok: true, estado: { ...estado, tableros: estado.tableros.map((t) => (t.asiento === asiento ? nuevo : t)) } }
}

// ---------------------------------------------------------------- ranking

export type Puesto = {
  readonly asiento: number
  readonly lugar: number
  readonly termino: boolean
  /**
   * n secrets: finished time with penalties, ms; null if not finished.
   * Time limit: when they got their last secret; null if they got none.
   */
  readonly tiempo: number | null
  readonly acertadas: number
  readonly fallos: number
  readonly intentos: number
  readonly retirado: boolean
  /** The score of the secrets ended, added up; 0 in a race without one. */
  readonly puntos: number
}

/**
 * n secrets: those who finished first, by time with penalties, ties to fewer
 * tries; then the rest by secrets got, then ended. Against the clock: the
 * most got, then whoever got there first, then fewer tries.
 */
export function clasificacion(estado: EstadoCarrera<IntentoBase>): Puesto[] {
  const modo = modoDe(estado)
  const porIntentos = estado.orden === 'intentos'
  const porPuntos = estado.orden === 'puntos'
  // In «cada uno pone uno» leaving loses: whoever left is behind everyone
  // who stayed (the duel's rule, for any number).
  const retiroPierde = estado.puestas !== undefined
  const filas = estado.tableros.map((t) => ({
    asiento: t.asiento,
    termino: termino(t),
    tiempo: tiempoDe(t, modo, castigoDe(estado)),
    acertadas: acertadasDe(t),
    fallos: fallosDe(t),
    intentos: intentosTotales(t),
    terminadas: t.terminadas.length,
    retirado: t.retirado,
    puntos: t.terminadas.reduce((suma, p) => suma + (p.puntos ?? 0), 0),
  }))
  filas.sort((a, b) => {
    if (retiroPierde && a.retirado !== b.retirado) return a.retirado ? 1 : -1
    if (modo === 'tiempo') {
      return (
        b.acertadas - a.acertadas ||
        (a.tiempo ?? Infinity) - (b.tiempo ?? Infinity) ||
        a.intentos - b.intentos
      )
    }
    if (a.termino !== b.termino) return a.termino ? -1 : 1
    if (a.termino && porIntentos) return a.intentos - b.intentos || a.tiempo! - b.tiempo!
    if (a.termino && porPuntos) return a.puntos - b.puntos || a.tiempo! - b.tiempo!
    if (a.termino) return a.tiempo! - b.tiempo! || a.intentos - b.intentos
    return b.acertadas - a.acertadas || b.terminadas - a.terminadas || a.intentos - b.intentos
  })
  return filas.map((fila, i) => ({
    asiento: fila.asiento,
    lugar: i + 1,
    termino: fila.termino,
    tiempo: fila.tiempo,
    acertadas: fila.acertadas,
    fallos: fila.fallos,
    intentos: fila.intentos,
    retirado: fila.retirado,
    puntos: fila.puntos,
  }))
}
