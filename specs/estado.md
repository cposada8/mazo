# Project status — pick up here

Last updated after v2.13.0 — the redesign (Phases 137–142) in production: Mazo's own look, the audit, the games as rooms you touch, Carioca's table and your side of it upright, and the home page's cards (Carioca's dark deck, every card a 3·2·3, Punto y Fama's 023).

Read this first, then `mission.md` for the why, `carioca-rules.md` for the game,
`tech-stack.md` for the stack, and `roadmap.md` for what comes next. This file is
the short version and the handoff point; the roadmap is the authority on
sequencing.

**Keep this file current.** Update it at the end of every phase — a stale status
doc is worse than none.

---

## Where things stand

**Phases 0–154 are numbered and all of them are done.** Five games:
Carioca (finished as a game since Milestone 7), el Mentiroso (**on hold —
not to be touched; the owner may take it off the list**), Palabras, Punto y
Fama and Camino de palabras — against bots and people, refereed by the
server, with a door (guest or Clerk) and statistics for the word and number
games. Production is **v2.18.0**.

**The redesign is in production as v2.13.0** (Phases 137–142, asked for
and released on 2026-12-15) — one look for the whole site, the games as full-screen rooms
with tiles and keys that press, Carioca's room and felt, and its hand and
buttons fitting upright. No SQL.

**What is deliberately not done**, and stays that way until somebody asks:
the *After* list in `roadmap.md`, the stronger bot's missing components
("Deferred: the components of a stronger bot"), a table of **two bots**
that can stall trading the descarte — see *Open questions* — and what
`roadmap.md` lists under *Proposed, waiting for the owner's word*
(the Mentiroso decision).

The table below is Carioca's and el Mentiroso's first 81 phases; from 82
on, `roadmap.md` is the list (Milestones 9–11 and what was asked for after
each release).

| Phase | | |
| --- | --- | --- |
| 0 | Rules written down | ✅ |
| 1 | Project skeleton, deployed | ✅ |
| 2 | Cards, seeded randomness, dealing | ✅ |
| 3 | Grupo validation | ✅ |
| 4 | `/pruebas` page | ✅ |
| 5 | The ronda state machine | ✅ |
| 6 | The mesa | ✅ |
| 7 | Full partida and scoring | ✅ |
| 8 | Escenarios: dictated deals | ✅ |
| 9 | El Codicioso, the baseline bot | ✅ |
| 10 | The table on screen | ✅ |
| 11 | Playing it against bots | ✅ |
| 12 | Dark mode | ✅ |
| 13 | Arranging your hand | ✅ |
| 14 | Setting up a partida, seeing the score | ✅ |
| 15 | Reading your own hand | ✅ |
| 16 | Dev before prod: a branch and its own URL | ✅ |
| 17 | The table: seats around it, grupos in the middle | ✅ |
| 18 | Room to play: fullscreen, and sizes that fit the phone | ✅ |
| 19 | Standing up: the table works upright too | ✅ |
| 20 | Turning the right way, and a table worth looking at | ✅ |
| 21 | The clock: bots think for a set time, visibly | ✅ |
| 22 | What just happened: the card travels, and a line says so | ✅ |
| 23 | The comodín that slides | ✅ |
| 24 | Watching the table work: descarte, historial, latched sort | ✅ |
| 25 | Cards with corners | ✅ |
| 26 | Going out by ligando | ✅ |
| 27 | Sin comodines, and the flipped defaults | ✅ |
| 28 | Ajustes from inside the partida | ✅ |
| 29 | The comodines get a face | ✅ |
| 30 | The seat's view | ✅ |
| 31 | A ronda that always ends: tablas | ✅ |
| 32 | Who you are: identity, alias from a file, persistence | ✅ |
| 33 | One door: create (host, 3 bots default) or join by code | ✅ |
| 34 | The partida lives on the server | ✅ |
| 35 | Several people at one table | ✅ — **Milestone 3** |
| 36 | The player's clock | ✅ |
| 37 | Absences: reconnection, and leaving on purpose | ✅ |
| 38 | Real-time transport: measured, polling kept | ✅ — a decision, no code |
| 39 | Bot personalities | ✅ — **Milestone 4** |
| 40 | Your own seat: your clock, arranging off-turn, controls in reach | ✅ |
| 41 | A turn you can follow: paced narration, and gold on what landed | ✅ |
| 42 | What it was won with: the final mesa before the score | ✅ |
| 43 | The white you choose: one slider, every white | ✅ |
| 44 | Which tables are still open: the panel, and tables that close themselves | ✅ |
| 45 | Rough edges: the guía, «Cómo se juega», and a mesa that fits | ✅ — **closes Milestone 4** |
| 46 | A table worth sitting at: felt, seats on the rim, a measured mesa, the font | ✅ |
| 47 | La bajada estricta: exactly 3 per trío and 4 per escala, as a lobby choice | ✅ |
| 48 | Las escaleras: contracts 9–12, sucia, pintada, color and real | ✅ |
| 49 | La tabla por puestos: the marcador in standing order | ✅ |
| 50 | Todos o ninguno: every contract on or off at once | ✅ |
| 51 | (the gallery — moved to *After*, then done as Phase 70) | — |
| 52 | Tomar solo lo que se baja: a bajado bot takes only what it can lay | ✅ |
| 53 | El banco de pruebas: `npm run torneo` | ✅ |
| 54 | Un piso más alto: El Calculador | ✅ |
| 55 | La memoria de la mesa: bots read the table's story | ✅ |
| 56 | El Tahúr: simulates each discard | ✅ |
| 57 | Niveles en la sala: Fácil / Normal / Difícil — **Milestone 6** | ✅ |
| 58 | What reaches the mesa is seen arriving | ✅ |
| 59 | The flight first, then the card | ✅ |
| 60 | A card in the air has left where it was | ✅ |
| 61 | The home page brought up to date | ✅ |
| 62 | From the home page to the panel and back | ✅ |
| 63 | Arranging by dragging | ✅ |
| 64 | Touching the mesa lets go of the selection | ✅ |
| 65 | Dragging between bloques | ✅ |
| 66 | A new grupo, by dragging onto the lock | ✅ |
| 67 | What moved is seen where it landed | ✅ |
| 68 | What a drag carried is let go of | ✅ |
| 69 | The piles wait for the thrown card | ✅ |
| 70 | La galería de comodines: open to anyone, this ronda's first | ✅ |
| 71 | The gallery leaves the folder: Blob, a table, a copy per partida | ✅ |
| 72 | The gallery is edited, behind the panel's key | ✅ |
| 73 | The specs brought up to date — **Milestone 7, Carioca complete** | ✅ |
| 74 | The rebarajada limit as a lobby choice (0–5, sin límite); estricta by default | ✅ |
| 75 | Two games, one engine: `lib/engine/comun/` and `lib/engine/carioca/` | ✅ |
| 76 | El Mentiroso's engine: `lib/engine/mentiroso/` | ✅ |
| 77 | El Embustero, el Mentiroso's baseline bot, and its soak | ✅ |
| 78 | The door knows two games: `Partida.juego`, a lobby per game | ✅ |
| 79 | El Mentiroso's table, against bots | ✅ |
| 80 | El Mentiroso among several people, the server the referee | ✅ |
| 81 | El Mentiroso's «Cómo se juega», and production — **Milestone 8, v2.0.0** | ✅ |

