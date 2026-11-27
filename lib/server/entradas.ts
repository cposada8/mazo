/**
 * Who came in and when (Phase 117): one row per visit through the door,
 * for the owner's panel — the owner, 2026-11-26: «me hace ilusión poder ver
 * si alguien más usa mi app y cuándo».
 */

import type { Quien } from './quien'
import { prisma } from './db'

/** Write one visit. Never throws: a visit not written must not keep anyone out. */
export async function anotarEntrada(quien: Quien, ahora = new Date()): Promise<void> {
  await prisma.entrada
    .create({
      data: {
        tipo: quien.tipo,
        quien: quien.id,
        nombre: quien.nombre,
        correo: quien.tipo === 'usuario' ? quien.correo : null,
        creadaEn: ahora,
      },
    })
    .catch(() => undefined)
}

export type EntradaDelPanel = {
  readonly tipo: 'usuario' | 'invitado'
  readonly nombre: string
  readonly correo: string | null
  readonly en: number
}

export type PersonaDelPanel = {
  readonly quien: string
  readonly tipo: 'usuario' | 'invitado'
  /** The name of their latest visit. */
  readonly nombre: string
  readonly correo: string | null
  readonly visitas: number
  readonly primera: number
  readonly ultima: number
}

/** The latest visits, and everyone who has ever come in with how often and when last. */
export async function listarEntradas(cuantas = 200): Promise<{
  entradas: EntradaDelPanel[]
  personas: PersonaDelPanel[]
  total: number
  /** The instant it was read: the ages on screen are measured against it. */
  ahora: number
}> {
  const ahora = Date.now()
  const [ultimas, grupos, total] = await Promise.all([
    prisma.entrada.findMany({ orderBy: { creadaEn: 'desc' }, take: cuantas }),
    prisma.entrada.groupBy({
      by: ['quien'],
      _count: { _all: true },
      _min: { creadaEn: true },
      _max: { creadaEn: true },
    }),
    prisma.entrada.count(),
  ])
  // Each person's latest name and email: the newest row of theirs.
  const ultimasDe = await prisma.entrada.findMany({
    where: { quien: { in: grupos.map((g) => g.quien) } },
    orderBy: { creadaEn: 'desc' },
    distinct: ['quien'],
  })
  const porQuien = new Map(ultimasDe.map((e) => [e.quien, e]))
  const personas = grupos
    .map((g) => {
      const ultima = porQuien.get(g.quien)!
      return {
        quien: g.quien,
        tipo: ultima.tipo as 'usuario' | 'invitado',
        nombre: ultima.nombre,
        correo: ultima.correo,
        visitas: g._count._all,
        primera: g._min.creadaEn!.getTime(),
        ultima: g._max.creadaEn!.getTime(),
      }
    })
    .sort((a, b) => b.ultima - a.ultima)
  return {
    entradas: ultimas.map((e) => ({
      tipo: e.tipo as 'usuario' | 'invitado',
      nombre: e.nombre,
      correo: e.correo,
      en: e.creadaEn.getTime(),
    })),
    personas,
    total,
    ahora,
  }
}
