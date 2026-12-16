// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'
import { aceptadasDe } from '@/lib/engine/comun/diccionario/listas'
import { caminoMasCorto, grafoDe } from '@/lib/engine/camino'

/** The dictionary by hand, from the panel (Phase 147). */

const ARCHIVO = join(tmpdir(), `mazo-diccionario-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let dic: typeof import('@/lib/server/diccionario')

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  dic = await import('@/lib/server/diccionario')
}, 60_000)

describe('the panel’s hand on the dictionary', () => {
  it('tells where a word stands', async () => {
    expect((await dic.consultarPalabra('perro'))).toMatchObject({ palabra: 'PERRO', origen: 'respuesta', juega: true })
    expect(await dic.consultarPalabra('LIGAN')).toMatchObject({ origen: 'en-juego', juega: true })
    expect(await dic.consultarPalabra('ACLLA')).toMatchObject({ origen: 'retirada', juega: false })
    expect(await dic.consultarPalabra('LARRA')).toMatchObject({ origen: 'excluida', juega: false, motivoEnCodigo: 'un apellido' })
    expect(await dic.consultarPalabra('QWXYZ')).toMatchObject({ origen: 'no-existe', juega: false })
    expect(await dic.consultarPalabra('NO')).toBeNull()
  })

  it('keeps a word out and lets it back in, and Camino’s graph follows', async () => {
    expect(grafoDe(5).palabras.has('LIGAN')).toBe(true)
    const fuera = await dic.ajustarPalabra('LIGAN', 'fuera', 'prueba')
    expect(fuera).toMatchObject({ ok: true, estado: { juega: false, ajuste: { accion: 'fuera', motivo: 'prueba' } } })
    expect(aceptadasDe(5).has('LIGAN')).toBe(false)
    expect(grafoDe(5).palabras.has('LIGAN')).toBe(false)

    // Back where its list puts it: no edit left behind.
    const vuelta = await dic.ajustarPalabra('LIGAN', 'dentro')
    expect(vuelta).toMatchObject({ ok: true, estado: { juega: true, ajuste: null } })
    expect(grafoDe(5).palabras.has('LIGAN')).toBe(true)
    expect((await dic.listarAjustes()).map((a) => a.palabra)).not.toContain('LIGAN')
  })

  it('lets a retired word, a hand-excluded one or a new one in; never keeps an answer out', async () => {
    for (const p of ['ACLLA', 'LARRA', 'QWXYZ']) {
      expect(await dic.ajustarPalabra(p, 'dentro')).toMatchObject({ ok: true, estado: { juega: true } })
      expect(aceptadasDe(5).has(p)).toBe(true)
    }
    expect(await dic.ajustarPalabra('PERRO', 'fuera')).toEqual({ ok: false, code: 'ES_RESPUESTA' })
    expect(aceptadasDe(5).has('PERRO')).toBe(true)
    const lista = await dic.listarAjustes()
    expect(lista.map((a) => a.palabra)).toEqual(expect.arrayContaining(['ACLLA', 'LARRA', 'QWXYZ', 'ADIO', 'MUTO']))
    for (const p of ['ACLLA', 'LARRA', 'QWXYZ']) await dic.ajustarPalabra(p, 'fuera')
    expect(aceptadasDe(5).has('ACLLA')).toBe(false)
  })

  it('browses the retired words by length and start', async () => {
    const { palabras, total } = await dic.buscarRetiradas(5, 'acl')
    expect(palabras).toContain('ACLLA')
    expect(total).toBe(palabras.length)
    expect((await dic.buscarRetiradas(5, '')).palabras).toHaveLength(240)
  })

  it('builds the whole dictionary for the panel’s search, ACLLA and all (Phase 149)', async () => {
    const completo = await dic.grafoCompletoDe(5)
    expect(completo.palabras.has('ACLLA')).toBe(true)
    expect(completo.palabras.has('LARRA')).toBe(true)
    expect(completo.palabras.size).toBe(10836)
    expect(grafoDe(5).palabras.has('ACLLA')).toBe(false)
    expect(caminoMasCorto(completo, 'ACLLA', 'AULLA')).toEqual(['ACLLA', 'AULLA'])
    // The game's graph is untouched by it.
    expect(grafoDe(5).palabras.size).toBe(aceptadasDe(5).size)
  })
})
