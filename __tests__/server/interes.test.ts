// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'

/** Palabras de interés (Phase 123): a star that toggles, real words only, per user. */

const ARCHIVO = join(tmpdir(), `mazo-interes-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let interes: typeof import('@/lib/server/interes')

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  interes = await import('@/lib/server/interes')
}, 60_000)

describe('the words', () => {
  it('takes real words of any length the games play — Camino’s four letters too — in play form', () => {
    expect(interes.palabraValida(' perro ')).toBe('PERRO')
    expect(interes.palabraValida('taza')).toBe('TAZA')
    expect(interes.palabraValida('XQZW')).toBeNull()
    expect(interes.palabraValida('ARBOLES')).toBe('ARBOLES')
    expect(interes.palabraValida('XQZWK')).toBeNull()
    expect(interes.palabraValida('SOL')).toBeNull()
    expect(interes.palabraValida('PÉRRO')).toBeNull()
    expect(interes.palabraValida(42)).toBeNull()
  })
})

describe('the star', () => {
  it('stars, lists newest first, unstars, and keeps each user apart', async () => {
    expect(await interes.alternarInteres('ana', 'PERRO', 'partida')).toBe(true)
    await new Promise((r) => setTimeout(r, 5))
    expect(await interes.alternarInteres('ana', 'GATOS', 'estadisticas')).toBe(true)
    expect(await interes.alternarInteres('leo', 'PERRO', 'partida')).toBe(true)

    const lista = await interes.listarInteres('ana')
    expect(lista.map((p) => [p.palabra, p.largo, p.origen])).toEqual([
      ['GATOS', 5, 'estadisticas'],
      ['PERRO', 5, 'partida'],
    ])
    expect(await interes.alternarInteres('ana', 'PERRO', 'estadisticas')).toBe(false)
    expect((await interes.listarInteres('ana')).map((p) => p.palabra)).toEqual(['GATOS'])
    expect((await interes.listarInteres('leo')).map((p) => p.palabra)).toEqual(['PERRO'])
  })
})
