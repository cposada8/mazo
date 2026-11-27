import { describe, expect, it } from 'vitest'
import {
  MS_CUENTA_ATRAS,
  autoresDe,
  bolsaDe,
  cerrada,
  clasificacion,
  porPoner,
  retirarJugador,
  sumarJugador,
} from '@/lib/engine/comun/carrera'
import { vistaCarrera } from '@/lib/engine/comun/vista-carrera'
import {
  type EstadoPalabras,
  empezarPalabras,
  intentar,
  ponerPalabra,
  vistaPalabras,
} from '@/lib/engine/palabras'
import {
  type EstadoPuntoYFama,
  empezarPuntoYFama,
  intentarNumero,
  ponerNumero,
} from '@/lib/engine/puntoyfama'

/**
 * «Cada uno pone uno» (Phase 112): every player sets one secret; each one's
 * list is everyone else's, round the table from the seat after theirs.
 */

const T0 = 1_000_000

function palabras(asientos = [0, 1, 2, 3]): EstadoPalabras {
  return empezarPalabras({ seed: 's', palabras: 10, asientos, ahora: T0, puestas: true })
}

function poner(estado: EstadoPalabras, asiento: number, palabra: string, ahora = T0) {
  const r = ponerPalabra(estado, asiento, palabra, ahora)
  if (!r.ok) throw new Error(r.code)
  return r.estado
}

const PALABRAS = ['PERRO', 'GATOS', 'COMER', 'PLAYA']

function todasPuestas(): EstadoPalabras {
  let e = palabras()
  PALABRAS.forEach((p, i) => (e = poner(e, i, p, T0 + i)))
  return e
}

describe('setting the secrets', () => {
  it('waits for everyone, then opens a 3-2-1 after the last', () => {
    let e = palabras()
    expect(porPoner(e)).toBe(true)
    e = poner(e, 0, 'PERRO')
    e = poner(e, 1, 'GATOS')
    e = poner(e, 2, 'COMER')
    expect(porPoner(e)).toBe(true)
    expect(intentar(e, 0, 'GATOS', T0 + 10 * MS_CUENTA_ATRAS)).toEqual({ ok: false, code: 'NO_EMPEZO' })
    e = poner(e, 3, 'PLAYA', T0 + 500)
    expect(porPoner(e)).toBe(false)
    expect(e.inicio).toBe(T0 + 500 + MS_CUENTA_ATRAS)
  })

  it('refuses a word not in the dictionary, of the wrong length, or a second one', () => {
    let e = palabras()
    expect(ponerPalabra(e, 0, 'XQZWK', T0)).toEqual({ ok: false, code: 'NO_ES_PALABRA' })
    expect(ponerPalabra(e, 0, 'PERR', T0)).toEqual({ ok: false, code: 'LARGO' })
    e = poner(e, 0, 'perro')
    expect(e.puestas![0].secreto).toBe('PERRO')
    expect(ponerPalabra(e, 0, 'GATOS', T0)).toEqual({ ok: false, code: 'YA_PUSISTE' })
    expect(ponerPalabra(e, 9, 'GATOS', T0)).toEqual({ ok: false, code: 'NO_JUEGAS' })
  })

  it('a race with one list takes no sets', () => {
    const e = empezarPalabras({ seed: 's', palabras: 3, asientos: [0, 1], ahora: T0 })
    expect(ponerPalabra(e, 0, 'PERRO', T0)).toEqual({ ok: false, code: 'NO_SE_PONE' })
  })
})

describe('each guesses the others, round the table', () => {
  it('the seat after yours first, never your own', () => {
    const e = todasPuestas()
    expect(autoresDe(e, 0)).toEqual([1, 2, 3])
    expect(autoresDe(e, 2)).toEqual([3, 0, 1])
    expect(bolsaDe(e, 2)).toEqual(['PLAYA', 'PERRO', 'GATOS'])
    expect(bolsaDe(e, 3)).not.toContain('PLAYA')
  })

  it('four seats play their three to the end, each secret knowing who set it', () => {
    let e = todasPuestas()
    const jugar = e.inicio + 1
    for (const asiento of [0, 1, 2, 3]) {
      for (const [i, secreto] of bolsaDe(e, asiento).entries()) {
        const r = intentar(e, asiento, secreto, jugar + asiento * 100 + i)
        if (!r.ok) throw new Error(r.code)
        expect(r.termino?.autor).toBe(autoresDe(e, asiento)[i])
        e = r.estado
      }
    }
    expect(e.tableros.every((t) => t.terminadas.length === 3 && t.terminoEn !== null)).toBe(true)
    expect(cerrada(e, jugar + 1000)).toBe(true)
    // All three in one try each: the earliest finish wins.
    expect(clasificacion(e).map((p) => p.asiento)).toEqual([0, 1, 2, 3])
  })

  it('nobody joins late', () => {
    const e = todasPuestas()
    expect(sumarJugador(e, 7)).toBe(e)
  })
})

