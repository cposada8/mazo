/**
 * Sounds (Phase 151, the owner: «sonidos cortos y suaves en todos los
 * juegos, con un botón para silenciarlos»). Made on the spot with Web Audio
 * — no files to load, nothing to license — short and quiet: a key, a tile
 * turning, a card landing, right, wrong, your turn, the end of a ronda.
 *
 * On unless the player turned them off (remembered in this browser). A
 * browser only lets sound start after a touch or a key, so nothing plays
 * before the first one; a hidden tab plays nothing.
 */

export type Sonido = 'tecla' | 'ficha' | 'paso' | 'carta' | 'acierto' | 'fallo' | 'error' | 'turno' | 'fin'

const CLAVE = 'mazo:sonido'
/** Everything at once is this loud, at most: quiet beside a voice. */
const VOLUMEN = 0.16

let contexto: AudioContext | null = null
let salida: GainNode | null = null
const oyentes = new Set<() => void>()

export function sonidoEncendido(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(CLAVE) !== 'no'
  } catch {
    return true
  }
}

export function encenderSonido(si: boolean): void {
  try {
    if (si) window.localStorage.removeItem(CLAVE)
    else window.localStorage.setItem(CLAVE, 'no')
  } catch {
    // A browser that keeps nothing: the choice lasts this page.
  }
  for (const oyente of oyentes) oyente()
  if (si) sonar('tecla')
}

/** For `useSyncExternalStore`: the switch, wherever it is shown, stays in step. */
export function suscribirSonido(oyente: () => void): () => void {
  oyentes.add(oyente)
  const alGuardar = (e: StorageEvent) => e.key === CLAVE && oyente()
  window.addEventListener('storage', alGuardar)
  return () => {
    oyentes.delete(oyente)
    window.removeEventListener('storage', alGuardar)
  }
}

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === 'undefined' || document.visibilityState === 'hidden') return null
  const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Constructor) return null
  if (!contexto) {
    try {
      contexto = new Constructor()
    } catch {
      return null
    }
    salida = contexto.createGain()
    salida.gain.value = VOLUMEN
    salida.connect(contexto.destination)
  }
  if (contexto.state === 'suspended') void contexto.resume().catch(() => {})
  return { ctx: contexto, out: salida! }
}

/** One note: a wave that starts at once and fades out. */
function nota(
  ctx: AudioContext,
  out: AudioNode,
  { frecuencia, hasta, en = 0, dura, tipo = 'sine', fuerza = 1 }: {
    frecuencia: number
    /** A slide to this pitch over the note. */
    hasta?: number
    en?: number
    dura: number
    tipo?: OscillatorType
    fuerza?: number
  },
) {
  const t = ctx.currentTime + en
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = tipo
  osc.frequency.setValueAtTime(frecuencia, t)
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + dura)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(fuerza, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dura)
  osc.connect(gain).connect(out)
  osc.start(t)
  osc.stop(t + dura + 0.02)
}

/** A breath of noise through a filter: card on felt, a tile knocked. */
function soplo(ctx: AudioContext, out: AudioNode, { en = 0, dura, centro, fuerza = 1 }: { en?: number; dura: number; centro: number; fuerza?: number }) {
  const t = ctx.currentTime + en
  const muestras = Math.max(1, Math.floor(ctx.sampleRate * dura))
  const buffer = ctx.createBuffer(1, muestras, ctx.sampleRate)
  const datos = buffer.getChannelData(0)
  for (let i = 0; i < muestras; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / muestras) ** 2
  const fuente = ctx.createBufferSource()
  fuente.buffer = buffer
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = centro
  filtro.Q.value = 1.2
  const gain = ctx.createGain()
  gain.gain.value = fuerza
  fuente.connect(filtro).connect(gain).connect(out)
  fuente.start(t)
}

/**
 * Play one. `tono` shifts a tile's knock — the marks in Palabras sound
 * apart: 0 not there, 1 elsewhere, 2 in place.
 */
export function sonar(sonido: Sonido, { en = 0, tono = 0 }: { en?: number; tono?: number } = {}): void {
  if (!sonidoEncendido()) return
  const a = audio()
  if (!a) return
  const { ctx, out } = a
  const s = en / 1000
  switch (sonido) {
    case 'tecla':
      nota(ctx, out, { frecuencia: 1500, en: s, dura: 0.03, tipo: 'triangle', fuerza: 0.25 })
      break
    case 'ficha':
      soplo(ctx, out, { en: s, dura: 0.05, centro: 900 + tono * 350, fuerza: 1.4 })
      nota(ctx, out, { frecuencia: [330, 440, 587][tono] ?? 440, en: s, dura: 0.09, tipo: 'triangle', fuerza: 0.35 })
      break
    case 'paso':
      nota(ctx, out, { frecuencia: 520, hasta: 700, en: s, dura: 0.09, tipo: 'triangle', fuerza: 0.4 })
      break
    case 'carta':
      soplo(ctx, out, { en: s, dura: 0.08, centro: 2400, fuerza: 1.1 })
      soplo(ctx, out, { en: s + 0.05, dura: 0.05, centro: 500, fuerza: 1.3 })
      break
    case 'acierto':
      nota(ctx, out, { frecuencia: 660, en: s, dura: 0.16, fuerza: 0.55 })
      nota(ctx, out, { frecuencia: 880, en: s + 0.09, dura: 0.18, fuerza: 0.55 })
      nota(ctx, out, { frecuencia: 1320, en: s + 0.18, dura: 0.3, fuerza: 0.45 })
      break
    case 'fallo':
      nota(ctx, out, { frecuencia: 392, en: s, dura: 0.18, tipo: 'triangle', fuerza: 0.45 })
      nota(ctx, out, { frecuencia: 311, en: s + 0.14, dura: 0.3, tipo: 'triangle', fuerza: 0.45 })
      break
    case 'error':
      nota(ctx, out, { frecuencia: 190, hasta: 150, en: s, dura: 0.12, tipo: 'triangle', fuerza: 0.6 })
      nota(ctx, out, { frecuencia: 190, hasta: 150, en: s + 0.13, dura: 0.12, tipo: 'triangle', fuerza: 0.5 })
      break
    case 'turno':
      nota(ctx, out, { frecuencia: 784, en: s, dura: 0.22, fuerza: 0.4 })
      nota(ctx, out, { frecuencia: 1047, en: s + 0.11, dura: 0.3, fuerza: 0.35 })
      break
    case 'fin':
      for (const [i, f] of [523, 659, 784, 1047].entries()) nota(ctx, out, { frecuencia: f, en: s + i * 0.1, dura: 0.35, fuerza: 0.4 })
      break
  }
}
