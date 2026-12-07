import { describe, expect, it } from 'vitest'
import { MS_CUENTA_ATRAS, type EstadoCarrera, type IntentoBase, cerrada, pasarEn } from '@/lib/engine/comun/carrera'
import { vistaCarrera } from '@/lib/engine/comun/vista-carrera'
import { tablaDeLlegada } from '@/components/carrera/tabla-datos'
import { empezarPalabras, intentar } from '@/lib/engine/palabras/partida'
import { empezarPuntoYFama, intentarNumero } from '@/lib/engine/puntoyfama/partida'
import { caminoMasCorto, darPaso, empezarCamino, grafoDe, leerEscalera } from '@/lib/engine/camino'

/** Passing and coming back (Phase 134), on the race the three games share. */

const T0 = 1_000_000
const T = T0 + MS_CUENTA_ATRAS + 1

function bien<E>(r: { ok: true; estado: E } | { ok: false; code: string }): E {
  if (!r.ok) throw new Error(r.code)
  return r.estado
}

function palabras(opciones: { pasar?: boolean; modo?: 'tiempo'; encadenadas?: boolean; cuantas?: number; asientos?: number[] } = {}) {
  return empezarPalabras({
    seed: 'pasar',
    palabras: opciones.cuantas ?? 5,
    largo: 5,
    asientos: opciones.asientos ?? [0],
    ahora: T0,
    pasar: opciones.pasar ?? true,
    ...(opciones.modo ? { modo: opciones.modo, minutos: 5 } : {}),
    ...(opciones.encadenadas ? { encadenadas: true } : {}),
  })
}

describe('passing in Palabras', () => {
  it('sets a word aside with its tries, ends the rest, and comes back to it last', () => {
    let e = palabras()
    const [w0, w1, w2, w3, w4] = e.bolsa
    // A wrong try on the first — another word of the list, surely a word.
    e = bien(intentar(e, 0, w1, T))
    e = bien(pasarEn(e, 0, T))
    expect(e.tableros[0]).toMatchObject({ enJuego: 1, apartadas: [{ indice: 0 }], intentos: [] })
    expect(e.tableros[0].apartadas![0].intentos).toHaveLength(1)
    for (const w of [w1, w2, w3, w4]) e = bien(intentar(e, 0, w, T))
    // Every new one seen: the one set aside is back, with its try.
    expect(e.tableros[0]).toMatchObject({ enJuego: 0, apartadas: [], terminoEn: null })
    expect(e.tableros[0].intentos).toHaveLength(1)
    e = bien(intentar(e, 0, w0, T))
    expect(e.tableros[0].terminoEn).not.toBeNull()
    expect(e.tableros[0].terminadas.map((t) => t.indice)).toEqual([1, 2, 3, 4, 0])
    expect(e.tableros[0].terminadas.at(-1)).toMatchObject({ palabra: w0, acertada: true })
    expect(e.tableros[0].terminadas.at(-1)!.intentos).toHaveLength(2)
    expect(cerrada(e, T)).toBe(true)
  })

  it('goes back to any word set aside, setting the one in play aside in its place', () => {
    let e = palabras()
    e = bien(pasarEn(e, 0, T))
    e = bien(pasarEn(e, 0, T))
    expect(e.tableros[0]).toMatchObject({ enJuego: 2, apartadas: [{ indice: 0 }, { indice: 1 }] })
    e = bien(pasarEn(e, 0, T, 0))
    expect(e.tableros[0]).toMatchObject({ enJuego: 0, apartadas: [{ indice: 1 }, { indice: 2 }] })
    expect(pasarEn(e, 0, T, 4)).toEqual({ ok: false, code: 'NADA_MAS' })
  })

  it('keeps the six-try limit across visits', () => {
    let e = palabras({ cuantas: 2 })
    const [, w1] = e.bolsa
    for (let i = 0; i < 5; i++) e = bien(intentar(e, 0, w1, T))
    e = bien(pasarEn(e, 0, T))
    e = bien(pasarEn(e, 0, T, 0))
    const r = intentar(e, 0, w1, T)
    expect(r.ok && r.termino).toMatchObject({ acertada: false, indice: 0 })
  })

  it('has nothing to pass to with one word left', () => {
    const e = palabras({ cuantas: 1 })
    expect(pasarEn(e, 0, T)).toEqual({ ok: false, code: 'NADA_MAS' })
  })

  it('is refused unless the host turned it on, and never against the clock or chained', () => {
    expect(pasarEn(palabras({ pasar: false }), 0, T)).toEqual({ ok: false, code: 'SIN_PASAR' })
    expect(pasarEn(palabras({ modo: 'tiempo' }), 0, T)).toEqual({ ok: false, code: 'SIN_PASAR' })
    expect(pasarEn(palabras({ encadenadas: true }), 0, T)).toEqual({ ok: false, code: 'SIN_PASAR' })
    expect(pasarEn(palabras(), 0, T0)).toEqual({ ok: false, code: 'NO_EMPEZO' })
  })

  it('shows a rival’s word only once you ended that same place in the list', () => {
    let e = palabras({ asientos: [0, 1] })
    const [w0, w1] = e.bolsa
    // Seat 0 passes the first and ends the second; seat 1 ends the first.
    e = bien(pasarEn(e, 0, T))
    e = bien(intentar(e, 0, w1, T))
    e = bien(intentar(e, 1, w0, T))
    const mia = vistaCarrera(e, 0, T + 1, () => null)
    expect(mia.propio).toMatchObject({ enJuego: 2, apartadas: [{ indice: 0 }] })
    expect(mia.pasar).toBe(true)
    expect(mia.rivales[0].palabras).toEqual([])
    expect(JSON.stringify(mia)).not.toContain(w0)
    // Now seat 1 ends the second too: seen, at its place.
    e = bien(intentar(e, 1, w1, T))
    const despues = vistaCarrera(e, 0, T + 2, () => null)
    expect(despues.rivales[0].palabras!.map((t) => t.palabra)).toEqual([w1])
  })

  it('lines the finish table up by place in the list, whatever order each ended them in', () => {
    let e = palabras({ asientos: [0, 1], cuantas: 2 })
    const [w0, w1] = e.bolsa
    e = bien(pasarEn(e, 0, T))
    e = bien(intentar(e, 0, w1, T))
    e = bien(intentar(e, 0, w0, T))
    e = bien(intentar(e, 1, w0, T))
    e = bien(intentar(e, 1, w1, T))
    const vista = vistaCarrera(e, 0, T + 1, () => null)
    const { filas } = tablaDeLlegada(vista)
    expect(filas.map((f) => f.palabra)).toEqual([w0, w1])
    expect(filas.every((f) => f.celdas.every((c) => c !== null && c.palabra === f.palabra))).toBe(true)
  })

  it('at the close, a word set aside is never ended', () => {
    let e = palabras({ asientos: [0, 1] })
    e = bien(pasarEn(e, 0, T))
    e = { ...e, cerradaEn: T + 5 } as EstadoCarrera<IntentoBase> as typeof e
    const v = vistaCarrera(e, 0, T + 6, () => null)
    expect(v.propio!.terminadas).toEqual([])
  })
})

