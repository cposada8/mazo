// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'

/** Your statistics (Phase 119): every number from the rows Phase 118 keeps. */

const ARCHIVO = join(tmpdir(), `mazo-estadisticas-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let estadisticas: typeof import('@/lib/server/estadisticas')
let prisma: typeof import('@/lib/server/db').prisma

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  estadisticas = await import('@/lib/server/estadisticas')
  prisma = (await import('@/lib/server/db')).prisma
}, 60_000)

function palabra(partidaId: string, indice: number, p: string, acertada: boolean, tries: string[], extra = {}) {
  return {
    usuario: 'u',
    partidaId,
    indice,
    palabra: p,
    largo: 5,
    modo: 'palabras',
    acertada,
    intentos: tries.length,
    tries: JSON.stringify(tries),
    ...extra,
  }
}

describe('the numbers', () => {
  it('adds up partidas, words, the spread, the words used and the table by word', async () => {
    const partida = (id: string, gano: boolean) => ({
      usuario: 'u',
      partidaId: id,
      modo: 'palabras',
      largo: 5,
      lugar: gano ? 1 : 2,
      jugadores: 2,
      gano,
      palabras: 2,
      acertadas: 1,
      intentos: 4,
    })
    await prisma.partidaJugada.createMany({ data: [partida('p1', true), partida('p2', false), partida('p3', true)] })
    await prisma.palabraJugada.createMany({
      data: [
        palabra('p1', 0, 'PERRO', true, ['CASAS', 'PERRO']),
        palabra('p1', 1, 'GATOS', false, ['CASAS', 'MANOS', 'LIBRO', 'PLAYA', 'COMER', 'NUBES']),
        palabra('p2', 0, 'PERRO', true, ['PERRO']),
        palabra('p3', 0, 'COMER', true, ['CASAS', 'COMER', 'X', 'Y'].slice(0, 2), { autor: 'Kari', modo: 'puestas' }),
        { ...palabra('p3', 1, 'ARBOLES', true, ['ARBOLES']), largo: 7 },
      ],
    })

    const e = await estadisticas.estadisticasDe('u')
    expect(e).toMatchObject({ largo: 5, largos: [5, 7], partidas: 3, ganadas: 2, palabras: 4, acertadas: 3 })
    expect(e.reparto).toEqual([1, 2, 0, 0, 0, 0, 1])
    expect(e.masUsadas[0]).toEqual({ palabra: 'CASAS', veces: 3 })
    const perro = e.tabla.find((f) => f.palabra === 'PERRO')!
    expect(perro).toMatchObject({ intentada: 2, ganada: 2, perdida: 0, promedio: 1.5, autores: [] })
    expect(e.tabla.find((f) => f.palabra === 'GATOS')).toMatchObject({ intentada: 1, ganada: 0, perdida: 1, promedio: 6 })
    expect(e.tabla.find((f) => f.palabra === 'COMER')!.autores).toEqual(['Kari'])

    const siete = await estadisticas.estadisticasDe('u', 7)
    expect(siete).toMatchObject({ largo: 7, palabras: 1, acertadas: 1 })
    expect(await estadisticas.estadisticasDe('nadie')).toMatchObject({ partidas: 0, palabras: 0, tabla: [] })
  })
})

describe('Punto y Fama (Phase 122)', () => {
  const numero = (partidaId: string, indice: number, intentos: number, extra = {}) => ({
    usuario: 'pf',
    juego: 'puntoyfama',
    partidaId,
    indice,
    palabra: String(1000 + indice),
    largo: 4,
    modo: 'palabras',
    acertada: true,
    intentos,
    tries: '[]',
    ...extra,
  })

  it('counts numbers guessed, the average, the best and the spread, apart from Palabras', async () => {
    await prisma.partidaJugada.createMany({
      data: ['n1', 'n2'].map((id, i) => ({
        usuario: 'pf',
        juego: 'puntoyfama',
        partidaId: id,
        modo: 'palabras',
        largo: 4,
        lugar: i + 1,
        jugadores: 2,
        gano: i === 0,
        palabras: 2,
        acertadas: 2,
        intentos: 10,
      })),
    })
    await prisma.palabraJugada.createMany({
      data: [
        numero('n1', 0, 3),
        numero('n1', 1, 7),
        numero('n2', 0, 7),
        numero('n2', 1, 21),
        numero('n2', 2, 9, { acertada: false }),
        numero('n3', 0, 2, { largo: 5 }),
        // A Palabras word under the same user is not a number.
        { ...numero('p9', 0, 1), juego: 'palabras', palabra: 'PERRO', largo: 5 },
      ],
    })
    const e = await estadisticas.estadisticasPF('pf')
    expect(e).toMatchObject({ largo: 4, largos: [4, 5], numeros: 5, adivinados: 4, mejor: 3, sinAdivinar: 1, partidas: 2, ganadas: 1 })
    expect(e.promedio).toBe((3 + 7 + 7 + 21) / 4)
    // 1–15, the 21 folded into the last bar.
    expect(e.reparto).toHaveLength(15)
    expect(e.reparto[2]).toBe(1)
    expect(e.reparto[6]).toBe(2)
    expect(e.reparto[14]).toBe(1)

    expect((await estadisticas.estadisticasPF('pf', 5)).reparto).toEqual([0, 1])
    expect(await estadisticas.estadisticasPF('nadie')).toMatchObject({ numeros: 0, promedio: null, reparto: [] })
    // Palabras sees only its word.
    expect(await estadisticas.estadisticasDe('pf')).toMatchObject({ palabras: 1, partidas: 0 })
  })
})
