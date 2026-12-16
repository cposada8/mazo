import { describe, expect, it } from 'vitest'
import { MS_CUENTA_ATRAS, cerrada, clasificacion, empezarCarrera } from '@/lib/engine/comun/carrera'
import {
  type EstadoCamino,
  type IntentoCamino,
  caminoDe,
  caminoMasCorto,
  darPaso,
  distanciasDesde,
  empezarCamino,
  esPaso,
  escribirEscalera,
  grafoDe,
  MAX_RARAS,
  PISTA,
  pistaPara,
  leerEscalera,
  repartirEscaleras,
  vistaCamino,
} from '@/lib/engine/camino'
import { DIFICULTADES, PAR_DE } from '@/lib/engine/camino/opciones'

/** Camino de palabras (Phase 124): Carroll's step, the shortest path, the dealer, the rules. */

const T0 = 1_000_000
const T = T0 + MS_CUENTA_ATRAS + 1
const grafo = grafoDe(5)

describe('the step', () => {
  it('is one letter changed, in place', () => {
    expect(esPaso('PERRO', 'CERRO')).toBe(true)
    expect(esPaso('PERRO', 'PERRO')).toBe(false)
    expect(esPaso('PERRO', 'PARRA')).toBe(false)
    expect(esPaso('PERRO', 'PERROS')).toBe(false)
    expect(esPaso('ROMPE', 'PERRO')).toBe(false)
  })

  it('joins real words only, both ways', () => {
    for (const v of grafo.vecinos('PERRO')) {
      expect(grafo.palabras.has(v)).toBe(true)
      expect(esPaso('PERRO', v)).toBe(true)
      expect(grafo.vecinos(v)).toContain('PERRO')
    }
    expect(grafo.vecinos('PERRO').length).toBeGreaterThan(3)
  })
})

describe('the shortest path', () => {
  it('is made of steps, as long as the breadth-first distance, the same every time', () => {
    for (const [a, b] of [
      ['PERRO', 'GATOS'],
      ['CASAS', 'COTAS'],
      ['LIBRO', 'MANOS'],
    ]) {
      const camino = caminoMasCorto(grafo, a, b)!
      expect(camino[0]).toBe(a)
      expect(camino.at(-1)).toBe(b)
      for (let i = 1; i < camino.length; i++) expect(esPaso(camino[i - 1], camino[i])).toBe(true)
      expect(camino.length - 1).toBe(distanciasDesde(grafo, a).get(b))
      expect(caminoMasCorto(grafo, a, b)).toEqual(camino)
    }
  })

  it('is null between words not joined, or not words', () => {
    expect(caminoMasCorto(grafo, 'PERRO', 'XQZWK')).toBeNull()
  })
})

