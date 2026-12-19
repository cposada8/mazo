'use client'

/**
 * The panel, drawn (Phase 44).
 *
 * Two questions per row, and the layout exists to answer them at a glance:
 * *is anybody there?* and *should this still be open?* Everything else — the
 * code, the ages, who is a bot — is detail underneath them.
 */

import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import type { PartidaDelPanel } from '@/lib/server/panel'
import { NOMBRE_DE_JUEGO } from '@/lib/juegos'
import { cn } from '@/lib/utils'
import { barrerAhora, cerrar, entrar, limpiarTerminadas, salir } from './acciones'

/** Somebody heard from this recently is somebody who is still at the table. */
const MINUTOS_PRESENTE = 2

export function Entrada({
  titulo = 'Partidas abiertas',
  descripcion = 'Para ver y cerrar las mesas que siguen abiertas.',
}: {
  titulo?: string
  descripcion?: string
} = {}) {
  const [error, accion, enviando] = useActionState(entrar, null)

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 px-6 py-16">
      <div className="flex flex-col gap-1">
        <AlInicio />
        <h1 className="titulo text-2xl">{titulo}</h1>
        <p className="text-muted-foreground text-sm">{descripcion}</p>
      </div>
      <form action={accion} className="flex flex-col gap-2">
        <input
          type="password"
          name="clave"
          autoFocus
          autoComplete="off"
          placeholder="Clave"
          aria-label="Clave del panel"
          className="bg-card rounded-md border px-3 py-2.5 text-sm"
        />
        <button
          type="submit"
          disabled={enviando}
          className="boton"
        >
          Entrar
        </button>
        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </form>
    </main>
  )
}

export function Panel({
  partidas,
  ahora,
}: {
  partidas: readonly PartidaDelPanel[]
  /** Stamped on the server so the ages do not disagree between the two. */
  ahora: number
}) {
  const abiertas = partidas.filter((p) => p.fase !== 'terminada')
  const terminadas = partidas.length - abiertas.length

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <AlInicio />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="titulo text-2xl">
          Partidas abiertas{' '}
          <span className="text-muted-foreground font-normal tabular-nums">
            {abiertas.length}
          </span>
        </h1>
        <div className="flex items-center gap-2 text-xs">
          <form action={barrerAhora}>
            <button type="submit" className="bg-card hover:bg-accent rounded-md border px-2.5 py-1.5">
              Barrer ahora
            </button>
          </form>
          {terminadas > 0 && (
            <form action={limpiarTerminadas}>
              <Confirmado
                pregunta={`¿Borrar ${terminadas === 1 ? 'la terminada' : `las ${terminadas} terminadas`}? No se puede deshacer.`}
                si="Sí, borrar"
                className="bg-card hover:bg-accent rounded-md border px-2.5 py-1.5"
              >
                Borrar {terminadas} terminada{terminadas === 1 ? '' : 's'}
              </Confirmado>
            </form>
          )}
          <form action={salir}>
            <button type="submit" className="text-muted-foreground underline">
              Salir
            </button>
          </form>
        </div>
      </div>

      <p className="text-muted-foreground text-xs">
        Una mesa sin gente se cierra sola, y una en silencio por un día se
        cierra cuando alguien abre la puerta. Esto es para verlas, y para las
        excepciones.
      </p>

      {partidas.length === 0 ? (
        <p className="text-muted-foreground py-8 text-sm">No hay ninguna.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {partidas.map((partida) => (
            <Fila key={partida.codigo} partida={partida} ahora={ahora} />
          ))}
        </ul>
      )}

      {/*
        Tools from building the engine (Phase 61): they meant nothing to a
        player on the home page, so they live here, behind the key.
      */}
      <nav className="mt-6 flex flex-col gap-1 text-xs">
        <h2 className="rotulo">
          Herramientas
        </h2>
        <Link href="/panel/entradas" className="w-fit underline underline-offset-2">
          Quién entró
          <span className="text-muted-foreground"> — cada persona que pasó por la puerta, y cuándo</span>
        </Link>
        <Link href="/panel/camino" className="w-fit underline underline-offset-2">
          Buscar un camino
          <span className="text-muted-foreground"> — la búsqueda en anchura entre dos palabras, paso a paso</span>
        </Link>
        <Link href="/panel/camino/grupos" className="w-fit underline underline-offset-2">
          Los grupos de palabras
          <span className="text-muted-foreground"> — todas las palabras de un largo, en los grupos que el paso une</span>
        </Link>
        <Link href="/panel/palabras" className="w-fit underline underline-offset-2">
          Las palabras
          <span className="text-muted-foreground"> — qué queda fuera del diccionario, y devolver o sacar una</span>
        </Link>
        <Link href="/panel/comodines" className="w-fit underline underline-offset-2">
          Los comodines
          <span className="text-muted-foreground"> — subir y borrar fotos de la galería</span>
        </Link>
        <a href="/mesa" className="w-fit underline underline-offset-2">
          La mesa
          <span className="text-muted-foreground"> — una partida de bots, paso a paso</span>
        </a>
        <a href="/pruebas" className="w-fit underline underline-offset-2">
          Banco de pruebas
          <span className="text-muted-foreground"> — repartos con semilla y validación de grupos</span>
        </a>
      </nav>
    </main>
  )
}

