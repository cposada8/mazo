/**
 * Cómo se juega, Camino de palabras (Phase 125): one screen, from the board
 * and at `/como-se-juega/camino`. A summary: `specs/camino-rules.md` is the
 * authority.
 */

import { PAR_DE } from '@/lib/engine/camino/opciones'

export function ComoSeJuegaCamino() {
  return (
    <div className="flex flex-col gap-7 text-sm leading-relaxed">
      <Seccion titulo="De qué se trata">
        <p>
          Ir de una palabra a otra <b>cambiando una letra a la vez</b>. Cada paso tiene que ser una palabra
          de verdad. Lo inventó Lewis Carroll en 1877; en inglés se llama <i>word ladder</i>.
        </p>
        <Ejemplo pasos={['PERRO', 'CERRO', 'CERCO', 'CIRCO']} />
      </Seccion>

      <Seccion titulo="Un paso">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Cambias <b>una sola letra, en su lugar</b>: no se agregan, quitan ni mueven letras.
          </li>
          <li>
            Toca la letra que quieres cambiar y escribe la nueva. Las letras que ya están donde las tiene
            la meta se ven en <b>verde</b>.
          </li>
          <li>Cualquier palabra real vale como paso, plurales y verbos conjugados incluidos.</li>
        </ul>
      </Seccion>

      <Seccion titulo="Devolverse">
        <p>
          ¿Te metiste en un callejón sin salida? <b>Toca cualquier palabra de tu camino</b> para volver a
          ella; lo que venía después se borra. Solo cuenta el camino con el que llegas: devolverse cuesta
          tiempo, no pasos.
        </p>
      </Seccion>

      <Seccion titulo="El par">
        <p>
          Cada camino tiene un <b>par</b>: los pasos del camino más corto que existe, contando todas las
          palabras. Se cuenta como en el golf: <b>par</b> es hacerlo en esos pasos y <b>+2</b> son dos de
          más. Al final ves un camino más corto: el que tiene más palabras comunes, y nunca más de dos
          raras.
        </p>
        <p>
          Dificultad: fácil, de {PAR_DE.facil[0]} a {PAR_DE.facil[1]} pasos; media, de {PAR_DE.media[0]} a{' '}
          {PAR_DE.media[1]}; difícil, de {PAR_DE.dificil[0]} a {PAR_DE.dificil[1]}.
        </p>
      </Seccion>

      <Seccion titulo="Pistas">
        <p>
          Si el anfitrión las deja, puedes pedir una <b>pista</b> desde la palabra en la que estás: la
          primera te dice <b>qué letra cambiar</b> y la segunda <b>qué palabra probar</b>. Cada pista suma{' '}
          <b>1</b> a tu puntaje. Al avanzar, vuelve a empezar por la letra.
        </p>
      </Seccion>

      <Seccion titulo="El grafo">
        <p>
          Al terminar, <b>Ver el grafo</b> dibuja cada camino: cada fila es cuántos pasos faltan para la meta,
          tu camino va en línea firme, tus callejones punteados con ✗ y el camino más corto en verde. El
          botón ▶ repite tu recorrido paso a paso. Las líneas tenues son las otras conexiones entre las
          palabras que aparecen. En una carrera puedes ver los caminos de los demás —hasta tres a la vez,
          cada uno con su color— una vez que tú también terminaste ese camino. Cuando la carrera se
          cierra, ves todos: también los caminos que no alcanzaste a terminar, con lo que recorrió
          cada uno —hasta donde llegó quien no llegó— y el más corto.
        </p>
        <p>
          Toca una palabra del grafo para ver qué significa; con tu cuenta, la ☆ la guarda en tus
          palabras de interés, igual que en Palabras.
        </p>
        <p>
          También puedes abrirlo en plena carrera, con el botón del grafo arriba. Mientras no hayas
          llegado, el camino que llevas se dibuja desde el inicio, la meta queda suelta abajo y el más
          corto no aparece: el grafo no te dice nada que no hayas visto.
        </p>
        <p>
          En un camino que ya terminaste, <b>Ver la búsqueda</b> muestra la búsqueda en anchura de la
          computadora: desde el inicio, todas las palabras a un paso, luego a dos, y así hasta dar con la
          meta. Encima se ven los caminos que elijas, cada uno en su color. Solo aparece al terminar, para
          que no sirva de trampa.
        </p>
      </Seccion>

      <Seccion titulo="Pasar">
        <p>
          Si el host lo deja, puedes <b>pasar</b> un camino que se te trabó: queda a un lado con lo que
          llevabas, sigues con el siguiente y vuelves a él cuando quieras desde la tira de arriba. No se
          puede en Tiempo límite.
        </p>
      </Seccion>

      <Seccion titulo="La carrera">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Caminos</b>: todos hacen los mismos caminos, en el mismo orden. Gana quien suma menos pasos
            sobre el par; si empatan, quien llegó antes.
          </li>
          <li>
            <b>Tiempo</b>: gana quien completa más caminos antes de que se acabe el tiempo.
          </li>
          <li>
            <b>A dos</b>: para dos personas. Cada uno escribe en secreto una palabra del mismo largo; si
            hay camino entre ellas, les dice cuántos pasos tiene el más corto y juegan ese camino, de la
            palabra del host a la del invitado. Si no hay camino, cada uno escribe otra. Gana quien usa menos
            pasos; si empatan, quien llegó antes.
          </li>
          <li>
            De los demás solo ves en qué camino van y cuántos pasos llevan, nunca sus palabras. Al final ves
            el camino de cada uno y el más corto.
          </li>
        </ul>
      </Seccion>
    </div>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="titulo text-foreground text-[1.375rem]">{titulo}</h2>
      {children}
    </section>
  )
}

function Ejemplo({ pasos }: { pasos: readonly string[] }) {
  return (
    <ol className="flex flex-col items-center gap-1 py-2" aria-label={pasos.join(', ')}>
      {pasos.map((palabra, n) => (
        <li key={palabra} className="flex gap-1">
          {[...palabra].map((letra, i) => {
            const cambio = n > 0 && pasos[n - 1][i] !== letra
            return (
              <span
                key={i}
                className={
                  'flex size-8 items-center justify-center rounded-md border font-mono text-sm font-bold ' +
                  (cambio ? 'ring-2 ring-amber-500 ring-offset-1 ring-offset-background' : '')
                }
              >
                {letra}
              </span>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