describe('the dealer', () => {
  it('deals only joined pairs of common words, at the par asked, never a word twice', () => {
    for (const dificultad of DIFICULTADES) {
      const [min, max] = PAR_DE[dificultad]
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const escaleras = repartirEscaleras({ seed, cuantas: 5, dificultad, largo: 5 })
        expect(escaleras).toHaveLength(5)
        const palabras = escaleras.flatMap((e) => [e.inicio, e.meta])
        expect(new Set(palabras).size).toBe(palabras.length)
        for (const e of escaleras) {
          expect(grafo.comunes.has(e.inicio) && grafo.comunes.has(e.meta)).toBe(true)
          expect(e.par).toBeGreaterThanOrEqual(min)
          expect(e.par).toBeLessThanOrEqual(max)
          const par = caminoMasCorto(grafo, e.inicio, e.meta)!
          expect(par.length - 1).toBe(e.par)
          // Par is the real breadth-first distance, through every word (Phase 129).
          expect(distanciasDesde(grafo, e.inicio).get(e.meta)).toBe(e.par)
          const raras = par.slice(1, -1).filter((p) => !grafo.comunes.has(p))
          expect(raras.length).toBeLessThanOrEqual(MAX_RARAS)
        }
      }
    }
  })

  it('deals at four, six and seven letters too (Phases 127, 148)', () => {
    for (const largo of [4, 6, 7]) {
      const g = grafoDe(largo)
      for (const dificultad of DIFICULTADES) {
        const [min, max] = PAR_DE[dificultad]
        const escaleras = repartirEscaleras({ seed: 'largo', cuantas: 4, dificultad, largo })
        expect(escaleras).toHaveLength(4)
        for (const e of escaleras) {
          expect([...e.inicio]).toHaveLength(largo)
          expect(e.par).toBeGreaterThanOrEqual(min)
          expect(e.par).toBeLessThanOrEqual(max)
          expect(caminoMasCorto(g, e.inicio, e.meta)!.length - 1).toBe(e.par)
        }
      }
    }
  })

  it('walks the owner’s example: CASA, COSA, COTA', () => {
    expect(caminoMasCorto(grafoDe(4), 'CASA', 'COTA')).toEqual(['CASA', 'COSA', 'COTA'])
  })

  it('finds the shortcut the owner found: MAPA to FUGA in 3, not 8 (Phase 129)', () => {
    expect(caminoMasCorto(grafoDe(4), 'MAPA', 'FUGA')).toHaveLength(4)
  })

  it('shows, of the shortest paths, the one with the most common words', () => {
    const g = grafoDe(5)
    for (const [a, b] of [['PERRO', 'GATOS'], ['LIBRO', 'MANOS'], ['PLATO', 'LLAGA'], ['LLENO', 'FLECO']]) {
      const elegido = caminoMasCorto(g, a, b)!
      const cuenta = (c: readonly string[]) => c.filter((p) => g.comunes.has(p)).length
      // Every shortest path, by brute force from both ends' distances.
      const desde = distanciasDesde(g, a)
      const hasta = distanciasDesde(g, b)
      const total = desde.get(b)!
      const todos: string[][] = []
      const andar = (c: string[]) => {
        const aqui = c[c.length - 1]
        if (aqui === b) return void todos.push(c)
        for (const v of g.vecinos(aqui)) if (desde.get(v) === c.length && hasta.get(v) === total - c.length) andar([...c, v])
      }
      andar([a])
      expect(elegido.length - 1).toBe(total)
      expect(Math.max(...todos.map(cuenta))).toBe(cuenta(elegido))
    }
  })

  it('deals the same from the same seed', () => {
    const una = repartirEscaleras({ seed: 's', cuantas: 3, dificultad: 'media', largo: 5 })
    expect(repartirEscaleras({ seed: 's', cuantas: 3, dificultad: 'media', largo: 5 })).toEqual(una)
  })
})

/** A race over one ladder of `par` steps, and its shortest path. */
function unaEscalera(asientos = [0], dificultad: 'facil' | 'media' = 'facil') {
  const [escalera] = repartirEscaleras({ seed: 'reglas', cuantas: 1, dificultad, largo: 5 })
  const camino = caminoMasCorto(grafo, escalera.inicio, escalera.meta)!
  const estado = empezarCarrera<IntentoCamino>({
    seed: 'reglas',
    bolsa: [escribirEscalera(escalera)],
    largo: 5,
    asientos,
    ahora: T0,
    orden: 'puntos',
    castigo: 0,
  })
  return { escalera, camino, estado }
}

function paso(estado: EstadoCamino, asiento: number, palabra: string, en = T) {
  const r = darPaso(estado, asiento, palabra, en)
  if (!r.ok) throw new Error(`${palabra}: ${r.code}`)
  return r
}

