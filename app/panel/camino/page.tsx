/**
 * «Buscar un camino» (Phase 136): the breadth-first search between two
 * words, told as it goes — behind the panel's key like the rest of `/panel`
 * (the owner, 2026-12-15), since it would solve a race's ladder.
 */

import Link from 'next/link'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { BuscadorDeCamino } from '@/components/camino/busqueda'
import { COOKIE_DEL_PANEL, claveCorrecta, hayPanel } from '@/lib/server/panel'
import { AlInicio, Entrada } from '../cliente'
import { buscar } from './acciones'

export const metadata = { title: 'Buscar un camino' }

export default async function BuscarCamino({ searchParams }: PageProps<'/panel/camino'>) {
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
    return <Entrada titulo="Buscar un camino" descripcion="La búsqueda en anchura entre dos palabras, paso a paso." />
  }
  const { de, a, dic } = await searchParams
  const texto = (valor: string | string[] | undefined) => (typeof valor === 'string' ? valor.toUpperCase() : '')
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="flex flex-col gap-3">
        <Link href="/panel" className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm transition-colors">
          <ChevronLeft className="size-4" aria-hidden />
          Panel
        </Link>
        <h1 className="titulo text-4xl">Buscar un camino</h1>
        <p className="text-muted-foreground text-balance">
          Dos palabras, y la búsqueda en anchura entre ellas: desde la primera, todas las que están a un paso, luego
          todas las que están a dos, y así hasta dar con la segunda.
        </p>
      </header>
      <BuscadorDeCamino deInicial={texto(de)} aInicial={texto(a)} completoInicial={dic === 'completo'} buscar={buscar} />
    </main>
  )
}