describe('passing in Punto y Fama and Camino', () => {
  it('Punto y Fama: a number set aside comes back with its tries', () => {
    let e = empezarPuntoYFama({ seed: 'pf', numeros: 2, digitos: 4, asientos: [0], ahora: T0, pasar: true })
    const [n0, n1] = e.bolsa
    e = bien(intentarNumero(e, 0, n1, T))
    e = bien(pasarEn(e, 0, T))
    e = bien(intentarNumero(e, 0, n1, T))
    expect(e.tableros[0]).toMatchObject({ enJuego: 0 })
    expect(e.tableros[0].intentos).toHaveLength(1)
    e = bien(intentarNumero(e, 0, n0, T))
    expect(e.tableros[0].terminadas.map((t) => t.indice)).toEqual([1, 0])
  })

  it('Camino: a ladder set aside keeps its path', () => {
    let e = empezarCamino({ seed: 'c', caminos: 2, dificultad: 'facil', largo: 5, asientos: [0], ahora: T0, pasar: true })
    const g = grafoDe(5)
    const [a, b] = e.bolsa.map((s) => leerEscalera(s))
    const ca = caminoMasCorto(g, a.inicio, a.meta)!
    const cb = caminoMasCorto(g, b.inicio, b.meta)!
    e = bien(darPaso(e, 0, ca[1], T))
    e = bien(pasarEn(e, 0, T))
    for (const p of cb.slice(1)) e = bien(darPaso(e, 0, p, T))
    expect(e.tableros[0].intentos.map((i) => i.palabra)).toEqual([ca[1]])
    for (const p of ca.slice(2)) e = bien(darPaso(e, 0, p, T))
    expect(e.tableros[0].terminoEn).not.toBeNull()
    expect(e.tableros[0].terminadas.map((t) => t.puntos)).toEqual([0, 0])
  })
})

describe('Camino at the close: every ladder, even those you never ended', () => {
  it('shows a rival’s path on a ladder you got stuck on, the walk the close caught, and the shortest path', async () => {
    const { vistaCamino } = await import('@/lib/engine/camino')
    let e = empezarCamino({ seed: 'cierre', caminos: 3, dificultad: 'facil', largo: 5, asientos: [0, 1], ahora: T0 })
    const g = grafoDe(5)
    const cortos = e.bolsa.map((s) => {
      const { inicio, meta } = leerEscalera(s)
      return caminoMasCorto(g, inicio, meta)!
    })
    // Seat 1 ends all three; seat 0 ends the first and gets one step into the second.
    for (const c of cortos) for (const p of c.slice(1)) e = bien(darPaso(e, 1, p, T))
    for (const p of cortos[0].slice(1)) e = bien(darPaso(e, 0, p, T))
    e = bien(darPaso(e, 0, cortos[1][1], T))

    const antes = vistaCamino(e, 0, T + 1)
    expect(antes.sinTerminar).toEqual([])
    expect(antes.rivales[0].palabras!.map((t) => t.palabra)).toEqual([e.bolsa[0]])

    e = { ...e, cerradaEn: T + 5 }
    const v = vistaCamino(e, 0, T + 6)
    expect(v.rivales[0].palabras!.map((t) => t.palabra)).toEqual(e.bolsa)
    expect(v.sinTerminar).toEqual([{ asiento: 0, secreto: e.bolsa[1], indice: 1, intentos: [expect.objectContaining({ palabra: cortos[1][1] })] }])
    for (const s of e.bolsa) {
      expect(v.soluciones[s]).toBeDefined()
      expect(v.distancias[s][cortos[e.bolsa.indexOf(s)][1]]).toBeDefined()
    }
  })
})
