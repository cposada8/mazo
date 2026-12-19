/**
 * «Los grupos» (Phase 155, the owner, 2026-12-19): every word of a length
 * split into the groups Camino's step joins, found by breadth-first search
 * and drawn as it finds them. Behind the panel's key, like the search.
 */

import Link from 'next/link'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { GruposDePalabras } from '@/components/camino/grupos'
import { esLargoCamino, LARGO_CAMINO_POR_DEFECTO } from '@/lib/engine/camino/opciones'
import { COOKIE_DEL_PANEL, claveCorrecta, hayPanel } from '@/lib/server/panel'
import { AlInicio, Entrada } from '../../cliente'
import { palabrasDeGrupos } from '../acciones'

export const metadata = { title: 'Los grupos de palabras' }

export default async function Grupos({ searchParams }: PageProps<'/panel/camino/grupos'>) {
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
    return <Entrada titulo="Los grupos de palabras" descripcion="Todas las palabras de un largo, en los grupos que el paso une." />
  }
  const { largo, dic, semilla } = await searchParams
  const pedido = Number(largo)
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="flex flex-col gap-3">
        <Link href="/panel" className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm transition-colors">
          <ChevronLeft className="size-4" aria-hidden />
          Panel
        </Link>
        <h1 className="titulo text-4xl">Los grupos de palabras</h1>
        <p className="text-muted-foreground text-balance">
          Desde una palabra, todas sus vecinas, luego las vecinas de esas, y así hasta que no aparece ninguna nueva: eso
          es un grupo. Después, otra palabra que nadie haya visitado, y otro grupo, hasta que todas tienen el suyo.
        </p>
      </header>
      <GruposDePalabras
        largoInicial={esLargoCamino(pedido) ? pedido : LARGO_CAMINO_POR_DEFECTO}
        completoInicial={dic === 'completo'}
        semillaInicial={typeof semilla === 'string' ? semilla : ''}
        pedir={palabrasDeGrupos}
      />
    </main>
  )
}