describe('the rules', () => {
  it('refuses what is not a step, and says why', () => {
    const { escalera, estado } = unaEscalera()
    const lejos = [...grafo.palabras].find((p) => !esPaso(escalera.inicio, p) && p !== escalera.inicio)!
    expect(darPaso(estado, 0, 'PERR', T)).toEqual({ ok: false, code: 'LARGO' })
    expect(darPaso(estado, 0, 'XQZWK', T)).toEqual({ ok: false, code: 'NO_ES_PALABRA' })
    expect(darPaso(estado, 0, lejos, T)).toEqual({ ok: false, code: 'UNA_LETRA' })
    expect(darPaso(estado, 0, escalera.inicio, T)).toEqual({ ok: false, code: 'YA_ESTAS' })
    expect(darPaso(estado, 0, grafo.vecinos(escalera.inicio)[0], T0)).toEqual({ ok: false, code: 'NO_EMPEZO' })
  })

  it('walks the shortest path to the goal: ended, got, par exactly', () => {
    const { camino, estado: e0 } = unaEscalera()
    let estado = e0
    let ultimo
    for (const palabra of camino.slice(1)) {
      ultimo = paso(estado, 0, palabra.toLowerCase())
      estado = ultimo.estado
    }
    expect(ultimo!.termino).toMatchObject({ acertada: true, puntos: 0 })
    expect(cerrada(estado, T + 1)).toBe(true)
  })

  it('a dead end walked into and back out of costs time, not steps', () => {
    const { escalera, camino, estado: e0 } = unaEscalera()
    const desvio = grafo.vecinos(escalera.inicio).find((v) => !camino.includes(v))!
    let estado = paso(e0, 0, desvio).estado
    expect(caminoDe(estado.bolsa[0], estado.tableros[0].intentos)).toEqual([escalera.inicio, desvio])
    // Back to the start: the detour is dropped.
    estado = paso(estado, 0, escalera.inicio).estado
    expect(caminoDe(estado.bolsa[0], estado.tableros[0].intentos)).toEqual([escalera.inicio])
    let ultimo
    for (const palabra of camino.slice(1)) {
      ultimo = paso(estado, 0, palabra)
      estado = ultimo.estado
    }
    expect(ultimo!.termino).toMatchObject({ acertada: true, puntos: 0 })
    expect(ultimo!.termino!.intentos).toHaveLength(camino.length + 1)
  })

  it('ranks the finishers by steps over par, then time', () => {
    const { escalera, camino, estado: e0 } = unaEscalera([0, 1])
    let estado = e0
    // Seat 1 goes the long way — a detour kept on the path — but first.
    const desvio = grafo
      .vecinos(escalera.inicio)
      .find((v) => !camino.includes(v) && caminoMasCorto(grafo, v, escalera.meta))!
    const largo = [escalera.inicio, ...caminoMasCorto(grafo, desvio, escalera.meta)!]
    for (const palabra of largo.slice(1)) estado = paso(estado, 1, palabra, T).estado
    for (const palabra of camino.slice(1)) estado = paso(estado, 0, palabra, T + 5000).estado
    const puestos = clasificacion(estado)
    // A detour that passes the start again is walked back: the game's own rule says what it costs.
    const extra = caminoDe(estado.bolsa[0], largo.slice(1).map((palabra) => ({ palabra }))).length - camino.length
    expect(puestos.map((p) => [p.asiento, p.puntos])).toEqual(
      extra > 0 ? [[0, 0], [1, extra]] : [[1, 0], [0, 0]],
    )
  })
})

describe('what a player sees', () => {
  it('their ladder and path; of a rival, only how many steps — never a word', () => {
    const { escalera, camino, estado: e0 } = unaEscalera([0, 1], 'media')
    let estado = paso(e0, 1, camino[1]).estado
    estado = paso(estado, 1, camino[2]).estado
    const v = vistaCamino(estado, 0, T + 10)
    expect(v.actual).toEqual({ ...escalera, camino: [escalera.inicio], pistas: [] })
    expect(v.pasos[1]).toBe(2)
    const texto = JSON.stringify(v)
    expect(texto).not.toContain(camino[1])
    expect(texto).not.toContain(camino[2])
    expect(v.soluciones).toEqual({})
  })

  it('once a ladder is ended, one shortest path for it', () => {
    const { camino, estado: e0 } = unaEscalera()
    let estado = e0
    for (const palabra of camino.slice(1)) estado = paso(estado, 0, palabra).estado
    const v = vistaCamino(estado, 0, T + 10)
    expect(v.actual).toBeNull()
    expect(v.soluciones[estado.bolsa[0]]).toEqual(camino)
    // The graph's distances (Phase 131): every word stood on, counted to the goal.
    const distancias = v.distancias[estado.bolsa[0]]
    camino.forEach((p, i) => expect(distancias[p]).toBe(camino.length - 1 - i))
    // And each step keeps when it was taken, for the replay.
    expect(estado.tableros[0].terminadas[0].intentos.every((i) => i.en === T - estado.inicio)).toBe(true)
  })
})

