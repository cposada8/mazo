/**
 * «Las palabras» (Phase 147): what the dictionary keeps out, and the
 * owner's hand on it — behind the panel's key like the rest of `/panel`.
 */

import Link from 'next/link'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { COOKIE_DEL_PANEL, claveCorrecta, hayPanel } from '@/lib/server/panel'
import { listarAjustes } from '@/lib/server/diccionario'
import { AlInicio, Entrada } from '../cliente'
import { ajustar, consultar, retiradas } from './acciones'
import { EditorDePalabras } from './cliente'

export const metadata = { title: 'Las palabras' }

export default async function LasPalabras() {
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
    return <Entrada titulo="Las palabras" descripcion="Qué palabras quedan fuera del juego, y cuáles vuelven." />
  }
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="flex flex-col gap-3">
        <Link
          href="/panel"
          className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm transition-colors"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Panel
        </Link>
        <h1 className="titulo text-4xl">Las palabras</h1>
        <p className="text-muted-foreground text-balance">
          Las palabras que Palabras y Camino aceptan. Quedan fuera las que casi nadie usa (las que aparecen menos de 10
          veces en los subtítulos en español) y las que se sacaron a mano. Aquí puedes sacar una más, o devolver una al
          juego. Los cambios llegan a las partidas en unos segundos.
        </p>
      </header>
      <EditorDePalabras ajustes={await listarAjustes()} consultar={consultar} ajustar={ajustar} retiradas={retiradas} />
    </main>
  )
}
