'use client'

import { ThemeProvider, useTheme } from 'next-themes'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'

/**
 * Light, dark, or whatever the phone is set to.
 *
 * The class goes on <html> before the page paints, which is what keeps a dark
 * setting from flashing white on load — the reason this uses a library instead
 * of a `useState` and a class toggle.
 */
export function ProveedorDeTema({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <ColorDeLaBarra />
      {children}
    </ThemeProvider>
  )
}

/**
 * The phone's status bar follows the theme you chose (the audit, 2026-12).
 * The layout's theme-color answers only the phone's own setting; picking
 * «Claro» or «Oscuro» by hand left the bar the other colour.
 */
const COLOR_DE_LA_BARRA = { light: '#fbfcfb', dark: '#0e1a15' } as const

function ColorDeLaBarra() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    if (resolvedTheme !== 'light' && resolvedTheme !== 'dark') return
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.removeAttribute('media')
      meta.content = COLOR_DE_LA_BARRA[resolvedTheme]
    }
  }, [resolvedTheme])
  return null
}

const OPCIONES = [
  { valor: 'light', etiqueta: 'Claro', Icono: Sun },
  { valor: 'dark', etiqueta: 'Oscuro', Icono: Moon },
  { valor: 'system', etiqueta: 'Automático', Icono: Monitor },
] as const

export function SelectorDeTema({
  className,
  conEtiquetas = false,
}: {
  className?: string
  /** Words under the icons, where there is room for them (the bar's popover). */
  conEtiquetas?: boolean
}) {
  const { theme, setTheme } = useTheme()

  // The chosen theme is only known in the browser, so nothing is highlighted
  // until the page has hydrated. Rendering a guess on the server would be a
  // mismatch; this is the plain way to ask "am I in the browser yet?".
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  return (
    <div
      className={cn('bg-muted grid grid-cols-3 gap-1 rounded-lg p-1', className)}
      role="group"
      aria-label="Tema"
    >
      {OPCIONES.map(({ valor, etiqueta, Icono }) => {
        const activo = montado && theme === valor
        return (
          <button
            key={valor}
            type="button"
            onClick={() => setTheme(valor)}
            aria-label={etiqueta}
            aria-pressed={activo}
            title={etiqueta}
            className={cn(
              'flex flex-col items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-xs transition-colors',
              activo
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icono className="size-4" aria-hidden />
            {conEtiquetas && <span aria-hidden>{etiqueta}</span>}
          </button>
        )
      })}
    </div>
  )
}
