'use client'

/**
 * The site's bar (the redesign, 2026-12): the name on the left, who you are
 * and how the screen looks on the right.
 *
 * Theme and brightness used to sit open in every page's corner — a slider and
 * three icons before anything else. They are the same decision (how this
 * screen should look in the room it is read in) and a rare one, so they live
 * behind one button now, together.
 */

import { InterruptorDeSonido } from '@/components/sonido'
import { Popover } from '@base-ui/react/popover'
import { SunMoon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ControlDeBlanco } from '@/components/blanco'
import { SelectorDeTema } from '@/components/tema'

export function Barra({ cuenta }: { cuenta?: React.ReactNode }) {
  const ruta = usePathname()
  // The home page and the door say the name themselves, large; the bar does
  // not repeat it.
  const enInicio = ruta === '/' || /^\/(entrar|registro)(\/|$)/.test(ruta)

  return (
    <header className="flex h-14 w-full items-center gap-3 px-4 sm:px-6">
      {!enInicio && (
        <Link
          href="/"
          className="titulo text-foreground hover:text-primary rounded-sm text-xl transition-colors"
          translate="no"
        >
          Mazo
        </Link>
      )}
      <div className="ml-auto flex min-w-0 items-center gap-2">
        {cuenta}
        <Pantalla />
      </div>
    </header>
  )
}

function Pantalla() {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Pantalla: tema y brillo"
        title="Pantalla"
        className="text-muted-foreground hover:text-foreground hover:bg-accent data-[popup-open]:bg-accent data-[popup-open]:text-foreground flex size-9 items-center justify-center rounded-full transition-colors"
      >
        <SunMoon className="size-[18px]" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="end" className="z-50">
          <Popover.Popup className="bg-popover text-popover-foreground flex w-64 origin-[var(--transform-origin)] flex-col gap-4 rounded-xl border p-4 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.35)] transition-[scale,opacity] duration-150 ease-out outline-none motion-reduce:transition-none data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <div className="flex flex-col gap-2">
              <Popover.Title className="rotulo">Tema</Popover.Title>
              <SelectorDeTema conEtiquetas />
            </div>
            <div className="flex flex-col gap-2">
              <p className="rotulo">Brillo del blanco</p>
              <ControlDeBlanco />
              <p className="text-muted-foreground text-xs leading-snug">
                Más bajo de noche, más alto a pleno día.
              </p>
            </div>
            <InterruptorDeSonido />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
