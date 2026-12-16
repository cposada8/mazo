/**
 * The dictionary's hand edits (Phase 147): words the owner lets back in or
 * keeps out from the panel, stored in `AjusteDePalabra` and laid over the
 * lists in code. Every server path that reads the lists calls
 * `alDiaConElDiccionario()` first; it reads the table at most every few
 * seconds per instance, so a change in the panel reaches every game within
 * that, without a deploy.
 */

import { prisma } from './db'
import { type Grafo, construirGrafo } from '@/lib/engine/camino/grafo'
import { ACEPTADAS_4 } from '@/lib/engine/comun/diccionario/aceptadas-4'
import { ACEPTADAS_5 } from '@/lib/engine/comun/diccionario/aceptadas-5'
import { ACEPTADAS_6 } from '@/lib/engine/comun/diccionario/aceptadas-6'
import { ACEPTADAS_7 } from '@/lib/engine/comun/diccionario/aceptadas-7'
import { ACEPTADAS_8 } from '@/lib/engine/comun/diccionario/aceptadas-8'
import { EXCLUIDAS_CON_MOTIVO } from '@/lib/engine/comun/diccionario/excluidas'
import {
  LARGOS_DEL_DICCIONARIO,
  fijarAjustesDelDiccionario,
  normalizar,
  respuestasDe,
} from '@/lib/engine/comun/diccionario/listas'

/** How long one instance trusts what it read. */
const MS_DE_CONFIANZA = 15_000
let leidoEn = 0

/** Bring the lists in this process up to the panel's edits. */
export async function alDiaConElDiccionario(ahora = Date.now()): Promise<void> {
  if (ahora - leidoEn < MS_DE_CONFIANZA) return
  const filas = await prisma.ajusteDePalabra.findMany({
    select: { palabra: true, accion: true },
  })
  fijarAjustesDelDiccionario(
    filas.filter((f) => f.accion === 'dentro').map((f) => f.palabra),
    filas.filter((f) => f.accion === 'fuera').map((f) => f.palabra),
  )
  leidoEn = ahora
}

/** After an edit here: the next read goes to the table. */
export function olvidarDiccionario(): void {
  leidoEn = 0
}

// ------------------------------------------------------------------ the panel

const EN_CODIGO: Record<number, readonly string[]> = {
  4: ACEPTADAS_4,
  5: ACEPTADAS_5,
  6: ACEPTADAS_6,
  7: ACEPTADAS_7,
  8: ACEPTADAS_8,
}
/** The words the cleaning took out: about a megabyte, loaded only when the panel asks — never by a game. */
async function retiradasDe(largo: number): Promise<readonly string[]> {
  switch (largo) {
    case 4:
      return (await import('@/lib/engine/comun/diccionario/retiradas-4')).RETIRADAS_4
    case 5:
      return (await import('@/lib/engine/comun/diccionario/retiradas-5')).RETIRADAS_5
    case 6:
      return (await import('@/lib/engine/comun/diccionario/retiradas-6')).RETIRADAS_6
    case 7:
      return (await import('@/lib/engine/comun/diccionario/retiradas-7')).RETIRADAS_7
    default:
      return (await import('@/lib/engine/comun/diccionario/retiradas-8')).RETIRADAS_8
  }
}
const conjuntos = new Map<string, ReadonlySet<string>>()
const conjunto = (clave: string, lista: readonly string[]) => {
  let c = conjuntos.get(clave)
  if (!c) conjuntos.set(clave, (c = new Set(lista)))
  return c
}

/**
 * Where a word stands (Phase 147), from the panel's side:
 * - `respuesta`: a common word; it is always in, and cannot be kept out;
 * - `en-juego`: in the cleaned lists;
 * - `retirada`: in the dictionary, taken out for being too rare;
 * - `excluida`: taken out by hand in code (`excluidas.ts`);
 * - `no-existe`: in no list at all.
 * The panel's own edit, if any, rides along: it decides over all but an answer.
 */
export type EstadoDePalabra = {
  readonly palabra: string
  readonly largo: number
  readonly origen: 'respuesta' | 'en-juego' | 'retirada' | 'excluida' | 'no-existe'
  /** Why it was taken out in code. */
  readonly motivoEnCodigo?: string
  readonly ajuste: {
    readonly accion: 'dentro' | 'fuera'
    readonly motivo: string
  } | null
  /** Whether it plays right now. */
  readonly juega: boolean
}

export function esLargoDelDiccionario(largo: number): boolean {
  return (LARGOS_DEL_DICCIONARIO as readonly number[]).includes(largo)
}

async function origenDe(palabra: string, largo: number): Promise<Pick<EstadoDePalabra, 'origen' | 'motivoEnCodigo'>> {
  if (conjunto(`r${largo}`, respuestasDe(largo)).has(palabra)) return { origen: 'respuesta' }
  const enCodigo = EXCLUIDAS_CON_MOTIVO.find((e) => e.palabra === palabra)
  if (enCodigo) return { origen: 'excluida', motivoEnCodigo: enCodigo.motivo }
  if (conjunto(`a${largo}`, EN_CODIGO[largo]).has(palabra)) return { origen: 'en-juego' }
  if (conjunto(`x${largo}`, await retiradasDe(largo)).has(palabra)) return { origen: 'retirada' }
  return { origen: 'no-existe' }
}

