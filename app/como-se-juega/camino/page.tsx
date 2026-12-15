import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { ComoSeJuegaCamino } from '@/components/camino/reglas'

/** Camino de palabras' rules, as a page (Phase 125) — the same component the board opens over itself. */

export const metadata = {
  title: 'Cómo se juega — Camino de palabras',
  description: 'De una palabra a otra cambiando una letra a la vez: los pasos, devolverse, el par y la carrera.',
}

export default function ReglasCamino() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm transition-colors">
          <ChevronLeft className="size-4" aria-hidden />
          Mazo
        </Link>
        <h1 className="titulo text-4xl">Cómo se juega</h1>
        <p className="text-muted-foreground text-balance">
          Camino de palabras, en una pantalla. ¿Buscas otro juego?{' '}
          <Link href="/como-se-juega" className="text-foreground underline underline-offset-2">
            Todas las reglas
          </Link>
          .
        </p>
      </header>
      <ComoSeJuegaCamino />
      <footer className="mt-4 flex flex-col gap-3">
        <Link href="/" className="bg-primary text-primary-foreground rounded-lg px-4 py-3.5 text-center font-semibold transition-[filter] hover:brightness-110">
          Jugar
        </Link>
      </footer>
    </main>
  )
}