describe('a race', () => {
  it('deals n ladders for everyone, ranked by score', () => {
    const e = empezarCamino({ seed: 'x', caminos: 3, dificultad: 'facil', largo: 5, asientos: [0, 1], ahora: T0 })
    expect(e.bolsa).toHaveLength(3)
    expect(e.orden).toBe('puntos')
    expect(leerEscalera(e.bolsa[0]).par).toBeGreaterThanOrEqual(3)
    const reloj = empezarCamino({ seed: 'x', caminos: 3, dificultad: 'facil', largo: 5, asientos: [0], ahora: T0, modo: 'tiempo', minutos: 5 })
    expect(reloj.bolsa.length).toBeGreaterThan(10)
  })
})

describe('hints (Phase 130)', () => {
  /** A race of one ladder with hints on. */
  function conPistas(pistas = true) {
    const { escalera, camino, estado } = unaEscalera()
    return { escalera, camino, estado: { ...estado, pistas } as EstadoCamino }
  }

  it('from the same word, first the letter to change, then the word (the owner, 2026-12-07)', () => {
    const { escalera, camino, estado: e0 } = conPistas()
    let estado = e0
    const dichas = []
    for (let i = 0; i < 3; i++) {
      estado = paso(estado, 0, PISTA).estado as EstadoCamino
      dichas.push(vistaCamino(estado, 0, T + 10).actual!.pistas.at(-1)!)
    }
    // A third ask says the word again: there is nothing more to say.
    expect(dichas.map((p) => p.nivel)).toEqual([1, 2, 2])
    expect(dichas[0].siguiente).toBeUndefined()
    expect(dichas.every((p) => p.desde === escalera.inicio)).toBe(true)
    const siguiente = dichas[1].siguiente!
    expect(esPaso(escalera.inicio, siguiente)).toBe(true)
    expect(distanciasDesde(grafo, siguiente).get(escalera.meta)).toBe(escalera.par - 1)
    expect([...escalera.inicio][dichas[0].letra!]).not.toBe([...siguiente][dichas[0].letra!])
    // Hints are not steps.
    expect(caminoDe(estado.bolsa[0], estado.tableros[0].intentos)).toEqual([escalera.inicio])
    expect(camino.length - 1).toBe(escalera.par)
  })

  it('starts again from a new word, counts from there, and shows a dead end', () => {
    const { escalera, camino, estado: e0 } = conPistas()
    let estado = paso(e0, 0, PISTA).estado as EstadoCamino
    estado = paso(estado, 0, camino[1]).estado as EstadoCamino
    const aqui = pistaPara(estado.bolsa[0], estado.tableros[0].intentos, 5)
    expect(aqui).toMatchObject({ nivel: 1, desde: camino[1], faltan: escalera.par - 1 })
    // Walked away from the goal: the count says so.
    const lejos = grafo.vecinos(camino[1]).find((v) => (distanciasDesde(grafo, v).get(escalera.meta) ?? 0) > escalera.par - 1)
    if (lejos) {
      estado = paso(estado, 0, lejos).estado as EstadoCamino
      expect(pistaPara(estado.bolsa[0], estado.tableros[0].intentos, 5).faltan).toBeGreaterThan(escalera.par - 1)
    }
  })

  it('cost one point each', () => {
    const { camino, estado: e0 } = conPistas()
    let estado = paso(e0, 0, PISTA).estado as EstadoCamino
    estado = paso(estado, 0, PISTA).estado as EstadoCamino
    let ultimo
    for (const palabra of camino.slice(1)) {
      ultimo = paso(estado, 0, palabra)
      estado = ultimo.estado as EstadoCamino
    }
    expect(ultimo!.termino).toMatchObject({ acertada: true, puntos: 2 })
  })

  it('are refused when the race has them off, and in races dealt before them', () => {
    const { estado } = conPistas(false)
    expect(darPaso(estado, 0, PISTA, T)).toEqual({ ok: false, code: 'SIN_PISTAS' })
    const { estado: antiguo } = unaEscalera()
    expect(darPaso(antiguo, 0, PISTA, T)).toEqual({ ok: false, code: 'SIN_PISTAS' })
    expect(vistaCamino(antiguo, 0, T).conPistas).toBe(false)
  })

  it('are dealt on, or off, as the host chose', () => {
    expect(empezarCamino({ seed: 'x', caminos: 1, dificultad: 'facil', largo: 5, asientos: [0], ahora: T0, pistas: true }).pistas).toBe(true)
    expect(empezarCamino({ seed: 'x', caminos: 1, dificultad: 'facil', largo: 5, asientos: [0], ahora: T0 }).pistas).toBe(false)
  })
})
