import { describe, expect, it } from 'vitest'
import { caminoMasCorto, grafoDe } from '@/lib/engine/camino'
import { buscarCamino, buscarConJugadores, caminoEncontrado, nivelesDe } from '@/lib/engine/camino/busqueda'

describe('buscarCamino (Phase 136)', () => {
  const grafo = grafoDe(4)

  it('discovers words level by level, each after its parent, and stops at the goal', () => {
    const b = buscarCamino(grafo, 'CASA', 'MAMA')
    expect(b.palabras[0]).toBe('CASA')
    expect(b.padres[0]).toBe(-1)
    expect(b.meta).toBe(b.palabras.length - 1)
    expect(b.palabras[b.meta!]).toBe('MAMA')
    const niveles = nivelesDe(b.padres)
    for (let i = 1; i < b.palabras.length; i++) {
      expect(b.padres[i]).toBeLessThan(i)
      expect(niveles[i]).toBeGreaterThanOrEqual(niveles[i - 1])
      expect(grafo.vecinos(b.palabras[b.padres[i]])).toContain(b.palabras[i])
    }
    expect(new Set(b.palabras).size).toBe(b.palabras.length)
  })

  it('finds a shortest path, as long as caminoMasCorto’s', () => {
    for (const [de, a] of [['CASA', 'MAMA'], ['POCO', 'MAMA'], ['COSA', 'CASO']]) {
      const camino = caminoEncontrado(buscarCamino(grafo, de, a))!
      expect(camino[0]).toBe(de)
      expect(camino.at(-1)).toBe(a)
      expect(camino.length).toBe(caminoMasCorto(grafo, de, a)!.length)
    }
  })

  it('takes each word’s neighbours in alphabetical order', () => {
    const b = buscarCamino(grafo, 'CASA', 'ZZZZ')
    const hijas = b.palabras.filter((_, i) => b.padres[i] === 0)
    expect(hijas).toEqual([...grafo.vecinos('CASA')])
  })

  it('with no path, sees all it can reach and finds nothing', () => {
    const b = buscarCamino(grafo, 'CASA', 'ZZZZ')
    expect(b.meta).toBeNull()
    expect(caminoEncontrado(b)).toBeNull()
  })

  it('a word to itself is found at once', () => {
    const b = buscarCamino(grafo, 'CASA', 'CASA')
    expect(b.meta).toBe(0)
    expect(caminoEncontrado(b)).toEqual(['CASA'])
  })
})

describe('buscarConJugadores (after v2.16.1)', () => {
  const grafo = grafoDe(4)

  it('with no players, is the plain search', () => {
    const plana = buscarCamino(grafo, 'CASA', 'MAMA')
    const con = buscarConJugadores(grafo, 'CASA', 'MAMA', [])
    expect(con.palabras).toEqual(plana.palabras)
    expect(con.padres).toEqual(plana.padres)
    expect(con.meta).toBe(plana.meta)
    expect(con.corte).toBe(plana.palabras.length)
  })

  it('carries on past the goal to every word a player typed, keeping only those and their chains', () => {
    const plana = buscarCamino(grafo, 'CASA', 'MAMA')
    const niveles = nivelesDe(plana.padres)
    // A word the plain search never met: farther from the start than the goal.
    const lejos = [...grafo.palabras].find((p) => !plana.palabras.includes(p) && buscarCamino(grafo, 'CASA', p).meta !== null)!
    const con = buscarConJugadores(grafo, 'CASA', 'MAMA', ['CASO', lejos])
    expect(con.palabras.slice(0, con.corte)).toEqual(plana.palabras)
    expect(con.palabras).toContain(lejos)
    expect(con.palabras.length).toBeLessThan(con.corte + 10)
    // Every extra hangs from a word before it, one letter apart, a level deeper.
    const nivelesCon = nivelesDe(con.padres)
    for (let i = con.corte; i < con.palabras.length; i++) {
      expect(con.padres[i]).toBeLessThan(i)
      expect(grafo.vecinos(con.palabras[con.padres[i]])).toContain(con.palabras[i])
      expect(nivelesCon[i]).toBeGreaterThanOrEqual(niveles[plana.meta!])
    }
    expect(caminoEncontrado(con)).toEqual(caminoEncontrado(plana))
  })

  it('ignores a word that is not in the list', () => {
    const con = buscarConJugadores(grafo, 'CASA', 'MAMA', ['QXQX'])
    expect(con.palabras).toEqual(buscarCamino(grafo, 'CASA', 'MAMA').palabras)
  })
})
