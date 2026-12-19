import { describe, expect, it } from 'vitest'
import { grafoDe } from '@/lib/engine/camino'
import { buscarCamino } from '@/lib/engine/camino/busqueda'
import { buscarDesde, recorrerGrupos, vecindario } from '@/lib/engine/camino/grupos'

describe('Los grupos (Phase 155)', () => {
  const palabras = ['CASA', 'CASO', 'COSA', 'COSO', 'MESA', 'MISA', 'SOLO', 'ZETA'] // sorted
  const vecinos = vecindario(palabras)
  const nombres = (indices: Iterable<number>) => [...indices].map((i) => palabras[i])

  it('joins words one letter apart, in place, neighbours in alphabetical order', () => {
    expect(nombres(vecinos[0])).toEqual(['CASO', 'COSA'])
    expect(nombres(vecinos[4])).toEqual(['MISA'])
    expect(nombres(vecinos[7])).toEqual([])
  })

  it('splits every word into groups, seeds taken alphabetically', () => {
    const g = recorrerGrupos(vecinos)
    const grupos = [...g.inicio].slice(0, -1).map((desde, k) => nombres(g.orden.slice(desde, g.inicio[k + 1])))
    expect(grupos).toEqual([['CASA', 'CASO', 'COSA', 'COSO'], ['MESA', 'MISA'], ['SOLO'], ['ZETA']])
    expect(g.nivel[palabras.indexOf('COSO')]).toBe(2)
    expect(g.padre[palabras.indexOf('MESA')]).toBe(-1)
    expect(new Set(g.orden).size).toBe(palabras.length)
  })

  it('starts from the seed asked for, then goes on alphabetically', () => {
    const g = recorrerGrupos(vecinos, palabras.indexOf('MISA'))
    expect(nombres(g.orden.slice(0, 2))).toEqual(['MISA', 'MESA'])
    expect(palabras[g.orden[2]]).toBe('CASA')
    expect(g.inicio.length - 1).toBe(4)
  })

  it('a group’s search from any word is buscarCamino’s over the game’s words', () => {
    const grafo = grafoDe(4)
    const lista = [...grafo.palabras].sort()
    const v = vecindario(lista)
    const b = buscarCamino(grafo, 'CASA', 'ZZZZ')
    const d = buscarDesde(v, lista.indexOf('CASA'))
    expect(d.orden.map((i) => lista[i])).toEqual(b.palabras)
    expect(d.padres).toEqual(b.padres)
    // And the group it walks is the one recorrerGrupos finds for CASA.
    const g = recorrerGrupos(v)
    const k = g.grupo[lista.indexOf('CASA')]
    expect(g.inicio[k + 1] - g.inicio[k]).toBe(d.orden.length)
  })
})
