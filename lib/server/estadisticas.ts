/**
 * A signed-in player's Palabras numbers (Phase 119), from what Phase 118
 * kept: the summary, the spread of tries, the words guessed, the words most
 * used as tries, and their table by word — all for one word length.
 */

import { prisma } from './db'

export type FilaDePalabra = {
  readonly palabra: string
  readonly intentada: number
  readonly ganada: number
  readonly perdida: number
  /** Average tries over the times it was played. */
  readonly promedio: number
  /** Who set it, in «cada uno pone una»; empty for words drawn. */
  readonly autores: readonly string[]
  /** Epoch ms it was last played. */
  readonly ultima: number
}

export type Estadisticas = {
  readonly largo: number
  /** Lengths this player has played, for the tabs. */
  readonly largos: readonly number[]
  readonly partidas: number
  readonly ganadas: number
  readonly palabras: number
  readonly acertadas: number
  /** Index 0 is «in 1 try»; the last is «missed». Six tries and a miss. */
  readonly reparto: readonly number[]
  readonly adivinadas: readonly { palabra: string; intentos: number; en: number }[]
  readonly masUsadas: readonly { palabra: string; veces: number }[]
  readonly tabla: readonly FilaDePalabra[]
}

const INTENTOS = 6

export async function estadisticasDe(usuario: string, largoPedido?: number): Promise<Estadisticas> {
  const largos = (
    await prisma.palabraJugada.findMany({ where: { usuario }, distinct: ['largo'], select: { largo: true } })
  )
    .map((f) => f.largo)
    .sort((a, b) => a - b)
  const largo = largoPedido && largos.includes(largoPedido) ? largoPedido : (largos.includes(5) ? 5 : (largos[0] ?? 5))

  const [partidas, filas] = await Promise.all([
    prisma.partidaJugada.findMany({ where: { usuario, largo }, select: { gano: true } }),
    // A partida's words are written together: within one, the later word first.
    prisma.palabraJugada.findMany({
      where: { usuario, largo },
      orderBy: [{ creadaEn: 'desc' }, { indice: 'desc' }],
    }),
  ])

  const reparto = Array.from({ length: INTENTOS + 1 }, () => 0)
  const usos = new Map<string, number>()
  const porPalabra = new Map<
    string,
    { intentada: number; ganada: number; intentos: number; autores: Set<string>; ultima: number }
  >()
  for (const f of filas) {
    reparto[f.acertada ? Math.min(f.intentos, INTENTOS) - 1 : INTENTOS]++
    for (const intento of JSON.parse(f.tries) as string[]) usos.set(intento, (usos.get(intento) ?? 0) + 1)
    const fila = porPalabra.get(f.palabra) ?? {
      intentada: 0,
      ganada: 0,
      intentos: 0,
      autores: new Set<string>(),
      ultima: 0,
    }
    fila.intentada++
    if (f.acertada) fila.ganada++
    fila.intentos += f.intentos
    if (f.autor) fila.autores.add(f.autor)
    fila.ultima = Math.max(fila.ultima, f.creadaEn.getTime())
    porPalabra.set(f.palabra, fila)
  }

  return {
    largo,
    largos,
    partidas: partidas.length,
    ganadas: partidas.filter((p) => p.gano).length,
    palabras: filas.length,
    acertadas: filas.filter((f) => f.acertada).length,
    reparto,
    adivinadas: filas
      .filter((f) => f.acertada)
      .slice(0, 50)
      .map((f) => ({ palabra: f.palabra, intentos: f.intentos, en: f.creadaEn.getTime() })),
    masUsadas: [...usos.entries()]
      .map(([palabra, veces]) => ({ palabra, veces }))
      .sort((a, b) => b.veces - a.veces || a.palabra.localeCompare(b.palabra))
      .slice(0, 15),
    tabla: [...porPalabra.entries()].map(([palabra, f]) => ({
      palabra,
      intentada: f.intentada,
      ganada: f.ganada,
      perdida: f.intentada - f.ganada,
      promedio: f.intentos / f.intentada,
      autores: [...f.autores],
      ultima: f.ultima,
    })),
  }
}
