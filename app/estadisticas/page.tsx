/**
 * Your statistics (Phase 119): Palabras, for a signed-in player. A guest is
 * told how to start counting; nothing is kept for them.
 */

import Link from 'next/link'
import { connection } from 'next/server'
import { estadisticasDe } from '@/lib/server/estadisticas'
import { quienSoy } from '@/lib/server/quien'
import { PaginaDeEstadisticas } from './cliente'

export const metadata = { title: 'Tus estadísticas · Mazo' }

export default async function Estadisticas({ searchParams }: PageProps<'/estadisticas'>) {
  await connection()
  const quien = await quienSoy()
  if (quien?.tipo !== 'usuario') {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Tus estadísticas</h1>
        <p className="text-muted-foreground text-sm">
          Como invitado no se guarda nada. Inicia sesión con una cuenta y desde tu próxima partida de
          Palabras empiezan a contar: jugadas, ganadas, cada palabra y en cuántos intentos.
        </p>
        <Link href="/entrar?volver=%2Festadisticas" className="bg-primary text-primary-foreground rounded-md px-4 py-2.5 text-sm font-medium">
          Iniciar sesión
        </Link>
        <Link href="/" className="text-muted-foreground hover:text-foreground text-sm">
          Volver al inicio
        </Link>
      </main>
    )
  }
  const largo = Number((await searchParams).largo) || undefined
  return <PaginaDeEstadisticas nombre={quien.nombre} datos={await estadisticasDe(quien.id, largo)} />
}
