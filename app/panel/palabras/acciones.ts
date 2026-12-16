'use server'

/**
 * «Las palabras» (Phase 147), behind the panel's key: the owner looks a word
 * up, keeps it out of the games or lets it back in. A Server Action is a
 * POST anyone can send, so each one checks the key again.
 */

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { COOKIE_DEL_PANEL, claveCorrecta } from '@/lib/server/panel'
import { type EstadoDePalabra, ajustarPalabra, buscarRetiradas, consultarPalabra } from '@/lib/server/diccionario'

const SIN_CLAVE = { mensaje: 'Hace falta la clave del panel.' } as const

async function conClave(): Promise<boolean> {
  return claveCorrecta((await cookies()).get(COOKIE_DEL_PANEL)?.value)
}

export type RespuestaDePalabra = { readonly estado: EstadoDePalabra } | { readonly mensaje: string }

export async function consultar(texto: string): Promise<RespuestaDePalabra> {
  if (!(await conClave())) return SIN_CLAVE
  const estado = await consultarPalabra(texto)
  return estado ? { estado } : { mensaje: 'Escribe una palabra de 4 a 8 letras, sin espacios.' }
}

export async function ajustar(texto: string, accion: 'dentro' | 'fuera', motivo: string): Promise<RespuestaDePalabra> {
  if (!(await conClave())) return SIN_CLAVE
  if (accion !== 'dentro' && accion !== 'fuera') return { mensaje: 'No sé qué hacer con ella.' }
  const hecho = await ajustarPalabra(texto, accion, typeof motivo === 'string' ? motivo : '')
  if (!hecho.ok) {
    return {
      mensaje:
        hecho.code === 'ES_RESPUESTA'
          ? 'Es una de las palabras comunes: de ellas salen los caminos y las palabras secretas, no se puede sacar.'
          : 'Escribe una palabra de 4 a 8 letras, sin espacios.',
    }
  }
  revalidatePath('/panel/palabras')
  return { estado: hecho.estado }
}

export async function retiradas(
  largo: number,
  inicio: string,
): Promise<{ palabras: string[]; total: number } | { mensaje: string }> {
  if (!(await conClave())) return SIN_CLAVE
  return buscarRetiradas(Number(largo), typeof inicio === 'string' ? inicio : '')
}
