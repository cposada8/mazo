'use client'

/** Who came in and when (Phase 117): the people, then the visits. */

import { UserRound, UsersRound } from 'lucide-react'
import Link from 'next/link'
import type { EntradaDelPanel, PersonaDelPanel } from '@/lib/server/entradas'
import { AlInicio } from '../cliente'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/**
 * The owner's clock (Bogotá, UTC−5 all year), written by hand: Intl's
 * output differs between the server and the phone by a space, which is
 * enough to break hydration.
 */
const FECHA = {
  format(ms: number): string {
    const d = new Date(ms - 5 * 3_600_000)
    const h = d.getUTCHours()
    const minutos = String(d.getUTCMinutes()).padStart(2, '0')
    return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}, ${h % 12 || 12}:${minutos} ${h < 12 ? 'a. m.' : 'p. m.'}`
  },
}

function hace(ms: number, ahora: number): string {
  const minutos = Math.max(0, Math.round((ahora - ms) / 60_000))
  if (minutos < 1) return 'ahora'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.round(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.round(horas / 24)
  return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`
}

function Tipo({ tipo }: { tipo: 'usuario' | 'invitado' }) {
  return tipo === 'usuario' ? (
    <span className="rounded-full bg-emerald-600/15 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
      cuenta
    </span>
  ) : (
    <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-[11px]">invitado</span>
  )
}

export function Entradas({
  entradas,
  personas,
  total,
  ahora,
}: {
  entradas: readonly EntradaDelPanel[]
  personas: readonly PersonaDelPanel[]
  total: number
  ahora: number
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="flex items-center gap-4">
        <AlInicio />
        <Link href="/panel" className="text-muted-foreground hover:text-foreground text-sm">
          Partidas abiertas
        </Link>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Quién entró{' '}
        <span className="text-muted-foreground font-normal tabular-nums">
          {personas.length} {personas.length === 1 ? 'persona' : 'personas'} · {total}{' '}
          {total === 1 ? 'visita' : 'visitas'}
        </span>
      </h1>

      {personas.length === 0 ? (
        <p className="text-muted-foreground text-sm">Todavía no ha entrado nadie.</p>
      ) : (
        <section className="flex flex-col gap-2">
          <h2 className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium tracking-widest uppercase">
            <UsersRound className="size-3.5" aria-hidden /> Las personas
          </h2>
          <ul className="divide-y rounded-lg border">
            {personas.map((p) => (
              <li key={p.quien} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium">{p.nombre}</span>
                  <Tipo tipo={p.tipo} />
                  {p.correo && <span className="text-muted-foreground truncate text-xs">{p.correo}</span>}
                </span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {p.visitas} {p.visitas === 1 ? 'visita' : 'visitas'} · la última {hace(p.ultima, ahora)}
                  <span className="hidden sm:inline"> · desde el {FECHA.format(p.primera)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {entradas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium tracking-widest uppercase">
            <UserRound className="size-3.5" aria-hidden /> Cada visita
          </h2>
          <ul className="divide-y rounded-lg border text-sm">
            {entradas.map((e, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{e.nombre}</span>
                  <Tipo tipo={e.tipo} />
                </span>
                <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{FECHA.format(e.en)}</span>
              </li>
            ))}
          </ul>
          {total > entradas.length && (
            <p className="text-muted-foreground text-xs">Las últimas {entradas.length} de {total}.</p>
          )}
        </section>
      )}
    </main>
  )
}
