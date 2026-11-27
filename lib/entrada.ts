/**
 * The door's guest (Phase 116, from `fwc_2026`'s Phase 15). Entering as a
 * guest is typing a name: the server mints an id and keeps it, with the name,
 * in a **signed** cookie, so nobody can claim another guest's id. A signed-in
 * player is Clerk's; this file only knows guests.
 *
 * Web Crypto only (crypto.subtle, btoa/atob, randomUUID), so the same code
 * verifies in `proxy.ts` and signs in a route handler. Imports nothing.
 */

/** The guest: their id and name, signed. Kept a year — the door is once per phone. */
export const COOKIE_INVITADO = 'mazo_invitado'
export const SEGUNDOS_DEL_INVITADO = 365 * 24 * 60 * 60
/**
 * One visit (Phase 117): a session cookie, so an entry is written once per
 * visit and not on every page.
 */
export const COOKIE_VISITA = 'mazo_visita'

export const MAX_NOMBRE = 24

export type Invitado = {
  readonly id: string
  readonly nombre: string
}

const codificador = new TextEncoder()

/** A dedicated secret if there is one; otherwise Clerk's, which every deployment with a door has. */
function secreto(): string {
  return process.env.ENTRADA_SECRETO || process.env.CLERK_SECRET_KEY || ''
}

function aBase64Url(bytes: Uint8Array): string {
  let binario = ''
  for (const b of bytes) binario += String.fromCharCode(b)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function deBase64Url(texto: string): Uint8Array {
  const binario = atob(texto.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binario, (c) => c.charCodeAt(0))
}

async function firma(datos: string): Promise<string> {
  const clave = await crypto.subtle.importKey(
    'raw',
    codificador.encode(secreto()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return aBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', clave, codificador.encode(datos))))
}

/** Constant time, so checking a signature leaks nothing by how long it takes. */
function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diferencia = 0
  for (let i = 0; i < a.length; i++) diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diferencia === 0
}

export function nuevoIdDeInvitado(): string {
  return `invitado:${crypto.randomUUID()}`
}

/** A name as the door takes it: trimmed, spaces collapsed, at most 24 characters; null if empty. */
export function limpiarNombre(nombre: unknown): string | null {
  if (typeof nombre !== 'string') return null
  const limpio = nombre.trim().replace(/\s+/g, ' ')
  return limpio && limpio.length <= MAX_NOMBRE ? limpio : null
}

/** «<base64url(invitado)>.<base64url(hmac)>». */
export async function firmarInvitado(invitado: Invitado): Promise<string> {
  const cuerpo = aBase64Url(codificador.encode(JSON.stringify(invitado)))
  return `${cuerpo}.${await firma(cuerpo)}`
}

/** The guest, if the cookie is theirs and untouched; null for anything else. */
export async function leerInvitado(valor: string | undefined | null): Promise<Invitado | null> {
  if (!valor || !secreto()) return null
  const punto = valor.lastIndexOf('.')
  if (punto <= 0) return null
  const cuerpo = valor.slice(0, punto)
  if (!iguales(valor.slice(punto + 1), await firma(cuerpo))) return null
  try {
    const leido = JSON.parse(new TextDecoder().decode(deBase64Url(cuerpo))) as Invitado
    if (typeof leido?.id !== 'string' || typeof leido?.nombre !== 'string') return null
    return { id: leido.id, nombre: leido.nombre }
  } catch {
    return null
  }
}

/** The door is on only where Clerk's keys are; without them (tests, a bare checkout) the app is open. */
export function hayPuerta(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
}