- **Repo:** https://github.com/cposada8/mazo
- **Live:** https://mazo-six.vercel.app — **online play is in production**
  since Milestone 3: the door creates or joins a partida by code, and a
  table with more than one person is refereed by the server. **Milestone 4
  is in production too**, played on dev first and promoted on the owner's
  word that it held: the host picks who sits in each bot seat. `/mesa` steps
  through a bot partida, `/pruebas` shows deals and grupo validation.
- **Dev:** https://mazo-git-dev-cepm23.vercel.app — the latest commit on `dev`,
  public, no login.
- **Deploys:** work goes to `dev`, which builds by itself. Production changes
  only by merging `dev` into `main`. Nothing else deploys `main`.
- **Tests:** 1117, all green (the run takes ~45s, mostly the soak). `npm run test:run`, `npx tsc --noEmit`, `npm run lint`.
- **Database:** SQLite via Prisma 7 + libSQL. Local dev uses `prisma/dev.db`;
  **online is live on Turso** — group `mazo` in `aws-us-east-1`, so it sits
  beside Vercel's functions and leaves `fwc_2026`'s group alone. **Two
  databases in that group, since Phase 44:** `mazo` for Production and
  `mazo-dev` for Preview and Development. They were one until measuring the
  abandoned partidas turned up dev's test tables sitting in the same list as
  real play. Credentials are Vercel env vars per environment; the production
  ones are also in `.env.turso` (gitignored) for the CLI.
  - After a schema change: `npx prisma db push` for local; for Turso, the
    change as SQL (`npx prisma migrate diff --from-schema <old>
    --to-schema prisma/schema.prisma --script`) saved under `prisma/sql/`
    and applied with `npx tsx --env-file=<env> scripts/aplicar-sql.ts` —
    the Prisma CLI will not take a `libsql://` URL directly. Additive
    changes go to a database *before* the code that reads them deploys.
  - `.env.vercel-dev` (gitignored) holds Development's variables as pulled
    from Vercel — `mazo-dev` and the dev Blob store — for scripts. It is not
    `.env.local` on purpose: `next dev` would read that and quietly point
    local play at `mazo-dev`.
- **Blob, since Phase 71:** the comodín faces. Two public stores, like the
  databases: `mazo-comodines` for Production, `mazo-comodines-dev` for
  Preview and Development, each giving its environment a
  `BLOB_READ_WRITE_TOKEN`. The local database lists dev's images, so local
  play shows faces too; uploading from a local server writes to dev's store.

## What exists

```
lib/engine/          The games. Pure TypeScript. Two halves since Phase 75;
                     index.ts is the Carioca entry point (`@/lib/engine`).
  comun/             What every game shares, importing no game:
    cards.ts         Suits, the 13-rank ring, card identity.
    baraja.ts        construirBaraja: N copies of the 52, and comodines.
    random.ts        Seeded stream: createRng, shuffle.
    notacion.ts      Card notation: 7♠, 7s, ** for a comodín.
  mentiroso/         El Mentiroso (Phase 76): partida.ts, the referee and its
                     two phases, jugar and ventana; vista.ts, one seat's view.
                     Imported as `@/lib/engine/mentiroso`.
  carioca/           Carioca, importing only itself and comun/:
    deck.ts          Two copies plus comodines, and dealing a ronda.
    grupos.ts        Trio and Escala, and validation by phase.
    mesa.ts          Reshaping grupos already on the table.
    ronda.ts         State, moves, and apply() — the referee.
    contratos.ts     The twelve contracts, as data — 9–12 the escaleras.
    escalera.ts      The four escalera levels, validated and placed 2 → A.
    puntaje.ts       Card values and hand totals.
    partida.ts       The contracts played in order, scored, to a winner.
    escenario.ts     A ronda dealt from cards you name, rest filled by seed.
    vista.ts         What one seat may see. Bots and the server both take it.

lib/bots/mentiroso/  El Mentiroso's bots (Phase 77): El Embustero, and
                     jugarMentirosoConBots for a whole bots-only partida.
lib/bots/             Clients of the engine. Nothing in the engine imports these.
  catalogo.ts        Every bot by id, with its level: Fácil, Normal, Difícil.
  agrupar.ts         The grouping search, and how useful a card is.
  codicioso.ts       El Codicioso: the baseline bot. The others beside it
                     (calculador, tahur, memorioso, paciente, rapido).
  torneo.ts          Bots against bots, for `npm run torneo`.
  mesa.ts            Runs a whole partida with bots in the seats.
  turno.ts           A bot's whole turn decided up front, so the clock can
                     spread its moves over the configured seconds.
components/carta.tsx The visual card: corner-indexed, two finishes.
components/mesa.tsx  The table, landscape or portrait: seats on the rim, the
                     felt, the piles, everyone's grupos in the middle, your
                     hand along the bottom. Optional callbacks turn it from a
                     game you watch into one you play.
lib/asientos.ts      Where each seat goes around the table. Pure geometry.
lib/relato.ts        A move told in words, public information only — the
                     `mazo` variant cannot carry a card by construction.
lib/semilla.ts       Short readable seeds, random by default.
lib/pantalla.ts      The Fullscreen API, wrapped small.
app/manifest.ts      Standalone install, for the screen space.
app/jugar/           The table itself: juego.tsx, useMesa.ts, usePartida.ts.
app/partida/[codigo]/  The lobby, then the table. One URL, one partida.
app/api/partidas/    Create, read, and act on a partida.
lib/lobby.ts         The wire between door and server: types both sides share.
lib/codigo.ts        The short invite code, and what a typed one means.
lib/alias.ts         Parsing the alias file.
components/puerta.tsx     The door: create a partida, or join by code.
components/identidad.tsx  Your secreto and alias, dealt on first visit.
components/consultas.tsx  TanStack Query, for polling the lobby.
lib/server/          Server-only. db.ts is the connection; partidas.ts is
                     partidas at rest and every lobby operation; panel.ts the
                     owner's key; galeria.ts and comodines.ts the gallery.
prisma/schema.prisma Partida, Asiento and Comodin. State is the engine's own
                     JSON; a partida carries its own copy of the gallery.
prisma/sql/          Schema changes as SQL, for Turso (scripts/aplicar-sql.ts).
lib/caras.ts         Which face each comodín wears this ronda, from the seed.
components/galeria.tsx  The gallery grid, for /comodines and the menu.
app/comodines/       The gallery, open to anyone.
app/panel/           The owner's: open partidas, and /panel/comodines.
components/tema.tsx  Light / dark / follow the phone.
lib/mano.ts          Arranging your hand: order, sorting, pinned bloques,
                     latched sort. A comfort, never a rule.
lib/guia.ts          The next move in one line, derived and pure — plus the
                     absent/sí/no setting that lets it silence itself once.
components/reglas.tsx  «Cómo se juega»: the rules on one screen, illustrated
                     with real cards. Rendered by the page and the overlay.
app/como-se-juega/   The rules as a page, for reading before sitting down.
app/pruebas/         The page that makes the engine visible.
__tests__/           Tests, including engine/helpers.ts for scripted rondas.
```

