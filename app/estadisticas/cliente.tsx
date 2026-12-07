'use client'

/**
 * Your statistics (Phase 119), all on one page (the owner, 2026-11-26: «al
 * final son más estadísticas por jugador»): the words come first — how many,
 * how many guessed, the spread of tries, the table by word, the words used
 * most, the words guessed — and the partidas won sit apart at the end (the
 * owner, 2026-11-27: «no lo quiero protagonista… mejor centrarse en palabras»).
 */

import { ArrowDown, ArrowUp, ChevronLeft, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Estrella, useInteres } from '@/components/interes'
import { COLA_DE_INTENTOS } from '@/lib/estadisticas'
import type { Estadisticas, EstadisticasPF, FilaDePalabra } from '@/lib/server/estadisticas'
import { cn } from '@/lib/utils'

const ETIQUETA_DEL_REPARTO = ['1', '2', '3', '4', '5', '6', '✗']

type Juego = 'palabras' | 'puntoyfama'

/** The page's head: back, title, whose, the game, and its lengths (Phase 122). */
function Cabecera({
  nombre,
  juego,
  largo,
  largos,
  unidad,
}: {
  nombre: string
  juego: Juego
  largo: number
  largos: readonly number[]
  unidad: string
}) {
  const href = (j: Juego, l?: number) =>
    `/estadisticas?juego=${j}${l === undefined ? '' : `&largo=${l}`}`
  return (
    <header className="flex flex-col gap-3">
      <Link href="/" className="text-muted-foreground hover:text-foreground -ml-1 flex w-fit items-center gap-1 text-sm">
        <ChevronLeft className="size-4" aria-hidden />
        Mazo
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">Tus estadísticas</h1>
        <p className="text-muted-foreground text-sm">{nombre}</p>
      </div>
      <nav className="flex border-b" aria-label="Juego">
        {(
          [
            ['palabras', 'Palabras'],
            ['puntoyfama', 'Punto y Fama'],
          ] as const
        ).map(([j, rotulo]) => (
          <Link
            key={j}
            href={href(j)}
            aria-current={j === juego ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
              j === juego
                ? 'border-foreground text-foreground'
                : 'text-muted-foreground hover:text-foreground border-transparent',
            )}
          >
            {rotulo}
          </Link>
        ))}
      </nav>
      {largos.length > 1 && (
        <nav className="flex gap-2" aria-label={unidad}>
          {largos.map((l) => (
            <Link
              key={l}
              href={href(juego, l)}
              aria-current={l === largo ? 'page' : undefined}
              className={cn(
                'rounded-md border px-3 py-1 text-sm tabular-nums',
                l === largo ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent',
              )}
            >
              {l} {unidad}
            </Link>
          ))}
        </nav>
      )}
    </header>
  )
}

/** The partidas, apart at the end (the owner, 2026-11-27: not the protagonist). */
function Partidas({ partidas, ganadas }: { partidas: number; ganadas: number }) {
  if (partidas === 0) return null
  return (
    <section className="text-muted-foreground flex flex-col gap-1 border-t pt-4 text-sm">
      <h2 className="text-xs font-medium tracking-widest uppercase">Partidas</h2>
      <p>
        <span className="text-foreground tabular-nums">{partidas}</span> {partidas === 1 ? 'jugada' : 'jugadas'},{' '}
        <span className="text-foreground tabular-nums">{ganadas}</span> {ganadas === 1 ? 'ganada' : 'ganadas'}.
      </p>
    </section>
  )
}

