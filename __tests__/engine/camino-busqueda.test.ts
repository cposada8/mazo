import { describe, expect, it } from 'vitest'
import { caminoMasCorto, grafoDe } from '@/lib/engine/camino'
import { buscarCamino, caminoEncontrado, nivelesDe } from '@/lib/engine/camino/busqueda'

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
