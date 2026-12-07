// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'
import { CONFIG_POR_DEFECTO } from '@/lib/engine'
import type { EstadoPalabras } from '@/lib/engine/palabras'

/**
 * What a signed-in player played (Phase 118): written once when the race
 * closes, for users only, with every ended word and its tries.
 */

const ARCHIVO = join(tmpdir(), `mazo-registro-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let partidas: typeof import('@/lib/server/partidas')
let carrera: typeof import('@/lib/server/palabras')
let pf: typeof import('@/lib/server/puntoyfama')
let prisma: typeof import('@/lib/server/db').prisma

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  partidas = await import('@/lib/server/partidas')
  carrera = await import('@/lib/server/palabras')
  pf = await import('@/lib/server/puntoyfama')
  prisma = (await import('@/lib/server/db')).prisma
}, 60_000)

async function estadoDe(codigo: string) {
  const fila = await prisma.partida.findUnique({ where: { codigo } })
  return { fila: fila!, estado: JSON.parse(fila!.estado!) as EstadoPalabras }
}

describe('a finished race, kept', () => {
  it('writes each user’s partida and ended words once; a guest leaves nothing', async () => {
    const { codigo } = await partidas.crearPartida({
      secreto: 'ana',
      alias: 'Ana',
      juego: 'palabras',
      config: CONFIG_POR_DEFECTO,
      usuario: 'user_ana',
    })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana', palabras: 2 })
    await partidas.unirse({ codigo, secreto: 'leo', alias: 'Leo', usuario: 'user_leo' })
    await partidas.unirse({ codigo, secreto: 'kari', alias: 'Kari' })
    await partidas.empezar({ codigo, secreto: 'ana', seed: 'registro' })
    const { estado, fila } = await estadoDe(codigo)
    const [primera, segunda] = estado.bolsa
    const t = estado.inicio + 10

    // Ana: the first at once, the second after a wrong try. Leo: both at once.
    // Kari (a guest) gets the first, and leaves.
    const otra = segunda === 'PERRO' ? 'GATOS' : 'PERRO'
    for (const [quien, texto, en] of [
      ['ana', primera, t],
      ['ana', otra, t + 1],
      ['ana', segunda, t + 2],
      ['leo', primera, t + 3],
      ['kari', primera, t + 4],
    ] as const) {
      const r = await carrera.intentarEnCarrera(codigo, quien, texto, en)
      expect(r.ok).toBe(true)
    }
    await partidas.abandonar({ codigo, secreto: 'kari' })
    expect(await prisma.partidaJugada.count({ where: { partidaId: fila.id } })).toBe(0)
    const ultima = await carrera.intentarEnCarrera(codigo, 'leo', segunda, t + 5)
    expect(ultima.ok && ultima.mesa.vista.cerrada).toBe(true)

    // A read after the close writes nothing again.
    await carrera.leerCarrera(codigo, 'ana', t + 100)

    const jugadas = await prisma.partidaJugada.findMany({ where: { partidaId: fila.id }, orderBy: { lugar: 'asc' } })
    expect(jugadas.map((j) => [j.usuario, j.lugar, j.gano, j.palabras, j.acertadas, j.intentos])).toEqual([
      ['user_ana', 1, true, 2, 2, 3],
      ['user_leo', 2, false, 2, 2, 2],
    ])
    const palabras = await prisma.palabraJugada.findMany({
      where: { partidaId: fila.id, usuario: 'user_ana' },
      orderBy: { indice: 'asc' },
    })
    expect(palabras.map((p) => [p.palabra, p.acertada, p.intentos, JSON.parse(p.tries)])).toEqual([
      [primera, true, 1, [primera]],
      [segunda, true, 2, [otra, segunda]],
    ])
    expect(await prisma.palabraJugada.count({ where: { partidaId: fila.id } })).toBe(4)
  })

  it('in «cada uno pone una», each word knows who set it', async () => {
    const { codigo } = await partidas.crearPartida({
      secreto: 'p1',
      alias: 'Uno',
      juego: 'palabras',
      config: CONFIG_POR_DEFECTO,
      usuario: 'user_uno',
    })
    await partidas.actualizarAjustes({ codigo, secreto: 'p1', modo: 'puestas' })
    await partidas.unirse({ codigo, secreto: 'p2', alias: 'Dos' })
    await partidas.empezar({ codigo, secreto: 'p1', seed: 's' })
    const T = Date.now()
    await carrera.ponerEnCarrera(codigo, 'p1', 'PERRO', T)
    const abierta = await carrera.ponerEnCarrera(codigo, 'p2', 'GATOS', T)
    const t = abierta.ok ? abierta.mesa.vista.inicio + 10 : 0
    await carrera.intentarEnCarrera(codigo, 'p1', 'GATOS', t)
    await carrera.intentarEnCarrera(codigo, 'p2', 'PERRO', t + 1)
    const { fila } = await estadoDe(codigo)
    const [palabra] = await prisma.palabraJugada.findMany({ where: { partidaId: fila.id } })
    expect(palabra).toMatchObject({ usuario: 'user_uno', palabra: 'GATOS', autor: 'Dos', modo: 'puestas' })
  })
})

describe('Punto y Fama, kept too (Phase 121)', () => {
  it('a race of numbers leaves each user’s partida and numbers, under its game', async () => {
    const { codigo } = await partidas.crearPartida({
      secreto: 'ana',
      alias: 'Ana',
      juego: 'puntoyfama',
      config: CONFIG_POR_DEFECTO,
      usuario: 'user_pf',
    })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana', palabras: 2 })
    await partidas.unirse({ codigo, secreto: 'kari', alias: 'Kari' })
    await partidas.empezar({ codigo, secreto: 'ana', seed: 'pf' })
    const { fila, estado } = await estadoDe(codigo)
    const [a, b] = estado.bolsa
    const t = estado.inicio + 10
    const otro = [...'0123456789'].filter((d) => !b.includes(d)).slice(0, b.length).join('')
    for (const [quien, texto, en] of [
      ['ana', a, t],
      ['ana', otro, t + 1],
      ['ana', b, t + 2],
      ['kari', a, t + 3],
      ['kari', b, t + 4],
    ] as const) {
      const r = await pf.intentarEnCarreraPF(codigo, quien, texto, en)
      expect(r.ok).toBe(true)
    }
    await pf.leerCarreraPF(codigo, 'ana', t + 100)

    const [jugada] = await prisma.partidaJugada.findMany({ where: { partidaId: fila.id } })
    expect(jugada).toMatchObject({ usuario: 'user_pf', juego: 'puntoyfama', largo: b.length, palabras: 2, acertadas: 2, intentos: 3 })
    const numeros = await prisma.palabraJugada.findMany({ where: { partidaId: fila.id }, orderBy: { indice: 'asc' } })
    expect(numeros.map((n) => [n.juego, n.palabra, n.intentos, JSON.parse(n.tries)])).toEqual([
      ['puntoyfama', a, 1, [a]],
      ['puntoyfama', b, 2, [otro, b]],
    ])
  })

  it('a leave that closes the race keeps what was played', async () => {
    const { codigo } = await partidas.crearPartida({
      secreto: 'leo',
      alias: 'Leo',
      juego: 'puntoyfama',
      config: CONFIG_POR_DEFECTO,
      usuario: 'user_leo_pf',
    })
    await partidas.actualizarAjustes({ codigo, secreto: 'leo', palabras: 3 })
    await partidas.unirse({ codigo, secreto: 'kari', alias: 'Kari' })
    await partidas.empezar({ codigo, secreto: 'leo', seed: 'pf2' })
    const { fila, estado } = await estadoDe(codigo)
    await pf.intentarEnCarreraPF(codigo, 'leo', estado.bolsa[0], estado.inicio + 10)
    await partidas.abandonar({ codigo, secreto: 'leo' })
    await partidas.abandonar({ codigo, secreto: 'kari' })
    expect(await prisma.palabraJugada.count({ where: { partidaId: fila.id, juego: 'puntoyfama' } })).toBe(1)
    expect(await prisma.partidaJugada.count({ where: { partidaId: fila.id } })).toBe(1)
  })
})

describe('passing (Phase 134)', () => {
  it('is the host’s to turn on; a word passed and come back to is kept at its place in the list', async () => {
    const { codigo } = await partidas.crearPartida({
      secreto: 'sol',
      alias: 'Sol',
      juego: 'palabras',
      config: CONFIG_POR_DEFECTO,
      usuario: 'user_sol',
    })
    expect((await prisma.partida.findUnique({ where: { codigo } }))!.pasar).toBe(false)
    await partidas.actualizarAjustes({ codigo, secreto: 'sol', palabras: 2, pasar: true })
    await partidas.empezar({ codigo, secreto: 'sol', seed: 'pasar' })
    const { estado, fila } = await estadoDe(codigo)
    const [primera, segunda] = estado.bolsa
    const t = estado.inicio + 10
    const pase = await carrera.pasarEnCarrera(codigo, 'sol', undefined, t)
    expect(pase.ok && pase.mesa.vista.propio).toMatchObject({ enJuego: 1, apartadas: [{ indice: 0 }] })
    expect((await carrera.intentarEnCarrera(codigo, 'sol', segunda, t + 1)).ok).toBe(true)
    const ultima = await carrera.intentarEnCarrera(codigo, 'sol', primera, t + 2)
    expect(ultima.ok && ultima.mesa.vista.cerrada).toBe(true)
    const palabras = await prisma.palabraJugada.findMany({ where: { partidaId: fila.id }, orderBy: { indice: 'asc' } })
    expect(palabras.map((p) => [p.indice, p.palabra])).toEqual([
      [0, primera],
      [1, segunda],
    ])
  })

  it('is refused when the host left it off', async () => {
    const { codigo } = await partidas.crearPartida({ secreto: 'mar', alias: 'Mar', juego: 'palabras', config: CONFIG_POR_DEFECTO })
    await partidas.empezar({ codigo, secreto: 'mar', seed: 'sin' })
    const { estado } = await estadoDe(codigo)
    expect(await carrera.pasarEnCarrera(codigo, 'mar', undefined, estado.inicio + 10)).toEqual({ ok: false, code: 'SIN_PASAR' })
  })
})

