'use client'

/**
 * The editing screen of «Las palabras» (Phase 147): look a word up and
 * decide; the list of what was decided by hand; and the words the cleaning
 * took out, to browse by length and first letters.
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { EstadoDePalabra } from '@/lib/server/diccionario'
import type { RespuestaDePalabra } from './acciones'

type Ajustar = (texto: string, accion: 'dentro' | 'fuera', motivo: string) => Promise<RespuestaDePalabra>

const ORIGEN: Record<EstadoDePalabra['origen'], string> = {
  respuesta: 'Palabra común: de ellas salen los caminos y las palabras secretas. Siempre está.',
  'en-juego': 'Está en el diccionario y se usa lo bastante.',
  retirada: 'Está en el diccionario, pero casi nadie la usa: la limpieza la sacó.',
  excluida: 'Se sacó a mano, en el código.',
  'no-existe': 'No está en el diccionario. Si es una palabra, puedes agregarla.',
}

export function EditorDePalabras({
  ajustes,
  consultar,
  ajustar,
  retiradas,
}: {
  ajustes: EstadoDePalabra[]
  consultar: (texto: string) => Promise<RespuestaDePalabra>
  ajustar: Ajustar
  retiradas: (largo: number, inicio: string) => Promise<{ palabras: string[]; total: number } | { mensaje: string }>
}) {
  const [elegida, setElegida] = useState<EstadoDePalabra | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [pendiente, empezar] = useTransition()
  const router = useRouter()

  const mirar = (palabra: string) =>
    empezar(async () => {
      setError(null)
      const r = await consultar(palabra)
      if ('mensaje' in r) {
        setElegida(null)
        setError(r.mensaje)
      } else {
        setElegida(r.estado)
        setTexto(r.estado.palabra)
      }
    })

  const decidir = (palabra: string, accion: 'dentro' | 'fuera', motivo: string) =>
    empezar(async () => {
      setError(null)
      const r = await ajustar(palabra, accion, motivo)
      if ('mensaje' in r) setError(r.mensaje)
      else {
        setElegida(r.estado)
        router.refresh()
      }
    })

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h2 className="rotulo">Buscar una palabra</h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (texto.trim()) mirar(texto)
          }}
        >
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value.toUpperCase())}
            maxLength={8}
            aria-label="Palabra"
            placeholder="ACLLA"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="bg-card min-w-0 flex-1 rounded-md border px-3 py-2.5 font-mono text-lg tracking-widest uppercase"
          />
          <button type="submit" className="boton" disabled={pendiente || !texto.trim()}>
            Mirar
          </button>
        </form>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        {elegida && (
          <FichaDePalabra
            key={elegida.palabra + (elegida.ajuste?.accion ?? '')}
            estado={elegida}
            decidir={decidir}
            pendiente={pendiente}
          />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="rotulo">Decididas a mano</h2>
        {ajustes.length === 0 ? (
          <p className="text-muted-foreground text-sm">Ninguna todavía.</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {ajustes.map((a) => (
              <li key={a.palabra} className="flex items-center gap-3 px-3 py-2">
                <button
                  type="button"
                  onClick={() => mirar(a.palabra)}
                  className="font-mono tracking-widest underline-offset-2 hover:underline"
                >
                  {a.palabra}
                </button>
                <span className={a.juega ? 'text-primary text-xs font-medium' : 'text-destructive text-xs font-medium'}>
                  {a.juega ? 'en el juego' : 'fuera'}
                </span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                  {a.ajuste ? a.ajuste.motivo || 'desde el panel' : `${a.motivoEnCodigo} (en el código)`}
                </span>
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => decidir(a.palabra, a.juega ? 'fuera' : 'dentro', '')}
                  className="text-xs underline underline-offset-2 disabled:opacity-50"
                >
                  {a.juega ? 'Sacar' : 'Devolver'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Retiradas retiradas={retiradas} mirar={mirar} />
    </div>
  )
}

function FichaDePalabra({
  estado,
  decidir,
  pendiente,
}: {
  estado: EstadoDePalabra
  decidir: (palabra: string, accion: 'dentro' | 'fuera', motivo: string) => void
  pendiente: boolean
}) {
  const [motivo, setMotivo] = useState(estado.ajuste?.motivo ?? '')
  const puedeSalir = estado.origen !== 'respuesta' && estado.juega
  // A word in no list may be added too: the owner's dictionary, the owner's call.
  const puedeVolver = !estado.juega
  return (
    <div className="bg-card flex flex-col gap-3 rounded-md border p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-2xl tracking-widest">{estado.palabra}</span>
        <span className={estado.juega ? 'text-primary text-sm font-medium' : 'text-destructive text-sm font-medium'}>
          {estado.juega ? 'Está en el juego' : 'Fuera del juego'}
        </span>
      </div>
      <p className="text-muted-foreground text-sm">
        {ORIGEN[estado.origen]}
        {estado.motivoEnCodigo && ` Motivo: ${estado.motivoEnCodigo}.`}
        {estado.ajuste &&
          ` Desde el panel la ${estado.ajuste.accion === 'dentro' ? 'devolviste' : 'sacaste'}${estado.ajuste.motivo ? `: ${estado.ajuste.motivo}` : ''}.`}
      </p>
      {(puedeSalir || puedeVolver) && (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            decidir(estado.palabra, puedeSalir ? 'fuera' : 'dentro', motivo)
          }}
        >
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={200}
            aria-label="Motivo"
            placeholder="Motivo (opcional)"
            className="bg-background min-w-0 flex-1 rounded-md border px-3 py-2 text-sm"
          />
          <button type="submit" className="boton" disabled={pendiente}>
            {puedeSalir ? 'Sacar del juego' : estado.origen === 'no-existe' ? 'Agregar al juego' : 'Devolver al juego'}
          </button>
        </form>
      )}
    </div>
  )
}

function Retiradas({
  retiradas,
  mirar,
}: {
  retiradas: (largo: number, inicio: string) => Promise<{ palabras: string[]; total: number } | { mensaje: string }>
  mirar: (palabra: string) => void
}) {
  const [largo, setLargo] = useState(5)
  const [inicio, setInicio] = useState('')
  const [lista, setLista] = useState<{
    palabras: string[]
    total: number
  } | null>(null)
  const [pendiente, empezar] = useTransition()
  const ver = (l: number, i: string) =>
    empezar(async () => {
      const r = await retiradas(l, i)
      setLista('mensaje' in r ? null : r)
    })
  return (
    <section className="flex flex-col gap-3">
      <h2 className="rotulo">Las que sacó la limpieza</h2>
      <p className="text-muted-foreground text-sm">
        Están en el diccionario pero casi nadie las usa. Elige el largo y las primeras letras; toca una para verla y
        devolverla.
      </p>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ver(largo, inicio)
        }}
      >
        <div role="radiogroup" aria-label="Letras" className="flex gap-1">
          {[4, 5, 6, 7, 8].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={largo === n}
              onClick={() => setLargo(n)}
              className={`rounded-md border px-3 py-2 text-sm ${largo === n ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 gap-2">
          <input
            value={inicio}
            onChange={(e) => setInicio(e.target.value.toUpperCase())}
            maxLength={8}
            aria-label="Empieza por"
            placeholder="AC…"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="bg-card min-w-0 flex-1 rounded-md border px-3 py-2 font-mono text-sm tracking-widest uppercase"
          />
          <button type="submit" className="boton" disabled={pendiente}>
            Ver
          </button>
        </div>
      </form>
      {lista && (
        <>
          <p className="text-muted-foreground text-xs" aria-live="polite">
            {lista.total === 0
              ? 'Ninguna.'
              : lista.total > lista.palabras.length
                ? `${lista.total.toLocaleString('es')} palabras; aquí las primeras ${lista.palabras.length}. Escribe más letras para acotar.`
                : `${lista.total.toLocaleString('es')} palabras.`}
          </p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {lista.palabras.map((p) => (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => mirar(p)}
                  className="font-mono text-sm tracking-wider hover:underline"
                >
                  {p}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
