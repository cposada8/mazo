# Camino de palabras — rules

The fifth game on Mazo: going from one word to another, one letter at a
time. «Camino» wherever the full name does not fit. This is the authority
on how Mazo plays it.

Written 2026-12-04 from the owner's brief — «de casa a cota: casa, cosa,
cota», players walking paths towards the word on the screen, going back out
of dead ends, every step checked against a list of words, and a
shortest-path search somewhere in it. The game is Lewis Carroll's
**Doublets** (1877), better known as the **word ladder**; its rules are
Carroll's, and the rest is written down for the owner to correct. Rules
marked **(Mazo's call)** are not the game's but ours.

## The game in one paragraph

A **ladder** is a start word and a goal word of the same length. You walk
from the start to the goal changing **one letter at a time, in place**,
and every word you step on must be a real word. Took a wrong turn? Go back
to any word on your path and try another way. The fewer steps, the better:
each ladder has a **par**, the fewest steps it can be done in, and you are
scored like golf — steps over par.

## The words

- **4, 5, 6 or 7 letters**, the host's choice (the owner, 2026-12-04;
  seven since Phase 148, 2026-12-15). Four
  is Carroll's own length, with a list of its own; five holds together
  best; six makes longer ladders and, at difícil, odd words. Seven hangs
  in several pieces, each with enough common words to deal 40 ladders at
  every difficulty, many through participles (CONTADO → CANTADO); in
  Camino a dos at seven, «no hay camino» comes more often. Eight is too
  patchy and is left out.
- **Start and goal** are always common words: Palabras' answers of that
  length.
- **A step** may be any real word: Palabras' accepted words of that
  length, plurals and conjugations included — cleaned to words people use
  (2026-12-15; `palabras-rules.md`, «The words»), so neither a path, a
  hint nor the search goes through ACLLA. Tildes are dropped as in
  Palabras; Ñ is its own letter.

## A step

- It changes **exactly one letter, in its place**. No adding, removing or
  reordering letters: PERRO → CERRO is a step; PERRO → ROMPE is not.
- It must be a real word. Anything else is refused at no cost, saying why:
  not the right length, not a word, more than one letter changed.

## Going back

- Typing — or tapping — **a word already on your path** takes you back to
  it; the words after it are dropped. Going back to the start word is
  allowed. Typing the word you are on is refused.
- **Only the path you finish with counts** (Mazo's call, the owner agreed
  2026-12-04). Dead ends cost time, never steps.

## Par, and the score

- **Par** is the number of steps of the shortest path from start to goal,
  found by breadth-first search **through every real word** — the same
  words a step may land on (the owner, 2026-12-07: «un verdadero camino
  más corto»). Nobody can finish under it.
- **The path shown at the end** is one shortest path: of all of them, the
  one with **the most common words**, so it reads as well as one can.
- **Only walkable ladders are dealt** (Mazo's call): that best shortest
  path has **at most two words that are not common**.
- **A ladder's score** is your steps minus par: 0 is par, +2 is two over.
  (Ladders dealt before 2026-12-07 kept a par counted through «known»
  words only, which a shortcut could beat.)
- **Difficulty is par** (Mazo's call): fácil 3–4 steps, media 5–6, difícil
  7–9. Only pairs with a path at that par are dealt — never a dead pair.

## Hints

- **The host chooses** in the lobby: hints on or off — on by default
  (the owner, 2026-12-07: «una opción que se activa o se desactiva»).
- A hint is asked **from the word you are on**: (1) which letter to
  change; (2) the next word of a shortest path, the most common one when
  several tie. After a step, the next hint starts again at (1). From a
  word the goal cannot be reached from, it says so. (The steps left are no
  hint — the owner, 2026-12-07; how long the shortest path is shows above
  the ladder all along: «el más corto: n pasos».)
- **Each hint adds 1** to the ladder's score (Mazo's call). In a race,
  rivals see how many hints a path took once the ladder is ended — never
  which.

## The race

Camino stands on the same race as Palabras and Punto y Fama (Mazo's call):

- **Caminos límite**: everyone gets the same n ladders, in the same order,
  each at their own pace. The 3-2-1 opens the first for everybody.
- **Tiempo límite**: the most ladders in x minutes.
- **The ranking**: those who finished, by **score in all** (steps over par,
  every ladder added up), then by time. In Tiempo límite: the most ladders,
  then who got there first.
- Joining late, leaving, the host closing the race and the wait after the
  first finish work as in Palabras.
- **Nothing is missed**: a ladder is walked until its goal. There is no
  limit of steps and no penalty.

## What each player sees

- Your own ladder: the start, the goal, par, and your path between them.
- Of a rival, mid-race: which ladder they are on and **how many steps
  their path has** — never their words, which would give the way away.
- Once a ladder is ended: every path on it you are allowed to see, and
  **one shortest path** — the one with the most common words.
- The graph opens at any moment, mid-race too (2026-12-07). On the ladder
  you are still on it shows only your own walk: rows count steps from the
  start, the goal sits loose at the bottom with no link to anything, and
  there is no shortest path and no distance to the goal — nothing the
  player has not already seen. Ladders already ended show whole.
- Once the race is closed — nobody can play any more — the finish table
  lists **every ladder anybody walked**, ended by you or not (2026-12-07:
  stuck on the third, you still see Pedrito's path on it, the others' and
  the shortest one). A walk the close caught half-done — the ladder in
  play, or one set aside — shows as far as it got, marked «no llegó».
  The view's `sinTerminar` carries those walks, only once closed.

## Later

A daily ladder; statistics; a view of the graph itself («Ver el grafo»,
the roadmap's Phases 131–133).