Partidas live on the server (Phase 34) and the server referees every
move; a seat's browser only ever holds its own view.

## The five decisions that shape the code

Change these and a lot breaks. They are here so the next person does not undo
them by accident.

1. **The engine is pure.** `lib/engine/` imports nothing from the app and no
   framework. `__tests__/engine/purity.test.ts` fails the build if that slips.
   Bots, the UI and the future server are all clients of the engine.

2. **The engine validates; it never decides.** The player proposes a grouping
   and `apply()` accepts or refuses it. Six sevens can be one trío or two, and
   that choice belongs to the player — auto-grouping would silently take a real
   decision away. Any "suggested grouping" is a UI hint, never engine behavior.

3. **Ranks are a ring, not a line.** `cyclicDistance` works modulo 13, so
   `K A 2 3` is a legal escala and the ace needs no special case.

4. **A comodín's binding is positional.** An escala stores the rank it starts on;
   slot `i` stands for `rankAfter(start, i)`. There is no stored "this joker means
   6♥" that could drift out of sync, and adjacency is just comparing neighbours.

5. **Randomness is a stream carried as one number.** `RondaState.rngState`
   survives serialization, so a ronda can be stored in a database, reloaded, and
   keep reshuffling deterministically. Replays come free later.

One more worth knowing: **the winner of a ronda opens the next one.** The first
ronda's opener is chosen by whoever set up the partida, or drawn — and even the
draw comes from the partida seed, so nothing about a partida is unreproducible.

And a trap: **a card id names a card in the deck, not a card in this ronda.**
`7-s#0` is the same string in every deal. Anything that remembers cards by id
across rondas — an arrangement, a selection, a hint — will keep matching after
the cards are gone and has to be dropped when the ronda changes.

## Versions and releasing

**The version counts production releases, and nothing else.** It lives in
`package.json`, starts at **1.0.0**, and moves only when dev goes to
production — never on a push to dev. The app shows it at the foot of the
home page and in the partida's menu: `v1.2.0` in production, `v1.2.0 · dev`
on any other build (dev, previews, local), meaning *the last release plus
whatever is being tried on top of it* (`lib/version.ts`).

Releasing is one command, from a clean tree:

```
npm run publicar            # 1.2.0 -> 1.3.0, the usual release
npm run publicar -- patch   # 1.2.0 -> 1.2.1, a small fix
npm run publicar -- major   # 1.2.0 -> 2.0.0
```

`scripts/publicar.sh` checks dev (tests, lint, build), merges it into
`main`, bumps the version in the merge, tags it `vX.Y.Z`, pushes, and fast-
forwards dev to main so dev knows the number it builds on. Vercel deploys
`main` to production on push.

## What comes next

**The redesign, Phases 137–142, released as v2.13.0 on 2026-12-15.** No
SQL. Next is whichever of `roadmap.md`'s *Proposed, waiting for the owner's
word* the owner picks — Phases 143–145 are in production as v2.14.0 (2026-12-15). Phases 146–149 are in production as v2.15.0 (2026-12-15): the dictionary cleaned to words people use, the words in the panel, Camino with seven letters, and the panel's search over either dictionary — with `prisma/sql/147-ajustes-de-palabras.sql` applied to `mazo-dev` and `mazo` first. Asked for after it, all four proposals: Phases 150–153 — Carioca's table telling it, sounds, the rules as sheets, the audit's leftovers — released as v2.16.0 on 2026-12-15, no SQL. Then v2.16.1 (2026-12-16): the race finish screen scrolls, so «Tus estadísticas» is reachable under a ten-word table on a short phone. Phase 154 — every player's walk in Camino's search — released as v2.17.0 on 2026-12-16, no SQL. Phase 155 — the groups of words in the panel (`/panel/camino/grupos`) — released as v2.18.0 on 2026-12-19, no SQL.

**Production got Punto y Fama in v2.4.0** (2026-11-16), with Palabras'
penalty, wait, chained words and sum of tries, and Carioca's mid-partida
pace: `mazo` took `94-castigo.sql`, `95-espera.sql` and
`96-encadenadas.sql` before the release deployed.

**Production got the rest of Palabras in v2.3.0** (2026-11-15): Phases
87–92 and the word cut off by the end; `mazo` took `89-modo.sql` and
`90-vidas.sql` before the release deployed.

**Production got Palabras in v2.2.0** (2026-11-15), at the owner's word,
as the MVP — before Phases 87–91: `mazo` took `prisma/sql/84-palabras.sql`
before the release deployed. v2.1.0 before it carried el Mentiroso's
redrawn table and its bullets (`82-balas.sql`).

