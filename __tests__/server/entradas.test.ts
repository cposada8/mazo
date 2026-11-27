// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'

/** Who came in and when (Phase 117): visits written, people counted. */

const ARCHIVO = join(tmpdir(), `mazo-entradas-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let entradas: typeof import('@/lib/server/entradas')

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  entradas = await import('@/lib/server/entradas')
}, 60_000)

describe('the panel’s entries', () => {
  it('lists every visit newest first, and each person with their count and last visit', async () => {
    const kari = { tipo: 'invitado' as const, id: 'invitado:k', nombre: 'Kari' }
    const ana = { tipo: 'usuario' as const, id: 'user_a', nombre: 'ana', correo: 'ana@ejemplo.com' }
    await entradas.anotarEntrada(kari, new Date('2026-11-20T10:00:00Z'))
    await entradas.anotarEntrada(ana, new Date('2026-11-21T10:00:00Z'))
    await entradas.anotarEntrada({ ...kari, nombre: 'Kari G.' }, new Date('2026-11-22T10:00:00Z'))

    const { entradas: visitas, personas, total } = await entradas.listarEntradas()
    expect(total).toBe(3)
    expect(visitas.map((v) => v.nombre)).toEqual(['Kari G.', 'ana', 'Kari'])
    expect(personas).toEqual([
      {
        quien: 'invitado:k',
        tipo: 'invitado',
        nombre: 'Kari G.',
        correo: null,
        visitas: 2,
        primera: Date.parse('2026-11-20T10:00:00Z'),
        ultima: Date.parse('2026-11-22T10:00:00Z'),
      },
      {
        quien: 'user_a',
        tipo: 'usuario',
        nombre: 'ana',
        correo: 'ana@ejemplo.com',
        visitas: 1,
        primera: Date.parse('2026-11-21T10:00:00Z'),
        ultima: Date.parse('2026-11-21T10:00:00Z'),
      },
    ])
  })
})
