'use client'

/**
 * The door (Phase 33). Two things, and nothing else: create a partida, or
 * join one with its code. Since Phase 78 creating asks which game; joining
 * does not — the code knows.
 *
 * There is no solo mode — creating a partida seats you as host with three
 * bots already at the table, and playing alone is simply not pruning them.
 */

import { useQuery } from '@tanstack/react-query'
import { CornerUpLeft, Loader2, LogIn } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useIdentidad } from '@/components/identidad'
import { Ilustracion } from '@/components/ilustraciones'
import { CONFIG_POR_DEFECTO } from '@/lib/engine'
import { LARGO_DE_CODIGO } from '@/lib/codigo'
import { DESCRIPCION_DE_JUEGO, JUEGOS, type Juego, NOMBRE_DE_JUEGO } from '@/lib/juegos'
import { crearPartidaRemota, dondeEstoyRemoto } from '@/lib/lobby'
import { cn } from '@/lib/utils'

export function Puerta() {
  const router = useRouter()
  const { identidad } = useIdentidad()
  const [codigo, setCodigo] = useState('')
  const [creando, setCreando] = useState<Juego | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  /**
   * The way back (Phase 37). A seat belongs to this browser's secreto, not to
   * a connection, so a page that closed — or a battery that died — left a
   * chair that is still yours. The door asks whether there is one and offers
   * it before anything else.
   */
  const sentado = useQuery({
    queryKey: ['asiento', identidad?.secreto],
    enabled: Boolean(identidad),
    refetchOnWindowFocus: true,
    queryFn: () => dondeEstoyRemoto(identidad!.secreto),
  })

  const crear = async (juego: Juego) => {
    if (!identidad || creando) return
    setCreando(juego)
    setAviso(null)
    try {
      const vista = await crearPartidaRemota({
        secreto: identidad.secreto,
        alias: identidad.alias,
        juego,
        config: CONFIG_POR_DEFECTO,
        segundosPorTurno: 45,
        segundosBot: 2,
      })
      router.push(`/partida/${vista.partida.codigo}`)
    } catch {
      setAviso('No se pudo crear la partida. Intenta otra vez.')
      setCreando(null)
    }
  }

  const unirse = (evento: React.FormEvent) => {
    evento.preventDefault()
    const limpio = codigo.trim().toUpperCase()
    if (limpio.length !== LARGO_DE_CODIGO) {
      setAviso(`El código tiene ${LARGO_DE_CODIGO} letras.`)
      return
    }
    router.push(`/partida/${limpio}`)
  }

  return (
    <section className="flex flex-col gap-8">
      {sentado.data && (
        <Link
          href={`/partida/${sentado.data}`}
          className="border-primary/40 bg-primary/10 hover:bg-primary/15 flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors"
        >
          <CornerUpLeft className="text-primary size-5 shrink-0" aria-hidden />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">Vuelve a la mesa</span>
            <span className="text-muted-foreground text-sm">
              Sigues sentado en la partida{' '}
              <span className="text-foreground font-semibold tracking-wider tabular-nums">{sentado.data}</span>
            </span>
          </span>
        </Link>
      )}

      {/* Phase 78: one button per game — the choice is the button, so
          creating stays one tap. Since the redesign each one is a card
          lying on the felt, with the game drawn in its own pieces. */}
      <div className="flex flex-col gap-3">
        <h2 className="rotulo">Crear una partida</h2>
        <div className="grid grid-cols-2 gap-3">
          {JUEGOS.map((juego, i) => (
            <button
              key={juego}
              type="button"
              onClick={() => crear(juego)}
              disabled={!identidad || creando !== null}
              aria-busy={creando === juego}
              className={cn(
                'naipe group flex min-h-44 flex-col justify-between gap-4 overflow-hidden rounded-2xl p-4 text-left disabled:opacity-60',
                // An odd one out takes the whole row rather than leaving a hole.
                JUEGOS.length % 2 === 1 && i === JUEGOS.length - 1 && 'col-span-2 min-h-0',
              )}
            >
              <span className="flex items-end justify-between">
                {creando === juego ? (
                  <span className="flex h-[4.75rem] items-center">
                    <Loader2 className="size-7 animate-spin" aria-hidden />
                    <span className="sr-only">Creando la partida…</span>
                  </span>
                ) : (
                  <Ilustracion juego={juego} />
                )}
              </span>
              <span className="flex flex-col gap-1">
                <span className="titulo text-[1.375rem]">{NOMBRE_DE_JUEGO[juego]}</span>
                <span className="naipe-tenue text-sm leading-snug">{DESCRIPCION_DE_JUEGO[juego]}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-sm leading-relaxed">
          Empiezas de host. En las cartas hay tres bots en la mesa: quítalos, o
          invita gente con el código. Palabras, Punto y Fama y Camino se juegan entre
          personas, o solo; Punto y Fama también contra el bot, desde su mesa.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="rotulo">Unirse con un código</h2>
      <form onSubmit={unirse} className="flex gap-2">
        <input
          value={codigo}
          onChange={(evento) => {
            setCodigo(evento.target.value.toUpperCase())
            setAviso(null)
          }}
          placeholder="ABC12"
          aria-label="Código de la partida"
          name="codigo"
          spellCheck={false}
          maxLength={LARGO_DE_CODIGO}
          autoCapitalize="characters"
          autoComplete="off"
          className="border-input bg-card placeholder:text-muted-foreground/50 focus-visible:border-ring focus-visible:ring-ring/40 min-w-0 flex-1 rounded-lg border px-4 py-3 text-lg font-semibold tracking-[0.35em] uppercase tabular-nums outline-none focus-visible:ring-4"
        />
        <button
          type="submit"
          className="boton flex items-center gap-2"
        >
          <LogIn className="size-4" aria-hidden />
          Unirme
        </button>
      </form>

      </div>
      {aviso && (
        <p className="text-destructive -mt-4 text-sm" role="alert">
          {aviso}
        </p>
      )}
    </section>
  )
}
