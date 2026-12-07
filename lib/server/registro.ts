/**
 * What a signed-in player played (Phase 118): when a race closes, one
 * `PartidaJugada` per seat with a user behind it, and one `PalabraJugada`
 * per secret that player ended — guessed or missed, with every try. Guests
 * and bots leave nothing. The secret in play when the race closed was never
 * ended, and is not counted. Palabras since Phase 118; Punto y Fama's races
 * since Phase 121, on the same rows, told apart by `juego`.
 *
 * Written once: the request that sees the race close calls this, and the
 * unique keys refuse a second copy if two requests see it at once.
 */

import {
  type EstadoCarrera,
  type IntentoBase,
  autoresDe,
  clasificacion,
} from '@/lib/engine/comun/carrera'
import { prisma } from './db'

type Juego = 'palabras' | 'puntoyfama'

export function registrarPalabras(partidaId: string): Promise<void> {
  return registrarCarrera(partidaId, 'palabras')
}

/** Punto y Fama's races (Phase 121); its old duel is not one, and is not kept. */
export function registrarPuntoYFama(partidaId: string): Promise<void> {
  return registrarCarrera(partidaId, 'puntoyfama')
}

async function registrarCarrera(partidaId: string, juego: Juego): Promise<void> {
  const fila = await prisma.partida.findUnique({
    where: { id: partidaId },
    include: { asientos: true },
  })
  if (!fila || fila.juego !== juego || !fila.estado) return
  if (juego === 'puntoyfama' && fila.modo === 'duelo') return
  const conUsuario = fila.asientos.filter((a) => a.usuario)
  if (conUsuario.length === 0) return

  const estado = JSON.parse(fila.estado) as EstadoCarrera<IntentoBase>
  const puestos = clasificacion(estado)
  const alias = new Map(fila.asientos.map((a) => [a.indice, a.alias]))
  const jugadores = estado.tableros.length
  const largo = estado.largo ?? [...(estado.bolsa[0] ?? '')].length
  const modo = estado.puestas ? 'puestas' : (estado.modo ?? 'palabras')

  for (const asiento of conUsuario) {
    const tablero = estado.tableros.find((t) => t.asiento === asiento.indice)
    const puesto = puestos.find((p) => p.asiento === asiento.indice)
    if (!tablero || !puesto) continue
    const usuario = asiento.usuario!
    const autores = autoresDe(estado, asiento.indice)
    try {
      await prisma.$transaction([
        prisma.partidaJugada.create({
          data: {
            usuario,
            partidaId,
            juego,
            modo,
            largo,
            lugar: puesto.lugar,
            jugadores,
            // Alone there is nobody to beat (Mazo's call): played, not won.
            gano: puesto.lugar === 1 && jugadores > 1 && !tablero.retirado,
            palabras: tablero.terminadas.length,
            acertadas: puesto.acertadas,
            intentos: tablero.terminadas.reduce((suma, p) => suma + p.intentos.length, 0),
            retirado: tablero.retirado,
          },
        }),
        prisma.palabraJugada.createMany({
          data: tablero.terminadas.map((p, posicion) => ({
            usuario,
            partidaId,
            juego,
            // Its place in the list, not in the order ended (passing, Phase 134).
            indice: p.indice ?? posicion,
            palabra: p.palabra,
            largo,
            modo,
            autor: estado.puestas ? (alias.get(p.autor ?? autores[p.indice ?? posicion]) ?? null) : null,
            acertada: p.acertada,
            intentos: p.intentos.length,
            tries: JSON.stringify(p.intentos.map((i) => i.palabra)),
          })),
        }),
      ])
    } catch {
      // Already written by the request that got there first.
    }
  }
}
