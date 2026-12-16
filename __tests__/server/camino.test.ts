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
    await partidas.actualizarAjustes({ codigo, secreto: 'ana', palabras: 2, dificultad: 'facil', largo: 8 })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana', modo: 'puestas' })
    const lobby = await prisma.partida.findUnique({ where: { codigo } })
    // Eight letters and the sets are not on offer: ignored.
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
      return caminoMasCorto(grafo, inicio, meta)!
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

describe('hints (Phase 130)', () => {
  it('are on by default, asked through the step route, scored; off, refused', async () => {
    const { codigo } = await partidas.crearPartida({ secreto: 'sol', alias: 'Sol', juego: 'camino', config: CONFIG_POR_DEFECTO })
    expect((await prisma.partida.findUnique({ where: { codigo } }))!.pistas).toBe(true)
    await partidas.actualizarAjustes({ codigo, secreto: 'sol', palabras: 1, dificultad: 'facil' })
    await partidas.empezar({ codigo, secreto: 'sol', seed: 'pistas' })
    const estado = JSON.parse((await prisma.partida.findUnique({ where: { codigo } }))!.estado!) as EstadoCamino
    const t = estado.inicio + 10
    const pista = await camino.pasoEnCamino(codigo, 'sol', '?', t)
    if (!pista.ok) throw new Error(pista.code)
    const { par } = leerEscalera(estado.bolsa[0])
    expect(pista.mesa.vista.actual?.pistas).toEqual([expect.objectContaining({ nivel: 1, faltan: par })])
    expect(pista.mesa.vista.conPistas).toBe(true)

    // Off: the lobby's switch, and the server refuses one.
    const otra = await partidas.crearPartida({ secreto: 'mar', alias: 'Mar', juego: 'camino', config: CONFIG_POR_DEFECTO })
    await partidas.actualizarAjustes({ codigo: otra.codigo, secreto: 'mar', pistas: false })
    await partidas.empezar({ codigo: otra.codigo, secreto: 'mar', seed: 'sin' })
    const sin = JSON.parse((await prisma.partida.findUnique({ where: { codigo: otra.codigo } }))!.estado!) as EstadoCamino
    expect(await camino.pasoEnCamino(otra.codigo, 'mar', '?', sin.inicio + 10)).toEqual({ ok: false, code: 'SIN_PISTAS' })
  })
})

describe('the search on a ladder (Phase 144)', () => {
  it('is refused for a ladder you have not ended, and given, whole, once you have', async () => {
    const { codigo } = await partidas.crearPartida({ secreto: 'eva', alias: 'Eva', juego: 'camino', config: CONFIG_POR_DEFECTO })
    await partidas.actualizarAjustes({ codigo, secreto: 'eva', palabras: 2, dificultad: 'facil' })
    await partidas.unirse({ codigo, secreto: 'tom', alias: 'Tom' })
    await partidas.empezar({ codigo, secreto: 'eva', seed: 'busqueda' })
    const estado = JSON.parse((await prisma.partida.findUnique({ where: { codigo } }))!.estado!) as EstadoCamino
    const t = estado.inicio + 10
    const [primera, segunda] = estado.bolsa
    const { inicio, meta, par } = leerEscalera(primera)

    // Mid-race, on the ladder you are on: nothing.
    expect(await camino.busquedaEnCamino(codigo, 'eva', primera)).toEqual({ ok: false, code: 'NO_TERMINADA' })
    // Tom ends the first; still nothing for Eva, and nothing of the second for Tom.
    for (const palabra of caminoMasCorto(grafoDe(5), inicio, meta)!.slice(1)) await camino.pasoEnCamino(codigo, 'tom', palabra, t)
    expect(await camino.busquedaEnCamino(codigo, 'eva', primera)).toEqual({ ok: false, code: 'NO_TERMINADA' })
    expect(await camino.busquedaEnCamino(codigo, 'tom', segunda)).toEqual({ ok: false, code: 'NO_TERMINADA' })
    // A seat that is not one: refused like every route.
    expect(await camino.busquedaEnCamino(codigo, 'nadie', primera)).toMatchObject({ ok: false })

    const dada = await camino.busquedaEnCamino(codigo, 'tom', primera)
    if (!dada.ok) throw new Error(dada.code)
    const { largo, palabras, padres, meta: indiceMeta } = dada.busqueda
    expect(largo).toBe(5)
    const lista = palabras.match(/.{5}/gu)!
    expect(lista[0]).toBe(inicio)
    expect(indiceMeta).not.toBeNull()
    expect(lista[indiceMeta!]).toBe(meta)
    // The goal's chain of parents is a shortest path.
    let pasos = 0
    for (let i = indiceMeta!; padres[i] !== -1; i = padres[i]) pasos++
    expect(pasos).toBe(par)
  })
})

