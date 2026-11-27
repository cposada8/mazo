/**
 * Who came in and when (Phase 117), behind the panel's key like the rest of
 * `/panel`: everyone who has ever come through the door, with how many
 * visits and the last one, then every visit, newest first.
 */

import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { AlInicio, Entrada } from '../cliente'
import { COOKIE_DEL_PANEL, claveCorrecta, hayPanel } from '@/lib/server/panel'
import { listarEntradas } from '@/lib/server/entradas'
import { Entradas } from './cliente'

export const metadata = { title: 'Quién entró' }

export default async function PaginaDeEntradas() {
  await connection()
  if (!hayPanel()) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-6 py-16">
        <AlInicio />
        <p className="text-muted-foreground text-sm">Este despliegue no tiene panel.</p>
      </main>
    )
  }
  if (!claveCorrecta((await cookies()).get(COOKIE_DEL_PANEL)?.value)) {
    return <Entrada titulo="Quién entró" descripcion="Quién ha entrado a Mazo, y cuándo." />
  }
  return <Entradas {...await listarEntradas()} />
}
