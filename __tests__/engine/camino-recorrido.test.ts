import { describe, expect, it } from 'vitest'
import { disponer, recorridoDe } from '@/lib/engine/camino/recorrido'

/** A ladder's graph (Phase 131): rebuilt from the tries, laid out by distance to the goal. */

const DISTANCIAS = { MAPA: 3, MAPO: 4, MAPE: 4, MAGA: 2, MUGA: 1, FUGA: 0, MAÑA: 3 }
const CORTO = ['MAPA', 'MAGA', 'MUGA', 'FUGA']
const intentos = (...palabras: string[]) => palabras.map((palabra, i) => ({ palabra, en: 1000 * (i + 1) }))

describe('the graph of a ladder', () => {
  it('hangs the owner’s dead ends — MAPO and MAPE — off MAPA', () => {
    const r = recorridoDe({
      inicio: 'MAPA',
      meta: 'FUGA',
      corto: CORTO,
      distancias: DISTANCIAS,
      andados: [{ asiento: 0, intentos: intentos('MAPO', 'MAPA', 'MAPE', 'MAPA', 'MAGA', 'MUGA', 'FUGA') }],
    })
    const nodo = (p: string) => r.nodos.find((n) => n.palabra === p)!
    expect(nodo('MAPO')).toMatchObject({ fila: 4, callejones: [0], finales: [], corto: false })
    expect(nodo('MAPE')).toMatchObject({ fila: 4, callejones: [0], finales: [] })
    expect(nodo('MAGA')).toMatchObject({ fila: 2, corto: true, finales: [0], callejones: [] })
    expect(nodo('MAPA')).toMatchObject({ inicio: true, fila: 3 })
    expect(nodo('FUGA')).toMatchObject({ meta: true, fila: 0 })
    const suyas = r.aristas.filter((a) => a.quien === 0)
    expect(suyas.map((a) => [a.de, a.a, a.final])).toEqual([
      ['MAPA', 'MAPO', false],
      ['MAPA', 'MAPE', false],
      ['MAPA', 'MAGA', true],
      ['MAGA', 'MUGA', true],
      ['MUGA', 'FUGA', true],
    ])
    expect(suyas[2]).toMatchObject({ orden: 5, en: 5000 })
    expect(r.eventos.map((e) => e.tipo)).toEqual(['paso', 'volver', 'paso', 'volver', 'paso', 'paso', 'paso'])
    expect(r.alto).toBe(4)
    // Every other one-letter link among the words shown (the owner, 2026-12-07): MAPO and MAPE, never walked between.
    expect(r.conexiones).toContainEqual({ de: 'MAPO', a: 'MAPE' })
    expect(r.conexiones.some((c) => [c.de, c.a].includes('MAPO') && [c.de, c.a].includes('MAPA'))).toBe(false)
    for (const { de, a } of r.conexiones) expect([...de].filter((l, i) => l !== a[i])).toHaveLength(1)
  })

  it('links the owner’s POCO, COCO, LOCO and FOCO all to each other', () => {
    const r = recorridoDe({
      inicio: 'POCO',
      meta: 'MAMA',
      corto: [],
      distancias: { POCO: 4, COCO: 4, FOCO: 4, LOCO: 4, MAMA: 0 },
      andados: [{ asiento: 0, intentos: intentos('COCO', 'POCO', 'FOCO', 'LOCO', 'FOCO') }],
    })
    const juntas = new Set([...r.aristas, ...r.conexiones].map(({ de, a }) => [de, a].sort().join('>')))
    const cuatro = ['POCO', 'COCO', 'LOCO', 'FOCO']
    for (const x of cuatro) for (const y of cuatro) if (x < y) expect(juntas.has(`${x}>${y}`)).toBe(true)
  })

  it('a path walked along the shortest one is one line with both marks', () => {
    const r = recorridoDe({
      inicio: 'MAPA',
      meta: 'FUGA',
      corto: CORTO,
      distancias: DISTANCIAS,
      andados: [{ asiento: 0, intentos: intentos('MAGA', 'MUGA', 'FUGA') }],
    })
    expect(r.nodos.map((n) => n.palabra)).toEqual(CORTO)
    expect(r.nodos.every((n) => n.corto && n.finales.includes(0) && n.callejones.length === 0)).toBe(true)
    expect(r.aristas.filter((a) => a.quien === 0).every((a) => a.final)).toBe(true)
  })

  it('keeps hints where they were asked, and several players on one word as one node', () => {
    const r = recorridoDe({
      inicio: 'MAPA',
      meta: 'FUGA',
      corto: CORTO,
      distancias: DISTANCIAS,
      andados: [
        { asiento: 0, intentos: intentos('?', '?', 'MAGA', 'MUGA', 'FUGA') },
        { asiento: 2, intentos: intentos('MAÑA', 'MAPA', 'MAGA', 'MUGA', 'FUGA') },
      ],
    })
    const maga = r.nodos.find((n) => n.palabra === 'MAGA')!
    expect(maga.finales).toEqual([0, 2])
    expect(maga.visitas).toEqual([
      { asiento: 0, paso: 1 },
      { asiento: 2, paso: 1 },
    ])
    expect(r.nodos.find((n) => n.palabra === 'MAPA')!.pistas).toEqual({ 0: 2 })
    expect(r.nodos.find((n) => n.palabra === 'MAÑA')!.callejones).toEqual([2])
    expect(r.nodos.filter((n) => n.palabra === 'MAGA')).toHaveLength(1)
  })

  it('a word with no way to the goal sits above the rest', () => {
    const r = recorridoDe({
      inicio: 'MAPA',
      meta: 'FUGA',
      corto: CORTO,
      distancias: DISTANCIAS,
      andados: [{ asiento: 0, intentos: intentos('MAPI', 'MAPA', 'MAGA', 'MUGA', 'FUGA') }],
    })
    expect(r.nodos.find((n) => n.palabra === 'MAPI')!.fila).toBe(4)
  })
})

