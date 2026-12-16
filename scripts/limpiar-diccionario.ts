/**
 * Cleans the accepted word lists by how often each word is used (the owner,
 * 2026-12-15: «necesito palabras en español»). Keeps every answer, and any
 * other word seen at least UMBRAL times in the Spanish subtitles counted by
 * FrequencyWords (Hermit Dave, CC BY-SA 4.0). The frequency file is not in
 * the repository; download `content/2018/es/es_full.txt` from
 * github.com/hermitdave/FrequencyWords and pass its path:
 *
 *   npx tsx scripts/limpiar-diccionario.ts ~/Downloads/es_full.txt
 *
 * Run on the lists as they are: a second run only drops what fell below.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizar } from '../lib/engine/comun/diccionario/listas'
const DIR = join(__dirname, '../lib/engine/comun/diccionario')
const UMBRAL = 10
const frec = new Map<string, number>()
for (const linea of readFileSync(process.argv[2], 'utf8').split('\n')) {
  const [w, c] = linea.trim().split(' ')
  if (!w || !c) continue
  const p = normalizar(w)
  frec.set(p, (frec.get(p) ?? 0) + Number(c))
}
const resumen: string[] = []
for (const n of [4, 5, 6, 7, 8]) {
  const ruta = `${DIR}/aceptadas-${n}.ts`
  const texto = readFileSync(ruta, 'utf8')
  const ini = texto.indexOf('= `') + 3
  const fin = texto.indexOf('`', ini)
  const antes = texto.slice(ini, fin).split(/\s+/).filter(Boolean)
  const resp = readFileSync(`${DIR}/respuestas-${n}.ts`, 'utf8')
  const respuestas = new Set(resp.slice(resp.indexOf('`') + 1, resp.lastIndexOf('`')).split(/\s+/).filter(Boolean))
  const quedan = antes.filter((p) => respuestas.has(p) || (frec.get(p) ?? 0) >= UMBRAL)
  const lineas: string[] = []
  for (let i = 0; i < quedan.length; i += Math.floor(72 / (n + 1))) lineas.push(quedan.slice(i, i + Math.floor(72 / (n + 1))).join(' '))
  // The header keeps the note of the first cleaning; a rerun only refreshes the words.
  const cabecera = texto.slice(0, texto.indexOf('*/')).trimEnd() + '\n'
  const yaLimpia = cabecera.includes('Cleaned 2026-12-15')
  const nota = yaLimpia ? '' : ` *
 * Cleaned 2026-12-15 (the owner: «necesito palabras en español», on finding
 * ACLLA on a shortest path): a word stays only if it is a common word (an
 * answer) or appears at least ${UMBRAL} times in the Spanish subtitles of
 * OpenSubtitles 2018, as counted by FrequencyWords (Hermit Dave, content
 * CC BY-SA 4.0, github.com/hermitdave/FrequencyWords). ${antes.length} words
 * before, ${quedan.length} after. Rebuilt by \`scripts/limpiar-diccionario.ts\`.
 `
  writeFileSync(ruta, cabecera + nota + ' ' + texto.slice(texto.indexOf('*/'), ini) + '\n' + lineas.join('\n') + '\n' + texto.slice(fin))
  resumen.push(`${n}: ${antes.length} → ${quedan.length}`)
}
console.log(resumen.join('\n'))