describe('what a player sees', () => {
  it('only their own secret, and who has set theirs', () => {
    let e = palabras()
    e = poner(e, 0, 'PERRO')
    const v = vistaPalabras(e, 1, T0)
    expect(v.puestas).toEqual({
      abierta: false,
      quien: [
        { asiento: 0, puso: true },
        { asiento: 1, puso: false },
        { asiento: 2, puso: false },
        { asiento: 3, puso: false },
      ],
      mia: null,
      autores: [2, 3, 0],
    })
    expect(JSON.stringify(v)).not.toContain('PERRO')
    expect(vistaPalabras(e, 0, T0).puestas!.mia).toBe('PERRO')
  })

  it('no response holds another’s secret before the end', () => {
    let e = todasPuestas()
    const jugar = e.inicio + 1
    // Seat 0 gets the first of its three; the others have not started.
    const r = intentar(e, 0, 'GATOS', jugar)
    if (!r.ok) throw new Error(r.code)
    e = r.estado
    for (const asiento of [0, 1, 2, 3]) {
      const texto = JSON.stringify(vistaPalabras(e, asiento, jugar + 1))
      PALABRAS.forEach((palabra, autor) => {
        const loVio = autor === asiento || (asiento === 0 && palabra === 'GATOS')
        if (!loVio) expect(texto).not.toContain(palabra)
      })
    }
    expect(vistaPalabras(e, 0, jugar).total).toBe(3)
  })
})

describe('leaving', () => {
  it('before it opens takes your secret with you, and may open it', () => {
    let e = palabras()
    e = poner(e, 0, 'PERRO')
    e = poner(e, 1, 'GATOS')
    e = poner(e, 2, 'COMER')
    e = retirarJugador(e, 3, T0 + 50)
    expect(porPoner(e)).toBe(false)
    expect(e.inicio).toBe(T0 + 50 + MS_CUENTA_ATRAS)
    expect(bolsaDe(e, 0)).toEqual(['GATOS', 'COMER'])
  })

  it('once open your secret stays; with one left it closes and they win', () => {
    let e = empezarPalabras({ seed: 's', palabras: 1, asientos: [0, 1, 2], ahora: T0, puestas: true })
    e = poner(e, 0, 'PERRO')
    e = poner(e, 1, 'GATOS')
    e = poner(e, 2, 'COMER')
    e = retirarJugador(e, 2, e.inicio + 1)
    expect(bolsaDe(e, 0)).toEqual(['GATOS', 'COMER'])
    expect(cerrada(e, e.inicio + 2)).toBe(false)
    e = retirarJugador(e, 1, e.inicio + 3)
    expect(cerrada(e, e.inicio + 4)).toBe(true)
    expect(clasificacion(e)[0].asiento).toBe(0)
  })
})

describe('Punto y Fama on it', () => {
  function pf(asientos = [0, 1]): EstadoPuntoYFama {
    return empezarPuntoYFama({ seed: 's', numeros: 5, digitos: 4, asientos, ahora: T0, puestas: true })
  }

  it('checks a number’s shape, and ranks by fewer tries before time', () => {
    let e = pf()
    expect(ponerNumero(e, 0, '1123', T0)).toEqual({ ok: false, code: 'REPETIDO' })
    expect(ponerNumero(e, 0, '123', T0)).toEqual({ ok: false, code: 'LARGO' })
    const a = ponerNumero(e, 0, '1234', T0)
    if (!a.ok) throw new Error(a.code)
    const b = ponerNumero(a.estado, 1, '5678', T0)
    if (!b.ok) throw new Error(b.code)
    e = b.estado
    const t = e.inicio + 1
    // Seat 0 takes two tries but is first; seat 1 one try, later.
    for (const [asiento, numero, en] of [
      [0, '9012', t],
      [0, '5678', t + 1],
      [1, '1234', t + 50],
    ] as const) {
      const r = intentarNumero(e, asiento, numero, en)
      if (!r.ok) throw new Error(r.code)
      e = r.estado
    }
    expect(cerrada(e, t + 60)).toBe(true)
    expect(clasificacion(e).map((p) => p.asiento)).toEqual([1, 0])
    const v = vistaCarrera(e, 0, t + 60, (i) => i)
    expect(v.rivales[0].palabras?.[0]).toMatchObject({ palabra: '1234', autor: 0 })
  })

  it('the first to finish waits for the other: no wait limit', () => {
    let e = pf()
    for (const [asiento, numero] of [
      [0, '1234'],
      [1, '5678'],
    ] as const) {
      const r = ponerNumero(e, asiento, numero, T0)
      if (!r.ok) throw new Error(r.code)
      e = r.estado
    }
    const r = intentarNumero(e, 0, '5678', e.inicio + 1)
    if (!r.ok) throw new Error(r.code)
    expect(cerrada(r.estado, e.inicio + 24 * 3_600_000)).toBe(false)
  })
})

describe('the table mid-race (Phase 120)', () => {
  it('a rival’s tries only on words you have ended, and on your own', () => {
    let e = todasPuestas()
    const t = e.inicio + 1
    const jugar = (asiento: number, palabra: string) => {
      const r = intentar(e, asiento, palabra, t)
      if (!r.ok) throw new Error(r.code)
      e = r.estado
    }
    // Seat 1 ends COMER (seat 2's) and PLAYA (seat 3's); seat 0 ends GATOS (seat 1's).
    jugar(1, 'COMER')
    jugar(1, 'PLAYA')
    jugar(0, 'GATOS')
    const deUno = vistaPalabras(e, 0, t + 1).rivales.find((r) => r.asiento === 1)!
    // Seat 0 has ended none of seat 1's words but GATOS is seat 1's own: nothing.
    expect(deUno.palabras).toEqual([])
    // Seat 1 sees seat 0's go at GATOS — its own word.
    const deCero = vistaPalabras(e, 1, t + 1).rivales.find((r) => r.asiento === 0)!
    expect(deCero.palabras!.map((p) => p.palabra)).toEqual(['GATOS'])
    // Seat 2 has ended nothing, and sees no word but its own anywhere.
    const texto = JSON.stringify(vistaPalabras(e, 2, t + 1))
    for (const otra of ['PERRO', 'GATOS', 'PLAYA']) expect(texto).not.toContain(otra)
  })
})