describe('the layout', () => {
  it('gives every word its row and a place of its own in it', () => {
    const r = recorridoDe({
      inicio: 'MAPA',
      meta: 'FUGA',
      corto: CORTO,
      distancias: DISTANCIAS,
      andados: [{ asiento: 0, intentos: intentos('MAPO', 'MAPA', 'MAPE', 'MAPA', 'MAGA', 'MUGA', 'FUGA') }],
    })
    const lugares = disponer(r)
    expect(lugares.size).toBe(r.nodos.length)
    for (const n of r.nodos) expect(lugares.get(n.palabra)!.fila).toBe(n.fila)
    const fila4 = ['MAPO', 'MAPE'].map((p) => lugares.get(p)!)
    expect(fila4.map((l) => l.ancho)).toEqual([2, 2])
    expect(new Set(fila4.map((l) => l.columna)).size).toBe(2)
    expect(lugares.get('MAGA')).toEqual({ fila: 2, columna: 0, ancho: 1 })
  })

  it('while the ladder is still being walked: rows from the start, no shortest path, the goal loose', () => {
    const r = recorridoDe({
      inicio: 'MAPA',
      meta: 'FUGA',
      corto: [],
      distancias: null,
      // MUGA is one step from FUGA: still, nothing links them until you get there.
      andados: [{ asiento: 0, intentos: intentos('MAPO', 'MAPA', 'MAGA', 'MUGA') }],
    })
    const nodo = (p: string) => r.nodos.find((n) => n.palabra === p)!
    expect(nodo('MAPA').fila).toBe(4)
    expect(nodo('MAPO').fila).toBe(3)
    expect(nodo('MAGA').fila).toBe(3)
    // An empty row between the last word and the goal: it must not look one step away.
    expect(nodo('MUGA')).toMatchObject({ fila: 2, finales: [0] })
    expect(nodo('FUGA')).toMatchObject({ meta: true, fila: 0, corto: false })
    expect(r.nodos.some((n) => n.corto)).toBe(false)
    expect(r.aristas.every((a) => a.quien === 0)).toBe(true)
    expect([...r.aristas, ...r.conexiones].some((c) => c.de === 'FUGA' || c.a === 'FUGA')).toBe(false)
  })
})
