// @vitest-environment node
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeAll, describe, expect, it } from 'vitest'
import { CONFIG_POR_DEFECTO } from '@/lib/engine'
import { type EstadoCamino, caminoMasCorto, grafoDe, leerEscalera } from '@/lib/engine/camino'

/** Camino de palabras at the table (Phases 125–126): the lobby, the race, the views, leaving. */

const ARCHIVO = join(tmpdir(), `mazo-camino-${process.pid}.db`)
const URL = `file:${ARCHIVO}`

let partidas: typeof import('@/lib/server/partidas')
let camino: typeof import('@/lib/server/camino')
let prisma: typeof import('@/lib/server/db').prisma

beforeAll(async () => {
  rmSync(ARCHIVO, { force: true })
  process.env.DATABASE_URL = URL
  execSync('npx prisma db push', { env: { ...process.env, DATABASE_URL: URL }, stdio: 'ignore' })
  partidas = await import('@/lib/server/partidas')
  camino = await import('@/lib/server/camino')
  prisma = (await import('@/lib/server/db')).prisma
}, 60_000)

describe('a race of ladders', () => {
  it('is set up in the lobby, dealt, walked, and ranked by score; a rival sees no word', async () => {
    const { codigo } = await partidas.crearPartida({ secreto: 'ana', alias: 'Ana', juego: 'camino', config: CONFIG_POR_DEFECTO })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana', palabras: 2, dificultad: 'facil', largo: 7 })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana', modo: 'puestas' })
    const lobby = await prisma.partida.findUnique({ where: { codigo } })
    // Seven letters and the sets are not on offer: ignored.
    expect(lobby).toMatchObject({ palabras: 2, dificultad: 'facil', largo: 5, modo: 'palabras' })

    await partidas.unirse({ codigo, secreto: 'leo', alias: 'Leo' })
    await partidas.empezar({ codigo, secreto: 'ana', seed: 'mesa' })
    const fila = (await prisma.partida.findUnique({ where: { codigo } }))!
    const estado = JSON.parse(fila.estado!) as EstadoCamino
    expect(estado.bolsa).toHaveLength(2)
    const t = estado.inicio + 10

    const grafo = grafoDe(5)
    const caminos = estado.bolsa.map((s) => {
      const { inicio, meta } = leerEscalera(s)
      return caminoMasCorto(grafo, inicio, meta, true)!
    })
    for (const c of caminos) for (const palabra of c.slice(1)) expect((await camino.pasoEnCamino(codigo, 'leo', palabra, t)).ok).toBe(true)
    // Ana takes one step on the first ladder.
    const paso = await camino.pasoEnCamino(codigo, 'ana', caminos[0][1], t + 1)
    expect(paso.ok && paso.mesa.vista.actual?.camino).toEqual(caminos[0].slice(0, 2))

    const vista = await camino.leerCamino(codigo, 'ana', t + 2)
    if (!vista.ok) throw new Error(vista.code)
    expect(vista.mesa.vista.clasificacion[0]).toMatchObject({ asiento: 1, termino: true, puntos: 0 })
    // Leo's second ladder is nowhere in Ana's view.
    expect(JSON.stringify(vista.mesa.vista)).not.toContain(caminos[1][1])

    await partidas.abandonar({ codigo, secreto: 'ana' })
    const cerrada = await camino.leerCamino(codigo, 'leo', t + 3)
    expect(cerrada.ok && cerrada.mesa.vista.cerrada).toBe(true)
  })
})