export function PaginaDeEstadisticas({ nombre, datos }: { nombre: string; datos: Estadisticas }) {
  const porcentaje = datos.palabras ? Math.round((datos.acertadas / datos.palabras) * 100) : 0
  const intentosAcertando = datos.reparto.slice(0, -1).reduce((suma, n, i) => suma + n * (i + 1), 0)
  const promedio = datos.acertadas ? (intentosAcertando / datos.acertadas).toFixed(1) : '–'
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-7 px-4 py-6">
      <Cabecera nombre={nombre} juego="palabras" largo={datos.largo} largos={datos.largos} unidad="letras" />

      {datos.palabras === 0 && datos.partidas === 0 ? (
        <>
          <p className="text-muted-foreground text-sm">
            Todavía no hay nada: desde tu próxima partida de Palabras, con la sesión iniciada, empieza a contar.
          </p>
          <PalabrasDeInteres />
        </>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2" aria-label="Tus palabras">
            <Cifra valor={datos.palabras} rotulo={datos.palabras === 1 ? 'palabra jugada' : 'palabras jugadas'} />
            <Cifra valor={`${porcentaje}%`} rotulo={`acertadas · ${datos.acertadas} de ${datos.palabras}`} />
            <Cifra valor={promedio} rotulo="intentos para acertar, en promedio" />
          </section>

          <Reparto reparto={datos.reparto} />
          <PalabrasDeInteres />
          <TablaPorPalabra filas={datos.tabla} />
          {datos.masUsadas.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
                Las palabras que más usas
              </h2>
              <ul className="flex flex-wrap gap-1.5">
                {datos.masUsadas.map((u) => (
                  <li
                    key={u.palabra}
                    className="bg-card flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs tracking-wider"
                  >
                    <Estrella palabra={u.palabra} origen="estadisticas" />
                    {u.palabra} <span className="text-muted-foreground font-sans tabular-nums">×{u.veces}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {datos.adivinadas.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
                Las que adivinaste, de la más reciente
              </h2>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                {datos.adivinadas.map((a, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="font-mono tracking-wider">{a.palabra}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {a.intentos} {a.intentos === 1 ? 'intento' : 'intentos'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Partidas partidas={datos.partidas} ganadas={datos.ganadas} />
        </>
      )}
    </main>
  )
}

function Cifra({ valor, rotulo }: { valor: number | string; rotulo: string }) {
  return (
    <div className="bg-card flex flex-col gap-0.5 rounded-lg border px-3 py-2.5">
      <span className="text-2xl font-semibold tabular-nums">{valor}</span>
      <span className="text-muted-foreground text-xs leading-tight">{rotulo}</span>
    </div>
  )
}

/** How many tries each word took: one bar per count, a single series, its count at its end. */
function Reparto({ reparto }: { reparto: readonly number[] }) {
  const maximo = Math.max(1, ...reparto)
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
        En cuántos intentos
      </h2>
      <ul className="flex flex-col gap-1">
        {reparto.map((n, i) => {
          const fallo = i === reparto.length - 1
          const texto = fallo
            ? `${n} sin adivinar`
            : `${n} ${n === 1 ? 'palabra' : 'palabras'} en ${i + 1} ${i === 0 ? 'intento' : 'intentos'}`
          return (
            <li key={i} className="group flex items-center gap-2 text-xs" title={texto}>
              <span className="text-muted-foreground w-3 text-right tabular-nums">{ETIQUETA_DEL_REPARTO[i]}</span>
              <span className="flex h-5 flex-1 items-center">
                <span
                  className={cn(
                    'h-full rounded-r-[4px] transition-opacity group-hover:opacity-80',
                    fallo ? 'bg-muted-foreground/45' : 'bg-foreground/75',
                  )}
                  style={{ width: `max(2px, ${(n / maximo) * 88}%)` }}
                />
                <span className="text-foreground ml-1.5 tabular-nums">{n}</span>
              </span>
              <span className="sr-only">{texto}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

type Columna = 'palabra' | 'intentada' | 'ganada' | 'perdida' | 'promedio'
const COLUMNAS: readonly { clave: Columna; rotulo: string }[] = [
  { clave: 'palabra', rotulo: 'Palabra' },
  { clave: 'intentada', rotulo: 'Intentada' },
  { clave: 'ganada', rotulo: 'Ganada' },
  { clave: 'perdida', rotulo: 'Perdida' },
  { clave: 'promedio', rotulo: 'Prom. intentos' },
]

/** Every word you have played, sorted by any column (the owner's per-word table, Phase 119). */
function TablaPorPalabra({ filas }: { filas: readonly FilaDePalabra[] }) {
  const [orden, setOrden] = useState<{ clave: Columna; asc: boolean }>({ clave: 'promedio', asc: false })
  const ordenadas = useMemo(() => {
    const signo = orden.asc ? 1 : -1
    return [...filas].sort((a, b) => {
      const x = a[orden.clave]
      const y = b[orden.clave]
      const base = typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number)
      return signo * base || b.ultima - a.ultima
    })
  }, [filas, orden])
  if (filas.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
        Tu tabla por palabra · {filas.length}
      </h2>
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted-foreground text-xs">
              {COLUMNAS.map(({ clave, rotulo }) => {
                const activa = orden.clave === clave
                return (
                  <th
                    key={clave}
                    aria-sort={activa ? (orden.asc ? 'ascending' : 'descending') : undefined}
                    className={cn('py-1.5 font-medium', clave === 'palabra' ? 'text-left' : 'text-right')}
                  >
                    <button
                      type="button"
                      onClick={() => setOrden({ clave, asc: activa ? !orden.asc : clave === 'palabra' })}
                      className={cn('hover:text-foreground inline-flex items-center gap-0.5', activa && 'text-foreground')}
                    >
                      {rotulo}
                      {activa && (orden.asc ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((f) => (
              <tr key={f.palabra} className="border-t">
                <td className="py-1.5">
                  <span className="flex items-center gap-1.5">
                    <Estrella palabra={f.palabra} origen="estadisticas" />
                    <span className="font-mono tracking-wider">{f.palabra}</span>
                  </span>
                  {f.autores.length > 0 && (
                    <span className="text-muted-foreground block text-[11px]">puesta por {f.autores.join(', ')}</span>
                  )}
                </td>
                <td className="text-right tabular-nums">{f.intentada}</td>
                <td className="text-right tabular-nums text-emerald-700 dark:text-emerald-400">{f.ganada}</td>
                <td className={cn('text-right tabular-nums', f.perdida > 0 && 'text-red-600 dark:text-red-400')}>
                  {f.perdida}
                </td>
                <td className="text-right tabular-nums">{f.promedio.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/**
 * Punto y Fama (Phase 122): how many numbers guessed and in how many tries —
 * the numbers themselves matter little (the owner, 2026-11-27), so the
 * spread of tries is the heart of it, and there is no table of numbers.
 */
export function PaginaDePuntoYFama({ nombre, datos }: { nombre: string; datos: EstadisticasPF }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-7 px-4 py-6">
      <Cabecera nombre={nombre} juego="puntoyfama" largo={datos.largo} largos={datos.largos} unidad="cifras" />
      {datos.numeros === 0 && datos.partidas === 0 ? (
        <p className="text-muted-foreground text-sm">
          Todavía no hay nada: desde tu próxima carrera de Punto y Fama, con la sesión iniciada, empieza a contar.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2" aria-label="Tus números">
            <Cifra
              valor={datos.adivinados}
              rotulo={datos.adivinados === 1 ? 'número adivinado' : 'números adivinados'}
            />
            <Cifra
              valor={datos.promedio === null ? '–' : datos.promedio.toFixed(1)}
              rotulo="intentos por número, en promedio"
            />
            <Cifra valor={datos.mejor ?? '–'} rotulo="tu mejor: los menos intentos" />
          </section>
          <RepartoPF datos={datos} />
          <Partidas partidas={datos.partidas} ganadas={datos.ganadas} />
        </>
      )}
    </main>
  )
}

/** One bar per count of tries, 1 to the most it has taken; your average marked. */
function RepartoPF({ datos }: { datos: EstadisticasPF }) {
  const { reparto, sinAdivinar, promedio } = datos
  if (reparto.length === 0 && sinAdivinar === 0) return null
  const filas = reparto.map((n, i) => ({
    n,
    etiqueta: i + 1 === COLA_DE_INTENTOS ? `${COLA_DE_INTENTOS}+` : String(i + 1),
    texto: `${n} ${n === 1 ? 'número' : 'números'} en ${i + 1 === COLA_DE_INTENTOS ? `${COLA_DE_INTENTOS} o más` : i + 1} ${i === 0 ? 'intento' : 'intentos'}`,
    fallo: false,
    promedio: promedio !== null && Math.min(Math.round(promedio), COLA_DE_INTENTOS) === i + 1,
  }))
  if (sinAdivinar > 0) {
    filas.push({ n: sinAdivinar, etiqueta: '✗', texto: `${sinAdivinar} sin adivinar`, fallo: true, promedio: false })
  }
  const maximo = Math.max(1, ...filas.map((f) => f.n))
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">En cuántos intentos</h2>
      <ul className="flex flex-col gap-1">
        {filas.map((f) => (
          <li key={f.etiqueta} className="group flex items-center gap-2 text-xs" title={f.texto}>
            <span
              className={cn(
                'w-6 text-right tabular-nums',
                f.promedio ? 'text-foreground font-bold' : 'text-muted-foreground',
              )}
            >
              {f.etiqueta}
            </span>
            <span className="flex h-5 flex-1 items-center">
              <span
                className={cn(
                  'h-full rounded-r-[4px] transition-opacity group-hover:opacity-80',
                  f.fallo ? 'bg-muted-foreground/45' : 'bg-foreground/75',
                )}
                style={{ width: `max(2px, ${(f.n / maximo) * 88}%)` }}
              />
              <span className="text-foreground ml-1.5 tabular-nums">{f.n}</span>
            </span>
            <span className="sr-only">{f.texto}{f.promedio ? ', tu promedio' : ''}</span>
          </li>
        ))}
      </ul>
      {promedio !== null && (
        <p className="text-muted-foreground text-xs">
          En negrita, tu promedio: {promedio.toFixed(1)} intentos.
        </p>
      )}
    </section>
  )
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/**
 * The words starred to learn (Phase 123), every length, newest first — each
 * with a way to its meaning in the RAE's dictionary, and its star to let it go.
 */
function PalabrasDeInteres() {
  const { lista } = useInteres()
  if (!lista) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
        Tus palabras de interés{lista.length > 0 && ` · ${lista.length}`}
      </h2>
      {lista.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Marca con ☆ cualquier palabra que ya se haya revelado — en la tabla de una partida, en el grafo de
          Camino o aquí abajo —
          para volver a ella y aprenderla.
        </p>
      ) : (
        <ul className="flex flex-col">
          {lista.map((p) => {
            const fecha = new Date(p.en)
            return (
              <li key={p.palabra} className="flex items-center gap-2 border-t py-1.5 text-sm first:border-t-0">
                <Estrella palabra={p.palabra} origen="estadisticas" />
                <span className="font-mono tracking-wider">{p.palabra}</span>
                <span className="text-muted-foreground flex-1 truncate text-xs">
                  {fecha.getDate()} {MESES[fecha.getMonth()]}
                  {p.origen === 'partida' ? ' · en una partida' : ''}
                </span>
                <a
                  href={`https://dle.rae.es/${encodeURIComponent(p.palabra.toLowerCase())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs underline underline-offset-2"
                >
                  Qué significa
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