/** The way back to the home page (Phase 62), on every screen of the panel. */
export function AlInicio() {
  return (
    <Link
      href="/"
      className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm transition-colors"
    >
      <ChevronLeft className="size-4" aria-hidden />
      Mazo
    </Link>
  )
}

function Fila({ partida, ahora }: { partida: PartidaDelPanel; ahora: number }) {
  const gente = partida.asientos.filter((a) => !a.esBot && !a.retirado)
  const presentes = gente.filter(
    (a) => a.ultimaSenal !== null && ahora - a.ultimaSenal < MINUTOS_PRESENTE * 60_000,
  )
  const bots = partida.asientos.filter((a) => a.esBot).length
  const cerrada = partida.fase === 'terminada'

  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border p-3',
        cerrada && 'opacity-50',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-mono text-sm font-medium">{partida.codigo}</span>
          <span className="text-xs">{NOMBRE_DE_JUEGO[partida.juego]}</span>
          <span className="text-muted-foreground text-xs">{partida.fase}</span>
          {partida.reparto !== null && (
            <span className="text-muted-foreground text-xs tabular-nums">
              reparto {partida.reparto}/{partida.repartos}
            </span>
          )}
          {/* The one thing worth colouring: whether anybody is actually
              there. A table moves because a bot's time ran out, which is no
              evidence of a person at all. */}
          <span
            className={cn(
              'rounded px-1.5 py-0.5 text-xs',
              presentes.length > 0
                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {presentes.length > 0
              ? `${presentes.length} en la mesa`
              : gente.length > 0
                ? 'nadie conectado'
                : 'sin gente'}
          </span>
        </div>

        <p className="text-muted-foreground truncate text-xs">
          {partida.asientos
            .map(
              (asiento) =>
                `${asiento.alias}${asiento.esBot ? ' (bot)' : ''}${
                  asiento.retirado ? ' — se fue' : ''
                }`,
            )
            .join(' · ') || 'sin asientos'}
          {bots > 0 && gente.length === 0 && ' — solo bots'}
        </p>

        <p className="text-muted-foreground text-xs tabular-nums">
          creada {hace(ahora - partida.creadaEn)} · movida{' '}
          {hace(ahora - partida.actualizadaEn)} · última señal{' '}
          {partida.ultimaSenal === null ? 'nunca' : hace(ahora - partida.ultimaSenal)}
        </p>
      </div>

      {!cerrada && (
        <form action={cerrar}>
          <input type="hidden" name="codigo" value={partida.codigo} />
          <Confirmado
            pregunta={`¿Cerrar ${partida.codigo}? Quien esté jugando sale de la mesa.`}
            si="Sí, cerrar"
            className="bg-card hover:bg-accent rounded-md border px-3 py-1.5 text-xs"
          >
            Cerrar
          </Confirmado>
        </form>
      )}
    </li>
  )
}

/**
 * A button that asks once before it submits (Phase 153, from the audit):
 * «Cerrar» and «Borrar terminadas» cannot be undone. The question appears in
 * place of the button, with «Sí» and «No» — no browser dialog.
 */
function Confirmado({
  pregunta,
  si,
  className,
  children,
}: {
  pregunta: string
  si: string
  className: string
  children: React.ReactNode
}) {
  const [preguntando, setPreguntando] = useState(false)
  if (!preguntando) {
    return (
      <button type="button" onClick={() => setPreguntando(true)} className={className}>
        {children}
      </button>
    )
  }
  return (
    <span role="group" aria-label={pregunta} className="flex flex-wrap items-center gap-2 text-xs">
      <span>{pregunta}</span>
      <button type="submit" autoFocus className="bg-destructive rounded-md px-2.5 py-1.5 text-white">
        {si}
      </button>
      <button type="button" onClick={() => setPreguntando(false)} className="text-muted-foreground underline">
        No
      </button>
    </span>
  )
}

/** An age a person reads: minutes, then hours, then days. */
function hace(ms: number): string {
  const minutos = Math.floor(ms / 60_000)
  if (minutos < 1) return 'hace un momento'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 48) return `hace ${horas} h`
  return `hace ${Math.floor(horas / 24)} días`
}