**Production got the gallery in v1.6.0** (2026-11-05): `mazo` took
`prisma/sql/71-galeria.sql` and its sixteen faces in `mazo-comodines`
before the release deployed, and `public/candidatos/comodines` is gone. The
next schema change goes the same way — SQL under `prisma/sql/`, applied to
`mazo-dev`, then to `mazo` before `npm run publicar`. Production's database
credentials are in `.env.turso`; `vercel env pull` masks them.

**Next — Milestone 9, Palabras** (the owner, 2026-11-15): Wordle in
Spanish, as a race — n words drawn at random from about a thousand, the
same words in the same order for everyone, the first to finish wins. Its
rules are `specs/palabras-rules.md`, drafted for the owner to correct;
`roadmap.md` has the phases:

1. ~~Phases 82–86~~ ✅ Done as an MVP, on dev, with words of 5 to 8 letters
   (the owner's addition). **In production as v2.2.0**; its SQL is on
   `mazo-dev` and `mazo`. The owner confirmed the answers as they are
   (2026-11-16).
2. ~~Phase 87 — Cualquier número de palabras.~~ ✅ On dev.
3. ~~Phase 88 — Volver a ver cómo salió cada palabra.~~ ✅ On dev.
4. ~~Phase 89 — Modalidad con tiempo.~~ ✅ Its SQL on `mazo-dev` and `mazo`.
5. ~~Phase 90 — Vidas.~~ ✅ Its SQL on `mazo-dev` and `mazo`.
6. ~~Phase 91 — Cómo se juega.~~ ✅ On dev.
7. ~~Phase 92 — La tabla de la llegada.~~ ✅ On dev.
8. ~~Phase 93 — A producción.~~ ✅ Released as v2.3.0. **Milestone 9 is closed.**

**Next — asked for after v2.3.0** (the owner, 2026-11-16): two of Palabras'
defaults become the host's to change, in `roadmap.md`:

1. ~~Phase 94 — El castigo, a elección del host.~~ ✅ In v2.4.0; `94-castigo.sql` on `mazo-dev` and `mazo`.
2. ~~Phase 95 — El cierre, a elección del host.~~ ✅ In v2.4.0; `95-espera.sql` on `mazo-dev` and `mazo`.
3. ~~Phase 96 — Palabras encadenadas.~~ ✅ In v2.4.0; `96-encadenadas.sql` on `mazo-dev` and `mazo`.
4. ~~Phase 97 — La suma de intentos.~~ ✅ On dev.
5. ~~Phase 98 — El ritmo de los bots, en plena partida.~~ ✅ On dev: the host changes it mid-partida.

**Then — Milestone 10, Punto y Fama** (the owner, 2026-11-16): the fourth
game, guessing a number of n digits in puntos and famas. Its rules are
`specs/punto-y-fama-rules.md`, drafted for the owner to correct; the
owner's `punto-y-fama` repository, beside this one, has the game and its
solver. `roadmap.md` has the phases:

1. ~~Phase 99 — Una carrera, dos juegos.~~ ✅ `lib/engine/comun/carrera.ts`, the shared referee and board pieces.
2. ~~Phase 100 — El motor de Punto y Fama.~~ ✅ The solver: 5.45 on average, 9 at worst (2 of 5,040).
3. ~~Phase 101 — La puerta sabe que hay cuatro juegos.~~ ✅ No new column: Palabras' reused.
4. ~~Phase 102 — El tablero de números.~~ ✅
5. ~~Phase 103 — La carrera de números.~~ ✅
6. ~~Phase 104 — El duelo.~~ ✅
7. ~~Phase 105 — El bot que adivina tu número.~~ ✅ `/punto-y-fama/bot`, offline.
8. ~~Phase 106 — Cómo se juega, y a producción.~~ ✅ Released as v2.4.0. **Milestone 10 is closed.**

**Asked for after v2.4.0** (the owner, 2026-11-16, after playing it) — **released as v2.5.0** the same day («pásalo a producción. Está muy bueno así»); no SQL:

1. ~~Phase 107 — Las marcas bastan.~~ ✅ In v2.5.0: no «F · P» column; the ⓘ (now on the duel too) opens a legend of the colours.
2. ~~Phase 108 — Escribir como uno piensa.~~ ✅ In v2.5.0: a digit may be typed twice; ENVIAR refuses it, the repeats in red.
3. ~~Phase 109 — Primero el punto, luego la fama.~~ ✅ In v2.5.0: puntos drawn before famas everywhere; the bot's count under its guess.
4. ~~Phase 110 — Apuntes.~~ ✅ In v2.5.0: the pencil marks digits está / no está; one free note per number, private.
5. ~~Phase 111 — La nota al lado.~~ ✅ In v2.5.0: the note beside the guesses, no sheet; the board never taller than the screen.

**Next — asked for after v2.5.0** (the owner, 2026-11-26): a word set by each player for the others, a door (sign in or enter as a guest with a name) with the entries in the panel, Palabras' statistics for signed-in users, then the same «each one sets one» for Punto y Fama and the bot inside it. `roadmap.md` has the phases:

1. ~~Phase 112 — Cada uno pone uno: el reparto de secretos.~~ ✅ On dev: `puestas` in the shared race; the old duel left as it was.
2. ~~Phase 113 — Palabras: cada uno pone una.~~ ✅ On dev.
3. ~~Phase 114 — Punto y Fama: cada uno pone uno.~~ ✅ On dev: offered instead of «Duelo»; fewer tries wins.
4. ~~Phase 115 — El bot, dentro de Punto y Fama.~~ ✅ On dev: «Contra el bot» in its lobby.
5. ~~Phase 116 — La puerta.~~ ✅ On dev: guest with a name, or Clerk (its own «Mazo» application since 2026-11-27, one development instance for dev and production); `proxy.ts`.
6. ~~Phase 117 — Quién entró y cuándo.~~ ✅ On dev: `/panel/entradas`.
7. ~~Phase 118 — Cada palabra jugada queda guardada.~~ ✅ On dev: signed-in players only.
8. ~~Phase 119 — Tus estadísticas.~~ ✅ On dev: `/estadisticas`.
9. ~~Phase 120 — La tabla, en plena carrera.~~ ✅ On dev.

No SQL for 112–115: `Partida.modo` is a string and takes `'puestas'`.
Phase 136, «Buscar un camino» (`/panel/camino`, behind the panel's key): the breadth-first
search between two words the player names, told on a canvas ring by ring
until the first path found — **released as v2.12.0 on 2026-12-15**. No SQL.

Camino's star of interest on the graph's words (four letters included;
`components/interes.tsx` shared) — **released as v2.11.1 on 2026-12-07**.
No SQL.

Camino's finish table at the close: every ladder anybody walked, with the
rivals' paths, the unfinished walks and the shortest path, even those you
never ended — **released as v2.11.0 on 2026-12-07**. No SQL.

Camino's graph at any moment, mid-race too (the ladder in play from your
own walk, the goal loose, no shortest path), **released as v2.10.0 on
2026-12-07**. No SQL.

Phases 129–135 **released as v2.9.0 on 2026-12-07**, with
`prisma/sql/130-pistas.sql` and `134-pasar.sql` applied to `mazo` first:
Camino's par is the real shortest path; hints (the letter, then the word,
the host's switch); «Ver el grafo» by rows or as a network, every player's
path and every link; passing and coming back in the three races (the
host's switch, off by default); the phone's back closes those layers.
Smoke-tested on production through the API (a hint, a pass), the partida
deleted after.

Phase 123 (palabras de interés) and Milestone 11, Camino de palabras
(124–128), **released as v2.8.0 on 2026-12-04**, with
`prisma/sql/123-palabras-de-interes.sql` and `125-dificultad.sql` applied
to `mazo` first.

Phases 121–122 (Punto y Fama's statistics) **released as v2.7.0 on
2026-11-27**, `prisma/sql/121-numeros-jugados.sql` applied to `mazo` first.

**Released as v2.6.0 on 2026-11-27**: `prisma/sql/117-entradas.sql` and
`118-palabras-jugadas.sql` applied to `mazo` first; Production uses the same
Clerk development instance as dev.

**Milestone 8, el Mentiroso** (the owner, 2026-11-05), closed. Its rules are
`specs/mentiroso-rules.md`, settled; `roadmap.md` has the phases:

1. ~~Phase 75 — Dos juegos, un motor.~~ ✅ Done, on dev: `lib/engine/comun/`
   and `lib/engine/carioca/`, no behaviour change.
2. ~~Phase 76 — El motor del Mentiroso.~~ ✅ Done, on dev:
   `lib/engine/mentiroso/`, every rule tested.
3. ~~Phase 77 — Un bot que miente.~~ ✅ Done, on dev: El Embustero, and
   1,000 bot partidas that all end.
4. ~~Phase 78 — La puerta sabe que hay dos juegos.~~ ✅ Done:
   `Partida.juego` and `segundosVentana`, applied to `mazo-dev` and `mazo`.
5. ~~Phase 79 — La mesa del Mentiroso.~~ ✅ Done, on dev.
6. ~~Phase 80 — El Mentiroso entre varios.~~ ✅ Done, on dev.
7. ~~Phase 81 — Cómo se juega, and production.~~ ✅ Released as v2.0.0.

*Everything below is the record of how the project got here.*

**The milestone lists, as they were worked through.**

**Milestone 5 — More ways to play**, asked for by the owner after v1.0.1 and
ordered by them (`roadmap.md` has the briefs and the open questions):

1. ~~Phase 47 — La bajada estricta.~~ ✅ Done, on dev.
2. ~~Phase 48 — Las escaleras.~~ ✅ Done, on dev.
3. ~~Phase 49 — La tabla por puestos.~~ ✅ Done, on dev. The marcador's
   columns in standing order, your own column highlighted. Put ahead of
   the gallery by the owner.
4. ~~Phase 50 — Todos o ninguno.~~ ✅ Done, on dev. Two buttons on the
   lobby's list of repartos: every one on, or only the first.
5. ~~Phase 51 — La galería de comodines.~~ Moved to *After*. Every comodín face, from the
   menu. Not a priority.

**Milestone 6 — Bots de más nivel**, asked for by the owner on 2026-09-28
(`roadmap.md` has the phases). The owner settled it: this order, today's
bots stay as the *Fácil* level, the stronger play comes as new bots:

1. ~~Phase 52 — Tomar solo lo que se baja.~~ ✅ Done, on dev: a bajado bot
   no longer takes a descarte card it will not put down.
2. ~~Phase 53 — El banco de pruebas.~~ ✅ Done, on dev: `npm run torneo`.
3. ~~Phase 54 — Un piso más alto.~~ ✅ Done, on dev: El Calculador, the
   first bot above *Fácil* — 33% of wins against the best *Fácil*'s 17%.
4. ~~Phase 55 — La memoria de la mesa.~~ ✅ Done, on dev: bots receive the
   relatos everywhere; denying the next seat was measured and hurts.
5. ~~Phase 56 — El Tahúr.~~ ✅ Done, on dev: simulates each discard a
   hundred ways; 32% of wins against El Calculador's 18%.
6. ~~Phase 57 — Niveles en la sala.~~ ✅ Done, on dev: Fácil / Normal /
   Difícil in the lobby's picker. The default seat is still Fácil.

**Milestone 6 is done**, released as v1.3.0. A new bot seat starts at
*Fácil* (El Codicioso) — the owner's decision, 2026-09-29.

**Next, asked for after v1.3.0** (`roadmap.md` has the briefs):

1. ~~Phase 58 — Lo que llega a la mesa se ve llegar.~~ ✅ Done, on dev:
   bajadas, agregars and freed comodines fly onto the mesa.
2. ~~Phase 59 — Primero el viaje, después la carta.~~ ✅ Done, on dev: the
   table is drawn as told, so a card lands when its flight ends.

3. ~~Phase 60 — La carta sale de donde estaba.~~ ✅ Done, on dev: a card in
   the air has left where it was; only its landing waits.

**Next, asked for after v1.4.1** (`roadmap.md` has the briefs), in the
owner's order:

1. ~~Phase 61 — La portada al día.~~ ✅ Done, released as v1.4.2: no contracts, the door
   first, the footer true; la mesa and the banco de pruebas moved to the
   panel.
2. ~~Phase 62 — Del inicio al panel y de vuelta.~~ ✅ Done, released as
   v1.4.2.
3. ~~Phase 63 — Acomodar arrastrando.~~ ✅ Done, on dev: hold a loose card
   (a moment, with a finger) and drag it; a selected card carries the whole
   selection.
4. ~~Phase 64 — Tocar la mesa suelta la selección.~~ ✅ Done, on dev.
5. ~~Phase 65 — Arrastrar entre bloques.~~ ✅ Done, on dev: pinned cards
   drag too — within a bloque, between bloques, and in and out of the loose
   run.
6. ~~Phase 66 — Un grupo nuevo, arrastrando.~~ ✅ Done, on dev: a lock
   appears over the hand while a card is up; dropped on it, it is a new
   bloque.
7. ~~Phase 67 — Lo que se movió se ve dónde quedó.~~ ✅ Done, on dev: what a
   drag carried stays green until the next touch.
8. ~~Phase 68 — Lo arrastrado se suelta.~~ ✅ Done, on dev: what a drag
   carried is deselected on landing, marked green instead.

Released as v1.5.0. Then, from playing it:

9. ~~Phase 69 — Las pilas esperan la carta.~~ ✅ Done, on dev: the piles
   glow for your draw only once the throw that handed you the turn lands.

The comodín gallery (was Phase 51) moved to the *After* list.

**Next — Milestone 7, Cerrar Carioca** (the owner, 2026-11-05; `roadmap.md`
has the briefs). Carioca is closed before el Mentiroso starts:

1. Phase 70 — La galería de comodines: open to anyone, from the home page
   and from the partida's menu, with this ronda's comodines first.
2. Phase 71 — La galería sale de la carpeta: Blob and a table, one store per
   environment, and each partida keeps its own copy of the list.
3. Phase 72 — La galería se edita: add and remove faces from the app, behind
   the panel's key, owner only.
4. Phase 73 — Los specs al día: this file and `mission.md`.

Both 47 and 48 are settled with the owner; nothing is waiting on a question.
The *After* list in `roadmap.md` stays unordered behind them.


**As it stood after Phase 45.**

Phases 0–45 are numbered and **all of them are done: Milestones 1 through 4
are complete.** **Carioca is playable, it is entered through one door, and it
now teaches itself.** Open the site on a phone, get dealt an alias, create a partida —
you host, a short code is dealt, three bots sit down — and play a full
partida: draw, lay down, unload onto anyone's grupos, discard, and see the
scoreboard at the end.

Milestones 1 and 2 are both complete. What is missing is other people — and
after Phase 29 the roadmap was reordered for exactly that: **Milestone 3 is
now online play** (a partida started, joined with a short code, bots in the
empty seats), and the better bots moved behind it as Milestone 4.

**Phase 44 came from a suspicion that measuring confirmed, and is done.**
Thirteen partidas on the live database, all thirteen still `jugando`, none
ever `terminada`, and nine with no human left in them. Three causes, written
up in `roadmap.md`: `abandonar` counts seats rather than people, so the last
human out of a table of bots leaves it "in progress"; nothing ever sweeps;
and `leerMesa` advances the table for any request naming a seat — including a
retired one — so a tab left open keeps bots playing to an empty room. **And
all three Vercel environments shared one Turso database**, which is why dev's
test partidas sat in the same list as real ones.

**What shipped:** a partida with no people in it ends, a retired seat's poll
serves the view but drives nothing, six hours deletes an undealt lobby and a
day closes a silent partida — swept by whoever opens the door, since nobody
is polling a table nobody is at. `Asiento.ultimaSenal` is finally written
(once per thirty seconds, not once per poll), and `/panel` lists every table
with its ages, its seats and who is actually connected, behind
`CLAVE_DEL_PANEL`. Preview and Development now read `mazo-dev`.

**Phase 45 closed Milestone 4, and split its own brief in two.** «A hint and
a rules summary» turned out to be two features for two moments, not two
halves of one: nobody reads a manual before a game, and help is wanted
mid-turn with the cards already dealt.

**What shipped:** **la guía** (`lib/guia.ts`), one line naming the next move
and nothing else, derived from the table's own state — so it can never point
at a disabled button, and on the turn you bajaste it says *discard* rather
than pointing at a mesa that would refuse. It shows in the info strip, taking
the relato's place while it is your turn, and turns itself off after one
finished partida; the switch in the menu overrides that in both directions,
which is why the setting is absent/sí/no and not a boolean.
**«Cómo se juega»** (`components/reglas.tsx`) is one component with two
entrances — the page at `/como-se-juega`, linked from under the contract list
on the home screen, and an overlay over the felt from the partida's menu —
illustrated with real `<Carta>`s on the real felt. Both menu entries sit at
the bottom of the panel, because it opens autofocused on «Seguir jugando» and
scrolled to match.
**And the mesa fits:** Phase 17's sideways scroll is gone. Grupos wrap in both
orientations and the cards shrink by grupo count in four steps
(`escalaDeMesa`), titles and half the padding going at the first. Measured on
a real phone both ways: 18 grupos (six players, *tres escalas*) and even 24
overflow in neither direction, and every card still shows its corner.

**Phases 40–43 are done, and shipped to dev.** What the list asked for, in
one line each: your own clock is a ring beside your hand and the arranging
controls no longer need a swipe (40); a bot's turn lands in pieces and is
narrated one line at a time, with everything it puts on the mesa ringed gold
until the turn passes (41); a won ronda opens on the table it was won on,
with everything the winner's last turn put down marked, and the score a tap behind (42); and one slider
moves every white in the app — text, pips, slabs, borders — from a single
`--blanco` (43). Three things worth carrying forward: the server now applies
a bot's turn move by move and writes with a compare-and-swap; the poll rate
follows what you are waiting for (500 ms watching, 1500 ms on your own turn),
which answered Phase 38's question without a new transport; and `Marcador`
carries a snapshot of the closing mesa, which is additive and needs no
migration.

**Phases 40–43 were the list from playing online**, and they displaced the old
Phase 40 to 44 — the same rule as the two lists before them: what a real game
finds outranks new machinery. Seven asks in three kinds: the game shows less
than it knows and moves faster than the eye (41, 42), your own seat is the
worst-served part of the screen (40), and the white was tuned at night and is
too dim by day (43). They are ordered smallest-and-most-unfair first, then the
two that need design, then the palette last, because a pass over every white
surface belongs after the phases that add surfaces. `roadmap.md` has the
reasoning and the obstacles already found in the code.

**The table now holds up on a real phone, held either way.** The lanes built
in Phase 18 survive a 615 × 287 viewport and double as the portrait
arrangement (19). The felt is black with a red rim line and play runs
anticlockwise, as the rules now say in writing (20). Bots visibly think for a
set time, the countdown drawn on the ficha (21). Every move is narrated and
animated under one rule — the line may only say what everybody saw — and the
descarte and the historial can be browsed from the table (22, 24). Cards are
corner-indexed so a dealt hand fits without scrolling, and the deck comes in
two finishes (25). The comodín that slides across an escala's end, found at
the table, went into the rules and then the engine (23).

Also there, off the roadmap: **a ronda no longer slips past you** — when
somebody goes out the game pauses on a who-won screen and deals the next
reparto only on «Siguiente reparto». The pause lives in `usePartida`; the
engine still closes and deals in one move.

**The second list from the table is done** (Phases 26–28): an empty hand now
wins however it was emptied — a ligada that empties the hand closes the ronda
instead of freezing the game — the setup screen offers sin comodines and
defaults to cartas oscuras with fullscreen off, and the bots' thinking time
and the card finish are editable from the in-game menu, effective on the very
next turn.

**And the comodines wear faces** (Phase 29): a gallery in
`public/candidatos/comodines` is read by the server at build time, and each
ronda deals a face to each comodín from the partida's seed — rondas differ, a
replayed seed repeats. Curating the gallery is deleting files and pushing;
no code changes. `lib/caras.ts`, `components/caras.tsx`.


**Online play, reprioritized — and there is no solo mode.** The roadmap's
Milestone 3 is now "Playable together": Phases 30–38 unify the game behind
**one door** — arriving at the app deals you an alias (from
`public/candidatos/alias.txt`, curated like the comodín gallery); the home
screen offers create-a-partida (you host a table that starts with three
bots) or join-by-code; playing alone is just hosting without pruning the
bots. Every human turn gets a host-configured clock (45 s by default, the
ficha's ring draining like a bot's). Where a partida lives is decided by
who is at it: a bots-only table stays in the browser — playable with no
connection at all — while a table with more than one human lives on the
server, both behind one interface (Phase 34); a dropped player returns to
their seat by secret, with a bot covering for them meanwhile (Phase 37). Bot
personalities and the rough edges moved behind all of it. The full argument
and each phase's done-when are in `roadmap.md` under "Online moves to the
front".

**Phase 30 is done: the seat's view.** `lib/engine/vista.ts` — a
`VistaDeAsiento` holds exactly one hand (its own seat's), everyone else as
counts, grupos and bajado status, the stock as a number, and no `rngState`
(whoever holds the stream can predict the stock). Bots decide from a view —
`decidir(vista)` — and `probarEnMesa` lets them try mesa moves against the
real `apply` run over an imagined ronda whose invented parts are never read.
The soak passed untouched: zero refused moves. This view is what the server
sends each player in Phase 34.

**Phase 31 is done: every ronda ends.** The owner chose tablas — two
rebarajadas per ronda, and a stock draw that cannot be served closes the
ronda with nobody winning; everyone scores their hand. The soak now
finishes 1,000/1,000 (12 of the 13 old stalls died to the rule; the 13th
was a bot loop — bajado bots taking "useful" discards with no contract
left to build — and El Codicioso now draws blind once bajado unless the
card ligadoes immediately). The owner also asked for two things recorded
in Phase 37: a deliberate **Abandonar** option, and — already shipped —
the Volver al inicio link on the setup screen.

**Phase 32 is done: identity and persistence.** Every browser is dealt a
secreto and an alias from `public/candidatos/alias.txt` on first visit
(`components/identidad.tsx`), editable in place, greeting seat 0 at the
solo table. Partidas rest in SQLite through Prisma 7 + libSQL
(`lib/server/`), seats are claimed by secreto, and the wrong secreto gets
null, never a hand. **Production needs a Turso database and its env vars
(`DATABASE_URL`, `DATABASE_AUTH_TOKEN`) before the lobby deploys.**

**Phase 33 is done: one door.** The home page is the way in — create a
partida (you host; a short code is dealt; three bots sit down) or join by
code. `/partida/[codigo]` is the lobby and then the table; three route
handlers under `/api/partidas` serve it, and `lib/lobby.ts` holds the wire
types both sides share. The old `/jugar` setup screen was absorbed into the
host's lobby. A bots-only table plays locally from the server's deal, per
the two-homes rule, and reloading the URL already resumes it.

**Phase 34 is done: the partida lives on the server.** `lib/server/juego.ts`
referees with the same `apply()`; `/api/partidas/[codigo]/mesa` reads and
plays. The table now draws from a view rather than a `RondaState`, so
opponents' cards never reach the component. One controller (`useMesa`) is
the whole game on screen, with two transports — local (`usePartida`, which
also keeps the partida in localStorage under its código) and remote
(`useMesaRemota`). Your own move lands before the server answers via
`aplicarEnVista`; only a stock draw waits, because that card is genuinely
unknowable. `/jugar` is retired: the door is the only way in.

**Phase 35 is done — and with it Milestone 3.** Three people and a bot
finish a partida from one code, with every read by every player checked
for cards that are not theirs. The phase found one real leak: the lobby
endpoint, read by everybody, was returning the whole `estado` once dealt.
It now carries the seed and a `repartida` flag; the full state has a
server-only reader.

**Phase 36 is done: the player's clock.** Every human turn runs on the
host's timer (45 s by default), enforced lazily by the same loop that
advances bots — an opponent's poll is what makes a timeout land. An
expired turn draws, throws one card at random (from the ronda's own
stream, so replays repeat it) and passes; the relato says whose time ran
out. The ring — and your own «Tu mano» badge, still until now — drains
from the server's timestamp, so every device shows the same time left.

**Phase 37 is done: absences, and leaving on purpose.** «Salir» used to be
a link to the home page — the server never heard it — so quitting and
losing signal were the same event. Now they are different, and what tells
them apart is only what you pressed: a closed page keeps your chair and
the door offers it back (`/api/asiento`), while Salir frees it for good
after one confirmation. A vacated seat is skipped, never played: no cards,
no turns, no waiting, score frozen, **and no bot inheriting it** — the
owner cut that deliberately.

**Phase 38 is done, and it is a decision rather than a diff.** Two people
played a partida from one code on separate phones and the ritmo held, so
**polling with TanStack Query stays** and no push transport was built. The
options it inherited — first-party WebSockets on Fluid Compute, then Pusher —
stay written down in the roadmap; the transport lives behind one interface
precisely so that waiting costs nothing.

**Found at that same real table, and fixed off the roadmap:** the shared
table was drawn from seat 0 rather than from your own seat. `TU_ASIENTO = 0`
was true while the only human was whoever opened the page, and every "is this
me?" question still asked it — whose alias, whose turn, who won, whose points,
which moves read in second person. Only the hand was right, because the hand
comes from the view. The seat now comes from the controller (`vista.asiento`).
Worth keeping: every browser check had been run as the host, who really is
seat 0, so the bug was invisible from where the checking was done. **A promise
about several people has to be checked from more than one of their seats.**

**Phase 39 is under way — Milestone 4, bots worth playing:** at least three
bots that differ observably, choosable in the lobby wherever the host seats
one. The Phase 30 view is what makes a discard-watching bot honest: what a
seat has seen is an input, not a licence to peek.

**Its groundwork is done: El Codicioso's floor was raised first.** Playing
against it turned up two blind spots that were not character but competence,
and a personality has to be a difference of *strategy*, never of competence —
so they were fixed in the baseline before any second bot exists:

1. **The mesa has two doors.** `moverComodin` — taking the slot a comodín is
   standing in, paid for with the exact card it stands for — was a legal
   engine move no bot had ever played, because every trial the bot ran built
   an `agregar`. Zero uses across the soak before, 1,760 after.
2. **A card is worth what its context makes it worth.** The discard scored by
   progress toward the contrato even when the contrato was already on the
   mesa. Once bajado the measure is now reach on the mesa. Phase 31 patched
   this at the draw and left the discard alone.

Same thousand seeds: still 1,000/1,000 finished, average partida 11 turns
shorter. `lib/bots/codicioso.ts` — `puertasDelGrupo`, `valorDeConservar`,
`alcanceEnMesa`. The next step is the shared evaluation module the roadmap
asks for, and then the personalities as data over it.

**The elenco exists and is measured.** `lib/bots/` is now a family: `bot.ts`
(what a bot is), `evaluar.ts` (the shared vocabulary), `perfil.ts` (the turn,
and the three judgements that are character), `catalogo.ts` (the list the
lobby will read), and one file per personality. Over 1,200 four-seat partidas
with seats rotated and none unfinished:

| | victorias | puntos | turno de bajada |
| --- | --- | --- | --- |
| El Codicioso | 460 | 506 | 26.2 |
| El Paciente | 303 | 565 | **33.4** |
| El Memorioso | 443 | 511 | 26.6 |

El Paciente is a different bot and a worse one, which is the deal it makes.
**El Memorioso plays differently and finishes level** — 764 to 739 head to
head is a coin flip. Counting what is dead changes which card it throws and
nothing about who wins; recorded as measured.

**And the lobby seats them.** `Asiento.bot` stores a bot's id; each bot seat
shows a picker with the three names and their one-line descriptions — readable
by everyone at the table, changeable only by the host. The choice reaches both
homes, the server's loop and the browser's, through `movesDelTurno(estado,
botsPorAsiento)`. `botPorId` never returns null, so a stored id that no longer
exists plays as El Codicioso instead of freezing a seat.

**This needs a column online before it deploys.** `ALTER TABLE Asiento ADD
COLUMN bot TEXT` on Turso — additive and nullable, so the running code is
unaffected by it, but the new code cannot read a column that is not there.

**A defect found while measuring, older than this phase, and left open on
purpose: a table of two can stall.** Four bots never fail to finish a ronda in
600 partidas; three fail once; **two fail 62 times**, and raising the turn cap
from 300 to 1,000 rescues none of them. It is El Codicioso alone, so it
predates the personalities. The cause is the descarte loop: tablas fires when
the stock cannot be served, and two bots trading the face-up card never touch
the stock.

**The owner read it as theoretical and is not worried**, and the reasoning
holds: the loop needs *both* players to keep taking the face-up card, and a
table of two always has a person at it, since a table is created by its host.
The fix, if it is ever wanted, is a rule rather than a bot patch, and is
written up in `roadmap.md` beside the measurement.

**And a road deliberately not taken yet.** Everything Phase 39's bots know is
derivable from `VistaDeAsiento`, so `decidir(vista)` keeps its shape and a bot
behaves the same in both homes. The stronger idea — a running model of what
each opponent holds, fed by the `Relato` log so that "who took what" is an
input rather than a guess — is written up in `roadmap.md` under **"Deferred:
the components of a stronger bot"**, together with the rest of what was named
and postponed. It is postponed, not rejected.

## Open questions, deliberately unanswered

Four questions that used to sit here are settled, and where: the escalera
contracts (Phase 48), guest identity — a per-seat secret in the browser
(Phase 32), the real-time transport — polling kept, measured (Phase 38),
and the ronda nobody can win — tablas (Phase 31). What remains:

- **A table of two bots can stall.** Measured in Phase 39: two El
  Codiciosos trading the face-up card never touch the stock, so tablas never
  fires — 62 stalls in 600 partidas; three bots stall once, four never. The
  owner read it as theoretical: a table is created by a person, so a table
  of two always has one. If it is ever wanted, the fix is a rule, not a bot
  patch — written up in `roadmap.md` beside the measurement.
- **How two games share one engine.** `lib/engine/` is Carioca's today.
  What a second game takes from it (cards, the rank ring, the seeded stream,
  the deck) and what stays Carioca's is the first thing el Mentiroso has to
  decide. Settle it in writing before moving files.

## How this project is run

- **Spec-driven.** Rules are settled in `specs/` before they are coded. When a
  rule turns out to be missing, it gets written down first — that is how the
  discard-what-you-just-took rule got resolved.
- **Small phases, each ending in something demonstrable.** Nothing is built two
  phases ahead of when it is needed.
- **Ask one question at a time.** The owner's stated preference: no walls of
  text, no batches of questions.
- **Commit and push at the end of every phase**, and mark the phase ✅ in the
  roadmap with a one-line note on what was learned.
