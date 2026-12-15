import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { BuscadorDeCamino } from '@/components/camino/busqueda'

/** «Buscar un camino» (Phase 136): the breadth-first search between two words, told as it goes. */

export const metadata = {
  title: 'Buscar un camino — Camino de palabras',
  description: 'De una palabra a otra cambiando una letra a la vez: la búsqueda en anchura, paso a paso.',
}

export default async function BuscarCamino({ searchParams }: PageProps<'/camino/buscar'>) {
  const { de, a } = await searchParams
  const texto = (valor: string | string[] | undefined) => (typeof valor === 'string' ? valor.toUpperCase() : '')
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm transition-colors">
          <ChevronLeft className="size-4" aria-hidden />
          Mazo
        </Link>
        <h1 className="text-4xl font-semibold tracking-tight">Buscar un camino</h1>
        <p className="text-muted-foreground text-balance">
          Dos palabras, y la búsqueda en anchura entre ellas: desde la primera, todas las que están a un paso, luego
          todas las que están a dos, y así hasta dar con la segunda.
        </p>
      </header>
      <BuscadorDeCamino deInicial={texto(de)} aInicial={texto(a)} />
    </main>
  )
}
