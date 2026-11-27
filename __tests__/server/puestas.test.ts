// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'
import { CONFIG_POR_DEFECTO } from '@/lib/engine'

/**
 * «Cada uno pone uno» through the platform (Phases 112–114): the lobby, each
 * seat setting its secret, the race over the others', and what every
 * response holds — never somebody else's secret before the end.
 */

const ARCHIVO = join(tmpdir(), `mazo-puestas-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let partidas: typeof import('@/lib/server/partidas')
let palabras: typeof import('@/lib/server/palabras')
let pf: typeof import('@/lib/server/puntoyfama')

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  partidas = await import('@/lib/server/partidas')
  palabras = await import('@/lib/server/palabras')
  pf = await import('@/lib/server/puntoyfama')
}, 60_000)

async function mesa(juego: 'palabras' | 'puntoyfama', gente: string[]) {
  const { codigo } = await partidas.crearPartida({
    secreto: gente[0],
    alias: gente[0],
    juego,
    config: CONFIG_POR_DEFECTO,
  })
  await partidas.actualizarAjustes({ codigo, secreto: gente[0], modo: 'puestas' })
  for (const quien of gente.slice(1)) await partidas.unirse({ codigo, secreto: quien, alias: quien })
  return codigo
}

function ok<T>(r: { ok: true; mesa: T } | { ok: false; code: string }): T {
  if (!r.ok) throw new Error(r.code)
  return r.mesa
}

describe('Palabras: cada uno pone una', () => {
  it('needs two people to start', async () => {
    const codigo = await mesa('palabras', ['sola'])
    expect(await partidas.empezar({ codigo, secreto: 'sola', seed: 's' })).toEqual({
      ok: false,
      code: 'MESA_MUY_CHICA',
    })
  })

  it('three phones set, guess the other two, and nobody sees a word early', async () => {
    const gente = ['ana', 'leo', 'eva']
    const suyas: Record<string, string> = { ana: 'PERRO', leo: 'GATOS', eva: 'COMER' }
    const codigo = await mesa('palabras', gente)
    expect((await partidas.cargarPorCodigo(codigo))!.modo).toBe('puestas')
    const empezada = await partidas.empezar({ codigo, secreto: 'ana', seed: 's' })
    expect(empezada.ok).toBe(true)

    // Nobody joins once it has started.
    expect(await partidas.unirse({ codigo, secreto: 'tarde', alias: 'tarde' })).toEqual({
      ok: false,
      code: 'YA_EMPEZO',
    })

    const T = Date.now()
    expect(await palabras.ponerEnCarrera(codigo, 'ana', 'XQZWK', T)).toEqual({
      ok: false,
      code: 'NO_ES_PALABRA',
    })
    let vista = ok(await palabras.ponerEnCarrera(codigo, 'ana', 'perro', T)).vista
    expect(vista.puestas).toMatchObject({ abierta: false, mia: 'PERRO' })
    ok(await palabras.ponerEnCarrera(codigo, 'leo', 'GATOS', T))
    // Before the last word: no response holds anyone else's.
    for (const quien of gente) {
      const texto = JSON.stringify(await palabras.leerCarrera(codigo, quien, T))
      for (const otro of gente) if (otro !== quien) expect(texto).not.toContain(suyas[otro])
    }
    vista = ok(await palabras.ponerEnCarrera(codigo, 'eva', 'COMER', T)).vista
    expect(vista.puestas!.abierta).toBe(true)

    const jugar = vista.inicio + 10
    const listas: Record<string, string[]> = { ana: ['GATOS', 'COMER'], leo: ['COMER', 'PERRO'], eva: ['PERRO', 'GATOS'] }
    for (const quien of gente) {
      const [primera, segunda] = listas[quien]
      const leida = ok(await palabras.intentarEnCarrera(codigo, quien, primera, jugar)).vista
      // Still playing: the rivals' words are not in the response.
      if (quien === 'ana') {
        // Eva's word, not yet guessed, is nowhere; ana's own is hers to see.
        expect(JSON.stringify(leida)).not.toContain('COMER')
        expect(leida.puestas!.mia).toBe('PERRO')
      }
      ok(await palabras.intentarEnCarrera(codigo, quien, segunda, jugar + 1))
    }
    const final = ok(await palabras.leerCarrera(codigo, 'ana', jugar + 10)).vista
    expect(final.cerrada).toBe(true)
    expect(final.total).toBe(2)
    const deLeo = final.rivales.find((r) => r.asiento === 1)!.palabras!
    expect(deLeo.map((p) => [p.palabra, p.autor])).toEqual([
      ['COMER', 2],
      ['PERRO', 0],
    ])
  })
})

describe('Punto y Fama: cada uno pone uno', () => {
  it('four phones set numbers and each guesses three; fewer tries wins', async () => {
    const gente = ['uno', 'dos', 'tres', 'cuatro']
    const numeros = ['1234', '5678', '9012', '3456']
    const codigo = await mesa('puntoyfama', gente)
    expect((await partidas.empezar({ codigo, secreto: 'uno', seed: 's' })).ok).toBe(true)
    const T = Date.now()
    expect(await pf.ponerEnCarreraPF(codigo, 'uno', '1123', T)).toEqual({ ok: false, code: 'REPETIDO' })
    let vista = null as null | Awaited<ReturnType<typeof pf.leerCarreraPF>>
    for (const [i, quien] of gente.entries()) vista = await pf.ponerEnCarreraPF(codigo, quien, numeros[i], T)
    const abierta = ok(vista!).vista
    expect(abierta.puestas!.abierta).toBe(true)
    const jugar = abierta.inicio + 10
    for (const [i, quien] of gente.entries()) {
      const mia = ok(await pf.leerCarreraPF(codigo, quien, jugar)).vista
      const texto = JSON.stringify(mia)
      numeros.forEach((n, j) => {
        if (j !== i) expect(texto).not.toContain(n)
      })
      // «tres» spends a wrong guess first: it is last.
      if (quien === 'tres') ok(await pf.intentarEnCarreraPF(codigo, quien, '7890', jugar))
      for (const autor of mia.puestas!.autores) {
        ok(await pf.intentarEnCarreraPF(codigo, quien, numeros[autor], jugar + 1 + i))
      }
    }
    const final = ok(await pf.leerCarreraPF(codigo, 'uno', jugar + 100)).vista
    expect(final.cerrada).toBe(true)
    expect(final.clasificacion.map((p) => p.asiento)).toEqual([0, 1, 3, 2])
  })

  it('leaving with two left closes it, and the one who stays wins', async () => {
    const codigo = await mesa('puntoyfama', ['a1', 'b1'])
    await partidas.empezar({ codigo, secreto: 'a1', seed: 's' })
    const T = Date.now()
    await pf.ponerEnCarreraPF(codigo, 'a1', '1234', T)
    await pf.ponerEnCarreraPF(codigo, 'b1', '5678', T)
    await partidas.abandonar({ codigo, secreto: 'b1' })
    const vista = ok(await pf.leerCarreraPF(codigo, 'a1')).vista
    expect(vista.cerrada).toBe(true)
    expect(vista.clasificacion[0].asiento).toBe(0)
  })
})
