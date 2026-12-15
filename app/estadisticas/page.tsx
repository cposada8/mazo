/**
 * Your statistics (Phase 119): Palabras and, since Phase 122, Punto y Fama
 * (`?juego=puntoyfama`), for a signed-in player. A guest is told how to
 * start counting; nothing is kept for them.
 */

import Link from 'next/link'
import { connection } from 'next/server'
import { estadisticasDe, estadisticasPF } from '@/lib/server/estadisticas'
import { quienSoy } from '@/lib/server/quien'
import { PaginaDeEstadisticas, PaginaDePuntoYFama } from './cliente'

export const metadata = { title: 'Tus estadísticas · Mazo' }

export default async function Estadisticas({ searchParams }: PageProps<'/estadisticas'>) {
  await connection()
  const quien = await quienSoy()
  if (quien?.tipo !== 'usuario') {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <h1 className="titulo text-2xl">Tus estadísticas</h1>
        <p className="text-muted-foreground text-sm">
          Como invitado no se guarda nada. Inicia sesión con una cuenta y desde tu próxima partida de
          Palabras o Punto y Fama empiezan a contar: cada palabra, cada número y en cuántos intentos.
        </p>
        <Link href="/entrar?volver=%2Festadisticas" className="bg-primary text-primary-foreground rounded-md px-4 py-2.5 text-sm font-medium transition-[filter] hover:brightness-110">
          Iniciar sesión
        </Link>
        <Link href="/" className="text-muted-foreground hover:text-foreground text-sm">
          Volver al inicio
        </Link>
      </main>
    )
  }
  const params = await searchParams
  const largo = Number(params.largo) || undefined
  if (params.juego === 'puntoyfama') {
    return <PaginaDePuntoYFama nombre={quien.nombre} datos={await estadisticasPF(quien.id, largo)} />
  }
  return <PaginaDeEstadisticas nombre={quien.nombre} datos={await estadisticasDe(quien.id, largo)} />
}
