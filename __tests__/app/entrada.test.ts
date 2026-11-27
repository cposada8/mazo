// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { firmarInvitado, leerInvitado, limpiarNombre, nuevoIdDeInvitado } from '@/lib/entrada'

/** The door's guest (Phase 116): a signed cookie nobody can forge or alter. */

const antes = process.env.ENTRADA_SECRETO
beforeEach(() => {
  process.env.ENTRADA_SECRETO = 'secreto-de-prueba'
})
afterEach(() => {
  process.env.ENTRADA_SECRETO = antes
})

describe('the guest cookie', () => {
  it('reads back what it signed', async () => {
    const invitado = { id: nuevoIdDeInvitado(), nombre: 'Kari' }
    expect(await leerInvitado(await firmarInvitado(invitado))).toEqual(invitado)
  })

  it('refuses a changed name, a foreign signature, and nonsense', async () => {
    const firmado = await firmarInvitado({ id: 'invitado:1', nombre: 'Kari' })
    const [cuerpo, firma] = firmado.split('.')
    const otro = btoa(JSON.stringify({ id: 'invitado:1', nombre: 'Esteban' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
    expect(await leerInvitado(`${otro}.${firma}`)).toBeNull()
    process.env.ENTRADA_SECRETO = 'otro-secreto'
    expect(await leerInvitado(`${cuerpo}.${firma}`)).toBeNull()
    expect(await leerInvitado('basura')).toBeNull()
    expect(await leerInvitado(undefined)).toBeNull()
  })

  it('takes a name trimmed, up to 24 characters', () => {
    expect(limpiarNombre('  Kari   la  grande ')).toBe('Kari la grande')
    expect(limpiarNombre('   ')).toBeNull()
    expect(limpiarNombre('x'.repeat(25))).toBeNull()
    expect(limpiarNombre(7)).toBeNull()
  })
})
