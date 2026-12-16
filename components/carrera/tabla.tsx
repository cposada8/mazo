'use client'

/**
 * The finish table (Phase 92, the owner, 2026-11-15): laid out like
 * Carioca's scoreboard. Players are the columns in standing order — whoever
 * won by the race's rule first — and the words are the rows. Each cell says
 * how that player did on that word; touching a row opens everyone's tries on
 * it, side by side under their columns. Many players scroll sideways; the
 * word column stays put. Your own column is picked out, as in Carioca.
 */

import { ChevronDown } from 'lucide-react'
import { type ComponentType, Fragment, useState } from 'react'
import type { IntentoBase } from '@/lib/engine/comun/carrera'
import type { VistaCarrera } from '@/lib/engine/comun/vista-carrera'
import { cn } from '@/lib/utils'
import { laMasDificil, tablaDeLlegada } from './tabla-datos'

/** How one game draws a secret's tries, small (Phase 102): tiles, or numbers and marks. */
export type MiniIntentos<I extends IntentoBase> = ComponentType<{ intentos: readonly I[] }>

/** A mark beside a revealed word (Phase 123: Palabras' star of interest). */
export type MarcaDePalabra = ComponentType<{ palabra: string }>

export function TablaDeLlegada<I extends IntentoBase, M>({
  vista,
  nombres,
  formatoDeTiempo,
  Mini,
  rotulo = 'Palabra',
  articulo = 'la',
  plural,
  ancho,
  Marca,
}: {
  vista: VistaCarrera<I, M>
  nombres: ReadonlyMap<number, string>
  formatoDeTiempo: (ms: number) => string
  /** The game's small drawing of a secret's tries. */
  Mini: MiniIntentos<I>
  /** The word column's heading: «Palabra», «Número». */
  rotulo?: string
  /** «la» for a word, «lo» for a number, in the legend. */
  articulo?: 'la' | 'lo'
  /** The noun's plural for a count: «palabras», «números». */
  plural?: string
  /** Column width, rem; by default wide enough for a row of small tiles. */
  ancho?: number
  /**
   * Drawn beside every word shown — each row's, and every try in an open
   * row (Phase 123). Everything in this table is already revealed.
   */
  Marca?: MarcaDePalabra
}) {
  const { columnas, filas } = tablaDeLlegada(vista)
  const dificil = vista.puestas ? laMasDificil(filas) : null
  const deQuien = (autor: number) =>
    autor === vista.propio?.asiento
      ? articulo === 'la'
        ? 'la tuya'
        : 'el tuyo'
      : `de ${nombres.get(autor) ?? '—'}`
  const [abierta, setAbierta] = useState<number | null>(null)
  const yo = vista.propio?.asiento
  const conTiempo = vista.modo === 'tiempo'
  const mia = (asiento: number) => asiento === yo && 'bg-amber-400/15 dark:bg-amber-300/10'
  // Wide enough for a row of small tiles under each name.
  const anchoDeColumna = `${ancho ?? Math.max(5.5, vista.largo * 1.35 + 0.75)}rem`
  // The word column stays put while the players scroll past it.
  const fija = 'bg-background sticky left-0 z-10'

  return (
    <section className="flex flex-col gap-2">
      {/* Edge to edge on a phone: the fixed word column carries the left
          gutter itself, so nothing scrolling under it shows beside it. */}
      <div className="-mx-4 overflow-x-auto">
        <table className="mr-4 border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-muted-foreground text-xs">
              <th className={cn(fija, 'py-1 pr-3 pl-4 text-left align-bottom font-medium')}>
                {rotulo}
              </th>
              {columnas.map(({ asiento, puesto }) => (
                <th
                  key={asiento}
                  aria-current={asiento === yo ? 'true' : undefined}
                  style={{ minWidth: anchoDeColumna }}
                  className={cn(
                    'rounded-t-md px-2 py-1 text-center align-bottom font-medium',
                    mia(asiento),
                    asiento === yo && 'text-amber-700 dark:text-amber-300',
                  )}
                >
                  <span className="block text-[10px] font-normal tabular-nums opacity-80">
                    {puesto.lugar}°
                  </span>
                  <span className="block max-w-28 truncate">
                    {asiento === yo ? 'Tú' : (nombres.get(asiento) ?? '—')}
                  </span>
                  <span className="text-foreground block text-xs font-semibold tabular-nums">
                    {conTiempo
                      ? `${puesto.acertadas} ${puesto.acertadas === 1 ? rotulo.toLowerCase() : (plural ?? `${rotulo.toLowerCase()}s`)}`
                      : puesto.tiempo !== null
                        ? formatoDeTiempo(puesto.tiempo)
                        : puesto.retirado
                          ? 'salió'
                          : `${puesto.acertadas}/${vista.total}`}
                  </span>
                  <span className="block text-[11px] font-normal tabular-nums">
                    {puesto.intentos} {puesto.intentos === 1 ? 'intento' : 'intentos'}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => {
              const abiertaAqui = abierta === fila.indice
              return (
                <Fragment key={fila.indice}>
                  <tr
                    onClick={() => setAbierta(abiertaAqui ? null : fila.indice)}
                    // Reachable by keyboard too (the audit, 2026-12): Tab to
                    // the row, Enter or Space opens it. Keys on the star
                    // inside are the star's own.
                    tabIndex={0}
                    onKeyDown={(evento) => {
                      if (evento.target !== evento.currentTarget) return
                      if (evento.key !== 'Enter' && evento.key !== ' ') return
                      evento.preventDefault()
                      setAbierta(abiertaAqui ? null : fila.indice)
                    }}
                    aria-expanded={abiertaAqui}
                    className="hover:bg-accent/60 cursor-pointer"
                  >
                    <td className={cn(fija, 'border-t py-2 pr-3 pl-4')}>
                      <span className="flex items-center gap-1.5 font-mono text-xs tracking-wider whitespace-nowrap">
                        {fila.autor === undefined && (
                          <span className="text-muted-foreground w-5 text-right tabular-nums">
                            {fila.indice + 1}
                          </span>
                        )}
                        {Marca && fila.palabra && <Marca palabra={fila.palabra} />}
                        <span className="flex flex-col leading-tight">
                          {fila.palabra || '?'}
                          {fila.autor !== undefined && (
                            <span className="text-muted-foreground font-sans text-[10px] tracking-normal">
                              {deQuien(fila.autor)}
                            </span>
                          )}
                        </span>
                        <ChevronDown
                          className={cn(
                            'text-muted-foreground size-3.5 transition-transform',
                            abiertaAqui && 'rotate-180',
                          )}
                          aria-hidden
                        />
                      </span>
                    </td>
                    {fila.celdas.map((celda, i) => (
                      <td
                        key={columnas[i].asiento}
                        className={cn(
                          'border-t px-2 py-2 text-center text-xs tabular-nums',
                          mia(columnas[i].asiento),
                        )}
                      >
                        {fila.autor === columnas[i].asiento ? (
                          <span className="text-muted-foreground text-[11px]">
                            {articulo === 'la' ? 'la puso' : 'lo puso'}
                          </span>
                        ) : celda === null ? (
                          <span className="text-muted-foreground/50">—</span>
                        ) : celda.sinTerminar ? (
                          <span
                            className="font-semibold text-amber-700 dark:text-amber-400"
                            title="Sin terminar: se acabó la carrera"
                          >
                            ⏱ {celda.intentos.length}
                          </span>
                        ) : celda.acertada ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            ✓ {celda.intentos.length}
                          </span>
                        ) : (
                          <span className="font-semibold text-red-600 dark:text-red-400">✗</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  {abiertaAqui && (
                    <tr>
                      <td className={cn(fija, 'pb-3 pl-4')} />
                      {fila.celdas.map((celda, i) => (
                        <td
                          key={columnas[i].asiento}
                          className={cn('px-2 pb-3 align-top', mia(columnas[i].asiento))}
                        >
                          {celda ? (
                            <>
                              <Mini intentos={celda.intentos} />
                              {celda.sinTerminar && (
                                <p className="pt-1 text-center text-[11px] text-amber-700 dark:text-amber-400">
                                  sin terminar
                                </p>
                              )}
                            </>
                          ) : fila.autor === columnas[i].asiento ? null : (
                            <p className="text-muted-foreground pt-1 text-center text-[11px]">
                              No llegó
                            </p>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}
                  {abiertaAqui && Marca && (
                    <IntentosParaMarcar fila={fila} Marca={Marca} columnas={columnas.length} />
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {dificil && (
        <p className="text-sm">
          {articulo === 'la' ? 'La que más costó' : 'El que más costó'}:{' '}
          <span className="font-mono font-semibold tracking-wider">{dificil.fila.palabra}</span>,{' '}
          {deQuien(dificil.fila.autor!)} —{' '}
          {dificil.acertaron === 0
            ? `nadie ${articulo} adivinó`
            : `${articulo} ${dificil.acertaron === 1 ? 'adivinó' : 'adivinaron'} ${dificil.acertaron} de ${dificil.jugaron}`}
          .
        </p>
      )}
      {filas.length === 0 ? (
        <p className="text-muted-foreground text-xs">Nadie terminó ninguna palabra.</p>
      ) : (
        <p className="text-muted-foreground text-xs">
          ✓ {articulo} adivinó · ✗ no {articulo} adivinó
          {filas.some((f) => f.celdas.some((c) => c?.sinTerminar)) &&
            ` · ⏱ iba en ${articulo === 'la' ? 'ella' : 'él'} cuando se acabó`}
          . Toca {articulo === 'la' ? 'una' : 'un'} {rotulo.toLowerCase()} para ver los intentos de todos.
          {columnas.length > 2 && ' Desliza hacia la derecha para ver a los demás.'}
        </p>
      )}
    </section>
  )
}

/** Every distinct try in an open row, each with its mark (Phase 123). */
function IntentosParaMarcar<I extends IntentoBase>({
  fila,
  Marca,
  columnas,
}: {
  fila: { palabra: string; celdas: readonly ({ intentos: readonly I[] } | null)[] }
  Marca: MarcaDePalabra
  columnas: number
}) {
  const intentos = [
    ...new Set(fila.celdas.flatMap((c) => c?.intentos.map((i) => i.palabra) ?? [])),
  ].filter((p) => p && p !== fila.palabra)
  if (intentos.length === 0) return null
  return (
    <tr>
      <td colSpan={columnas + 1} className="pb-3 pl-4">
        <ul className="flex flex-wrap gap-1.5" aria-label="Los intentos de esta fila">
          {intentos.map((p) => (
            <li
              key={p}
              className="bg-card flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] tracking-wider"
            >
              <Marca palabra={p} />
              {p}
            </li>
          ))}
        </ul>
      </td>
    </tr>
  )
}
