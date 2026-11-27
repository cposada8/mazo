/**
 * What a signed-in player played (Phase 118): when a Palabras race closes,
 * one `PartidaJugada` per seat with a user behind it, and one `PalabraJugada`
 * per word that player ended — guessed or missed, with every try. Guests
 * and bots leave nothing. The word in play when the race closed was never
 * ended, and is not counted.
 *
 * Written once: the request that sees the race close calls this, and the
 * unique keys refuse a second copy if two requests see it at once.
 */

import {
  type EstadoPalabras,
  autoresDe,
  clasificacion,
} from '@/lib/engine/palabras'
import { prisma } from './db'

export async function registrarPalabras(partidaId: string): Promise<void> {
  const fila = await prisma.partida.findUnique({
    where: { id: partidaId },
    include: { asientos: true },
  })
  if (!fila || fila.juego !== 'palabras' || !fila.estado) return
  const conUsuario = fila.asientos.filter((a) => a.usuario)
  if (conUsuario.length === 0) return

  const estado = JSON.parse(fila.estado) as EstadoPalabras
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
          data: tablero.terminadas.map((p, indice) => ({
            usuario,
            partidaId,
            indice,
            palabra: p.palabra,
            largo,
            modo,
            autor: estado.puestas ? (alias.get(p.autor ?? autores[indice]) ?? null) : null,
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