async function estado(palabra: string, ajuste: { accion: string; motivo: string } | null): Promise<EstadoDePalabra> {
  const largo = [...palabra].length
  const { origen, motivoEnCodigo } = await origenDe(palabra, largo)
  const accion = ajuste?.accion === 'dentro' || ajuste?.accion === 'fuera' ? ajuste.accion : null
  const juega = origen === 'respuesta' || (accion ? accion === 'dentro' : origen === 'en-juego')
  return {
    palabra,
    largo,
    origen,
    ...(motivoEnCodigo ? { motivoEnCodigo } : {}),
    ajuste: accion ? { accion, motivo: ajuste!.motivo } : null,
    juega,
  }
}

/** One word, as the panel shows it; null when it is not a word of a length the games use. */
export async function consultarPalabra(texto: string): Promise<EstadoDePalabra | null> {
  const palabra = normalizar(texto)
  if (!/^[A-ZÑ]+$/.test(palabra) || !esLargoDelDiccionario([...palabra].length)) return null
  const fila = await prisma.ajusteDePalabra.findUnique({ where: { palabra } })
  return estado(palabra, fila)
}

/** Every word edited by hand — in the panel or in code — newest panel edits first. */
export async function listarAjustes(): Promise<EstadoDePalabra[]> {
  const filas = await prisma.ajusteDePalabra.findMany({
    orderBy: { creadoEn: 'desc' },
  })
  const vistas = new Set(filas.map((f) => f.palabra))
  return Promise.all([
    ...filas.map((f) => estado(f.palabra, f)),
    ...EXCLUIDAS_CON_MOTIVO.filter((e) => !vistas.has(e.palabra)).map((e) => estado(e.palabra, null)),
  ])
}

/** The words the cleaning took out, by length and start, at most `cuantas`. */
export async function buscarRetiradas(
  largo: number,
  inicio: string,
  cuantas = 240,
): Promise<{ palabras: string[]; total: number }> {
  if (!esLargoDelDiccionario(largo)) return { palabras: [], total: 0 }
  const prefijo = normalizar(inicio)
  const todas = (await retiradasDe(largo)).filter((p) => p.startsWith(prefijo))
  return { palabras: todas.slice(0, cuantas), total: todas.length }
}

/**
 * Let a word in, or keep it out. Refused for an answer kept out. A word
 * back where its lists put it needs no edit: the row goes.
 */
export async function ajustarPalabra(
  texto: string,
  accion: 'dentro' | 'fuera',
  motivo = '',
): Promise<{ ok: true; estado: EstadoDePalabra } | { ok: false; code: 'NO_ES_PALABRA' | 'ES_RESPUESTA' }> {
  const palabra = normalizar(texto)
  const largo = [...palabra].length
  if (!/^[A-ZÑ]+$/.test(palabra) || !esLargoDelDiccionario(largo)) return { ok: false, code: 'NO_ES_PALABRA' }
  const { origen } = await origenDe(palabra, largo)
  if (origen === 'respuesta') return { ok: false, code: 'ES_RESPUESTA' }
  const yaAsi = accion === 'dentro' ? origen === 'en-juego' : origen !== 'en-juego'
  if (yaAsi) await prisma.ajusteDePalabra.deleteMany({ where: { palabra } })
  else {
    const datos = { largo, accion, motivo: motivo.trim().slice(0, 200) }
    await prisma.ajusteDePalabra.upsert({
      where: { palabra },
      create: { palabra, ...datos },
      update: datos,
    })
  }
  olvidarDiccionario()
  grafosCompletos.clear()
  await alDiaConElDiccionario()
  return { ok: true, estado: (await consultarPalabra(palabra))! }
}

// ------------------------------------------------------- the whole dictionary

const grafosCompletos = new Map<number, Promise<Grafo>>()

/**
 * The graph over the whole dictionary (Phase 149): every word of
 * `an-array-of-spanish-words`, as before the cleaning — the rare ones and
 * those taken out by hand too — plus any word the panel added. Only the
 * panel's «Buscar un camino» asks for it; games always play the cleaned
 * lists. Built once per length and instance.
 */
export function grafoCompletoDe(largo: number): Promise<Grafo> {
  let grafo = grafosCompletos.get(largo)
  if (!grafo) {
    grafo = (async () => {
      const comunes = new Set(respuestasDe(largo))
      const agregadas = await prisma.ajusteDePalabra.findMany({ where: { largo, accion: 'dentro' }, select: { palabra: true } })
      const palabras = new Set([
        ...EN_CODIGO[largo],
        ...(await retiradasDe(largo)),
        ...comunes,
        ...agregadas.map((f) => f.palabra),
      ])
      return construirGrafo(largo, palabras, comunes)
    })()
    grafosCompletos.set(largo, grafo)
    // A failed read is not kept: the next ask tries again.
    grafo.catch(() => grafosCompletos.delete(largo))
  }
  return grafo
}
