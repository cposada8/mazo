/**
 * Each game drawn with its own pieces (the second redesign, 2026-12): the
 * door shows what you will hold — a fanned hand, a pile face down, tiles —
 * instead of an icon in a corner. Made of the same card stock (.ficha) and
 * card backs (.dorso) the tables use, so the picture is a promise the table
 * keeps. Decorative: every piece is aria-hidden; the button names the game.
 *
 * The pieces spread a little when the card is hovered (`group-hover`), the
 * way a hand opens when you pick it up.
 */

import type { CSSProperties } from 'react'
import type { Juego } from '@/lib/juegos'
import { cn } from '@/lib/utils'

const VERDE = 'oklch(0.6 0.12 148)'
/** Every card on the door is from the dark deck (the owner, 2026-12-15). */
const CARTA_OSCURA =
  'border border-[#57534e99] bg-[#1c1917] text-tinta-suave shadow-[0_3px_0_#0c0a09,0_6px_10px_-4px_rgb(0_0_0/0.5)]'
const GRIS = 'oklch(0.45 0 0)'

/** A card face in miniature: rank and suit in the corner, the suit large in the middle. */
function Naipe({
  rango,
  pinta,
  rojo = false,
  oscura = false,
  estilo,
  className,
}: {
  rango: string
  pinta: string
  rojo?: boolean
  /** Carioca's dark deck (`.cartas-oscuras`): near-black face, soft pips. */
  oscura?: boolean
  estilo?: CSSProperties
  className?: string
}) {
  return (
    <span
      className={cn(
        'absolute bottom-0 flex h-[4.25rem] w-12 flex-col rounded-md p-1 leading-none transition-transform duration-300 ease-out',
        oscura
          ? CARTA_OSCURA
          : 'ficha',
        rojo && (oscura ? 'text-[#e06a6a]' : 'text-rojo-naipe'),
        className,
      )}
      style={{ transformOrigin: '50% 130%', ...estilo }}
    >
      <span className="text-[13px] font-bold">{rango}</span>
      <span className="text-[11px]">{pinta}</span>
      <span className="m-auto text-2xl">{pinta}</span>
    </span>
  )
}

function Letra({ letra, color, className }: { letra: string; color?: string; className?: string }) {
  return (
    <span
      className={cn(
        'flex size-9 items-center justify-center text-lg font-extrabold transition-transform duration-300 ease-out',
        color ? 'ficha-pintada' : 'ficha',
        className,
      )}
      style={color ? { background: color } : undefined}
    >
      {letra}
    </span>
  )
}

export function Ilustracion({ juego }: { juego: Juego }) {
  switch (juego) {
    case 'carioca':
      return (
        <span aria-hidden className="relative block h-[4.75rem] w-28">
          <Naipe oscura rango="3" pinta="♦" rojo className="left-1 -rotate-[14deg] group-hover:-rotate-[20deg]" />
          <Naipe oscura rango="2" pinta="♣" className="left-7 -rotate-[2deg] group-hover:-rotate-[3deg]" />
          <Naipe oscura rango="3" pinta="♥" rojo className="left-[3.25rem] rotate-[11deg] group-hover:rotate-[17deg]" />
        </span>
      )
    case 'mentiroso':
      return (
        <span aria-hidden className="relative block h-[4.75rem] w-28">
          <span className="dorso absolute bottom-0 left-1 h-[4.25rem] w-12 rotate-[-8deg] rounded-md" />
          <span className="dorso absolute bottom-0.5 left-3 h-[4.25rem] w-12 rotate-[-2deg] rounded-md" />
          <span className="dorso absolute bottom-1 left-5 h-[4.25rem] w-12 rotate-[4deg] rounded-md transition-transform duration-300 ease-out group-hover:translate-x-1 group-hover:rotate-[8deg]" />
          <span className={`${CARTA_OSCURA} absolute right-1 bottom-2 flex h-[4.25rem] w-12 rotate-[12deg] items-center justify-center rounded-md text-3xl font-extrabold transition-transform duration-300 ease-out group-hover:rotate-[18deg]`}>
            ?
          </span>
        </span>
      )
    case 'palabras':
      return (
        <span aria-hidden className="flex h-[4.75rem] items-end gap-1">
          <Letra letra="M" color={VERDE} className="group-hover:-translate-y-1" />
          <Letra letra="A" color={GRIS} />
          <Letra letra="Z" className="group-hover:-translate-y-1" />
          <Letra letra="O" color={VERDE} />
        </span>
      )
    case 'puntoyfama':
      return (
        <span aria-hidden className="flex h-[4.75rem] items-end gap-2">
          <span className="flex gap-1">
            <Letra letra="0" className="font-mono group-hover:-translate-y-1" />
            <Letra letra="2" className="font-mono" />
            <Letra letra="3" className="font-mono group-hover:-translate-y-1" />
          </span>
          <span className="mb-3 flex gap-1">
            <span className="size-3 rounded-full shadow-[inset_0_-1.5px_0_rgb(0_0_0/0.25)]" style={{ background: VERDE }} />
            <span className="size-3 rounded-full shadow-[inset_0_-1.5px_0_rgb(0_0_0/0.25)]" style={{ background: VERDE }} />
          </span>
        </span>
      )
    case 'camino':
      return (
        <span aria-hidden className="flex h-[4.75rem] flex-col items-start justify-end gap-1">
          <span className="flex gap-0.5">
            {['P', 'A', 'S', 'O'].map((l, i) => (
              <Letra key={i} letra={l} className="size-7 rounded-md text-sm" />
            ))}
          </span>
          <span className="flex gap-0.5 pl-3 transition-transform duration-300 ease-out group-hover:translate-x-1">
            {['P', 'E', 'S', 'O'].map((l, i) => (
              <Letra key={i} letra={l} color={i === 1 ? VERDE : undefined} className="size-7 rounded-md text-sm" />
            ))}
          </span>
        </span>
      )
  }
}

/** A hand fanned behind the name on the door: 3, 2, 3 (the owner, 2026-12-15). */
export function AbanicoDelTitulo() {
  return (
    <span aria-hidden className="pointer-events-none relative block h-24 w-28 shrink-0">
      <Naipe oscura rango="3" pinta="♠" estilo={{ transform: 'rotate(-18deg)' }} className="left-0 h-20 w-14" />
      <Naipe oscura rango="2" pinta="♦" rojo estilo={{ transform: 'rotate(-3deg)' }} className="left-6 h-20 w-14" />
      <Naipe oscura rango="3" pinta="♣" estilo={{ transform: 'rotate(13deg)' }} className="left-12 h-20 w-14" />
    </span>
  )
}