describe('Camino a dos (Phase 145)', () => {
  it('is exactly two; a pair with no path is asked again; a pair with a path is raced host → guest', async () => {
    const { codigo } = await partidas.crearPartida({ secreto: 'ana2', alias: 'Ana', juego: 'camino', config: CONFIG_POR_DEFECTO })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana2', modo: 'pareja', largo: 4 })
    expect((await prisma.partida.findUnique({ where: { codigo } }))!.modo).toBe('pareja')
    // Alone: not yet.
    expect(await partidas.empezar({ codigo, secreto: 'ana2', seed: 'x' })).toMatchObject({ ok: false, code: 'MESA_MUY_CHICA' })
    await partidas.unirse({ codigo, secreto: 'leo2', alias: 'Leo' })
    expect((await partidas.empezar({ codigo, secreto: 'ana2', seed: 'x' })).ok).toBe(true)

    // Nothing to walk before both words are in; a word must be one.
    expect(await camino.pasoEnCamino(codigo, 'ana2', 'CASA')).toMatchObject({ ok: false, code: 'NO_EMPEZO' })
    expect(await camino.ponerEnCaminoAlServidor(codigo, 'ana2', 'QXQX')).toMatchObject({ ok: false, code: 'NO_ES_PALABRA' })

    // The same word twice is no pair: both are cleared, and told.
    expect((await camino.ponerEnCaminoAlServidor(codigo, 'ana2', 'CASA')).ok).toBe(true)
    const antes = await camino.leerCamino(codigo, 'leo2')
    if (!antes.ok) throw new Error(antes.code)
    // Leo sees that Ana put hers, never which.
    expect(antes.mesa.vista.puestas?.quien).toEqual(expect.arrayContaining([{ asiento: 0, puso: true }]))
    expect(JSON.stringify(antes.mesa.vista)).not.toContain('CASA')
    const igual = await camino.ponerEnCaminoAlServidor(codigo, 'leo2', 'CASA')
    if (!igual.ok) throw new Error(igual.code)
    expect(igual.mesa.vista.pareja?.sinCamino).toEqual({ de: 'CASA', a: 'CASA' })
    expect(igual.mesa.vista.puestas?.mia).toBeNull()

    // A pair with a path: one ladder, the host's word to the guest's, par the shortest path.
    await camino.ponerEnCaminoAlServidor(codigo, 'leo2', 'COTA')
    const abierta = await camino.ponerEnCaminoAlServidor(codigo, 'ana2', 'CASA')
    if (!abierta.ok) throw new Error(abierta.code)
    const corto = caminoMasCorto(grafoDe(4), 'CASA', 'COTA')!
    expect(abierta.mesa.vista.actual).toMatchObject({ inicio: 'CASA', meta: 'COTA', par: corto.length - 1 })
    expect(abierta.mesa.vista.pareja?.sinCamino).toBeNull()
    expect(abierta.mesa.vista.total).toBe(1)

    // Both race it; the ranking is Camino's: steps over par, then time.
    const estado = JSON.parse((await prisma.partida.findUnique({ where: { codigo } }))!.estado!) as EstadoCamino
    const t = estado.inicio + 10
    for (const palabra of corto.slice(1)) await camino.pasoEnCamino(codigo, 'leo2', palabra, t)
    for (const palabra of corto.slice(1)) await camino.pasoEnCamino(codigo, 'ana2', palabra, t + 5000)
    const fin = await camino.leerCamino(codigo, 'ana2', t + 6000)
    if (!fin.ok) throw new Error(fin.code)
    expect(fin.mesa.vista.clasificacion.map((p) => p.asiento)).toEqual([1, 0])
    expect(fin.mesa.vista.cerrada).toBe(true)

    // Nobody joins a pair.
    expect(await partidas.unirse({ codigo, secreto: 'tercero', alias: 'Tres' })).toMatchObject({ ok: false })
  })

  it('never pairs two words with no path between them', async () => {
    const { codigo } = await partidas.crearPartida({ secreto: 'ana3', alias: 'Ana', juego: 'camino', config: CONFIG_POR_DEFECTO })
    await partidas.actualizarAjustes({ codigo, secreto: 'ana3', modo: 'pareja', largo: 5 })
    await partidas.unirse({ codigo, secreto: 'leo3', alias: 'Leo' })
    await partidas.empezar({ codigo, secreto: 'ana3', seed: 'y' })
    // A five-letter word with no neighbour at all can reach nothing.
    const grafo = grafoDe(5)
    const sola = [...grafo.palabras].find((p) => grafo.vecinos(p).length === 0)!
    await camino.ponerEnCaminoAlServidor(codigo, 'ana3', sola)
    const r = await camino.ponerEnCaminoAlServidor(codigo, 'leo3', 'PERRO')
    if (!r.ok) throw new Error(r.code)
    expect(r.mesa.vista.pareja?.sinCamino).toEqual({ de: sola, a: 'PERRO' })
    expect(r.mesa.vista.actual).toBeNull()
  })
})
