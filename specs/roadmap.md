# Roadmap

Phases are deliberately small: each one is a session or two of work and ends in
something that can be demonstrated. A phase is done when its **Done when** line
is true — not when the code exists.

Phases are ordered by dependency, not by appeal. The engine comes before any
pixel because bots and online play are both built on top of it.

---

## Milestone 1 — The engine is right

### Phase 0 — Write down the rules ✅
Settle every open question and record the result in `specs/carioca-rules.md`:
vocabulary, contract catalog, deck, deal and turn, comodines, mesa interaction,
scoring, win condition.
**Done when:** the rules document is complete enough that someone else could
implement the game from it without asking a question.

**Done.** Contracts 1–8 are fully specified. The escalera contracts (9+) are
deferred by decision, not by omission.

### Phase 1 — Project skeleton ✅
Scaffold Next.js 16 + TypeScript + Tailwind v4 + shadcn + Vitest. One page that
says the game's name. Deploy it to Vercel.
**Done when:** the deployed URL opens on a phone, and `npm test` runs green with
one trivial test.

**Done.** Live at **https://mazo-six.vercel.app**. Build and tests green.

### Phase 2 — Cards and the mazo ✅
Card representation with per-instance ids (there are two of every card), the
cyclic rank ring, deck construction with the comodines toggle, a seeded random
stream, and dealing.
**Done when:** the same seed always produces the same deal, proven by a test, and
consecutiveness works across the K–A–2 wrap.

**Done.** `lib/engine/{cards,random,deck}.ts`, 67 tests. A `purity.test.ts`
enforces the import rule so the engine cannot quietly grow a dependency on the
app.

### Phase 3 — Grupos ✅
Validate a trío and an escala, with comodines bound to the card they stand for.
Phase-dependent: one comodín at lay-down, unlimited in trios afterwards, never
two consecutive in an escala.
**Done when:** a table-driven test covers every valid and invalid example in
`carioca-rules.md`.

**Done.** `lib/engine/grupos.ts`, 94 tests. A comodín's binding is *positional*:
an escala knows the rank it starts on, so slot `i` stands for
`rankAfter(start, i)` and nothing can drift out of sync.

### Phase 4 — Banco de pruebas ✅
A `/pruebas` page that makes the finished engine visible. Deal a ronda from a
seed the visitor types and render every hand, the stock and the descarte; retype
the seed and get the identical deal. A second section runs the grupo validator
over the examples from `carioca-rules.md` and shows what it accepts, what it
rejects, and why.

Not playable — no turns, no interaction. Its job is to prove the engine works
without reading a test file, and to settle early what a card looks like on a
phone.
**Done when:** someone with no access to the terminal can confirm the deal is
deterministic and see the comodín rules being enforced.

**Done.** Live at **https://mazo-six.vercel.app/pruebas**.

### Phase 5 — One ronda, start to finish ✅
Turn order, draw from stock or descarte, lay down a contrato, discard, detect
going out, and reshuffle the descarte when the stock empties. Illegal moves are
rejected by the engine, not by the caller.
**Done when:** a test plays a scripted ronda to completion and the final state is
correct.

**Done.** `lib/engine/ronda.ts`. Every move goes through `apply`, which returns
a new state or refuses with a code — the engine is the referee, and state is
never mutated. The random stream rides along as one number so a ronda can be
stored and reloaded and still reshuffle deterministically.

### Phase 6 — The mesa ✅
Adding cards to grupos and repositioning comodines within a grupo, under the
rules that gate them: the mesa is untouchable before bajarse, own grupos are
open on the lay-down turn, opponents' only from the next turn. (That last part
was wrong, and was corrected after Phase 15: the mesa is shut on the lay-down
turn for everyone, own grupos included. See `carioca-rules.md`.)
**Done when:** a test reproduces the worked example — `2♦ comodín(3♦) 4♦ 5♦`
becoming `2♦ 3♦ 4♦ 5♦ comodín(6♦) 7♦` — and rejects every gated case.

**Done.** `lib/engine/mesa.ts`, 153 tests overall. Reshaping a grupo lives apart
from deciding who may reshape it, so the worked example can be tested without a
ronda around it.

### Phase 7 — Full partida and scoring ✅
The configured contract list played in order, per-ronda scoring, the optional
ronda-winner bonus, cumulative totals, and a possibly-shared win.
**Done when:** a test plays a complete partida from a seed and produces a final
scoreboard. **This is Milestone 1.**

**Done.** `lib/engine/{puntaje,partida}.ts`, 188 tests. `aplicarEnPartida` closes
a ronda and deals the next contract by itself, so callers never see the seam.
The winner of a ronda opens the next one; the first opener is chosen or drawn.

**Milestone 1 is complete: the engine is right.**

---

## Milestone 2 — Playable solo

### Phase 8 — Escenarios: dealing the cards you dictate ✅
Build a ronda from named cards instead of a shuffle: these hands for these
seats, these cards coming off the stock in this order, the rest filled from the
seed. Card notation accepts `7♠` and `7s` alike, `**` for a comodín.

This is what makes bots comparable. Put two bots in front of the identical hand
and the identical draw order and the only variable left is the decision each
one makes — otherwise the better cards win and it looks like the better bot.
**Done when:** a test dictates a hand and a draw order, plays it, and gets
exactly the cards it asked for; and asking for a card that does not exist, or a
third copy of one that only has two, is refused.

**Done.** `lib/engine/{notacion,escenario}.ts`, 230 tests. Named cards leave the
deck before the filler is shuffled, so the filler can never duplicate one.

### Phase 9 — A bot that can finish a game ✅
One greedy bot: keep what helps the current contract, discard what does not. It
does not need to play well, only legally and to the end.

The real work is the **grouping search**: because the engine validates rather
than groups, the bot has to find the partitions of its own hand that satisfy the
contrato. That search is reused by every later bot and by the UI when it offers
a hint.
**Done when:** four bots play 1,000 seeded partidas with no crash and no refused
move, under a turn cap that fails loudly instead of hanging — a stalled ronda is
data about the game, since Carioca has no stalemate rule.

**Done.** `lib/bots/`, 265 tests. Zero refused moves across 1,000 partidas: the
bot and the engine never disagree about what is legal. **987 finish; 13 stall**
(1.3%) because nobody completes the contrato and Carioca has no rule for that —
see the open question in `carioca-rules.md`.

The measurable lesson was in the discard heuristic. Counting "cards of the same
suit within three ranks" as useful made `4♦` and `7♦` protect each other forever
without ever forming an escala, and **no** partida with an escala contract ever
finished. Scoring by the length of the actual consecutive run fixed it.

### Phase 10 — The table ✅
Mobile-first UI: your hand, the stock and discard piles, melds on the table,
whose turn it is. Read-only at first — it renders a game state, it does not
mutate one.
**Done when:** a finished game state from Phase 7 renders correctly on a phone
screen.

**Done.** `components/mesa.tsx` and `/mesa`, which steps through a whole bot
partida move by move. Comodines on the mesa render the rango they stand for, so
the positional binding is visible on screen and not just in the code.

### Phase 11 — Play it ✅
Wire interaction: draw, select cards, lay down, discard. Local game against the
Phase 9 bots.
**Done when:** a person plays a full game against bots on the deployed site.
**This is Milestone 2.**

**Done.** `/jugar`, 294 tests. Interaction is optional props on the Phase 10
components, so the same code renders a game you watch and a game you play.

One deliberate deviation: **no Zustand.** One page with one state object does
not need a store. The controller is `app/jugar/usePartida.ts`; reach for a store
when a second screen needs the same state.

Comodín repositioning was deferred at first and then wired in after a real game
turned it up: with `5♥ ** 7♥ 8♥` on the mesa and the `6♥` in hand, tapping the
grupo was refused. Tapping now tries every sensible reading in order — extend
the tail, extend the head, then free the comodín — and lets the engine settle
which is legal, so the player never has to name the move.

The player still groups: you select the cards and `armarGrupo` only works out
whether they read as a trío or an escala, and where a comodín has to sit. It
never picks the cards for you.

---

## Comfort — asked for mid-build, and worth doing before more machinery

### Phase 12 — Dark mode ✅
Light, dark, or follow the phone. Chosen by the person, not by the clock.
**Done when:** the whole site can be held dark, and the choice survives moving
between pages without a white flash on load.

**Done.** `components/tema.tsx`. The class lands on `<html>` before the page
paints, which is the only part of this that is not trivial.

### Phase 13 — Arranging your hand ✅
Thirteen cards in dealt order are hard to read and impossible to think with.
Sort them **by pinta** — each suit low to high, so an escala lines up — or **by
número** — the whole hand low to high with the ace highest, which puts cards of
the same rango side by side. Move the **selected** cards, however many and
however scattered: they gather into one block beside the leftmost one and slide
together from there.
**Done when:** an arrangement survives drawing, discarding and a new ronda, a
newly drawn card arrives somewhere you will notice it, and moving a scattered
selection gathers it rather than shuffling it.

**Done.** `lib/mano.ts` and the controls above the hand. Ordering is a comfort,
never a rule: the engine neither knows nor cares what order a hand is held in,
so none of this can affect what is legal.

The hand itself was rebuilt too — one row that scrolls sideways with the cards
overlapping, instead of a wrapping grid. A grid loses left-to-right order, which
is precisely what arranging a hand is for.

Note the ace appears in two places on purpose. Sorting by número treats it as the
highest card, because that is how a person reads a hand. The engine's ring still
has it at position zero, because an escala can wrap through it. Neither is wrong;
they answer different questions.

### Phase 14 — Setting up a partida, and seeing the score ✅
Four things a person notices in the first minute and cannot work around:
choosing how many bots to play against, choosing which rondas to play, seeing
where the partida stands without waiting for it to end, and getting a different
deal each time.
**Done when:** two partidas in a row deal differently, a typed seed repeats a
deal exactly, the table size and the contract list are chosen before dealing,
and the scoreboard can be opened mid-partida.

**Done.** `app/jugar/inicio.tsx` and `components/marcador.tsx`.

The seed bug is the interesting one. Every first partida was identical because
the seed was fixed — a workaround from Phase 11, when the partida was created
*while the page rendered*. Dealing at random during render means the prerendered
HTML and the browser disagree about the cards, so the seed had to be a constant.

Splitting setup from play fixes the cause rather than the symptom: the partida is
created when the button is pressed, which is long after the page has hydrated,
so the seed can be as random as it should have been. The game is keyed by its
settings, so starting another one mounts a fresh game instead of unwinding the
old one by hand.

Seeds are shown during play and after it, and can be typed back in — a partida
worth replaying, or a bug worth reporting, is now one short word.

The contract list was specified in Phase 0 — the full catalogue, one row each,
individually switchable, 1–7 on by default — and had simply never been built.
The setup screen is where it belongs, and the engine already took the list as
configuration, so it needed no engine change at all.

### Phase 15 — Reading your own hand ✅
Two things that make a hand thinkable rather than merely visible: knowing what it
would cost you right now, and being able to pin cards so that tidying up does
not undo the thinking you already did.

A **bloque** is a run of cards you pin together. Sorting only ever rearranges
what is loose, so a trío you pinned stays a trío on screen however many times
you press *Por pintas*. It commits to nothing and is not a grupo — it does not
even have to be legal. Pinned cards are played exactly like any other, and a
bloque quietly loses cards as they leave your hand, disappearing when the last
one goes.
**Done when:** the hand shows its point total at all times, and a pinned trío
survives sorting the rest of the hand by suit.

**Done.** `lib/mano.ts` and the hand row. Two separate ideas share the screen
and must not be confused: a **propuesta** is a grupo you are about to lay down
this turn, while a **bloque** is just how you like to hold your cards.

---

## How it ships, and how it looks — before more machinery

Two things that are cheap now and expensive later. The first changes where work
lands before it reaches anyone; the second is the only part of the project a
person actually sees.

### Phase 16 — Dev before prod ✅
Every commit so far has gone straight to production, which was fine while the
only player was the person writing it. It stops being fine the moment a partida
is worth showing to someone. Work moves to a **`dev` branch with its own
permanent URL**, and production changes only by a deliberate merge.

What has to be true when this is done is mostly settings and habit, not code:

- `dev` exists, is the branch that gets pushed to, and every push to it builds
  on Vercel by itself. Vercel already does this for any branch that is not the
  production branch — the branch URL is
  `<project>-git-<branch>-<scope>.vercel.app` and always shows the latest commit
  on that branch, so it can be bookmarked on a phone.
- The dev URL opens without a Vercel login, or we know why not. On the Hobby
  plan, Deployment Protection defaults to protecting exactly the preview URLs
  and leaving production public — which is the wrong way round for showing a
  friend a link. It is one setting in the project.
- `main` stays the production branch. Promoting is merging `dev` into `main`,
  and nothing else deploys production.
- The flow is written down in the README, in two lines, because a workflow that
  has to be remembered is a workflow that gets skipped at 1 a.m.

Custom environments (a real `staging` target with its own env vars) are a Pro
feature and are not needed: a branch and its URL are the whole idea.

**Done when:** a push to `dev` is playable on a URL that is not
mazo-six.vercel.app, production is untouched by it, and merging `dev` into
`main` puts exactly what was tested into production.

**Done.** Dev is **https://mazo-git-dev-cepm23.vercel.app**, production stays
**https://mazo-six.vercel.app**, and the flow is the two lines in the README.
No code and no `vercel.json` — the whole phase was a branch, a settings change
and writing it down.

Two things learned that are not obvious:

- **Vercel does not build a commit it has already built.** Creating `dev` off
  `main` produced no deployment at all, because the branch pointed at a SHA
  production had already deployed. The first real commit on `dev` built
  immediately. Nothing was broken; it just looks broken for a minute.
- **The protection setting is backwards from what you want.** The project was on
  `ssoProtection: all_except_custom_domains` — Vercel's Standard Protection —
  which locks preview URLs behind a Vercel login and leaves the production alias
  public, since the production domain counts as the custom one. That is the
  wrong way round for a dev URL whose purpose is to be opened on a phone or sent
  to a friend, so it is now off. The repo is public and the game holds nobody's
  data; there is nothing on a preview that is not already on GitHub.

### Phase 17 — The table ✅
The game is playable and looks like a form. Everything is stacked in one
column — opponents as lines of text, grupos as another list, the piles as two
buttons, the hand at the bottom — and nothing about it says *cards on a table*.
Whose turn it is, who is about to go out, and what is even in play all have to
be read rather than seen.

This phase is about the shape of the thing:

- **A table, round or oval**, with the seats placed around it and each player's
  name at their position. Positions are computed from the number of players —
  the table takes 2 to 6 — not hardcoded per layout.
- **The turn is drawn on the player, not somewhere else** — a ring around the
  seat in play, the way Plato does it. And it is obvious at a glance how many
  cards each opponent is holding.
- **The actions live in the bottom-right corner**, under the thumb, and stay in
  the same place from turn to turn.
- **Grupos live in the middle, not next to their owner.** Once laid down they
  are communal, and the engine already knows whose is whose — `seat` and
  `grupoIndex` still identify a grupo in a move. Where it *sits on screen* is a
  free choice, and the middle of the table is the honest one.
- **Your hand keeps the bottom of the screen**, with everything Phase 13 and 15
  built: order, pinned bloques, points.
- Landscape phone first, light and dark, and no canvas or WebGL — this stays
  HTML the browser can lay out and a screen reader can read.

#### What was looked at, and what is worth taking

**cardgames.io/hearts, on a phone in portrait** — the plainest of the three,
and proof of how little it takes. Four seats: you at the bottom, one
opponent at the top, one on each side edge. There is **no drawn table at all** —
the felt is a flat green background and the *arrangement* is what reads as a
table. Each seat is a small avatar with a name under it. Opponents' hands are
fanned card backs at their seat, so how many cards someone is holding is
something you see rather than a number you read. Your hand is one overlapping
row across the full width, sitting on a light tray that separates it from the
felt. The instruction for the turn is a yellow strip **directly above the
hand** — where the eye already is. The running score is a tiny permanent table
in the corner, never a screen of its own.

**PokerNow** — the drawn-oval version: a green ellipse floating on a dark
ground, each seat a small plate on the ellipse's edge with name and chip count,
the common cards and pot in the middle, your own cards at the near edge. It is
the look people picture when they say "poker table", and it is a desktop
layout: on a phone the ellipse eats the room the cards need.

**Plato's poker table** — the one the owner actually plays, and the richest of
the three. It is **landscape**, with an oval table drawn in perspective sitting
inside an illustrated room. Every seat is a round avatar with the name under it,
a chips pill under that, and the player's two cards as small backs beside the
avatar. The player in turn wears a **ring around their avatar** that doubles as
the countdown — the turn is not a colour change somewhere else on the screen,
it is drawn on the person. Empty seats keep a grey silhouette, so the table does
not change shape with the number of players. Your own cards are larger, at the
bottom centre, and the three actions are big buttons in the **bottom-right
corner, under the thumb**. A small badge above your cards names what you are
holding — "Pareja J" — a derived hint about your own hand, which is exactly what
our points readout already is.

What Plato teaches that the other two do not: the actions belong in the thumb's
corner, the turn belongs on the avatar, and the *room* does the decorating so
the felt itself can stay plain and legible.

Taken together: **seats on the edges and hand at the bottom, felt as background,
no drawn oval.** Avatars, wood grain and felt texture are decoration and can
wait; what does the work is position, a lit seat for the turn, and seeing card
counts as cards.

The one thing none of the references solves for us: poker's middle holds five
cards and ours holds **the whole mesa** — up to four grupos per player, six
players. That communal area is the hard part of this phase, not the seating.

**Settled: the game is played in landscape.** Everything built so far is
portrait, which is how a phone is held by default — but a hand is thirteen
cards wide and the mesa is a row of grupos, so the content is landscape-shaped,
and Plato has already trained the owner to turn the phone sideways for a card
game. The cost is real and has to be paid explicitly: someone arriving in
portrait must be *told* to rotate, kindly and once, rather than being shown a
squashed table.

The pages around the game — setup, the scoreboard, the end of a ronda — stay
readable in portrait. It is the table that wants the width.

Also worth a look if they come back up: playcarioca.cl, cariocaonline.com and
ludocca.com are existing online cariocas. All three were down or behind a login
when checked on 2026-08-17.

**Done when:** someone who has not seen the project recognises a card table in
the first second, follows whose turn it is without being told, and the same
screen works for two players and for six on a phone held sideways.

**Done.** `components/mesa.tsx` rebuilt, and seating extracted to
`lib/asientos.ts` — where a seat goes is geometry, so it is a pure function
with its own tests rather than percentages buried in JSX. The component only
places what that module decides.

Three things came out differently than written above:

- **The oval is drawn after all.** The note taken from cardgames.io said the
  arrangement alone reads as a table and no oval is needed — true in portrait,
  where an ellipse eats the room. Lying down there is room, and Plato was
  right: a felt oval on a dark ground reads as a table instantly, and the dark
  surround is what makes the felt look lit rather than merely green.
- **The game takes the whole viewport**, over the site's own header. A phone
  lying down is 390 pixels tall; `100dvh` underneath a 42-pixel header put the
  hand off the bottom of the screen. The cost is that the theme switcher is
  covered during a game, which is a fair trade for a hand you can see.
- **The middle scrolls sideways**, and that is the weakest part of this phase.
  It was flagged in advance as the hard part — poker's middle holds five cards
  and ours holds the whole mesa — and a horizontally scrolling row is the
  honest minimum, not a solution. Six players deep into a partida, the grupos
  run off the right edge and have to be scrolled to. Worth revisiting in Phase
  20.

Left deliberately undone: animations, real avatars, and any decoration of the
room beyond a dark ground. Those are Phase 45, and none of them is what made
the old screen unreadable.

### Phase 18 — Room to play ✅
Measured on the owner's phone, Chrome on Android, held sideways: the CSS
viewport is about **615 × 287**. The browser's own URL bar takes a fifth of the
screen before the game gets any, and of what is left the hand band takes half —
because the arranging controls wrap into three rows and push everything down.
The table ends up in a strip barely two hundred pixels tall, where a seat's
"12 cartas" is printed on top of a grupo's "TRÍO DE 2".

Nothing here is a new feature. It is the difference between a layout that was
designed against a number and one that survives the phone it runs on.

- **Take the screen back.** A web app manifest with `display: standalone`, so
  the game can be added to the home screen and run without browser chrome at
  all, and the Fullscreen API offered when a partida starts. `100dvh` already
  copes with the URL bar collapsing on scroll; the rest of that space is only
  given to an app that asks for it.
- **Nothing fixed that could be fluid.** Card sizes, seat plates, type and gaps
  all derive from the height actually available rather than from `h-20` and
  `size-8`. One scale, computed from the container, and everything sized in
  terms of it. A table that is comfortable at 400 pixels tall and merely small
  at 250 beats one that is right at 390 and broken either side of it.
- **Lanes that cannot collide.** Seats own a band, the mesa owns another, the
  hand owns a third, and no band may borrow from its neighbour. Today the seats
  are placed by percentage and the grupos by flex, and neither knows the other
  exists — which is why they overlap the moment the screen gets short. The
  arranging controls stop wrapping too: at small sizes they become icons.

**Done when:** the phone from that screenshot shows the same partida with no
overlap, no dead band, no browser bar — and the hand is the biggest thing on
the screen, because it is the thing being read.

**Done.** Verified in a controlled browser at exactly 615 × 287 (and at 250,
and with six players): the lanes hold, nothing prints on anything, and the
hand band is the tallest thing on the screen at 133 of 287 pixels. The scale
is `.cancha` in `globals.css` — a size container, so every card, ficha and
label derives from `cqh` of the box the table actually landed in, which also
made the `/mesa` viewer fluid for free. The manifest is `app/manifest.ts`
(standalone, landscape for now), and fullscreen is a remembered checkbox on
the setup screen, because the Repartir press is the one user gesture the
Fullscreen API will accept.

Judgment calls made while building, beyond what was written above (Claude's
own, noted per the working agreement):

- **The arranging controls are icons always**, not only at small sizes. Two
  visual grammars for the same buttons is a cost with no payer: each icon
  still says its name on hold and to a screen reader.
- **The top-left corner collapsed to a single menu button.** The old strip —
  contract badge, Marcador, Salir — was itself a lane violation waiting for a
  fifth player. Contract, marcador, seed, fullscreen and salir now live behind
  one button that opens the existing overlay.
- **The seat's card count moved onto the name line** — "Jugador 2 · 12" — one
  line instead of two, because on a 287-pixel phone every line under a ficha
  costs a card's worth of height. The fan still shows the count as cards.
- **The seating arc flattened** (`ARCO` 32 → 14 in `lib/asientos.ts`). A seat
  is nearly as tall as the band it lives in, so a deep arc hung the edge
  seats out of their lane and under the piles — measured, not guessed: the
  first six-player screenshot printed the stock on "Jugador 2".

### Phase 19 — Standing up ✅
The table works held upright, and nobody is told to turn their phone.

Portrait is how a phone is picked up and how it is held one-handed on a sofa.
Phase 17 chose landscape because the content is wide, and that is still true
lying down — but "rotate before you may play" is a toll charged at the door,
and the owner said so the first time he played it on a real phone.

- **Same components, two arrangements.** Upright: seats across the top, the
  mesa in the middle scrolling, the hand along the bottom. The drawn oval gives
  way to the arrangement when there is no room for it — cardgames.io's lesson
  from Phase 17 was a portrait lesson, and this is where it was right.
- Thirteen cards do not fit across 390 pixels, so the hand scrolls sideways.
  That already works and is already how it behaves when a hand grows.
- The rotate-your-phone screen from Phase 17 is deleted, not improved.
- Rotating mid-partida rearranges the table and changes nothing else.

**Done when:** a whole ronda can be played without turning the phone, and
turning it in the middle of one loses neither the selection nor the pinned
bloques.

**Done.** Almost no new code: the lanes built in Phase 18 *are* the portrait
arrangement — seats across the top, mesa in the middle, hand along the
bottom — so this phase is a container query on `.cancha`, not a second
layout. Below 1:1 aspect the oval hides and the grupos wrap into rows
(portrait's spare dimension is height, so the mesa trades its sideways
scroll for wrapping — which incidentally previews the fix Phase 45 wants
for the six-player overflow). The rotate-your-phone screen is deleted, the
manifest orientation loosened to `any`, and rotation mid-turn was verified
to preserve selection and bloques — nothing unmounts, so nothing is lost.

One lesson worth keeping: the portrait overrides only took effect once the
mesa lane's styles moved fully into the stylesheet — a Tailwind utility on
the element outranks a components-layer rule, so a lane styled half in each
place cannot be re-arranged by a media or container query. (Claude's call:
`.carril-mesa` and `.grupos-en-mesa` are now styled in `globals.css` alone.)

### Phase 20 — The right way round, and a table worth looking at ✅
Two corrections to what Phase 17 built.

**It turns the wrong way.** Carioca goes anticlockwise: play passes to the
player on your **right**. The seating puts the next player on your left. Nothing
in the engine changes — `turno` still advances by one and the engine has no
opinion about geometry — only `lib/asientos.ts` decides where that seat is
drawn. The direction was never written down anywhere, which is exactly why it
could be wrong without anybody noticing, so it goes into `carioca-rules.md`
first and the seating follows.

**And it is ugly.** Green felt is the default nobody chose. Black, with a thin
red line following the rim: elegant and a little gothic rather than a casino
floor. Three things constrain it — the card faces stay the most legible thing
on the screen; the accent that means *this seat is playing* is one colour used
in exactly two places, the ring on the ficha and the badge on your hand, and it
has to still read against the new ground; and both themes keep working.

**Done when:** the player who goes after you is sitting on your right, and the
table looks like something somebody chose.

**Done.** The direction went into `carioca-rules.md` first ("The deal and the
turn"), then `lib/asientos.ts` mirrored its x axis — one line — and the test
now asserts turn order runs right to left. The table is black on black: the
room `stone-950`, the felt `stone-900`, a one-pixel `red-800` line following
the rim, and dark red card backs. The turn accent stayed **amber**, not red
(Claude's call): the rim line is already red, and an accent that matches the
decoration stops meaning anything. Amber appears in exactly two places — the
ficha of the seat in play and the badge on your hand — and the draw-me rings
on the piles went neutral to keep it that way.

Dimmed later, on the owner's word — twice, because the first pass was too
timid: **nothing in dark mode is pure white any more.** This game is played on a phone at night, often with the lights
off, and a white slab on a near-black ground is a lamp pointed at the
reader. The brightest tone is now a soft off-white and the filled slabs —
a chosen option, Repartir, a ticked box — are dimmer still; the dark
deck's pips and the light deck's face came down with them, and the amber
turn accent too, since once the whites dropped it became the brightest
thing on the screen. Contrast stayed far above what legibility needs; what
it stopped being is painful. All of it lives in the tokens, which is why
it was one edit rather than thirty.

The second pass separated two things that had been one colour: **text and
filled slabs**. Everything that reads as a pressed option — Repartir, a
chosen number of seconds, a ticked box — was `bg-foreground`, so it wore
exactly the tone the text did. A block of colour throws far more light
than a letter of it, which is why the buttons still glared after the text
had stopped. They now take `--primary`, sitting well below the text
(0.62 against 0.79), and carry dark ink of their own.

One change beyond the letter of the phase (Claude's call, in service of "the
card faces stay the most legible thing on the screen"): **card faces no
longer follow the theme.** In dark mode they were dark grey on a black felt;
now a card is white with black or red pips in either theme, the way a card
under a table lamp would be. The comodín kept its violet, always on white.

### Phase 21 — The clock ✅
A turn takes time, and the time is something you can watch.

- **Bots think for a set number of seconds**, chosen on the setup screen, **two
  by default.** It is the **whole turn** that is timed, not each move: the bot
  draws, unloads and discards inside its two seconds. Timing each move instead
  would make a turn with a bajada take six seconds, and waiting is not the same
  as watching.
- **The ficha drains.** The ring around the seat in play empties as the time
  runs out, so the countdown is drawn on the player — the same place the turn
  already is.
- **No clock for you, yet.** Nothing hurries a human move. This phase is about
  being able to follow the bots, not about pressure. What it leaves behind is
  the mechanism a real timer would need later, when the other seats are people
  who can walk away from their phone.

**Done when:** a bot's turn takes as long as the setup screen says it does, and
how much of it is left can be seen without reading a number.

**Done.** Timing the whole turn required knowing the whole turn before its
first move lands, and the engine's purity made that free: `movesDelTurno`
(`lib/bots/turno.ts`) simulates the bot's turn to completion, and the real
applications then walk the exact same states on a schedule —
`tiemposDeMoves` spreads them so the **last** move lands when the time runs
out, which is what makes the turn take exactly what the setup screen says
(measured: two 3-second bots, 6.1 seconds). The scheduler effect is keyed by
the *turn*, not the state, so the moves it applies cannot reschedule it.

The ring is CSS, not ticks: an SVG arc keyed to the turn, one
`stroke-dashoffset` animation whose duration is the configured seconds —
restarting is remounting, and no JavaScript runs per frame. Options offered:
1 / 2 / 3 / 5 seconds, two by default. Your own badge does not drain;
nothing hurries a human yet, as specified.

### Phase 22 — What just happened ✅
The game changes state in silence and expects you to have been looking. Two
ways of showing a move that has already been made:

- **The card travels.** Taking from the mazo or from the descarte animates the
  card moving to the hand that took it, slowly enough to follow.
- **A line under the piles** says what was done, in words: *Jugador 5 robó del
  mazo*, *Jugador 5 tomó J♥ del descarte*.

One rule shapes the line: **it may only say what everybody can see.** A card
taken off the descarte was face up, so it is named. A card off the mazo is
secret, and the line says only that somebody drew — never which card. That is
the same discipline Phase 30 makes structural, and writing the log against it
first is a rehearsal: a public log is a view of the ronda with one seat's
privileges, which is precisely what a bot is about to be handed.

**Done when:** you can look away, look back, and know what happened from the
line — and nothing in it could ever tell you a card you are not entitled to
know.

**Done.** The discipline is structural, as intended: `lib/relato.ts` turns a
move plus the state it was played into a `Relato`, and the `mazo` variant
*cannot carry a card* — the type has no field for one. Tests assert the line
for a stock draw contains no suit symbol, and that descarte draws and
discards name exactly the card everyone saw. The log narrates more than the
two required lines — bajadas, cards added to grupos, freed comodines — all
public by the same rule. The line lives in an info strip along the felt's
bottom edge, sharing it with the contract name; the pile counts moved onto
the piles as chips to pay for the strip's height.

The travelling card is presentation only: by the time it renders, the engine
has already moved the card, and the animation measures the live layout
(`data-pila` → `data-destino`) so it survives portrait, landscape and any
future rearrangement. A descarte card travels face up; a stock draw travels
face down — the animation obeys the same rule as the line. One addition
beyond the letter of the phase (Claude's call): your own moves read in
second person — "Tomaste J♥ del descarte" — because "Tú tomó" is nobody's
Spanish.

---

## Asked for after playing on dev — prioritized ahead of the machinery

The owner played the Phase 18–22 build and came back with a list: one rule the
engine gets wrong, and four ways the table makes you work for what it already
knows. A real game finding a real bug outranks new machinery, so these go
first and everything after them moves down two.

### Phase 23 — The comodín that slides ✅
Found at the table: the mesa held `Q♠ K♠ A♠ comodín(2♠)` and the player held
the `10♠`. Playing it must work — `Q K A comodín(2)` and `comodín(J) Q K A`
are the *same escala* read from either end, so the comodín slides across at
no cost and the 10 lands to make `10♠ comodín(J♠) Q♠ K♠ A♠`. The engine
refused it, which is a bug in the rules as played.

The rule goes into `carioca-rules.md` first (the Phase 20 lesson: what is not
written down can be wrong without anyone noticing), then into the engine:
extending an escala tries the plain reading, and when that fails, the reading
with the far extreme's comodín slid over. The slide only ever moves the
outermost card, never crosses another, and the result still validates — a
comodín cannot slide into adjacency with another comodín.

**Done when:** the exact hand from the bug report plays: tapping the grupo
with the 10 selected puts it down and rebinds the comodín, and the refusal
cases (two extreme comodines, a card that fits neither reading) still refuse.

**Done.** `extendEscala` in `lib/engine/mesa.ts` now tries both readings; the
UI needed no change, because tapping a grupo already tries head and tail and
lets the engine pick. The bug's exact position is a test, with its mirror
and both refusal cases.

### Phase 24 — Watching the table work ✅
Four quality-of-life asks from the same session, all about seeing what the
game already knows:

- **The discard travels too.** Phase 22 animated taking a card; botar was
  still a teleport. Same mechanism, opposite direction, always face up —
  a discard is public by definition.
- **The descarte can be browsed.** Tap the count and see every card in it,
  top first. (The control moved off the pile in Phase 36's follow-ups: a
  sixteen-pixel chip on the corner of the draw button turned a peek into a
  card you could not put back. It lives in the info strip now.) Only the top card is *playable* — this changes no
  rule, it only spares the memory. Switchable on the setup screen, on by
  default, for tables that want remembering to be part of the game.
- **The log can be reread.** Tap the line under the piles and the whole
  ronda's story opens, newest first, every line under Phase 22's rule: only
  what everybody saw. Same setup switch treatment, on by default.
- **Sorting can be left pressed.** A sort button now latches: while it is
  down, the card you draw files itself into place. Releasing it freezes the
  hand exactly as it lies — nothing moves — and newly drawn cards go back to
  arriving at the end, where they are easy to notice.

**Done when:** a discard visibly flies to the pile; the descarte and the
historial open from the table and both switches on the setup screen actually
remove them; and with a sort held down, a drawn card lands sorted, while
releasing it moves nothing.

**Done.** The latched sort survives a new reparto on purpose — it is a
preference, not an arrangement, so the next hand arrives already sorted
(Claude's call). The historial keeps `Relato` values, not strings, so the
information rule is enforced by the same type it was written in.

### Phase 25 — Cards with corners ✅
Asked for after playing with the Phase 24 build: the hand cards were still too
big, and the old face — rank top-left, pinta alone in the middle — wasted the
one part of a fanned card that stays visible. A real card prints the rank in
the corner with its pinta **directly underneath**, precisely so a fan can be
held tight; ours now does the same, mirrored in the far corner, with the
centre pip kept as decoration for the cards that sit uncovered.

With the corner carrying the whole identity, the fan tightens: the overlap
scales with the card (each shows its left edge plus a finger's worth) and the
hand cards shrink about 15%. The payoff measured at 615 × 287: a dealt hand
of twelve went from scrolling off-screen to **372 pixels wide, all visible at
once** — the mesa lane got taller for free.

**Done when:** every card in a tightly fanned hand is identifiable by its
left edge alone, the whole dealt hand fits a phone lying down without
scrolling, and the comodín still shows what it stands for while overlapped.

**Done.** The comodín's binding moved into its corner too (★ with the rank it
stands for underneath) — bottom-corner labels vanish under the next card in a
tight fan, corners do not.

Follow-ups from the first games played with this build, each asked for at
the table:

- **The drawn card is marked** until your discard ends the turn. The latch
  files a drawn card into place, which is its job, and also exactly how you
  lose track of what you just drew; the mark gives that back. Found by
  hand-diffing, not by peeking at the stock, so a reshuffle cannot mislabel
  it, and a bot's draws never mark anything. First shipped as a blue ring
  plus a nudge out of the fan; the owner asked for quieter, so it is now a
  **thin gold halo and nothing raised**.
- **A selected card slides up, never in front.** Selection used to raise the
  card with a z-index so its ring stayed visible — and on the tight fan that
  covered the next card's corner and stole its taps, forcing right-to-left
  selection. The lift alone is the signal now, like a card pushed out of a
  real fan.
- **The deck comes in two finishes.** Card faces read their colours from CSS
  variables, and `.cartas-oscuras` on the game's wrapper reskins every card —
  hand, piles, grupos, overlays — to the near-black faces of the pre-Phase-20
  build, which the owner missed. Chosen on the setup screen, remembered in
  the browser, light by default.

---

## The second list from the table — again ahead of the machinery

Another session on dev, another list: a hole in the rules that froze a game, a
variant the engine has understood since Phase 2 but the setup screen never
offers, defaults that fight what the owner actually picks, and two options
that can only be chosen before the game that asks for them. Same policy as the
last list: findings from real games outrank new machinery, so these go first
and Milestones 3 and 4 move down three.

### Phase 26 — Going out by ligando ✅
Found at the table, and it froze the game: the player unloaded every card in
hand onto the mesa and the turn could not end. Going out was defined as
discarding your last card, so a hand emptied by ligar was a state the rules
never contemplated — the engine did what the spec said, and the spec was
wrong.

The rule, settled with the owner: **an empty hand wins, however it was
emptied.** If a ligada leaves the hand empty, the ronda closes right there and
the player goes out exactly as if they had discarded — 0 points or the bonus —
with the last card lying on the mesa instead of the descarte. The alternative
considered, refusing the ligada that would empty the hand, scores identically
(the card could always be discarded instead) but turns the most satisfying
play in the game into a refusal that has to be explained.

Rules first, per the Phase 20 lesson: `carioca-rules.md` redefines going out
as *running out of cards*, whether by botar or by ligar; then `apply()` closes
the ronda after a ligada that empties the hand, and the relato says so:
*"Jugador 3 ligó su última carta y cerró la ronda."*

**Done when:** the exact situation from the bug report plays to the end —
ligando everything wins the ronda on the spot — and a scripted test holds the
ronda closed, the winner's score right, and the relato telling it.

**Done.** The check lives in `apply()` itself, once, after every accepted
move: an empty hand closes the ronda whatever emptied it, so no move can
leave the ronda in a state it cannot get out of. That made two older rules
redundant rather than wrong: `bajarse` no longer refuses to consume the whole
hand (a bajada of all thirteen now goes out on the spot, and
`SIN_CARTA_PARA_DESCARTAR` is gone from the error codes), and freeing a
comodín with the last card closes too. Scoring needed nothing — the winner
was always "the seat with the empty hand". The relato carries a `cierra`
flag on the moves that can now end a ronda, and the bots were already safe:
El Codicioso has never ligado its last card, by its own guard.

One follow-up from the first game played against it: the engine closed the
ronda but the *controller* dealt straight past the who-won screen — of the
three places `usePartida` applied a move, the ligada path recorded it
without checking whether it had ended anything. All three now share one
`asentar` helper, so no path can move past a finished ronda unseen; the
regression test stubs the deal and plays the exact ligada.

### Phase 27 — Sin comodines, and the defaults the owner keeps correcting ✅
Two setup-screen matters, both cheap and both about the first minute.

- **Playing without comodines is a real variant**, and the engine has had the
  toggle since Phase 2 — `buildDeck` already takes it. The setup screen
  offers it: **with comodines by default**, and switching it off deals a deck
  with none in it. A per-partida choice like the contract list, never changed
  mid-game.
- **The defaults flip to what the owner actually picks.** Cards deal
  **oscuras** by default — the near-black faces from Phase 25 — and
  **fullscreen starts off**. Both stay remembered per browser, so this only
  decides what a first visit looks like; anyone who has already chosen keeps
  their choice.

**Done when:** a partida dealt with comodines off contains none anywhere —
hands, stock, descarte — through every reshuffle; and a fresh browser gets
dark cards, no fullscreen, and comodines on, without touching a switch.

**Done.** The engine needed nothing — `comodines` already rode
`PartidaConfig` from `buildDeck` up; the whole phase is one checkbox on the
setup screen and the plumbing through `Ajustes`. A test now plays a full
sin-comodines partida move by move asserting no comodín in any hand, pile or
grupo of any state. The comodines choice is deliberately **not** remembered
(Claude's call): it is a rule, like the contract list, so every setup starts
from the standard game. The two flipped defaults only rewrote what an empty
localStorage means — anyone who already chose keeps their choice.

### Phase 28 — Ajustes from inside the partida ✅
The bots' thinking time and the card finish are chosen on the setup screen
and then locked for the whole partida — but neither is a rule. One is pacing,
the other is paint, and wanting them different is something you discover
*while playing*, which is exactly when the game refuses to change them.

This is the options screen the game should have had: the Phase 18 menu button
already opens an overlay with the contract, marcador, seed and salir, and the
ajustes live there too. Thinking time and claras/oscuras take effect
immediately — the very next bot turn thinks for the new time. What *is* a
rule — comodines, the contract list, the seed — is visible there but not
editable, because a partida's identity does not change mid-game.

**Done when:** the thinking time and the card finish can both be changed
without leaving the table, the change shows on the next turn, and nothing
that affects legality can be touched from the same panel.

**Done.** The thinking time and the baraja moved from partida props to state
inside `Juego`, so the setup screen only says where they start; the menu
overlay edits them with the same controls setup uses (exported, not
duplicated). Better than promised on immediacy: the bot scheduler already
depended on `segundosBot`, so a change replans the turn *in progress* — a
test drops a 600-second bot to 0.05 mid-turn and watches it finish. A baraja
change also writes the browser preference, so the next partida deals the
finish you switched to. The rules stay untouchable; the menu now also names
the partida's comodines setting alongside the contract, since a rule you
cannot edit should still be visible.

---

## Asked for after the second list shipped

### Phase 29 — The comodines get a face ✅
The comodín has worn the same drawn ★-and-☺ since the first card was drawn on
screen. The owner wants it to wear art: a gallery of candidate images —
Guasones, Hisokas, Parcas — lives in `public/candidatos/comodines`, and each
**ronda deals faces from it**: every comodín in the deck gets an image for
that ronda, different rondas deal different ones, and the four comodines
differ from each other whenever the gallery has four to give.

The shape of the thing:

- **The gallery is the folder.** The server reads the directory at build time
  and hands the list to the game — no manifest to maintain, so curating is
  the owner's stated workflow: delete the images that lose, push, done. An
  empty or missing folder means the drawn design, everywhere, which is also
  what `/mesa` and `/pruebas` keep showing.
- **Dealt from the seed, like everything else.** The faces come from the
  partida's seed and the ronda's index, not from `Math.random()`: replaying a
  seed replays its comodines, and the choice is made "al iniciar la ronda"
  exactly as asked — nothing reshuffles mid-ronda.
- **Paint, not a rule.** The engine does not know the images exist. A comodín
  still shows ★ in its corner — over a scrim, since a fanned card is
  identified by its left edge and a photo underneath cannot be allowed to
  cost that — and the rank it stands for when ligado.
- **Photos served small.** The candidates are multi-megabyte originals;
  `next/image` serves each one resized and re-encoded for a card-sized slot,
  so the originals can stay originals while a phone downloads kilobytes.

**Done when:** two rondas of the same partida show different comodín faces,
replaying a seed shows the same ones again, the corner ★ and the ligado rank
stay readable over every candidate, and pruning the folder to fewer images
needs nothing but deleting files.

**Done.** `lib/caras.ts` deals the faces (the four comodín ids are knowable
because the deck is deterministic — the same property every test leans on),
a context in `components/caras.tsx` carries them to every card, and the
`/jugar` page turned into a thin server component whose only job is the
`readdir`. The corners sit on a black scrim over the photo, and the centre ☺
yields to it. Measured through the optimizer: a 180 KB candidate serves at
~5 KB for a card-sized slot, so the multi-megabyte originals cost the phone
nothing. `/mesa` and `/pruebas` keep the drawn design — no provider, no
photo — which is also the fallback for an empty folder.

---

## Online moves to the front

Decided after Phase 29: multiplayer stops waiting. What is wanted is concrete —
start a partida, have one or several people join it with a short code, fill the
empty seats with bots — and everything else pending moves behind it. El
Codicioso is the only bot online needs for now, so the better bots (the old
Milestone 3) are displaced, not cancelled.

Sharpened while planning it: **there is no solo mode.** Playing against bots
and playing against people are the same game entered through the same door.
Arriving at the app deals you an alias (Phase 32). The home screen offers
exactly two things — create a partida, or join one with its code (Phase 33).
Creating one makes you the host of a table that already has **three bots
sitting at it** — a table of four by default — and hosting is choosing: keep
the bots, remove them, invite people, mix. The old setup screen's options
become the host's lobby.

One door does not mean one home: **where a partida lives is decided by who
is sitting at it.** A table of bots and nobody else keeps living in the
browser, the way the whole game does today — no connection needed to play,
and losing the signal mid-partida loses nothing. A table with another human
in it lives on the server, the only place two phones can trust. Same UI,
same engine, same seat's view; the two homes sit behind one interface
(Phase 34), and the drift risk a second implementation usually brings is
contained by how little each backing owns — transport, storage, and where
the bots think. The rest is shared, or it is a bug. The one honest
trade-off: nobody can join a partida that lives in your phone, so a
bots-only local table has no live code — the code is for inviting, and
inviting is what server tables are for.

The old plan survives this better than it might look. The four online phases
(old 33–36) keep their shape and their order; what changes is what stands in
front of them, and what was learned since they were written:

- **The seat's view comes first.** The old bot-framework phase already said
  that its view — what one seat can legitimately see — "is what the server
  will need in Phase 35 to send each player only their own cards". That half
  is pulled forward; the hand-evaluation helpers and the personalities wait.
- **The ronda nobody can win gets its rule now.** ~1.3% of bot partidas stall
  with no winner. Harmless in a soak, a hung room online — and it was already
  marked "decide before server play".
- **The bots move to the server.** Today `usePartida` runs `movesDelTurno` in
  the browser and spreads the moves with `setTimeout`. Online, a bot is the
  server's tenant. The functions themselves relocate for free — `lib/bots`
  imports nothing but the engine — but the pacing needs a server answer,
  because a serverless function has no clock between requests.
- **Every human turn gets a clock**, asked for with the reprioritization: a
  player who walks away loses one turn, not the whole table. Phase 21 built
  the draining ring and said so at the time — "what it leaves behind is the
  mechanism a real timer would need later".
- **One premise expired.** `tech-stack.md` said Vercel functions cannot hold
  WebSockets; since Fluid Compute they can. Polling first is still the plan —
  no new vendor, and a second of latency is invisible in a turn-based game —
  but the transport phase inherits a first-party option it did not have.

---

## Milestone 3 — Playable together

### Phase 30 — The seat's view ✅
What one seat can legitimately see, as a type: its own hand, everyone's
grupos, the descarte (browsable since Phase 24, public by definition), the
piles' sizes, everyone's card counts, whose turn it is, the fase, the
contract, who has bajado. And **no field that could carry another player's
hand** — the same construction that keeps `Relato`'s `mazo` variant from ever
naming a hidden card. Phase 22 called that discipline structural and named
this phase as the place it becomes so.

The bot interface narrows to take the view — `decidir(vista)` instead of
`decidir(state)` — and El Codicioso is ported. It already behaves as if this
were true ("it looks only at its own seat and the public piles"), so the port
is moving field accesses, not rethinking the bot. The runner keeps the full
state; only *deciding* is restricted.

This is the server's payload. Phase 34 sends each player exactly this view,
so it is worth getting right rather than fast.

**Done when:** the Phase 9 soak passes unchanged with the bot deciding from
the view alone, and a test proves that building any seat's view of any state
yields no card of any other hand.

**Done.** `lib/engine/vista.ts`, 409 tests. The soak passed untouched — zero
refused moves with the bot deciding from its view. The port surfaced one
design question worth recording: the bot *tries* mesa moves before making
them, and a view cannot run `apply`. The answer is `probarEnMesa`, in the
engine: a mesa move's legality depends only on public information plus the
mover's own hand, so the trial imagines the ronda around the view — other
hands empty, stock empty — and asks the **real** `apply`, whose mesa code
paths never read the imagined parts. The trial and the referee cannot
disagree, because they are the same function. The view also drops `rngState`
deliberately: whoever holds the stream can predict the stock, so a view
never carries it — and a test pins that.

### Phase 31 — A ronda that always ends ✅
The soak has measured it since Phase 9: ~1.3% of partidas reach a state
nobody can win, because Carioca has no stalemate rule. Online, that is a room
nobody can leave. The options are already written up in `carioca-rules.md`;
settle one with the owner, write it into the rules first — the Phase 20
lesson — then into the engine.

**Done when:** the 1,000-partida soak finishes 1,000 — zero stalls — and the
rule reads in `carioca-rules.md` like it was always there.

**Done.** The owner chose **tablas**: the descarte may rebuild the stock
twice, and a stock draw that can no longer be served closes the ronda on the
spot — nobody out, everybody scores their hand, no bonus, the closing seat
opens the next reparto. `ganador` widened to `number | 'nadie' | null`, the
relato narrates the close, and the who-won screen has a tablas face.

The instructive part: the rule alone fixed 12 of the 13 stalls. The
survivor (seed soak-204) never touched the stock at all — two bajado bots
were passing each other's "useful to the contract" discards forever, and a
bajado player has no contract left to be useful *to*. El Codicioso now
draws blind once bajado unless the face-up card can be **ligada right
now** (`probarEnMesa` answering, not a reimplementation). 1,000/1,000
finish; ~27 partidas per thousand see a ronda en tablas. 419 tests.

Also in this phase, asked for with the rule: the setup screen at `/jugar`
gained a **Volver al inicio** link — there was genuinely no way back.

### Phase 32 — Who you are, and where it is kept ✅
Two halves of one fact: the app must know who you are without an account,
and must not forget anything.

**Persistence:** Prisma + libSQL, per `tech-stack.md`: a local SQLite file in
dev, Turso in production. A partida is a row; its state is the JSON the
engine already is — decision 5, the rng riding as one number, was made for
this day, and `apply()` neither knows nor cares where a state slept.

**Identity,** settled in `tech-stack.md` before any code, closing its open
question: **no accounts, ever.** On first arriving at the app — the app, not
any particular room — you are dealt a per-browser secret and an **alias**,
drawn at random from `public/candidatos/alias.txt`: one name per line,
curated the same way as the comodín gallery (Phase 29's lesson) — add or
delete lines, push, and the deploy serves the new list. Both survive reload.
The alias is yours to change wherever it is shown; the secret is what claims
a seat, and is shown to nobody. An alias already taken at a table is not
dealt twice there.

And it lands in the current game immediately — this is the first visible
piece of the unified game: the table you already play greets you by your
alias instead of a generic label.

**Done when:** a partida survives the server process dying; a fresh browser
is named without being asked and keeps its name across reloads; changing the
alias sticks; the current solo table shows it; and presenting the wrong
secret can neither claim an occupied seat nor see its hand.

**Done.** Identity is `components/identidad.tsx` — a secreto
(`crypto.randomUUID`) and an alias from the file, dealt on first visit,
held in localStorage behind `useSyncExternalStore`, editable on the home
page and the setup screen, and greeting seat 0 at the solo table.
Persistence is Prisma 7 + libSQL (`lib/server/{db,partidas}.ts`): a
partida row holds the engine's own JSON (decision 5 doing its job), seats
are rows claimed by secreto, and `vistaParaSecreto` answers the wrong
secreto with null — indistinguishable from a partida that does not exist.
Tests run against a real SQLite file, schema pushed fresh each run. Worth
knowing: Prisma 7 moved the connection URL out of the schema into
`prisma.config.ts`, and the CLI no longer auto-loads `.env`. Production
still needs a Turso database and its two env vars — provision when Phase
33's lobby first deploys. 428 tests.

### Phase 33 — One door ✅
The home screen becomes the whole way in, and there is nothing behind it but
partidas: **create one** — you become the host, a **short code** is dealt,
and the table starts with **three bots already seated**, a table of four by
default — or **join one**, code in hand. Hosting is choosing: prune the
bots, add them back, wait for friends, or press start right away — which is
all that "playing alone" means now. The host configures the partida with
everything the old setup screen offered (contracts, comodines, seed,
thinking time) plus the **turn clock** Phase 36 will enforce: seconds per
human turn, **45 by default**. Those options move here; the old setup screen
is absorbed, not duplicated.

The lobby shows who is sitting where, everyone by their Phase 32 alias.
TanStack Query enters here to poll it — per `tech-stack.md`, "only once
online play needs polling", and now it does. Starting a table whose only
human is the host launches the game that already exists — the local one —
which under the two-homes rule is not a stopgap but the permanent routing
for a bots-only table; a start with other humans seated waits for Phases
34–35. And since the code exists for inviting, a table that never needed
one — all bots, no signal — can be created and played without asking the
server for anything.

**Done when:** the app is entered only through the door; creating deals a
code and three bots and the host prunes them; three devices sit in the same
lobby under their own aliases and reclaim their seats after a reload; and a
host alone with bots presses start and plays a full partida.

**Done.** `components/puerta.tsx` on the home page, `/partida/[codigo]` for
the lobby and the table, three route handlers, and `lib/lobby.ts` holding
the wire types both sides share so they cannot drift. Verified in a browser:
create → code `W2W6P` with three bots → Repartir → a full ronda played, bots
bajándose, aliases on the seats.

Four things worth keeping:

- **Sitting down needs no button.** Arriving with a code *is* asking for a
  seat, so the lobby joins you on the first poll that says you have none.
- **Removing a bot renumbers the table.** The engine deals by seat index, so
  a hole at index 1 would be a seat nobody sits in. Tested explicitly.
- **The old setup screen was absorbed, not copied** — contracts, comodines,
  clocks, and the two memory aids from Phase 24, which moved into the
  partida row so they survive `/jugar` retiring in Phase 34.
- **Reload already resumes a dealt partida**, ahead of schedule: the state
  is on the server and the deal is deterministic from its seed, so the
  local table rebuilds precisely what was stored. That is Phase 34's
  groundwork arriving for free.

One deliberate stop: starting with more than one human is refused with a
note, because the transport is Phases 34–35. The button is there; the
server behind it is next.

Two corrections after the owner used it on a phone. The checkboxes had
been **rebuilt rather than reused** when the setup screen moved in here,
and a filled square with nothing in it reads as neither on nor off — the
tick and the muted label came back, and the switches went back to real
`<input type="checkbox">`, which the platform draws unmistakably. And
every tap **waited a round trip**: choosing the rules used to be local
state and felt like it, so the host's settings now apply optimistically
and reconcile with the answer. A lesson worth keeping: moving a control
behind the network is a change to how it *feels*, not only to where its
value lives.

### Phase 34 — The partida lives on the server ✅
The thin slice that proves the architecture with the least new truth: **one
human plays against server-side bots** from a room code. A bots-only table
normally lives in the browser under the two-homes rule — this phase is the
server learning to hold the same partida, proven with the fewest humans
that can prove it.

Moves go up as requests; `apply()` referees on the server exactly as it
referees in the browser today; what comes down is the Phase 30 view plus the
public move log, and the client narrates and animates from that log with
everything Phase 22 built — the log was written against the same information
rule the view enforces, so nothing about it changes.

Your own moves must not wait for the wire: the client holds the same engine,
so it applies the move it just sent **optimistically** and the server's
answer can only agree — same pure function, same state. What the network
delays is seeing *others* move, which is what polling is for.

The bots think on the server, where there is no clock between requests: a
bot's turn is advanced **lazily** — computed when its thinking time has
passed and the next request arrives — with timestamps attached so the client
can pace the replay the way Phase 21 paced the original.

The local game does not retire — it is **formalized**: the controller talks
to a partida through one interface with two backings, `local` and `remota`,
and the door routes by who is seated — only bots, local; another human,
remota. The local backing also learns to persist (localStorage), so the
reload a server partida survives by construction, a bots-only one now
survives too — with the network off.

**Done when:** a full partida against server bots is played from a room
code with no visible lag on the player's own moves, and a reload resumes it
mid-turn; a bots-only partida started at the door plays to the end in
airplane mode and survives its own reload; and a test on the wire format
proves no payload ever contains a card of another hand.

**Done.** `lib/server/juego.ts` referees with the same `apply()`, and
`/api/partidas/[codigo]/mesa` reads and plays. 447 tests. Four things came
out of building it:

- **The table had to stop taking a `RondaState` first.** It rendered
  opponents' fans by mapping over their actual cards and merely not looking
  at the faces. It now takes a `VistaDeAsiento` and draws each fan from a
  count, so a card that is not yours never reaches the component — which is
  what let the payload be the view.
- **One table, two transports.** `useMesa` is the whole game on screen;
  `usePartida` (local) and `useMesaRemota` (server) only differ in where the
  view comes from and where a move goes. The pause, the travelling card and
  the mark on what you just drew are now **derived from the public log**
  rather than recorded when a move is sent — which is why a move somebody
  *else* made animates too.
- **Your own move lands before the server answers.** `aplicarEnVista` runs
  the real `apply` over the imagined ronda, so a move out of your own hand
  shows at once and the server can only agree. Drawing from the stock is the
  one move it refuses to guess: which card you drew is genuinely unknowable
  until the answer arrives.
- **Polling is everybody's clock.** A serverless function has no clock
  between requests, so a bot turn is *due* rather than scheduled, and any
  request arriving after its thinking time plays it. That also means the poll
  must keep running with the tab in the background — found in the browser,
  where a backgrounded lobby quietly stopped noticing people arriving.

The local home stayed and grew persistence: a bots-only partida is kept in
localStorage under its **código** — not its seed, because a seed names a
deal and replaying one should start over. Verified in a browser: a
five-seat table with two people and three bots, each seeing only their own
hand, played from one code.

### Phase 35 — Several people at one table ✅
The seats fill with people. Each device polls, receives its own view, and
plays its own turns; everyone watches the same partida move. The who-won
pause stays per-client — the next ronda is already dealt, and holding it on
screen is presentation, as it always was.

**Done when:** three people in three places finish a partida from one invite
code, and no client ever received another player's cards. **This is
Milestone 3.**

**Found afterwards, at a real table:** kimberly hosted and lucifer joined,
and on *lucifer's* screen the other player was also called «lucifer». One
constant caused it — `TU_ASIENTO = 0`, true while the only human was
whoever opened the page, and false the moment somebody else sat down. The
table drew every "is this me?" from seat zero: the names, whose turn it
was, whether *you* won, your own points. Only the hand was right, because
that comes from the view. The seat now comes from the controller, and a
test holds the exact table that failed.

The lesson is about how it survived: every browser check I ran was as the
**host**, who really is seat 0, so the bug was invisible from where I was
standing. A promise about several people needs to be checked from more
than one of their seats.

Phase 34's machinery is seat-count-blind, so most of this phase
was proving the promise rather than building for it: `varios.test.ts` sits
three people and a bot at one code, plays the partida to its last contract,
and checks **on every read by every player** that no card of anyone else's
hand appears anywhere in what they received.

It also found the leak that mattered. The **lobby** endpoint is read by
everybody at the table, and once dealt it was returning the partida's whole
`estado` — every hand in it. The public shape now carries the seed and a
`repartida` flag and nothing else; the full state has its own server-only
reader, and a test lists every card in play and asserts none of them appears
in what the lobby sends. It is the same discipline as the seat's view, one
endpoint further out — and a reminder that the rule has to be applied to
every payload, not just the one designed around it.

### Phase 36 — The player's clock ✅
Phase 21 timed the bots and promised the rest: "the mechanism a real timer
would need later, when the other seats are people who can walk away from
their phone." Later is now.

- **Every human turn has a clock**, set in the lobby by the host, 45 seconds
  by default.
- **The ficha's ring drains**, exactly the Phase 21 animation — the countdown
  is drawn on the player, and it starts from the server's timestamp so every
  device agrees on how much is left.
- **On expiry the turn plays itself out minimally:** draw from the stock if
  no card was drawn, then discard a random card, and the turn passes. The
  randomness comes from the partida's own stream, so a replayed partida
  replays its timeouts.
- **The server enforces it, lazily,** like bot turns: the deadline is stored
  with the turn and the first request after it applies the forced moves — an
  opponent's poll is what makes a timeout land, so nobody has to keep their
  tab open for the game to advance.

**Done when:** a player who does nothing loses exactly one turn — drew,
discarded at random, passed — the relato says so in words, the ring on their
ficha drained in time with it, and the host's lobby setting is the time it
actually took.

**Done.** `lib/engine/tiempo.ts` says what a turn nobody played looks like,
and the server applies it in the same loop that already advanced bots — a
turn is *due* rather than scheduled, so the only change was giving a human
seat its own allotment. 464 tests.

Three things worth keeping:

- **Which card goes is a pure function of the state.** It comes from the
  ronda's own stream, read without consuming it, so a replayed partida
  replays its timeouts. It is deliberately not the worst card or the best:
  a timeout should cost what a timeout costs, and a program playing well on
  your behalf is a different game.
- **The ring starts where everyone else sees it.** The turn's start is the
  server's timestamp, and the client starts the CSS animation partway
  through with a negative delay — so a phone that reloads mid-turn, or
  joins late, picks the countdown up rather than starting a fresh one.
- **Your own badge drains now**, which Phase 21 deliberately left still
  ("nothing hurries a human yet"). Only where the server enforces it: a
  table alone with bots still hurries nobody, because there is nobody to
  keep waiting.

### Phase 37 — Absences, and leaving on purpose ✅
Reconnection, and the seat whose player is gone. The design leans entirely
on choices already made: a seat belongs to a **per-browser secret** (Phase
32), not to a connection — and with polling there is no connection to lose.
Every request stands alone and says who it is from, so coming back is not a
resurrection of anything; it is just arriving again. Closed tab, dead
battery, lost signal: one path serves all three.

- **The way back is the door.** Opening the app while seated at a live
  partida shows it before anything else — *Vuelve a la mesa* — because the
  server can answer "where is this secret sitting?". The room's URL works
  too: reopening the tab, or tapping the invite link a second time, lands
  you at your own seat with the full current view rebuilt from scratch. The
  state is small; nothing incremental is needed.
- **Presence is a timestamp, not a session.** Every poll refreshes the
  seat's last-seen, and a seat gone quiet wears it on its ficha, so the
  table sees who is absent without anyone asking.
- **The table never waits**, because Phase 36 already forces the move when
  the clock runs out. What this phase adds is mercy: a seat that keeps
  timing out is handed to a bot — better turns than forced random
  discards — and handed back the moment its owner reappears, starting with
  their next turn.

And leaving is also something you do **on purpose** (asked for by the owner
with the Phase 31 decision): an **Abandonar** option, deliberately tucked
behind the menu so nobody hits it by accident, hands you back to the lobby
and retires your seat for the rest of the partida. The table plays on
without you: your score and your historial stay on the marcador exactly as
they stood, but the retired seat is dealt no more cards, takes no more
turns, and accrues no more points. Retiring a seat mid-ronda is engine work
— its hand leaves play and the turn order closes over the gap — and is
specified in `carioca-rules.md` before it is coded, per the standing rule.

If Phase 38 ever swaps polling for a push transport, this is the contract
it must keep: a dropped socket rejoins by secret and receives the whole
view again.

**Cut by the owner:** the bot that was going to cover an absent seat. Two
reasons, and the second is the real one: a stand-in keeps your score
moving while you are not there, and the point of an empty chair is that
nobody is playing it. An absent player already loses only what the clock
takes — draw, random discard, pass — which is the whole cost of being
away.

**Done when:** killing the page mid-turn and reopening the app puts the
player back at their seat, hand and turn intact; and a player who presses
Salir frees their chair for good — no more cards, no more turns, nobody
waiting — with their score frozen where they left it.

**Done.** 473 tests. The shape of it came from the owner correcting an
assumption of mine, and the correction was the point of the phase:

- **«Salir» did nothing.** It was a link to the home page — the server
  never heard about it — so leaving and losing signal were the same
  event, and the table kept dealing you cards and waiting out your clock.
  It now frees the seat, and asks first, because it is the only
  irreversible thing on that screen and it shares a word with "show me the
  home page".
- **Leaving and being gone are different, and the only thing that tells
  them apart is what you pressed.** A closed page keeps your chair; the
  door offers it back (`/api/asiento` answers "where is this secreto
  sitting?"). Pressing Salir gives it up, and the door stops offering it.
- **A vacated seat is skipped, never played.** Its cards leave play, the
  turn order closes over it, later repartos deal it nothing, and its total
  freezes — `puntosDeMano([])` is zero, so the score stops moving without
  a special case. A table down to one player ends rather than playing on
  alone.

### Phase 38 — Real-time transport ✅ — closed as a decision, not as code
Only if polling feels bad at a real table. It did not. Two people played a
partida from one code on separate phones on 18 August 2026, and the owner's
verdict was that it held: an opponent's move is there by the time you look
up from your own hand. **Polling with TanStack Query stays.**

What this phase inherited stays written down rather than built: Vercel
Functions now hold WebSockets on Fluid Compute, so the order to try, should
the day come, is first-party WebSockets and then Pusher. Nothing about that
swap gets harder by waiting — the transport sitting behind one interface
(`useMesaRemota`, Phase 34) is exactly what makes the delay free. What would
reopen it is a bigger table, a slower network, or a real-time feel the game
does not currently need: Carioca is turn-based, and a second of latency in a
turn-based game is invisible.

**Learned:** a phase whose done-when is a measurement is allowed to end
without a diff. Writing the decision down is the deliverable.

**Done when:** ✅ polling measured at a real table and declared good enough.

---

## Milestone 4 — Bots worth playing

Displaced by the reprioritization, not diminished: online play with one
dull bot comes before solo play with three interesting ones.

### Phase 39 — Bot personalities ✅
At least three bots that differ observably: e.g. one that hoards for the
perfect meld, one that lays down at the first opportunity, one that watches
discards and plays around opponents — which the Phase 30 view makes honest,
since "what this seat has seen" is now an input rather than a licence to
peek. The rest of the old framework phase lands here too: hand-evaluation
helpers shared by all bots, and a new bot addable in one file with no engine
changes. Names and short descriptions in the UI, choosable wherever the host
seats a bot — which, one door being one door, is the lobby.
**Done when:** ✅ a head-to-head tournament shows different win rates and
visibly different play, and the host seats whoever they like from the lobby.
**This is Milestone 4.**

**The lobby seats them.** `Asiento.bot` holds a bot's id; the picker on each
bot seat shows the three names with their one-line descriptions, so everyone
at the table reads who they are up against and only the host can change it.
The choice reaches both homes — the server's own loop and the browser's — and
`botPorId` never returns null, so a partida stored with a bot that has since
been renamed away keeps playing as El Codicioso rather than owning a seat that
cannot take its turn.

**Groundwork ✅ — the floor before the personalities.** Playing the bots
turned up two things that were not character, they were blindness, and the
owner's call was to fix them first so that the new floor is the baseline
everything else is measured against:

- **The mesa has two doors and the bot knew one.** Every trial the bot ran
  built an `agregar` move, so the slot a comodín is standing in — reachable
  only by `moverComodin`, paid for with the exact card it stands for — was
  invisible. The bot watched the 6♥ it needed go past while a comodín sat on
  the mesa pretending to be it. **Across the soak's thousand partidas the old
  bot played that move zero times; the new one plays it 1,760.**
- **A card is worth what its context makes it worth.** The discard scored
  every card by progress toward the contrato *even after bajarse*, when there
  is nothing left to lay down — so a useless pair of fours outranked the card
  with a home waiting on somebody's escala. Once bajado the measure is now
  reach on the mesa: which grupo out there could still grow to take it.
  Phase 31 had already patched this at the draw and left the discard alone.

Same thousand seeds, before and after: still 1,000/1,000 finished, and the
average partida is 11 turns shorter (332.7 → 321.1). The draw stays strict —
bajado, the face-up card is taken only if it ligadoes *right now* — because
loosening that is what hung seed soak-204, and freeing a comodín shrinks the
hand and grows the mesa, so it cannot loop.

**The family, and what measuring it said.** `lib/bots/` now has a shape: a
`Perfil` answers the three judgements that are character — is the face-up card
worth taking, is this the moment to lay down, what is a card worth in hand —
and `decidirConPerfil` plays the turn around them. Everything else is shared
in `evaluar.ts`, because a personality must be a difference of strategy and
never of competence. One judgement is withheld on purpose: once bajado, the
face-up card is taken only if the mesa will take it now, which is the rule
that keeps two bots from passing the same card forever.

Measured over 1,200 four-seat partidas, seats rotated, none unfinished:

| | victorias | puntos por asiento | turno medio de bajada |
| --- | --- | --- | --- |
| El Codicioso | 460 | 506 | 26.2 |
| El Paciente | 303 | 565 | **33.4** |
| El Memorioso | 443 | 511 | 26.6 |

- **El Paciente is a different bot and a worse one, which is the deal.** It
  lays down seven turns later, and head to head against the baseline it loses
  931 to 574 and carries 52 more points a partida. Patience costs exactly what
  it was always going to cost.
- **El Memorioso plays differently and finishes level.** 764 to 739 over 1,500
  partidas is a coin flip, and the points are 401 to 400. Counting what is
  dead changes which card it throws — it lets go of a pair whose partners are
  all face up, which the other two protect to the end — and changes nothing
  about who wins. Recorded as measured, not as hoped.

Two things the measuring turned up that were not the point of the phase:

- **Greed at the draw is not a personality this game can carry.** El Paciente
  first hoarded at the draw too, taking anything with a partner. Four of them
  hung 222 rondas out of 400 — and tablas did not save them, because tablas
  fires when the *stock* cannot be served and a table of hoarders takes the
  face-up card every turn and never touches the stock.
- **Two-seat tables stall, and always did — and the owner is not worried.**
  Four bots: 0 rondas in 600 never end. Three: 1. **Two: 62.** Raising the cap
  from 300 turns to 1,000 rescues none of them, so they are not slow, they are
  stuck — the same descarte loop, which two players fall into far more easily
  than four. It predates the phase: it is El Codicioso alone, and strictly it
  means Phase 31's "every ronda ends" is not true at two seats.

  **Deliberately left open.** The loop needs *both* players to keep taking the
  face-up card, and a table of two always has a person at it — a table is
  created by its host, who sits at it. A human does not play the loop. So the
  case that fails is bots-only-at-two, which nobody can arrange, and the owner
  read it as theoretical and said so.

  If it is ever worth closing, close it as a rule and not as a patch to one
  bot: *a ronda in which nobody bajas and nothing is added to the mesa for N
  full rounds ends en tablas.* That shuts the door on every loop of this
  shape, including the hoarding one measured above, and it belongs in
  `carioca-rules.md` before it belongs in the engine — the way tablas itself
  was settled.

### Deferred: the components of a stronger bot
Named while planning Phase 39 and left out of it on purpose. None of these is
needed for three bots that play observably differently; all of them are needed
for a bot that is genuinely hard to beat. Written down here so the next person
does not have to rediscover them.

- **A model of what each opponent holds.** The owner's idea, and the largest of
  these. Instead of counting cards in the abstract, the bot keeps a running
  belief about every other seat — what they have taken face up, what they have
  declined to take, how many cards they hold, what they have bajado — and from
  it estimates what each seat *needs* and what it can afford to be without. Two
  concrete plays fall straight out:
  - **What my predecessor is likely to throw** is what I can afford to wait for
    rather than chase.
  - **What my successor is likely to take** is what I must not throw. Only the
    player in turn draws, so a discard is offered to exactly one person: the
    next seat. That makes the defensive half of the model unusually cheap —
    one seat to worry about, not five.
- **Relatos as honest memory.** The belief above cannot be derived from a
  `VistaDeAsiento`: a view is a snapshot, and it shows the descarte as a pile
  without saying who took what off it. The `Relato` log already persisted
  beside the partida is the missing input, and it is public *by construction* —
  a bot reading it is not peeking, which is the whole reason that type was
  built the way it was. The price is that `Bot.decidir` grows a second
  argument both homes have to feed. Its limit, in every version of this idea:
  a rebarajada empties the descarte back into the stock and takes the trail
  with it.
- **What a discard gives away.** Phase 39 asks what a card is worth *to me*.
  The other half is what it is worth to the table — a card that lands on a
  grupo already on the mesa is a gift to whoever is bajado — and the strict
  version of that question needs the model above.
- **Pressure from the end of the ronda.** Points in hand only become a penalty
  when somebody goes out. How urgently to dump expensive cards should scale
  with how close the ronda is to closing: hands shrinking, somebody bajado,
  the stock low, the rebarajadas spent.
- **The comodín economy.** El Codicioso never throws a comodín and never weighs
  one against what holding it costs. A stronger bot decides when 50 points in
  hand outweigh the flexibility.

Phase 39 itself takes the cheaper road deliberately: everything its bots know
is derivable from the seat's own view, so `decidir(vista)` keeps its shape and
a bot behaves identically in the browser and on the server. What the view
alone can already support is real counting — which cards are dead because both
copies have been seen, and which are still live — and that is enough for a bot
that visibly plays differently.

---

## The list from playing online — ahead of the rough edges

Milestone 4 shipped and the owner went and played the thing with other
people. The list that came back is seven items long, and it sorts into three
kinds.

**The game knows more than it shows, and it moves faster than the eye.** A
move made three seats away lands as a fait accompli; the ronda that was just
won vanishes before anyone can look at what won it; cards appear on the mesa
with nothing to say they are new.

**Your own seat is the worst-served part of the screen.** Your clock is
running and you cannot see it; the hand goes rigid the moment it stops being
your turn, which is exactly when there is time to think; and upright, the
controls for arranging it are pushed off the edge by a line of text.

**And one colour.** The white was tuned at night and is too dim by day.

Same rule as the two lists before it — what a real game finds outranks new
machinery — so these go ahead of the rough edges, and **the old Phase 40 is
now Phase 45, displaced a second time by the phase after them.** They are
ordered smallest-and-most-unfair first, then the
two that need design, then the palette last, because a pass over every white
surface should come after the phases that add surfaces.

### Phase 40 — Your own seat ✅
Three asks, all about the half of the screen that is yours — the least
served part of the table. None of them changes a rule, and none of them is
hard; what they have in common is that the seat you actually sit in is
treated as a spectator's.

- **The clock you can read.** Phase 36 gave the human turn a clock and drew
  it in two places: the ring around the ficha of whoever is up, and — for
  your own turn — a bar that drains behind the words «Tu mano». Online, the
  owner sees the first and not the second. **You can watch everybody's time
  run out except your own,** which is the one that costs you a turn. Find
  out first which it is — not rendering, or rendering and invisible; both
  are plausible from the code, since `relojPropio` is true only on server
  tables (`useMesaRemota`) and the mark it produces is a translucent wash
  behind a heading in a scrolling strip. The fix is the same either way:
  **your own countdown should be as loud as the one drawn on other people**,
  and drawn where your eyes already are on your turn, which is your hand and
  not the far side of the table. Nothing about the mechanism changes — the
  duration and the start line still come from the server (Phase 36's
  negative delay), so what you see agrees with what everyone else sees
  draining.

- **The hand you can arrange while others play.** Waiting is when you have
  time to think, and it is exactly when the hand goes rigid. The intent is
  already in the code — `AccionesDeMano` carries the comment "always
  available: it changes nothing about the game, so there is no reason to
  lock it to your turn" — and one line defeats it: `onCarta` is passed only
  when `esTuTurno`, so off your turn you cannot **select**, and everything
  except the two sort buttons needs a selection. Gathering, sliding, pinning
  a bloque: all unreachable while somebody else thinks. **Selecting is not a
  move** — it touches nothing the referee judges — so it should work
  whenever the hand is on screen, and the selection you built while waiting
  should still be there when your turn arrives, ready to be discarded or
  bajado.

- **The controls that do not need a swipe.** In portrait the hand's heading
  row is one line that does not wrap: the instruction («Toca el mazo o el
  descarte para robar.»), then «Tu mano», then the arranging controls — and
  on a phone held upright the instruction eats the row and pushes the
  controls off the right edge, so grouping, sliding and pinning are reached
  by scrolling sideways to find them. **The row belongs to the hand's
  controls.** Take the instruction out of it. If a hint survives at all it
  belongs where the game already narrates itself — the info strip along the
  felt — and never in competition with the buttons. Phase 45's hint for new
  players inherits that constraint rather than reopening it.

**Done when:** on a phone held upright, at a real online table: you can tell
how much of your turn is left without looking at anyone else's ficha and it
agrees with what they see; you can select, gather, slide and pin cards while
another player is thinking, and the arrangement is still there when your
turn comes; and every one of those controls is on screen without scrolling
to it.

**Done.** Measured on a 390 × 844 viewport at a two-human table, which is the
only kind that has a human clock at all — and that turned out to be the whole
of the first ask.

- **The clock was rendering. It was off the screen.** `relojPropio` was set
  and the badge was draining, but the heading row was a sideways scroller and
  «Tu mano» — the thing the wash sits behind — had been pushed past the right
  edge by the instruction in front of it. So the third ask was the cause of
  the first, and the two were one fix. The ring is there on merit rather than
  necessity: it is 18 px beside the badge, drawn by the same `AnilloDeReloj`
  the fichas use, from the same `Reloj` — measured at 45 s with a −0.19 s
  delay while the seat across the table showed the same countdown.
- **The row wraps now instead of scrolling.** The heading and the controls
  never shrink; whatever is passed in beside them takes the leftover width
  and drops to a second line when there is none. A long aviso costs 22 px of
  height while it is up and is readable in full, which is better than the
  truncation it used to get — and the controls do not move for it.
- **Selecting off-turn was one conditional.** `useMano` never checked whose
  turn it was; `Tablero` withheld `onCarta`. Measured while seat 1 was
  thinking: twelve cards selectable, two gathered and slid left, pinned into
  a bloque — and nothing that would be a move on offer, because `Controles`
  still asks whose turn it is.

**Learned:** three complaints, two causes. The instruction line was not
merely in the way of the controls, it was hiding the clock as well — worth
remembering the next time something is reported invisible on a phone.

### Phase 41 — A turn you can follow ✅
The complaint, in the owner's words: *de repente te aparece que ya el jugador
botó y cogió.* Two causes, and they compound.

- **The server plays a whole turn at once.** A bot's turn comes *due* and
  `avanzar` applies every move of it in one write (`lib/server/juego.ts`),
  so the next poll is handed draw, bajada and discard as a single jump. The
  local home does the opposite: Phase 21's `tiemposDeMoves` spreads the same
  moves across the bot's seconds precisely so the turn can be watched.
- **The client narrates only the last one.** `useMesa` animates the newest
  relato and drops the rest on purpose — "catching up on several at once
  should land the table where it is now, not replay the last few seconds."
  That was the right call for a reload. It is the wrong one for a turn that
  happened while you were looking at it.

The fix has a server half and a client half, and the phase should do both:
**pace the bot's turn on the server** — one move due at a time, the seconds
divided the way Phase 21 divides them, so the intermediate states genuinely
exist for a poll to find — and **queue the narration on the client**, so
several relatos arriving together are told in order at a readable pace
rather than all but one thrown away. Keep the drop for the case it was
written for: catching up after a reload, or a gap long enough that replaying
it would be a lie.

One constraint is not negotiable and belongs in the write-up: **the view
cannot be rewound.** The engine has already moved the card by the time the
client hears about it, so the pacing is presentation, and the mesa may show
a result a beat before the story finishes telling it. Decide how much of a
beat is honest.

This is also the first thing that reopens **Phase 38**, which measured
polling and kept it. The answer may well be *poll faster while somebody else
is thinking* rather than a new transport — a 1.2 s interval is invisible on
your own turn and is exactly the wrong grain for watching someone else's.
Measure before reaching for WebSockets.

**And the other half of following a turn: say what landed.** Every card put
on the mesa during a turn is **marked — gold — until that turn ends**:
whatever is bajado, whatever is added to somebody else's grupo, the card
that pays for a freed comodín. It answers the same question the travelling
card answers for the piles, and it answers it for your own plays too, which
is the cheapest way to see that what you tapped went where you meant.

The mark cannot come from the relato: `agrega` names cards as prose («J♥»)
and `bajada` does not name them at all. **The mesa itself is the source** —
grupo cards carry ids, the view carries the mesa, and a diff against the
mesa as it stood at the start of the current `numeroDeTurno` is public
information by construction, so it works in both homes and tells no secrets.

**Done when:** you can sit through another player's whole turn — a bot's or
a person's — and see it happen in the order it happened, and when it is over
the mesa still shows, in gold, exactly what that turn put there.

**Done.** Both halves, and a third thing the first two made necessary.

- **The server divides the turn.** `avanzar` runs the same `tiemposDeMoves`
  the browser has used since Phase 21, as deadlines rather than timers: move
  *k* of *n* is due at its share of the allotment, a request plays only what
  is due, and a turn left half-played keeps its start line so the rest comes
  due to whoever asks next. The last move still lands at the end, so a turn
  takes exactly the seconds the lobby set. The bot is re-decided from where
  the turn stands rather than remembered — it is pure, so the resumed turn is
  the one that was interrupted.
- **The write became a compare-and-swap.** Pacing multiplies the windows in
  which two watchers find the same move due, and the loser used to overwrite
  the winner — briefly taking a move back. The update is now conditional on
  the state it was computed from still being the stored one, and the loser
  reads the winner's answer. No new column: the state is its own version.
- **The client tells the story rather than displaying it.** `useMesa` counts
  what has been told; the rest is a queue, 750 ms a line and 300 ms while
  catching up, and past five waiting it lands where the table is — Phase 22's
  instinct, kept for the reload it was right about. The travelling card is
  fired by a line being *told*, not by the log growing, so animation and words
  stay in step.
- **And the poll rate follows the wait**, which is Phase 38 reopened and
  answered without touching the transport: 500 ms while another seat is
  playing, 1500 ms on your own turn, when nothing can change without you. On
  balance it is not more polling — only one seat is in turn at a time, and
  that is the seat that slows down.

**Measured at a two-human table with three-second bots.** Every bot turn now
reaches the screen as two separate showings about a second apart — *El
Codicioso 1 robó del mazo*, then *El Codicioso 1 botó J♥* — where before both
landed in the same frame and only the second was ever shown. A poll costs 4 ms
with the bot simulation that now runs on every read.

**The gold is derived from the mesa, not from the log**, because `agrega`
names its cards as prose and `bajada` does not name them at all. The base is
taken at each turn change from the mesa *as it stood at the look before*,
which is what keeps a whole turn's work marked in the case that motivated the
phase: when the turn number and the new cards arrive together, measuring
against the current look would erase the mark in the same frame it appeared.

**What is honest about the beat.** The queue paces the telling, not the game:
the view has already moved, so the mesa can be one line ahead of the words
naming the move that changed it. That is the price of a story told in order
and it is cheaper than no story.

**Verified by test rather than at the table:** the gold itself. Its derivation
is pinned by three cases against the real hook — a grupo growing mid-turn, a
whole turn arriving at once, and the mark clearing when the next turn passes —
and its rendering by two more. Nobody has yet sat at a live table and watched
an opponent bajarse in gold; a bot lays down around its twenty-sixth turn,
which is a long time to hold a browser open.

### Phase 42 — What it was won with ✅
Somebody goes out and the table is gone: `FinDeRonda` replaces the whole
screen with the score. You never see the mesa that ended the ronda, nor the
play that closed it — and going out on a ligada (Phase 26) means the winning
card can be a single card on somebody else's grupo, which is exactly the
thing everyone wants to look at.

The obstacle is structural and worth naming before any UI is drawn: **the
engine closes the ronda and deals the next one in the same move.** By the
frame the client learns a ronda ended, `vista.ronda` is already the next
reparto — and a poll can skip the closing state entirely, so even
remembering the previous render does not save it online. So the closing mesa
has to be **kept, not caught**: `Marcador` grows a snapshot of the mesa as it
stood when the ronda closed, and the historial carries it — which means the
engine, the persisted partida, and every device reading them agree on what
the final table looked like.

With that in hand the pause gets its first step: **the mesa as it ended,
before the score.** Whoever won, what they went out with, and — for free, if
Phase 41 lands first — the last turn's cards still in gold. Then the
scoreboard, on a tap, the way it works now.

**Done when:** a ronda you did not win ends and you can study the final mesa
for as long as you like, see which grupo the winner's last card went to, and
only then move on to the score.

**Done.** The obstacle was the one the phase named, and the fix is the one it
proposed: `Marcador` carries a picture of the mesa as it stood when the ronda
closed, plus `cierre` — the cards the winner's last turn put there, which is
the answer to *con qué*. Both are optional, so a partida saved before they
existed opens and goes straight to the score, as it always did.

- **It is a turn, not a move — and the first attempt got that wrong.** The
  diff was taken across the closing move, which is exact and useless: going
  out is usually *bajarse and then botar*, so the move that ends the ronda
  touches the mesa not at all and the screen marked nothing at all. The owner
  found it in a real game. What the ronda carries now is `puestas`: the cards
  the turn in play has put on the mesa, accumulated in `apply` — the one door
  every move goes through — and **stamped with the turn they belong to rather
  than cleared when the turn ends**, because the last act of a winning turn is
  a discard, and a discard advances the count before anyone has looked. At the
  close, `cerrarRonda` reads it. Empty for tablas, and for a winner who put
  nothing down on the way out; the screen says so in words instead.
- **The pause opens on the table.** «Ver el puntaje» is one tap away and
  «Volver a ver la mesa» comes back, so the score is behind the mesa rather
  than instead of it. The snapshot is drawn with `GrupoEnMesa` on the same
  felt and with the same deck, and the comodines wear the faces of the ronda
  that ended rather than the one already dealt behind it.

**A privacy test caught something worth writing down.** The existing guard —
no payload may contain a card id belonging to another seat's hand — went red,
because **card ids repeat from one reparto to the next**: `J-hearts#0` names
the first J♥ in every deal, so a card photographed on last ronda's mesa shares
its id with whoever holds that card now. Nothing is leaked (a photograph of a
finished ronda says nothing about this one, and everything in it was face up
when it was taken), so the guard now covers the live view and exempts the
historial, in writing. What keeps it honest structurally is that the snapshot
is read from `grupos` and never from `hand` — pinned by its own test.

**Seen working, not only tested:** two closes in a real browser at 390 × 844.
A ronda closed by ligando rings the 7♦ on the trío it joined; a ronda closed
by bajarse-and-botar rings all six cards of the two tríos that went down, and
leaves the escala somebody else laid two turns earlier unmarked.

### Phase 43 — The white you choose ✅
The owner tuned the white by night, over a run of commits, and the result is
right in the dark and too dim in daylight. Turning it up puts the lamp back
in your face at night. **This is not a setting the theme can decide** — it is
ambient light, and the phone is in a different room every time.

So: **one control for the white, and one white for everything.** A slider —
or whatever reads best on a phone with one thumb — that moves the brightest
tone the app uses, and moves it *everywhere*: text, card faces, the pips,
buttons, borders, the marks on the felt.

That last word is the work. Today there is no single white to turn. Dark
mode defines a family of near-whites by hand (`--foreground` at oklch 0.79,
`--primary` at 0.62, `--muted-foreground` at 0.6, and the deck's
`--carta-tinta`), and roughly thirty literal `stone-*` utilities are
scattered through the components besides. **Unify first, then expose:** one
token for the white with the rest derived from it by ratio — the way
`--carta-md` already generates every card size — and the literals folded in.
Then a slider is one variable, and a value stored per browser and applied
before paint, exactly the way `components/tema.tsx` already lands the theme
class without a flash.

Keep the range honest at both ends: the bottom of the slider must still pass
contrast against the near-black ground, and the top must not be pure white
on the felt.

**Done when:** one control, moved with a thumb, visibly changes every white
on the table at once — text, cards and buttons together, with none of them
left behind — the choice survives a reload, and the same phone can be read
outdoors at noon and in a dark room without touching anything else.

**Done.** The slider was the easy half, as expected. The work was that there
was no white to turn.

- **One number, everything else a distance from it.** `--blanco` is the
  lightness of the brightest ink; `--tinta`, `--tinta-suave`, `--tinta-tenue`
  and `--linea` are written as `calc()` offsets, the dark theme's foreground,
  primary, muted and ring are written the same way, and the dark deck's
  `--carta-tinta` is simply `--tinta-suave`. The offsets were read off the
  values already in the file, so at the default the palette is byte-for-byte
  the one the owner tuned at night — this phase changes nothing until the
  slider is moved.
- **The literals are gone**, or rather sorted: about thirty `stone-*`
  utilities were inks and became `text-tinta`, `border-linea` and friends
  through `@theme inline`; the rest were **grounds** — `bg-stone-950`, the
  ficha, the felt's chips — and stayed, because a dark table is a dark table
  however bright its ink.
- **It is not a theme, and it is not the theme's.** What changes is the room,
  not the hour, so the light theme's near-black text is untouched and the
  table — dark in both themes — carries the same ink family either way.
- **Two controls, one number.** Beside the theme switcher in the header, and
  inside the game's menu, which is where you notice it. Both read one
  module-level store, so they cannot disagree. The value lands on `<html>`
  before the first paint from a script at the top of the body — Phase 12's
  no-flash discipline, for the same reason.
- **The ends are held.** 0.72 to 0.94: below that the dimmest ink stops
  clearing the near-black ground, above it the felt gets the lamp the whole
  palette was tuned to avoid. Anything else — a hand-edited key, a NaN — is
  clamped or ignored.

**Measured in the browser, dark theme, one partida open:** moving the slider
from 0.79 to 0.94 took the body text 0.79 → 0.94, the filled slabs 0.62 →
0.77, the felt's labels 0.71 → 0.86 and the card pips 0.71 → 0.86, all in the
same frame. The choice survives navigation and reload.

---

## Asked for after the list shipped

### Phase 44 — Which tables are still open ✅
Asked for after a suspicion, and the suspicion was right. **Measured on the
live database while writing this:** thirteen partidas, **all thirteen still
`jugando`**, none ever `terminada`, and **nine of them with no human left in
them at all** — a person pressed Salir, three or five bots stayed, and the
table has been sitting there since. Two of the nine had been written to
twelve minutes earlier.

Four things are true, and only the third costs anything:

- **A partida ends when it runs out of *seats*, not out of *people*.**
  `abandonar` closes a table when fewer than `MIN_PLAYERS` seats are still
  active, and a bot is an active seat. So the last human leaving a table of
  three bots leaves a partida that is, by the row's own account, in progress.
  A table of bots alone is not a partida — Phase 39 even measured that two of
  them can fail to finish a ronda at all.
- **Nothing ever deletes anything.** No sweep, no expiry, and `fase` has never
  once reached `terminada` in production. A code is unique among live
  partidas, and nothing ever stops being live.
- **A tab left open keeps a table playing.** `leerMesa` advances whatever is
  due for *any* request that names a seat at that table — including a seat
  that retired. So a phone in a pocket with the page still open drives bots
  and fires human timeouts at a table nobody is watching. That is the one
  that spends anything: writes, function time, and a game that plays itself
  out in front of an empty room.
- **And dev and production are the same table.** There is exactly one Turso
  database and all three Vercel environments point at it, which is why the
  list looks the way it does: those thirteen are dev's and production's,
  mixed. `.env.turso` warns about precisely this hazard for local development
  and it is true of the deployed dev branch as well.

**The recommendation, and the shape of the phase.** A super user is the right
instinct and the wrong half to build first: a panel where the owner closes
tables by hand is a chore, and a chore is a thing that stops being done. So
the rules come first and the panel comes second — the panel is for *seeing*,
and for the exceptions.

- **A partida with no human in it is over.** Count people, not seats. The
  last person out turns off the light.
- **A retired seat's poll does not advance anything.** It may still read —
  looking at a table you left is harmless — but it stops being the clock.
- **A partida nobody has touched in a day is closed**, swept whenever
  somebody opens the door rather than by a timer: a quiet partida is by
  definition one nobody is asking about, so lazy enforcement alone can never
  reach it, and the cheapest thing that does reach it is the next person who
  arrives. A lobby that was never dealt is deleted outright; a partida that
  was played is marked `terminada` and kept.
- **Then the panel.** Every partida with its age, when it was last touched,
  who is at it — human, bot, or gone — what phase it is in, and a button to
  close one. Behind a secret held in an environment variable and checked on
  the server: there are no accounts in this game and there will not be any,
  so the whole of "super user" is one value the owner knows. Not a role, not
  a table, not a login.
- **`Asiento.ultimaSenal` is in the schema and has never been written.**
  Presence was designed in Phase 37 and left unwired. Wiring it is what lets
  the panel answer the only question that matters — *is anybody actually
  there?* — instead of guessing from timestamps.

**One decision belongs to the owner, not to this phase:** whether dev gets its
own database. It costs one `turso db create` and two environment variables,
no code, and it is what stops test partidas from ever appearing beside real
ones again. The alternative — one database, told apart by a column — is more
code and still one list.

**Done when:** the owner can open one page, see every partida that is still
open with enough to tell the live ones from the abandoned, and close any of
them — and the list stays short by itself, because a table whose last person
left is already closed by the time it is looked at.

**Done.** Three rules and a page, in that order, plus the environment split
the owner chose while it was being written.

- **The last person out turns off the light.** `abandonar` counted active
  seats and a bot is one; it counts people now. Nine of the thirteen tables
  that prompted the phase were exactly this case.
- **A seat that left is no longer the clock.** `leerMesa` still serves the
  view to a retired seat — reading a table you left is harmless — but it
  advances nothing. Pinned by a test where a bot's two seconds and a person's
  forty-five are both two minutes overdue and *nothing lands* until a seat
  that is still there asks.
- **Silence closes a table.** Six hours deletes a lobby that was never dealt;
  a day marks a played partida `terminada` and keeps it, because the score of
  a real game outlives the row it costs. Swept by whoever opens the door,
  which is the only way to reach a partida nobody is asking about — the lazy
  enforcement everything else runs on cannot, by definition. At most once
  every ten minutes per instance, since the door is opened far more often than
  tables go stale.
- **And the sweep applies the first rule backwards.** Checking what it would
  do to production turned up a hole: *silence is measured by the last write*,
  and the zombie tabs were writing. So the nine tables whose people had all
  left would have sat there for ever, warmed by the very polls that made them
  a problem. The sweep closes a `jugando` partida with no active person in it
  regardless of its age — which is the same sentence as the first rule, said
  about the past.
- **`ultimaSenal` is written at last.** Declared in Phase 37 and never filled
  in. A read refreshes it at most every thirty seconds, so presence costs one
  write a minute per player rather than one per poll, and the panel can say
  *who is actually there* instead of inferring it from a table that moved —
  which is no evidence of a person at all, since bots move on their own.
- **And the panel**, at `/panel`, behind `CLAVE_DEL_PANEL`. No variable, no
  panel: a deployment where nobody chose a key does not have a door. The key
  itself is the cookie, httpOnly and six hours long, and **every action checks
  it again** — a Server Action is a POST anybody can send, and the page having
  rendered is not evidence about the caller.

**Dev got its own database, which was the other half of the mess.** One Turso
database served all three Vercel environments, so dev's test tables sat in
the same list as real play — and `mazo-dev` now backs Preview and
Development. Same group, same region: no new location, no code, two
environment variables.

---

## Closing Milestone 4

### Phase 45 — Rough edges ✅
*Was Phase 40, then 44; displaced twice, by two lists from real play.*

A hint for new players and an in-game rules summary. Card animations were
pulled forward into Phase 22 and the end-of-game screen into Phase 42; what
is left here is the mesa that runs off the right edge when six players are
deep into a partida — Phase 17 left it scrolling sideways, which is the
honest minimum and not an answer.

Whatever the hint turns out to be, it does not go back in the hand's heading
row: Phase 40 cleared that row for the arranging controls because upright
they were being pushed off the screen.
**Done when:** someone who has never played Carioca finishes a bot game without
asking for help, and a full mesa can be read without scrolling to find it.

**Done.** Three things, and the first of them is the phase's real discovery:
**«a hint» and «a rules summary» are not two halves of one feature, they are
two different features for two different moments.** Nobody reads a manual
before a game, and the moment help is wanted is mid-turn with the cards
already dealt. So one thing carries the first partida and the other answers
what is asked afterwards, and neither pretends to be the other.

- **La guía names the next move, and only the next move.** One line — *Roba:
  toca el mazo o el descarte* → *Escoge 3 o más cartas que formen un grupo y
  toca Armar* → *Bota una carta para terminar* — derived in `lib/guia.ts`
  from what the table already knows. Pure, so it is tested without a screen,
  and so it can never name a disabled button: the case it exists for is the
  rule a beginner breaks first, *the turn you bajaste the mesa stays shut*,
  and there the line says to discard rather than pointing at a mesa that
  would refuse. It says nothing at all on somebody else's turn.
- **It is on by default and turns itself off after one finished partida** —
  the owner's choice. The switch in the menu is the last word: the setting is
  stored absent/sí/no rather than as a boolean, and self-silencing is only
  allowed to write over *absent*. A person who asked to keep it keeps it.
- **Where it goes, and what it costs.** Phase 40 forbade the hand's heading
  row and was right to. It goes in the info strip, in the amber the table
  already uses for *this is you and it is now*, and while it is up it takes
  the relato's place — because on your own turn the next move beats a report
  of the last one, and the relato is one tap away in the historial. The trade
  is bounded to a first partida by construction.
- **«Cómo se juega» is one component with two entrances.** The page at
  `/como-se-juega`, linked from under the contract list on the home screen —
  which had been naming the contracts and explaining none of them since
  Phase 14 — and the same content over the felt from the partida's menu.
  Every shape the game has a word for is drawn as actual `<Carta>`s on the
  actual felt, including the comodín showing the rango it stands for, because
  *four or more consecutive cards of the same suit* is a sentence and
  `4♠ 5♠ 6♠ 7♠` is the thing itself.
- **In the menu it sits at the bottom, next to the buttons.** Found by
  opening it: the panel autofocuses «Seguir jugando» and the view goes with
  it, so on a phone lying down anything at the top of that panel is something
  you must already know is there. These two are for the person who does not.

**And the mesa fits now.** Phase 17's sideways scroll is gone. The grupos wrap
in both orientations, and the cards shrink by grupo count in steps —
`escalaDeMesa`, four ratios of `--carta-md` — with the grupo titles and half
the padding going at the first step, since the cards say what the title says.
One knob, the way the whole table has been drawn since Phase 18.

Measured rather than reasoned about, on an 844×390 landscape phone and a
390×844 upright one:

| Grupos | Ratio | Desborda |
| --- | --- | --- |
| 6 — a table of three, unchanged | 0.52 | no |
| 18 — six players, *tres escalas* | 0.37 | no |
| 24 — six players, four escalas each | 0.31 | no |

Eighteen is what the default contracts can actually produce; twenty-four is
past anything contract 8 could ask for, since a trío is three cards and an
escala four. Neither scrolls in either direction, and the corner of every
card still carries its rango and its pinta. The final mesa (Phase 42) shrinks
by the same rule, so the snapshot of a won table fits the screen that took it.

### Phase 46 — A table worth sitting at ✅
*From real play: a six-player partida on a phone lying down, and the owner's
screenshot next to a poker table from Plato. «Se ve pobre, se ve barato, se
ve feo.»*

The screenshot showed what Phase 45's measurements had missed, because they
were taken on an 844×390 box and the phone had a browser bar: 720×287.

- **Five names in one row ran into each other**, every ficha said «E», and
  the fans of backs were smears of red.
- **The mesa overflowed upward**: `align-content: flex-end` on an
  overflowing box pushes the first row out of the top, where no scroll can
  reach it — under the seats' names.
- **The whole app was in Times.** `--font-sans: var(--font-sans)` in the
  theme block referred to itself, so Geist never applied and every browser
  fell back to its serif. The single largest reason it looked cheap.

What changed:

- **A felt and a rail.** Green baize lit from the middle, a wooden rail with
  a brass line, a dim room around it. The table is dark in both themes, as it
  always was; now it is also a table.
- **Rivals sit on the rim.** The far edge and, from four players up, the two
  sides (`lib/asientos.ts`): the next player on your right, the one before
  you on your left. A seat is a ficha in the seat's own colour, with the
  initials that tell bots apart («C3», not «E»), a badge counting their hand,
  a tick once they are down, and the name in a pill underneath.
- **The mesa is measured, not guessed.** `lib/ajuste-de-mesa.ts` takes the
  lane's size in pixels and returns the largest card height at which every
  grupo fits, wrapped. Phase 45's step table stays only for the final-mesa
  snapshot. No titles on the live mesa: the cards say what they said. The
  contract name is printed faintly on the felt behind the grupos.
- **Your side has no panel, and three clusters instead** (revised after
  the owner's first look on the phone, which found the controls scattered):
  where you draw — mazo, descarte, and «Ver» for the descarte right above
  the pile it opens, never on it; your hand, with its count and the
  arranging controls on the hand's own top-left corner; and the turn's
  buttons under the right thumb, grey until they can be pressed. Rivals'
  names dropped a size.
- **Second look, second round:** «Tu mano» on an orange slab was the
  loudest thing on the table and said nothing, so the hand's line is quiet
  now — «Tu turno» only when it is, and «13 cartas · 138 pts» in grey. The
  guía and relato moved from a centred pill to a small note in the
  bottom-left margin. A selected card used to be cut off by the line above
  it (the hand's row scrolls sideways, and a scroller clips upward too); the
  lift is now room reserved in the row. And the hand fans tighter as it
  grows (`solapeDeMano`), so thirteen cards fit instead of scrolling —
  never past the point where a card's corner stops showing.
- **Card backs look printed**, and a selected card lifts with a blue ring
  (gold stays «new»).

Measured on /mesa/llena, the visor this phase added (a bot partida frozen at
its most crowded, `?grupos=3` for the eighteen-grupo table):

| Screen | Grupos | Card height | Desborda |
| --- | --- | --- | --- |
| 720×287, lying down with the browser bar | 18 | 30 px | no |
| 720×287 | 8 | 46 px | no |
| 390×760, upright | 18 | 46 px | no |

Upright works but is second-class: the far edge's names truncate at 390
wide and a hand of twelve scrolls. Landscape is how the game is played.

---

## Milestone 5 — More ways to play

*Asked for by the owner on 2026-09-28, after v1.0.1. Ordered by the owner:
the strict bajada first, the escalera levels second, the comodín gallery
last and not a priority.*

### Phase 47 — La bajada estricta ✅
Some tables play that you lay down **exactly** the contract and not a card
more, and the owner wants to offer it. A per-partida choice on the setup
screen, beside *con/sin comodines*, with two options:

- **Libre** — how it is played today, and the default: a trío may be laid
  down with three or more cards and an escala with four or more, and a
  bajada that runs big enough to use the whole hand goes out on the spot.
- **Estricta** — each grupo in the bajada has **exactly** its minimum size:
  **3 cards per trío and 4 per escala**. *Dos tríos* is laid down as six
  cards, never seven.

Like the contract list, the choice is part of the partida's identity: visible
in the menu, never changed mid-game, and carried by the server so every seat
plays under the same rule.

Settled with the owner (2026-09-28):
- **Only the bajada is strict.** On later turns a player adds cards to
  grupos (theirs or anyone's) exactly as today, so a trío laid down as three
  can grow to five by agregar.
- **Comodines count toward the size** — a trío of `7 7 comodín` is three
  cards.
- **The bots** must know the rule: El Codicioso and the personalities build
  bajadas that are legal under it (a bot that cannot bajarse is worse than a
  bot that plays badly).

Written into carioca-rules.md first, then coded — the rules document is the
authority, and «any rule discovered to be missing is written there first».

**Done.** `PartidaConfig.bajada` (`'libre'` by default, absent on old
partidas and read as libre) reaches every ronda as `bajadaEstricta`, and the
referee refuses an off-size grupo with `BAJADA_ESTRICTA`. The lobby offers
*Cómo se baja: Libre / Estricta*; the menu and the host's summary say which;
the guía asks for «un trío de 3 cartas o una escala de 4»; and Armar refuses
to set aside a grupo of the wrong size with a sentence, before the referee
ever sees it. The bots needed nothing: they always searched minimum-size
grupos, and a hundred strict partidas with every personality at the table
finish with no move refused.

One bug found by playing it rather than by the tests: a table of one person
and bots is played in the browser (Phase 34), and that path rebuilt the
config field by field — the strict choice reached the server and was lost
there, so the table dealt libre. It now passes the rule through, and a test
pins that path.

### Phase 48 — Las escaleras ✅
The contracts past 8, pending since Phase 0 and now defined by the owner:
four levels, **selectable like every other contract**, in this order in the
catalog after *Cuatro tríos*:

| # | Contract | What it takes |
| --- | --- | --- |
| 9 | **Escalera sucia** | All thirteen rangos, 2 through A, none repeated. Pinta does not matter. |
| 10 | **Escalera pintada** | The thirteen rangos, 2 through A, **alternating red and black** card to card. |
| 11 | **Escalera color** | The thirteen rangos in **one colour**: all red (♥ and ♦) or all black (♠ and ♣). |
| 12 | **Escalera real** | The thirteen rangos in **a single pinta**. |

An escalera **is won with 13 cards**: a player holding twelve draws the
thirteenth and lays all of it down at once, which empties the hand and wins
the ronda — there is no discard and no later turn. That is why these never
fit the `{trios, escalas}` shape and why the Pending section held them back:
it is a new kind of contract in the engine, not a new row.

Settled with the owner (2026-09-28):
- **An escalera is laid down whole**, all thirteen cards in one move, never
  card by card — and laying it down wins the ronda. The player holds twelve;
  the thirteenth is drawn as always, from the mazo or the descarte.
- **Validation: every rango from 2 to A is there, none repeated.**
- **Comodines play, as many as the hand holds** — the exception to the
  *at most one comodín* of every other bajada (the owner's correction,
  after the first build allowed one). Each stands in for one missing rango,
  and in the pintada, color and real for whatever colour or pinta its place
  calls for.
- **Pintada: the colours alternate along 2→A** — red being ♥ and ♦, black
  ♠ and ♣. Either start is valid: 2 red, 3 black, 4 red, 5 black… or 2
  black, 3 red, 4 black, 5 red…
- **Color**: all thirteen red, or all thirteen black. **Real**: all thirteen
  of one pinta.
- **Defaults**: off, like *Cuatro tríos* — the players switch them on.

Written into carioca-rules.md (retiring the Pending section), then coded:
engine validation, the setup screen's list, the bots (at minimum: never
throw away a card they need, and recognise a complete escalera in hand), and
the table — an escalera laid down is thirteen cards on the mesa at once.

**Done.** `lib/engine/escalera.ts` validates the four levels
(`ordenarEscalera`) and places the cards 2 → A with the comodín in the gap;
`Escalera` is a third kind of grupo, and in an escalera contract the referee
takes exactly one, the whole hand, and the empty hand wins the ronda through
the rule that already crowned any emptied hand. Contracts c9–c12 are in the
catalog, off by default. Every bot plays escalera rondas with one shared
strategy — how many of the thirteen places the hand covers
(`cubiertasDeEscalera`), taking the descarte only when it raises that and
throwing the card whose loss lowers it least. Over 200 bot partidas: sucia
won 200/200 rondas, pintada 198, color 198, real 174 — the rest en tablas.

On the table, an escalera ronda has no Armar and no Bajarme: one button,
«Bajar escalera», lit when the hand is one. The guía says «Junta del 2 a la
A sin repetir», the relato «bajó la escalera y ganó la ronda», and «Cómo se
juega» has a section on the four levels. carioca-rules.md retires its
Pending entry for them.

### Phase 49 — La tabla por puestos ✅
Asked for by the owner on 2026-09-28 and put **ahead of the gallery**: the
scoreboard (*el marcador*) should read as a ranking, not a seating chart.

- **The columns go in standing order**: whoever is winning — fewest points —
  is the first column, second place the second, and so on. If you are in
  third, you are the third column. Ties keep seat order and share a puesto.
- **Your own column is picked out**, from your own app: every seat sees the
  same order, and each sees itself highlighted.

**Done.** `Marcador` orders its columns with `columnasPorPuesto` (fewest
points first, ties in seat order, 1°, 1°, 3° for a tie) and puts the puesto
above each name once a ronda has ended — before that there is nothing to
rank, so the order is the seats'. Every row follows its player's column. The
seat looking at it (`yo`, from the vista's `asiento`) gets an amber tint down
its column and an amber name; the watch page at `/mesa`, which belongs to no
seat, highlights nobody.

### Phase 50 — Todos o ninguno ✅
Asked for by the owner on 2026-09-28, next after the tabla por puestos:
setting up a partida should not take a dozen taps. On the list of repartos,
**one button turns every reparto on and one turns them all off** — except
the first, since a partida needs at least one reparto to be dealt.

**Done.** «Todos» and «Ninguno» sit beside the «Los repartos» heading in the
lobby's ajustes, each greyed out when it would change nothing. «Ninguno»
leaves *Dos tríos* on; from there the host taps on whichever others they
want.

### ~~Phase 51 — La galería de comodines~~ → *After*
Moved to the *After* list by the owner, 2026-09-30: a screen from the
partida's menu showing every comodín face in the gallery. Not scheduled.
Scheduled again on 2026-11-05, as Phase 70 in Milestone 7.

---

## Milestone 6 — Bots de más nivel

*Asked for by the owner on 2026-09-28: «los actuales son bastante
estúpidos, quiero bots de más nivel».*

Settled with the owner (2026-09-28):
- **The order below stands**, 52 through 57, and comes before the comodín
  gallery (Phase 51, still not a priority).
- **Today's bots stay as they are, as the *Fácil* level.** The improved
  play is **new bots, selectable at a higher level** — not an upgrade of El
  Codicioso, El Paciente and El Memorioso. So the Phase 39 rule (a
  personality is a difference of strategy, never of competence) now holds
  *within* a level: the stronger floor is shared by the new bots, and the
  old floor stays under the old ones. Bug fixes like Phase 52 still go to
  every bot — a bot doing what no player would is not a level.

What the code shows today, beyond the bug that opened this milestone:

- **The bajada is the first one found, not the best one.** `buscarAgrupacion`
  stops at the first grouping that satisfies the contrato, whatever it leaves
  in hand — and it will spend a comodín where a natural card would do.
- **Points only break ties.** The discard throws the least *useful* card;
  what it costs to be caught holding a K or an A only matters between equals,
  and nothing scales that with how close the ronda is to ending.
- **A discard never asks who it feeds.** Only the next seat can take it, and
  when that seat is bajado a card that fits the mesa is a gift.
- **No memory across turns**: who took what off the descarte, and what they
  let pass, is public in the relatos and unused.

### Phase 52 — Tomar solo lo que se baja ✅
The owner, at the table: a bot already bajado took a card off the descarte
that did it no good, as if still building grupos in hand. The draw asked
only whether the card *fits* somewhere on the mesa; the turn then unloads
card by card, so another card in hand could take the same slot (two 4♥, one
escala), or the new card could be the one left over when the turn must end
in a discard. It kept it or threw it straight back.

**Done.** `ligaDeInmediato` now plays the rest of the turn against the
view — take it, unload as the bot will — and says yes only if the card ends
on the mesa. Over ~900 bot partidas of 2–5 seats, libre and estricta, with
and without comodines: 17 such draws in 5,515 before, 0 in 5,307 after.

### Phase 53 — El banco de pruebas ✅
Before making bots stronger, a way to tell that they are. `npm run torneo`
plays N seeded partidas with seats rotated and reports, per bot, wins,
points per seat, turn of bajada and rondas that stall — plus the invariants
this milestone keeps finding by hand (no refused move, no bajado bot keeping
a descarte card). Every later phase states its result against it.

**Done.** `jugarTorneo` (`lib/bots/torneo.ts`) is pure and seeded; `npm run
torneo -- --bots a,b --partidas N --asientos n --estricta --sin-comodines`
prints the table and exits non-zero on any falta. A win shared by a tie is
split, so the victorias add up to the partidas finished. The baseline — the
*Fácil* level, 600 partidas each, default contracts:

| Seats | El Memorioso | El Codicioso | El Paciente | Fair share | Faltas |
| --- | --- | --- | --- | --- | --- |
| 3 | 38.2% | 32.6% | 28.9% | 33.3% | 2 atascos |
| 4 | 29.9% | 27.6% | 17.5% | 25.0% | none |
| 5 | 23.3% | 21.5% | 15.3% | 20.0% | none |

At two seats 76 of 600 bot-only partidas stall — the loop Phase 39 left
open on purpose, since a table always has its host at it. Estricta and
libre give identical numbers, and that is correct: these bots only ever lay
down minimum-size grupos, which both rules accept.

### Phase 54 — Un piso más alto ✅
Shared competence for the new, higher-level bots (the owner's decision: the
three current bots stay as they are, as *Fácil*):
- **The best bajada, not the first**: among the groupings the hand allows,
  the one that leaves the lightest, most placeable hand — natural cards
  before a comodín.
- **Points in the discard, under pressure**: dumping expensive cards weighs
  more as the ronda closes — someone bajado and nearly empty, the stock thin,
  the rebarajadas spent.
- **No gifts**: never throw a card that fits the mesa when the next seat is
  bajado, unless nothing else can go.
- **The comodín economy**: when 50 points in hand outweigh what holding it
  buys.

**Done when:** the new floor beats the old one clearly on the bench (the old
bots kept as a reference opponent), with nothing stalling.

**Done — as a new bot, El Calculador** (`lib/bots/calculador.ts`), seatable
from the lobby today; its level label arrives with Phase 57. The *Fácil*
bots are untouched: `buscarAgrupacion` still returns the first grouping,
and the new search (`todasLasAgrupaciones`, `ampliarBajada`) sits beside it.

- **The best bajada.** Every grouping is compared by what it leaves: played
  against the view, clock nudged a turn, a leftover that fits the mesa costs
  a tenth of its points and one that does not costs all of them. Under libre
  each grouping is first grown with every card its grupos take — and a
  bajada that empties the hand goes out on the spot.
- **Points in the discard, under pressure.** Worth in hand is use (progress
  before bajarse, reach on the mesa after) less points × *presión*, which
  starts at 0.15 and rises with being bajado, someone else bajado, someone
  bajado with three cards or fewer, and a thin or rebuilt stock.
- **No gifts.** A card the next seat, bajado, could put down on its turn is
  kept unless nothing else can go.
- **The draw** keeps the *Fácil* bar and adds one case: the card that lets
  it lay down this very turn. The comodín is still never thrown — measuring
  says there is more to gain elsewhere first.

On the bench, 600 partidas at four seats, two Calculadores against two
Memoriosos (the strongest *Fácil*): **33.3% of wins against 16.8%**, 348
points per seat against 414; 32.3% against 17.8% under estricta. With all
four bots at the table it wins 41.5% at three seats (fair share 33.3%),
33.0% at four (25%) and 25.4% at five (20%), and nothing stalls that did
not stall before. Taking each piece out in turn says where the strength
is: without points in the discard it drops to 26.2%; without the gift rule
to 31.8%; with the first bajada instead of the best to 32.6%; without the
pressure scaling to 32.8%. Points were the big miss.

### Phase 55 — La memoria de la mesa ✅
The relatos become the bots' second input — public by construction, so
reading them is not peeking. From them, a running picture of every seat:
what it took off the descarte, what it let pass, how many cards it holds.
Two plays fall out directly: **do not throw the next seat what it is
collecting**, and **do not chase what the previous seat is about to throw**.
El Memorioso grows into this, or a new bot carries it.

**Done — the memory, and a measured no on using it for defence.**
`Bot.decidir(vista, relatos?)` now receives the ronda's relatos in all three
places a bot plays: the server's loop, the browser's (a ref, so the turn is
not rescheduled on every relato) and the bench. `leerMemoria`
(`lib/bots/memoria.ts`) turns them into, per other seat, the cards it took
off the descarte, let pass, and threw — a pass worked out from order: a
draw from the mazo while a known card lies face up. A bot's own relatos are
left out on purpose: the server can resume a half-played bot turn, and
nothing the turn adds may change what it decides.

Then measured, El Calculador against itself fed no relatos (1,600 seats
each, four at a table), holding back what the next seat was seen collecting:

| Weight of the next seat's interest | With memory | Without |
| --- | --- | --- |
| 0.3 | 24.7% | 25.3% |
| 1 | 23.0% | 27.0% |
| 3 | 21.8% | 28.2% |

**Denying the next seat makes the bot worse**, and more so the harder it
denies: a card kept to starve the next seat is points kept in hand and a
hand that moves slower, and the next seat can always draw from the mazo.
Counting cards the way El Memorioso does was tried on the same bot too, and
changed nothing (32.6% against the strongest *Fácil*, 33.3% without). So
El Calculador does not read the relatos, and the defensive heuristic is not
shipped. What the memory is for is Phase 56: a card somebody took off the
descarte is *in their hand*, which is exactly what a bot that imagines the
other hands needs to know.

### Phase 56 — El Tahúr ✅
A bot that simulates. For the three decisions of a turn — take the face-up
card or not, lay down now or wait, which card to throw — it deals the unseen
cards to the other hands many times over (consistent with everything the
seat knows) and plays each deal out quickly, keeping the choice that costs
least on average. The engine is pure and fast enough for it; the budget is
the bot's thinking time, and it must fit in the browser too, where a table
of one person and bots is played.

**Done when:** it clearly beats every other bot on the bench, and the owner
finds it hard to beat at the table.

**Done — for the discard, where measuring said it pays** (`lib/bots/tahur.ts`,
level *Difícil*). Before each discard it takes the three cards El Calculador
likes least, imagines the unseen cards dealt a hundred ways
(`imaginarRonda`: the deck less every seen card — card ids are fixed, so the
unseen set is exact; comodines or not follows from counting the table; and
a card somebody took off the descarte goes back into that hand), plays each
deal to the end of the ronda once per candidate, and throws the one that
left it the fewest points. In the imagined rondas it plays itself as El
Calculador and everybody else with a quick policy (`lib/bots/rapido.ts`),
since they make three moves in four. Drawing, laying down and unloading are
El Calculador's.

How it got there, all on the bench:

| Version | Tahúr | Calculador | Points (T / C) |
| --- | --- | --- | --- |
| 10 deals, draw and discard simulated, full rollouts | 20.5% | 29.5% | 353 / 343 |
| 100 deals, discard only, full rollouts | 27.3% | 22.7% | 328 / 373 |
| **100 deals, discard only, quick rivals (shipped)** | **32.2%** | **17.8%** | **334 / 359** |

(Two of each at four seats; 132 partidas for the first and last, 66 for
the middle.) What decided it was measured offline, on real discards against
a 300-deal "truth": El Calculador throws a different card from the truth in
25 of 63 discards and loses 1.4 points each time; ten deals recover almost
none of that (the noise of a whole ronda swamps it), a hundred recover most.
Simulating the draw was tried and only added noise.

**What it costs.** A discard takes a median 0.23 s, 0.58 s at the 90th
percentile, 1.2 s at worst on a laptop (bundled as production bundles it).
So:
- **In the browser** a local partida plans bot turns in a Web Worker
  (`app/jugar/planificador.ts`), the table keeps animating, and the thinking
  comes off the turn's seconds. This Turbopack copies `new URL('./x.ts',
  import.meta.url)` as a raw file instead of compiling a worker, so the
  worker is bundled by esbuild (`npm run bots:worker`, run by `dev` and
  `build`) into `public/bots.worker.js`; without it, or without Worker
  support, the plan is made on the page as before.
- **On the server**, which re-plans a pending bot turn on every request,
  the Tahúr remembers its last 256 discards by exact situation.
- **The grouping search** now rules out a contrato the hand cannot meet
  with a bit-mask count before searching (`podriaCumplir`) — checked equal
  to the old search on 160,000 hands, and three in four searches skipped.
- **The bench** splits across processes: `npm run torneo -- --hilos 11`,
  same numbers as one process.

Not done, and worth knowing: the long soak tests seat only the quick bots;
El Tahúr has its own short partidas in the suite.

### Phase 57 — Niveles en la sala ✅
The lobby says how strong each bot is — *Fácil*, *Normal*, *Difícil* — next
to its name and description, and the default seat is whatever level the
owner chooses. The old, simple bots can stay as *Fácil*.

**Done.** `Bot.nivel` — `facil`, `normal`, `dificil` — with El Codicioso,
El Paciente and El Memorioso as *Fácil*, El Calculador as *Normal* and El
Tahúr as *Difícil*. The lobby's picker groups them under those three names,
and the line under each seat reads «Difícil · Antes de cada jugada se
imagina la ronda…». The seat a new bot takes is still El Codicioso, *Fácil*,
until the owner says which level a table should start with.

---

## Asked for after v1.3.0

*The owner, 2026-09-30, after playing v1.3.0. Both are about the table
showing a move the way it happened; neither changes a rule. Listed in the
order the owner gave them. The comodín gallery (Phase 51) stays behind them,
not a priority.*

### Phase 58 — Lo que llega a la mesa se ve llegar ✅
Laying down and adding to a grupo happen **instantly**: the grupos simply
appear on the felt, and a card added to somebody's escala is just there.
Only drawing and throwing travel today — `viajeDeRelato` (`app/jugar/
useMesa.ts`) makes a trip for `mazo`, `descarte` and `bota` and returns
null for `bajada`, `agrega` and `comodin`. So:

- **A bajada** travels: the grupos go from the player's seat to their place
  on the mesa, card by card or grupo by grupo, in the same public way the
  rest of the table moves.
- **An agregar** travels from the player's seat to the grupo that received
  it, and **freeing a comodín** sends the paying card from the seat into its
  place. (The comodín itself does not travel: the rules move it to an end of
  the same escala, so it never leaves the mesa.)
- The landing is visible: the grupo that just grew is marked the way a new
  grupo already is on a closed mesa (Phase 42's ring), so the eye finds it.

Open with the owner: how long each trip takes when several land in one turn
(a bajada of three grupos followed by two agregars) — played one after
another, the turn's seconds can run out before the story does.

**Done.** `viajeDeRelato` makes a trip for `bajada` (a fan of one face per
grupo, seat → the seat's first grupo), `agrega` (the added cards, seat →
the grupo holding them) and `comodin` (the paying card, seat → its grupo).
Grupos on the mesa carry `data-grupo="${seat}-${index}"` for the flight to
aim at, and the landing is marked by the Phase 41 gold that already rings
what a turn put down. The open question settled itself: trips play one per
line of the story, at the story's pace, so a busy turn takes as long to
tell as it always did — the cards just move now. A thrown comodín also flies
for the first time: the relato calls it `comodin` and the reader only knew
`★` and `**`.

### Phase 59 — Primero el viaje, después la carta ✅
Playing against bots with little thinking time, **the thrown card appears
on the descarte before the animation of throwing it**. The cause is in how
the trip is drawn: `CartaViajera` animates *after* the state has already
moved («the table catching the eye up»), and the descarte pile draws from
the state. The relatos are told at a steady pace, so when a bot's moves land
close together the telling falls behind, and the pile shows each card before
its trip has been told — a card lands, and then a copy of it flies in.

The fix is to hold the piles (and, with Phase 58, the mesa) to what has been
*told*, not to what has *happened*: a card joins the descarte when its trip
ends. The state stays the truth; what is drawn waits for the story. Done
when, at the shortest bot time, every thrown card flies first and lands
second, for bots and people alike, in both homes.

**Done.** `rebobinar` (`lib/rebobinar.ts`) takes the view back by the moves
not yet landed — the lines still queued and the one in the air: a thrown
card comes off the descarte, a taken one goes back on it, the stock and the
seats' counts step back, and cards a bajada or an agregar put on the mesa
are *hidden, not removed*, so the mesa keeps their room and does not jump.
Each step checks the view agrees before undoing anything; the reader's own
hand is never rewound. `useMesa` counts a line as landed when its flight
ends, and a flight told while a queue is catching up lasts exactly the
catching-up beat (300 ms), so it lands as the next one leaves instead of
being cut off halfway.

Measured in the browser with three bots at one second: every thrown card
appeared in flight first and on the pile ~310 ms later, and a card taken off
the descarte restored the one beneath when its flight landed.

Found on the way, and fixed: in the local home the log was appended from
inside the partida's state updater, which React runs twice in development,
so every line was told twice there. The partida, its log and the last
refusal are one state now, updated by one pure function.

### Phase 60 — La carta sale de donde estaba ✅
The owner, 2026-09-30, on v1.4.0: when somebody takes the card off the
descarte, the flight carries it to their hand **while the same card is
still drawn on the pile** — for an instant it is in two places.

Phase 59's own doing. `rebobinar` undoes a move *whole* until its flight
lands, and a take from the descarte is undone by putting the card back on
the pile. Right for the end a card arrives at, wrong for the end it leaves:
a card in the air has left where it was. So every move is undone in two
halves — where the card leaves and where it lands — and the move in flight
has only its landing held back:

| Move | Seen at take-off | Seen on landing |
| --- | --- | --- |
| Take from the descarte | off the pile | the seat holds one more |
| Draw from the mazo | the stock one fewer | the seat holds one more |
| Throw | the seat holds one fewer | on the pile |
| Bajada, agregar, comodín | the seat holds fewer | on the mesa |

Done when no card is ever drawn in two places, in either home.

**Done.** `rebobinar(vista, pendientes, primeroEnVuelo)` undoes each move in
its two halves, and only the landing of the one in the air. A second, smaller
double turned up while measuring: the flying card's fade ran to 120% of the
flight, so a thrown card lingered on top of the pile that already showed it.
The fade now ends on landing. Measured in the browser, three bots at one
second, every animation frame for 25 s: no frame with the card drawn away
from where it is and still on the pile.

---

## Asked for after v1.4.1

*The owner, 2026-09-30, after playing v1.4.1. In this order: the home page
and the way to the panel first, dragging cards last as the most involved.
The comodín gallery (Phase 51) moved to the *After* list.*

### Phase 61 — La portada al día ✅
The home page (`app/page.tsx`) was written before most of what the game is
now, and says things that are no longer true:

- **The contracts go.** It lists seven, hard-coded; the catalog has twelve
  (`lib/engine/contratos.ts`, the escaleras since Phase 48), and which ones
  a partida plays is the host's choice in the lobby — there is no one list
  to show. The owner: remove them all. «Cómo se juega» stays, as the one
  link that explains the game.
- **The door comes first.** Creating or joining a partida is what somebody
  opens the app to do, and today it sits under the contracts.
- **The footer stops saying what is not so.** «Falta que jueguen varios a la
  vez» — they have since Milestone 3.
- **La mesa and the banco de pruebas** (`/mesa`, `/pruebas`), under
  «También», are tools from building the engine — a bots-only partida
  stepped move by move, and seeded deals with grupo validation. They mean
  nothing to a player. They leave the home page and are linked from the
  panel instead — proposed, and taken while the owner had not yet said;
  easy to put back.

Done when the home page names nothing the game no longer does, and the first
thing on it is the way into a partida.

**Done.** Header, then the door, then two quiet links: «Cómo se juega» (whose
own contracts section reads the catalog, so it cannot go stale) and the
panel. The footer keeps the version and the byline. La mesa and the banco de
pruebas sit at the bottom of the panel, under «Herramientas».

### Phase 62 — Del inicio al panel y de vuelta ✅
The home page and the panel (`app/panel`) do not know about each other: the
panel is reached only by typing its address, and has no way back.

- **The panel gets a way home** — on the key screen and on the list alike.
- **The home page gets a button to the panel, visible to everyone** (the
  owner, 2026-09-30). The panel keeps its key; a visitor who follows the
  button meets the key screen and its way home. Quiet, not competing with
  the door — it belongs with the secondary links, not beside «Crear».

Done when the panel can be reached from the home page and left back to it
without typing an address.

**Done.** «Panel» under «Cómo se juega» on the home page; «‹ Mazo» at the top
of every panel screen — the key, the list, and a deployment with no panel.

### Phase 63 — Acomodar arrastrando ✅
Arranging the hand today is select, then tap an arrow once per place
(`moverCartas`, `app/jugar/useMano.ts`). The owner wants to **touch a card
and drag it** to where it goes.

The state is already shaped for it: the loose cards' order is `orden`, and a
drag is one more way of writing it — the card is dropped, the position it
fell at is computed, `orden` is rewritten from the hand **as displayed**
(the same rule `moverCartas` follows, so the card just drawn is not lost).
Nothing leaves the hand, so it needs no engine, no server and no network,
and works the same in both homes. Pointer events, no library.

What has to be got right is the gesture, not the state:

- **A tap still selects.** A drag must not; a press that moves past a few
  pixels is a drag.
- **The row already scrolls sideways** (`overflow-x-auto` in `Mano`,
  `components/mesa.tsx`), and on a phone a sideways swipe is already
  «move my hand». Proposed: **press and hold (~250 ms) to lift** the card,
  then drag; a swipe without the hold keeps scrolling.
- **The fan is tight** — only each card's left edge shows — so the drop
  position comes from the cards' measured positions, not from what is under
  the finger. While dragging, the place it will land is marked.
- **A latched sort is released** by a drag, as the arrows already do; left
  on, it would file the card straight back.
- **Pinned bloques stay out of it** at first: only loose cards drag. Dragging
  into and out of a bloque can come later.
- The arrows stay, as the other way to do it.

- **Dragging a selected card carries the whole selection** with it,
  gathered where it is dropped in the order it sat in — handy for building
  an escala. Dragging a card that is not selected carries only that card and
  leaves the selection alone. (The owner, 2026-09-30.)

Done when, on a phone lying down and on a laptop, a loose card — or the
selection it belongs to — can be held, carried and dropped anywhere in the
loose run, a tap still selects, and a swipe still scrolls the hand.

**Done.** `useArrastre` (`components/arrastre.ts`) is the gesture;
`llevarCartas` in `useMano` and `llevar` in `lib/mano.ts` are the rule. A
finger lifts a card after holding it still for 250 ms — moving first is
scrolling, and is left alone — and a mouse lifts on moving. While a card is
up, the row stops scrolling under the finger (a non-passive `touchmove`),
its own spot fades, the carried cards ride above the finger, and a seam of
light marks where they will land. Close to either end, the row scrolls along.

One change from the brief: the neighbours do **not** open a gap. The target
is computed against where the cards sat when the drag began; a gap that
moved them would move the target too, and the fan jittered. The seam says
the same thing and holds still.

Measured in the browser, lying down: a mouse drag and a held-finger drag
each land the card where dropped; four scattered 9s dragged by one of them
arrive together, in the order they sat, still selected; a quick tap
selects; a swipe without the hold moves and selects nothing.

### Phase 64 — Tocar la mesa suelta la selección ✅
The owner, 2026-09-30: tapping anywhere else on the screen should let go of
the cards selected.

«Anywhere else» is the table (`.cancha`) where nothing can be pressed: the
felt, the gaps between cards, the seats. A tap on a button is the button's —
a card, a grupo to add to, «Botar», the arrows all act *on* the selection,
and would find it gone. The overlays over the table (menu, reglas, descarte,
historial) are not part of it.

The click that closes a drag is caught before anything sees it: which
element it lands on differs between browsers, and letting it reach the felt
would drop the very selection just carried.

**Done.** `onFondo` on `Mesa`, wired to `limpiarSeleccion` while something is
selected. Tested on the whole table: a tap on the felt empties the
selection, the arrows keep it, and a drag released over the felt keeps it.

### Phase 65 — Arrastrar entre bloques ✅
The owner, 2026-09-30, trying Phase 63: pinned cards could not be dragged.
They want to **rearrange a bloque by dragging** and to **drag between
bloques**.

Any card can now be held, and a drop lands at a **seam** — in front of a
card, or after the last of a run — so the card at the seam also says which
run: the loose one or a bloque. `llevar` (`lib/mano.ts`) takes the carried
cards out of wherever they were and puts them in, gathered:

- within a bloque, it rearranges it;
- into another bloque, it moves them there — pinned;
- among the loose cards, it unpins them;
- a bloque left empty goes away.

A selected card still carries the whole selection, now from wherever each
card sits. A latched sort is released only by a drop among the loose cards:
it never ordered the bloques, and a drop into one leaves it standing.

**Done.** Measured in the browser: a card moved inside its bloque, from one
bloque to the end of another, and from a bloque back among the loose cards.
Dropping between two runs to start a new bloque came next, as Phase 66.

### Phase 66 — Un grupo nuevo, arrastrando ✅
The owner, 2026-09-30: dragging should also **make** a bloque, not only fill
one.

First built as dashed places that opened **in the row**, in front of every
run, while a card was up. The owner, trying it: the places widened a hand
that had already fanned itself to fit, and the row overflowed into a
scrollbar. Their call: **the new bloque's target goes above the hand**, not
in line with it.

So while a card is up, **a lock appears over the hand**, straight above the
card that was picked up (kept within the row's ends), 0.85 of a card over
the row. Carried up to it and let go, what is carried becomes a bloque of
its own, after the other bloques. The lock lights blue when the finger is on
it — blue, like the seam, because both say «here» — and the seam's line
hides meanwhile. Nothing in the row moves when a card lifts, so the seams go
back to being measured at the moment of lifting.

`Destino` gained `{ nuevoBloqueAntesDe }`, named by the first card of the
bloque it goes in front of, read before anything moves; the lock always
passes null, after them all.

**Done.** In the browser: lifting a card leaves the row's width alone, a
drop on the lock makes a bloque of the carried card, and a drop at a seam
still lands between cards.

### Phase 67 — Lo que se movió se ve dónde quedó ✅
The owner, 2026-09-30: after a drag it is easy to lose track of what moved.

The cards a drag carried stay ringed **green** where they landed — green,
because blue is the selection and gold the card just drawn — until the next
touch anywhere on the screen. The ghost also rides higher (0.7 of a card),
so the seam or the new place it is aimed at is not hidden under it.

**Done.** In the browser: both cards of a dragged selection green on
landing, and neither after one tap on the felt.

### Phase 68 — Lo arrastrado se suelta ✅
The owner, 2026-09-30: a dragged card was left **selected** after the drop.
They want it marked where it landed — Phase 67's green — and not selected.

- **What a drag carried leaves the selection** (`llevarCartas`). A selected
  card carries the whole selection, so all of it is let go; an unselected
  card dragged alone leaves the rest of the selection as it was.
- **The click that closes a drag is caught until the next touch**, not for
  a fixed 100 ms: on some phones it comes late, and a late one would select
  the card just dropped. The next pointer down is a real tap starting, so
  it ends the wait; a second at most, for a release that makes no click.

**Done.** In the browser, with a mouse and with a held finger: a lone card
and a selection of two each land green and unselected, and a tap straight
after a drop still selects.

### Phase 69 — Las pilas esperan la carta ✅
The owner, 2026-09-30, on v1.5.0: when a bot throws, **the mazo and the
descarte glow amber before the thrown card arrives** — as if the card on the
pile were the one to draw, when it is the one underneath.

The glow is «your draw, now», and it read the state: a bot's throw hands
the turn over at once, while the table (Phase 59) still shows the pile from
before, with the card in the air. So `useMesa` now says `contando` — some
move has happened that the table has not finished showing — and the piles
neither glow nor draw until it is false.

**Done.** Measured in the browser, three bots, sampling every 40 ms through
their turns: 7 samples with the piles glowing under a flying card before
the change, none after; the glow comes on the sample after the last flight.
Tested in `mesa-contada.test.tsx`.

---

## Milestone 7 — Cerrar Carioca

*The owner, 2026-11-05, after v1.5.1: before a second game (el Mentiroso)
starts, Carioca is closed. What closes it is the comodín gallery — seen by
anyone, edited by the owner alone — and specs that say what is true. The
rest of the *After* list stays there.*

### Phase 70 — La galería de comodines ✅
Was Phase 51. Every face in the gallery, on one screen, open to anyone —
no key, no seat, no partida needed. Browsing only; it changes nothing about
the game.

- **Before a partida:** reached from the home page, beside «Cómo se juega».
  Its own address (`/comodines`), so it can be linked.
- **During a partida:** from the partida's menu, next to «Cómo se juega» and
  in the same over-the-felt shape, so looking at it never leaves the table.
- **The ones in play come first.** Inside a partida the screen opens on the
  faces this ronda dealt (`carasDeRonda` — the same seed, so every seat sees
  the same ones), marked as such; the rest of the gallery follows. Outside a
  partida there is no ronda, and it is just the gallery.
- A face can be opened large; the screen works at phone width first.

**Done when:** on a phone, the gallery opens from the home page and from the
menu of a partida in progress, and inside the partida the faces at the top
are exactly the comodines on that ronda's cards.

**Done.** The gallery is `/comodines`, open to anyone and linked from the
home page beside «Cómo se juega». The same grid (`components/galeria.tsx`)
opens over the felt from the partida's menu, led by the faces this ronda
dealt, ringed and marked «En juego» (`ordenarGaleria`, `lib/galeria.ts`);
each face once, any face can be opened large. The page is read per request
(`connection()`), so the gallery can change without a deploy. The lobby has
no menu, so the gallery has no entry there. In the browser at phone width:
16 faces from the home page, and in a partida's first ronda exactly four
marked at the top, including the two comodines in the hand. Built in
parallel with Phase 71, the two meeting at one seam: `galeriaDeComodines()`
in `lib/server/galeria.ts`, written first.

### Phase 71 — La galería sale de la carpeta ✅
Groundwork for Phase 72, with no visible change. Today the gallery is a
folder, `public/candidatos/comodines`, read by `app/partida/[codigo]/page.tsx`
and `/jugar`; curating it is editing files and deploying. A deployed
function cannot write to its own files, so a gallery edited from the app
has to live somewhere else:

- **The images in Vercel Blob, the list in Turso** — a `Comodin` table (id,
  blob URL, name, added at). One store per environment, as with the
  databases since Phase 44: dev's uploads never reach production's
  partidas.
- **The sixteen faces of today migrated once**, by a script, into both
  environments. The folder then goes; the gallery has one home.
- **A partida keeps its own copy of the list**, taken when it is created and
  stored with it. `carasDeRonda` deals from that copy, so a face added or
  removed later never changes the comodines of a partida in progress, and a
  seed replays with the faces it was played with. A removed face's image
  stays in Blob while any open partida still lists it.

**Done when:** a partida created on dev deals its comodines from the table
and Blob with the folder deleted, and a face removed from the table mid-
partida still shows on that partida's cards.

**Done.** Two public Blob stores, `mazo-comodines` (Production) and
`mazo-comodines-dev` (Preview and Development), each giving its environment
a `BLOB_READ_WRITE_TOKEN`. The schema change is `prisma/sql/71-galeria.sql`,
applied with `scripts/aplicar-sql.ts` — additive, so the running code
ignores it — and the faces were moved by `scripts/comodines-a-blob.ts`,
which skips what is already there. `Partida.caras` holds the copy, written
by `crearPartida`; `galeriaDePartida(codigo)` deals from it, and a partida
older than the copy deals from the gallery as it is. Measured on
`mazo-dev`: a face removed after a partida was created is gone from the
gallery, still in that partida's copy, and its image still served; once the
partida ended, the sweep freed exactly that one image. Tested in
`__tests__/server/galeria.test.ts`. Blob images load through `next/image`
(`images.remotePatterns` for `*.public.blob.vercel-storage.com`).
**The folder stays until production has its faces:** it is the source the
migration reads. It goes in the same release that migrates `mazo`.

### Phase 72 — La galería se edita ✅
The owner, and only the owner, adds and removes faces from the app —
no commit, no deploy.

- **Behind the panel's key.** The same `CLAVE_DEL_PANEL`, the owner's
  choice: one key, held by one person. The editing screen lives under
  `/panel/comodines`, so the panel's cookie (path `/panel`) already covers
  it, and it is linked from the panel. No key configured, no editing — the
  same rule as the panel itself. The public gallery (Phase 70) shows no
  edit controls to anyone.
- **Every check is on the server**, in the action that uploads or deletes,
  not in the page that offers the button.
- **Adding:** pick a photo on the phone; images only (jpeg, png, webp,
  avif), with a size cap, and shrunk before storage so a camera photo does
  not cost a table full of phones a download each.
- **Removing:** from the editing screen, with a confirmation inside the
  page (not a browser dialog). It leaves new partidas at once; open ones
  keep it (Phase 71).
- An empty gallery is allowed: comodines fall back to the drawn ★.

**Done when:** on the deployed dev site, the owner uploads a photo from a
phone and it is in the public gallery and dealt in a new partida, removes
one and it is gone from both — and the same upload without the key is
refused by the server.

**Done.** `/panel/comodines`, linked from the panel's tools, behind the
panel's key; the same `Entrada` screen with its own title. The browser
shrinks a photo to 1000 px JPEG before sending it (a 9 MB camera-sized
photo arrived as 157 KB), and `lib/server/comodines.ts` checks the size cap
and tells the type by the file's first bytes, not its name. Removing asks
inside the page. Images are freed by `soltarImagenesLibres`, which keeps
anything the gallery or an open partida's copy still lists. Verified
locally against `mazo-dev` and its Blob store at phone width: upload, the
face in the public gallery, removal, nothing left behind; a text file named
`.jpg` refused; and with the cookie cleared under an open editor, the
upload refused by the server with «Hace falta la clave.». Then on the deployed
dev site (`mazo-git-dev-cepm23.vercel.app`): key, upload, the face in the
public gallery, removal, gone.

### Phase 73 — Los specs al día ✅
`specs/estado.md` says "Last updated after Phase 45", and its *Open
questions* still lists as open four things that were settled — the
escaleras (Phase 48), guest identity (32), the transport (38) and the ronda
that never ends (31). `mission.md` still says there is no second game until
Carioca is complete, which this milestone makes true.

- `estado.md` rewritten to the state after Phase 72: what Carioca is, what
  is deliberately left (the *After* list, the stronger bot, the table of two
  that can stall), and where to start.
- `mission.md`: Carioca is complete; a second game is in scope.

**Done when:** someone opening `estado.md` cold learns nothing from it that
is no longer true, and Milestone 7 can be marked closed.

**Done.** `estado.md` opens on Carioca complete, the phase table runs to 73,
the module map names what exists now, and *Open questions* keeps only what
is open: the table of two that can stall, and how two games share one
engine. Its *What comes next* holds the steps production needs before the
next release — the SQL, the faces into `mazo-comodines`, then the folder
goes — and el Mentiroso after. `mission.md` puts a second game in scope.
**Milestone 7 is closed.**

---

## Asked for after v1.6.0

*The owner, 2026-11-05, before el Mentiroso starts: two more things for
Carioca's setup.*

### Phase 74 — Cuántas veces se revuelve, y la bajada estricta por defecto ✅
Two changes to how a partida is set up.

- **The rebarajada limit becomes a lobby choice.** Phase 31 fixed it at
  two: the descarte rebuilds the stock twice, and the third empty mazo
  closes the ronda en tablas. The host now picks **0, 1, 2, 3, 4, 5 or «Sin
  límite»**, beside libre/estricta; **2 stays the default**. Like the rest
  of the config it is part of the partida's identity — shown in the lobby
  and the menu, never changed mid-game, carried by the server. A partida
  saved before the option plays two, as it always did. With 0, the first
  empty mazo closes the ronda.
- **«Sin límite» means no limit**, the owner's word: the stock is rebuilt
  every time it runs out, for as long as there is a descarte to rebuild it
  from (a descarte of one card still cannot, and that still closes en
  tablas). What it gives up, said plainly: Phase 31's guarantee that every
  ronda ends. A ronda nobody can win now goes on until somebody abandons —
  bots never do — and a table with no people left in it closes itself
  (Phases 37 and 44). The soak keeps playing the default, so the guarantee
  is still measured where it holds.
- **The strict bajada becomes the default** for new partidas (Phase 47's
  *Estricta*: exactly 3 per trío, 4 per escala). The lobby opens on it;
  *Libre* is one tap away. A saved partida without the field still reads as
  libre — the field was optional for exactly this.

Rules first: `carioca-rules.md`'s tablas section says the limit is the
table's choice, two by default, and what «sin límite» means.

**Done when:** in the lobby the host sees *Estricta* and *2* preselected,
can pick any of the seven limits, and a partida played with 0 closes its
first ronda en tablas at the first empty mazo, one with 3 rebuilds three
times, and one with «sin límite» rebuilds past three — proven by tests, and
the choice reads back in the menu.

**Done.** `PartidaConfig.rebarajadas` (0–5 or `'sinLimite'`) reaches every
ronda as `limiteDeRebarajadas`, stored only when it is not two, like
`bajadaEstricta`; `limiteDeRebarajadas()` reads anything else — absent,
old, or nonsense from a client — as two, and `rebarajadasAgotadas()` is the
one question the referee and the relato both ask. The seat's view carries
it, so El Tahúr's imagined draws close en tablas when real ones would. The
lobby shows seven buttons, ∞ for sin límite, with a sentence under them
that says what the choice gives up; the summary and the partida's menu say
«el mazo se revuelve N veces». `CONFIG_POR_DEFECTO` is estricta and two;
the Phase 47 test that pinned *libre* as the default now pins *estricta*,
and a saved partida without the field still plays libre. In the browser:
a new partida opens on Estricta and 2, ∞ survives a reload, and the dealt
ronda on the server carries `sinLimite`. 741 tests
(`limite-de-rebarajadas.test.ts`, and the lobby's in
`todos-o-ninguno.test.tsx`).

---

## Milestone 8 — El Mentiroso

*The owner, 2026-11-05: the second game. Its rules are
`specs/mentiroso-rules.md`, written before any code and confirmed by the
owner as the game's standard form, with no house restrictions. The order
is Carioca's own, compressed: the engine first, then a bot, then the
platform learns there are two games, then the table, then other people.
Every phase is measured against one test of the whole milestone — Carioca
keeps working, untouched, at every step.*

### Phase 75 — Dos juegos, un motor ✅
`lib/engine/` is Carioca's. Split it into what any card game on Mazo
shares and what is Carioca's own, before a second game copies anything.

- **Shared** (`lib/engine/comun/` or similar): cards and their identity, the
  rank ring, the seeded stream (`random.ts`), building and dealing a deck.
- **Carioca's**: contracts, grupos, the mesa, the ronda, the partida,
  scoring, escaleras, escenarios, the seat's view.
- The purity rule holds for both halves, and the shared half imports
  nothing from either game.
- No behaviour changes. Imports move; nothing else does.

**Done when:** every existing test passes with only its imports changed,
the purity test covers the shared half and each game, and nothing in the
shared half names a Carioca concept.

**Done.** `lib/engine/comun/` holds `cards.ts`, `random.ts`, `notacion.ts`
and a new `baraja.ts` — `construirBaraja({ copias, comodinesPorCopia })`,
which Carioca's `buildDeck` now calls with two and two, producing the same
cards in the same order with the same ids (saved partidas hold them).
Everything else moved to `lib/engine/carioca/`, by `git mv`. `@/lib/engine`
stays the Carioca entry point, re-exporting both halves, so the 98 files
that import it did not change; four tests that imported files by path
changed their paths, and nothing else in them. A second game will be
imported by its own folder, never through the root, so names cannot
collide. The purity test now walks the folders and enforces the
direction — `comun/` imports no game, a game imports only itself and
`comun/` — and was checked by planting a wrong-way import, which it caught.
The shared half's comments no longer speak Carioca. 764 tests, build green;
no behaviour changed.

### Phase 76 — El motor del Mentiroso ✅
The rules as a pure state machine, beside Carioca's: deal the whole deck
from a seed, the rank in turn, a play of 1–4 cards announced as that rank,
the **window to call** as a state of its own (the play is on the pile,
the next player cannot play yet), a call resolved by turning over the
called play only, the pile going to the liar or the doubter, going out
only when the last play survives. The seat's view shows every public thing
and nothing else: no other hand, no unturned card of the pile.

The window's *length* is not the engine's — it is a clock, like Carioca's
turn timer. The engine knows a window is open and what closes it: a call,
or being told it has run out.

**Done when:** scripted partidas in tests cover every rule in
`mentiroso-rules.md` — a lie called, the truth called, a call on the last
play both ways, the sequence carrying on after a call, the K → A wrap, a
refused play of 0 or 5 cards, a refused call by the player who played — and
the same seed always deals the same partida.

**Done.** `lib/engine/mentiroso/` — `partida.ts` (`empezarMentiroso`,
`aplicarMentiroso`) and `vista.ts` (`vistaMentiroso`), imported as
`@/lib/engine/mentiroso`. A turn is `'jugar'` then `'ventana'`: a play
opens the window and hands the turn on; only `mentiroso` (anyone but the
player) or `cerrarVentana` (the clock) end it, and a second call finds the
window already shut — which is how "the first call counts" holds in the
engine, before any server. A going-out is decided where the window ends,
never at the play. The deal is the whole single deck from the shared
`construirBaraja`, the opener drawn from the seed and dealt first. The
seat's view holds one hand and the pile as a count, and a test searches it
for every hidden card id. 26 tests in `mentiroso.test.ts`, one of them a
whole blind partida checking all 52 cards at every step; the purity test
picked up the new folder by itself. 799 tests.

### Phase 77 — Un bot que miente ✅
A baseline bot, the El Codicioso of this game: plays the rank in turn
truthfully when it holds it, and when it does not, lies with as few cards
as it can spare; calls when what it can see makes the claim impossible
(it holds enough of that rank that the play cannot be true) or nearly so.
Built on the seat's view alone, so it plays the same in the browser and on
the server.

**Done when:** a soak of 1,000 bot partidas at 3 to 6 seats finishes every
one — the game has no stalemate, and this proves it — and a bot never
calls a play it could know is true.

**Done.** El Embustero (`lib/bots/mentiroso/`, imported as
`@/lib/bots/mentiroso`): every copy of the rank in turn when it holds it;
otherwise one card, the one its own coming turns will ask for last; calls
a claim its hand makes impossible, and any play that would take a player
out; nothing else. `jugarMentirosoConBots` plays a whole partida, the
window resolved by asking each other seat in turn order and closing when
nobody calls. **The done-when's last clause was not measurable as
written:** with one deck no seat can ever *know* a play is true, so "never
calls what it could know is true" holds of every bot vacuously. What was
measured instead is the converse — it always calls a claim it can prove
false — and that it never calls its own play. The soak: 1,000 partidas,
250 at each table size, every one finished, no move refused, in about a
tenth of a second; on average 33–40 plays and two calls a partida, the
longest 101. Plain play, as a baseline should be: the calls are rare
because the bot only calls on certainty. 9 tests.

### Phase 78 — La puerta sabe que hay dos juegos ✅
The platform learns that a partida is *of* a game. `Partida.juego`
(`'carioca'` | `'mentiroso'`, Carioca for every row that predates it —
additive SQL, applied to `mazo-dev` and then `mazo` before the release,
as Phase 71 did). «Crear una partida» asks which; the lobby shows the
settings of that game only (Mentiroso's are few: the window to call, the
bots' thinking time); joining by code needs no choice, the code knows.
The home page stops saying "Empezando por Carioca".

**Done when:** a Carioca partida is created, joined and played exactly as
in v1.7.0, and a Mentiroso partida can be created and its lobby filled —
even before its table exists, starting it says so plainly.

**Done.** `Partida.juego` and `Partida.segundosVentana`
(`prisma/sql/78-juego.sql`: two `ADD COLUMN`s with constant defaults —
Prisma's own diff rebuilt the whole table to place them, which nothing
needs and production should not pay for); applied to `mazo-dev`.
`lib/juegos.ts` names the games and their seat limits and is light on
purpose, because the door imports it; which bots each game seats is
`lib/bots-de-juego.ts`. The door is two buttons, «Carioca» and
«Mentiroso», each with a line; the server creates, seats (El Embustero),
limits (3–6) and deals by game, and a Mentiroso row keeps no gallery copy.
Every path that reads a state as Carioca's now checks the game first:
Carioca's table endpoints answer `OTRO_JUEGO`, `estadoDe` and
`vistaParaSecreto` return nothing, the panel counts no repartos and names
the game, and leaving a dealt Mentiroso partida alone with bots ends it.
The lobby says «La mesa · Mentiroso», shows its two clocks — the window to
call (2/3/5/8 s) and the bots' thinking — and only Mentiroso bots; with
more than one person it says plainly that that comes later, and Repartir
waits. In the browser: the door, a Mentiroso lobby whose 5 s survives a
reload and whose Repartir says the table is not ready yet, and a Carioca
partida created, dealt and at the table as before. 6 tests in
`__tests__/server/mentiroso.test.ts`; 814 in all.

### Phase 79 — La mesa del Mentiroso ✅
The table on a phone, against bots, through the same local transport
Carioca's bots-only tables use: your hand, the pile and its size, the rank
in turn, choosing 1–4 cards and playing them, the window drawn as a
draining ring, «¡Mentiroso!» as the one big button while it is open, the
called cards turning over for everyone, and the pile flying to whoever
takes it. Narrated in one line per event, like Carioca's relato.

**Done when:** on a phone, both orientations, a whole partida is played
against three bots to a winner, and every call is understandable from
what is on screen alone.

**Done.** Built in parallel with Phase 78, by a fork in its own worktree.
`components/mentiroso/mesa.tsx`, `MesaMentiroso`, is fed only by a seat's
view, the public log, the names and the window's deadline — so Phase 80
fed it from the server without touching it. Seats as discs with their
counts (amber in turn, red for the play in the window); the rank in turn
the biggest thing on the felt; while a play is open, «X dice dos sietes.
¿Le crees?», a draining bar and a big «¡Mentiroso!» (disabled on your
own play); a call shown where it happened, the called cards turned face
up with the wrong ones ringed red under «¡Mentira!» or «Era verdad»; one
narrated line; a winner screen. The narration is `lib/relato-mentiroso.ts`
— a list per move, since a call on a last play is two events — built from
the move and the states around it, and a test searches the log for every
hidden card. The local transport is `app/mentiroso/useMentirosoLocal.ts`;
a bot that wants to call waits a seeded third to four-fifths of the window,
so a person who sees it first can beat it. `/pruebas/mentiroso` deals one
from a seed. In the browser, upright and on its side, whole partidas to a
winner with calls both ways.

**Reworked the same day**, with the owner's photo of Plato's table as a
reference (not a look to copy) and the rule that came with it — **the next
play closes a play's window** (the owner: «se cierra cuando el siguiente
jugador juega»). There is no window of its own length any more: the seat in
turn calls or plays, and its play makes the one before safe; a play that
emptied a hand cannot be played over — it is called or accepted («Le
creo»), and the clock accepts it. `segundosVentana` is left in the schema,
unused; the lobby's Mentiroso clocks are now the time per play and the
bots' thinking. On the table: the whole hand always on screen (the overlap
computed from the width, two rows past a third of a card), the pile as one
big face-down card with its count, «X declaró dos sietes» large,
«¡Mentiroso!» and — on your turn — «o elige tus cartas para los ochos»,
«Tu turno» with its clock, and the other hands as little fans of backs.
Checked upright and on its side: a 15-card hand in two rows, nothing off
screen, no sideways scroll.

### Phase 80 — El Mentiroso entre varios ✅
Several people at one table, the server the referee: plays and calls go to
the server, the window is a stored deadline applied by the next request
(the way Carioca's bot turns are), and of two calls the first the server
receives counts. The player's clock, absences and leaving on purpose work
as they do in Carioca.

**Done when:** three people on three phones finish a partida from one
code, each seeing only their own hand, and two calls sent in the same
instant resolve as one.

**Done.** `lib/server/mentiroso.ts` and `/api/partidas/[codigo]/mentiroso`.
Lazy deadlines, as in Carioca: a bot's play `segundosBot` into its turn, a
person's `segundosPorTurno` into theirs (`jugadaDelReloj`, one card from
the seed), and the window `segundosVentana` after a play, a bot that
wants to call doing so a second into it. **Every write is a
compare-and-swap on the stored state**, so of two calls computed from the
same state one lands and the other re-reads and is refused — the window
already shut. `ponerAlDia` is pure; the clock is passed in, which is how
the tests own every deadline. Leaving on purpose found a rule missing, now
in `mentiroso-rules.md` («Leaving», Mazo's call): the seat's cards leave
play and the turn skips it; fewer than two seats, or no person, ends it.
(For an hour it was "always four", a question taken as an instruction and
reverted, `d5e493a`; kept from it, each game's seat floor is enforced on
the server.) `useMentirosoRemoto` polls every 250 ms while a window is
open and 600 ms otherwise. 7 tests in `mesa-mentiroso.test.ts`, the race
among them. **In the browser:** three separate identities — two phones
upright, one on its side — and one bot finished a partida from one code
in 2 min 23 s, every screen naming the same winner; 56 presses of
«¡Mentiroso!» across the three, each window resolving one call and
answering the rest «Llegaste tarde». 837 tests.

### Phase 81 — Cómo se juega, y a producción ✅
«Cómo se juega» for el Mentiroso — the rules on one screen, as Carioca has
— reachable from its lobby and its menu, and the home page naming both
games. Then the release.

**Done when:** el Mentiroso is in production, and `estado.md` says so.

**Done.** `components/reglas-mentiroso.tsx`, `ComoSeJuegaMentiroso`: the
game in five short sections with real cards on the felt — a lie and a truth
turned over. Two entrances: `/como-se-juega/mentiroso` (linked from the
Mentiroso lobby and from Carioca's rules page, and back), and a ⓘ on the
table that opens it over the felt. The home page's «Cómo se juega» names
both games. Production took `prisma/sql/78-juego.sql` before the release
deployed, and the release is **v2.0.0** — a major, because Mazo became a
platform of two games. **Milestone 8 is closed.**

---

## Milestone 9 — Palabras

*The owner, 2026-11-15: the third game, and the first without cards —
Wordle in Spanish, played as a race. Whoever creates the partida chooses
how many words; that many are drawn at random from a list of about a
thousand, and every player gets the same words in the same order. The
first to finish wins, and others may join. Its rules are
`specs/palabras-rules.md`, drafted from that brief in the puzzle's common
form, for the owner to correct — above all the rules marked (Mazo's call):
the penalty for a missed word, when the race closes, and joining late.
The order is el Mentiroso's: rules and words first, then the engine, then
the door, then the board, then other people. Carioca and el Mentiroso keep
working, untouched, at every step.*

### Phase 82 — Las palabras ✅
The two lists, before any code reads them: **the answers** — about 1,000
common five-letter Spanish words — and **the accepted guesses**, a much
longer list of real five-letter words, every answer among them. Kept as
data under `lib/engine/palabras/` (or a sibling), normalised the same way
play is: uppercase, tildes removed, Ñ kept. The answers are read by a
person before they are committed — nothing obscure, nothing offensive, no
proper nouns, no plurals as answers.

**Done when:** a test proves every answer and every guess is five letters
of the 27, there are no repeats in either list, every answer is an
accepted guess, and the answers number at least 1,000; and the owner has
read the answers.

### Phase 83 — El motor de Palabras ✅
The rules as a pure state machine in `lib/engine/palabras/`, beside the
other two, importing only `comun/` (the seeded stream): the bag of n words
drawn from a seed without repetition, a try scored green/yellow/grey with
repeated letters handled as `palabras-rules.md` says, six tries a word, a
word ended by a solve or by the sixth miss, the next word opening, each
player's time and penalties, and the ranking. The player's view holds
their own tries and colours, the words they have ended, and — of each
rival — only the colours, never a letter or an unended word.

**Done when:** tests cover every rule in `palabras-rules.md` — the
repeated-letter cases both ways (PERRO against ERROR, an answer with one
copy against a try with two), a try outside the accepted list refused at
no cost, a missed word revealed with its penalty, the ranking and its
tie-break, a late joiner's clock — the same seed always draws the same
bag, and a test searches every view for an answer its player has not
ended.

### Phase 84 — La puerta sabe que hay tres juegos ✅
`Partida.juego` learns `'palabras'` (additive SQL under `prisma/sql/`,
applied to `mazo-dev` and then `mazo` before the release, with the number
of words as its own column). «Crear una partida» offers a third button;
the lobby shows only Palabras' setting — how many words (3, 5, 10, 15, 20)
— and no bots; seats are 1 to 8. Carioca's and el Mentiroso's endpoints
answer `OTRO_JUEGO` to a Palabras partida, as they already do to each
other.

**Done when:** a Carioca and a Mentiroso partida are created, joined and
played exactly as in v2.1.0, and a Palabras partida can be created, its
number of words survives a reload, and its lobby fills by code.

### Phase 85 — El tablero ✅
The board on a phone, alone: the six-row grid of the current word, the
on-screen keyboard with **Ñ** and its ENVIAR and ⌫ keys (the physical
keyboard too, on a computer), the word count (4/10) and the clock with its
penalties. Told in beats, in the table's animation language: letters
landing as they are typed, a try turning over one tile at a time before
its colours are shown, a refused try shaking, a solved row lifting, a
missed word revealed, then the next board sliding in. Played locally from
a seed first, through `/pruebas/palabras`.

**Done when:** a whole bag of 10 words is played to the end on a phone
upright and on a computer, every rule visible as it happens, nothing off
screen, no sideways scroll.

### Phase 86 — La carrera ✅
Several people, one bag, the server the referee: it holds the words,
scores every try, and sends a phone only its own colours and the words it
has ended. Everyone starts on the server's clock after a 3-2-1; each screen
shows the rivals' progress as coloured squares and which word they are on,
says aloud when someone finishes, and ends on the ranking. Joining a race
already running and leaving one work as the rules say.

**Done when:** three people on three phones race a bag of 5 words from one
code, each seeing the others' colours and never their letters, the
answers absent from every response until each player ends them, and every
screen showing the same ranking at the end.

**Phases 82–86 done together as an MVP** (the owner, 2026-11-15: «haz un
MVP… despliega y prueba en dev»), and with them the owner's mid-way ask:
words of **5, 6, 7 or 8 letters**, the length a second lobby setting.

- **The words.** 5 letters: 1,109 answers written by hand and checked
  against 10,836 accepted words (`an-array-of-spanish-words`, MIT). 6, 7
  and 8 letters: 1,064 / 1,348 / 1,474 answers, the accepted words of each
  length ranked by use (FrequencyWords, MIT), conjugations dropped by a
  lemma check, then read by hand; 25k / 49k / 75k accepted. Lists live in
  `lib/engine/palabras/`, one file per length and kind. **The owner
  confirmed the answers as they are on 2026-11-16** — Phase 82's last
  clause is closed.
- **The engine** (`lib/engine/palabras/`): the bag from the seed (five
  letters keeps its draw; other lengths salt it), scoring with repeated
  letters, six tries, +2:00 a missed word, closing, ranking, late joiners,
  and a view with rivals' colours only. `opciones.ts` holds the numbers
  apart from the words, so the lobby and the board import it without
  downloading any answer — checked in the production build's static files.
- **The platform.** `Partida.palabras` and `Partida.largo`
  (`prisma/sql/84-palabras.sql`, applied to `mazo-dev`, **not yet to
  `mazo`**). A third door button; no bots; 1–8 seats; joining a running
  race by code.
- **The board** (`components/palabras/tablero.tsx`): grid, keyboard with Ñ
  and the computer's keys, tiles turning over one by one, a shake for a
  refusal, a jump for a solve, «Era MIXTO · +2:00» for a miss, a 3-2-1, the
  rivals as coloured squares, and the ranking at the end. Always the
  server's (`lib/server/palabras.ts`, `/api/partidas/[codigo]/palabras`),
  even alone: the server alone holds the answers.
- **Checked** in the browser at phone size, 5 and 8 letters, a second
  player through the API: a solve, a miss with its penalty, a rival
  finishing first, «Ganó Leo». 915 tests.

### Asked for after the MVP

*The owner, 2026-11-15, after playing the MVP: four things, in the order
given. Placed before the release, so the rules page and production get the
game as the owner wants it — the release moved from 87 to 91. Each rule
below marked (Mazo's call) is a default, written for the owner to correct.*

### Phase 87 — Cualquier número de palabras ✅
The lobby's 3/5/10/15/20 stay as shortcuts, and beside them the host can
**type any number** — 7, 23. (Mazo's call: from **1 to 100**; a bag never
repeats a word, and a hundred words is already a long race.) The server
refuses anything outside that range, as it refuses an unknown number of
bullets today.

**Done when:** a bag of 23 and a bag of 7 are dealt and played, a typed 0,
101 or «abc» is refused in the lobby and by the server, and the shortcuts
still work.

**Done.** `esNumeroDePalabras` in `opciones.ts` (whole, 1–100) is the one
rule, used by the server; the lobby's `NumeroConAtajos` shows the five
shortcuts and an «Otro» box that sends only a number inside the range,
says «Escribe un número entero de 1 a 100.» otherwise and goes back. In
the browser: 23 typed and kept, 150 refused, the shortcuts as before.
Server test: 23 and 7 kept, 0, 101, 2.5 and −3 ignored, a bag of 7 dealt.

### Phase 88 — Volver a ver cómo salió cada palabra ✅
On the finish screen, «Tus palabras» lists each word with its tries
(«1. SEGAR · 5»). **Touching a word opens its tries again** — the rows as
they were played, letters and colours, small — so «in five» can be seen
as *which* five.

**And the rivals' too, once you have finished** (the owner, 2026-11-15):
from the finish screen you can open any rival's words and see their tries.
Finished, you can no longer play, so seeing them changes nothing for you.
Of a rival still racing, only the words they have already ended — their
word in play stays colours only until they end it. Before you finish,
nothing changes: rivals are colours, never letters.

**Done when:** after finishing, each of your words opens to its rows with
letters and colours, a missed word included; each rival's ended words open
the same way, and a rival's new word appears as they end it; and a player
still racing receives no rival letter in any response.

**Done.** `VistaDeRival.palabras` carries a rival's ended words, letters
and all, only when `yaTermino` holds for the player looking — every word
ended, or the race closed; otherwise null. The finish screen's «Las
palabras» has a tab per player (Tú, then each rival) and each word opens
to a small grid of its tries. In the browser: my three words opened, Leo's
tab showing only AGRIO in three tries while his MENTA on the next word
stayed out; Leo's own response, still racing, held none of my letters.
Found on the way: a row filled by typing now ignores further letters, as
the puzzle does (the cursor leaves the row), and only a touched tile is
retyped — fast typing during a flip had been overwriting the last tile.

### Phase 89 — Modalidad con tiempo ✅
A second way to race, chosen in the lobby: **«Palabras límite»** — today's
race, n words, the clock runs — or **«Tiempo límite»**: everyone gets **x
minutes**, and whoever solves **the most words** in them wins. The words
are still the same for everyone and in the same order; each player gets as
far down the list as they can.

- **The minutes** (Mazo's call): 3, 5, 10 and 15 as shortcuts, and any
  number from 1 to 60 typed, as Phase 87 does for words.
- **The bag** is drawn from the seed as long as the answers allow, so
  nobody can run out of words; the server still never sends a word before
  its player reaches and ends it.
- **A missed word** is revealed and the player moves on. There is no
  penalty in time — the clock is already the limit — the cost is the word
  not solved (and, with Phase 90, a life).
- **The ranking** (Mazo's call): most words solved; ties go to whoever
  solved their last word first, then to fewer tries.
- **The end**: when the minutes are up the board stops for everyone at
  once, on the server's clock, mid-word included; the host can still close
  it early. A latecomer races on the same clock, so has less time.
- The rules are written into `palabras-rules.md` before any code.

**Done when:** two people race 3 minutes from one code, each solves a
different number of words from the same list, both boards stop at the
same second, and the ranking is by words solved.

**Done.** The rules went into `palabras-rules.md` first («Two ways to
race»). The state carries `modo` and `msLimite` (absent in races dealt
before: n words); a time race's list is every answer of its length; every
ended word now records `en`, when it ended, which is the tie-break.
`cerrada` is true at `inicio + msLimite`, and the half-hour wait stays the
n-words race's. `Partida.modo` and `Partida.minutos`
(`prisma/sql/89-modo.sql`, on `mazo-dev`). The lobby's «Modalidad» picks
one, then «Cuántas palabras» or «Minutos» (3/5/10/15 or 1–60 typed). The
board counts down, turns red in the last 30 s, says how many you have
solved, and stops itself at zero on the server's clock; rivals read «2 ✓ ·
va en la 3»; the finish screen ranks by words solved with each one's last
solve. In the browser: a one-minute race against Leo through the API — he
solved two, I solved one — both stopped at 0:00 on «Ganó Leo».

### Phase 90 — Vidas ✅
For the time mode: each player starts with **k lives** (3 by default, the
host picks — Mazo's call: 1 to 5, or «sin vidas»). **Missing a word costs a
life.** With none left the player's race is over: they keep the words they
solved, and the others play on until the time is up. The board shows the
lives left, and a rival's lives show beside their progress.

**Done when:** a player who misses three words with three lives stops,
keeps their count in the ranking, and the others finish their minutes; a
race «sin vidas» never stops anyone early.

**Done.** The state carries `vidas` (time races only; null is «sin
vidas»); `vidasDe` counts what is left, and the miss that takes the last
one ends that player's race where it stands. Everyone out of lives closes
the race before the time. `Partida.vidas` (`prisma/sql/90-vidas.sql`, on
`mazo-dev`; 0 is «sin vidas»). The lobby offers 1–5 and ∞ under the time
mode; the board shows hearts under the word count, rivals read «♥2», a
miss says «Era POMPA · −1 vida», and the finish screen says «Te quedaste
sin vidas» while the others play on. In the browser: a one-minute race
with two lives, two words missed, out at 0:28 with Leo still in on ♥2.

### Phase 91 — Cómo se juega ✅
«Cómo se juega» for Palabras — the rules on one screen with a real row of
tiles turning over, both modes, reachable from its lobby and its board —
and the home page naming three games.

**Done.** `components/palabras/reglas.tsx`, `ComoSeJuegaPalabras`: what it
is, the colours (DOLER against PODER, and ERROR against PERRO for the
repeated letter, each row turning over tile by tile as on the board), the
touch-to-write, «Palabras límite», «Tiempo límite» with its lives, and
what you see of the others. Two entrances: `/como-se-juega/palabras`
(linked from the lobby, where it replaces the four-line summary, and from
Carioca's and el Mentiroso's rules pages, which now name all three) and a
ⓘ on the board that opens it over the race — the keyboard writes nothing
while it is open. The home page's «Cómo se juega» names the three games.
The release that was this phase's second half moved to Phase 93, behind
the owner's next ask.

### Phase 92 — La tabla de la llegada ✅
*The owner, 2026-11-15:* the finish screen becomes **a table like
Carioca's scoreboard** (Phase 49's `Marcador`): **players are the columns,
in standing order** — whoever won, by the race's own rule (fastest time
in «Palabras límite», most words in «Tiempo límite»), is the first column,
second place the second, and so on — and **the words are the rows**, in
bag order. Your own column is picked out, as in Carioca.

- **Each cell** says how that player did on that word: solved in how many
  tries, or missed; empty for a word they never reached (a time race, a
  player out of lives, a rival still racing).
- **Touching a row opens it**: everyone's tries on that word, side by
  side, letters and colours, each under their column.
- **Many players**: the columns scroll sideways, the word column stays put,
  so you can move right to explore them all.
- **The same rule as Phase 88** for what is shown: only once you have
  finished, and of a rival still racing only the words they have ended.
  This table replaces Phase 88's tabs.
- **Time races**: the rows are the words anyone reached, as far as the
  furthest player got.

**Done when:** after a race of four people, the columns read 1° to 4° by
the race's rule, every word is a row, a row opens to the four players'
tries side by side, the table scrolls sideways on a phone without the word
column moving, and a player still racing receives no rival letter.

**Done.** `components/palabras/tabla-datos.ts` builds it from one view —
columns in `clasificacion` order, as many rows as the furthest player got,
a null cell where someone never ended that word, and a rival's column empty
while the view holds no letters of theirs — and `tabla.tsx` draws it:
puesto, name («Tú» in amber, your column tinted as in Carioca) and score
(time, or words against the clock) over each column; «✓ 2», «✗» or «—» in
each cell; a row opening to every player's tries in small tiles. The word
column is sticky and carries the left gutter, so nothing scrolling under
it shows beside it. It replaces Phase 88's tabs and the standings list. In
the browser: four players (three through the API), 1° Leo, 2° Tú, 3° Ana
with a miss, 4° Tomás still on word two showing «—»; CERCO opened to all
four, the table slid right with the words fixed. 3 tests.

**And the word cut off by the end** (the owner, 2026-11-15: «se me acabó
el tiempo, llevaba como 4 intentos y no supe cuál era la palabra»). Once
the race is closed — the time up, or the host closing it — each player's
word in play comes back as `enCurso`, its answer and the tries they got
in, and the table adds it as a row: «⏱ 4» in amber, «sin terminar» under
its tries when opened. Never before the race closes, so nobody who can
still play sees it; a word with no tries is left out. In the browser: a
one-minute race, four tries on FALLA when the clock ran out, the row
showing «⏱ 2» for Leo and «⏱ 4» for me and opening to both. 2 tests.

### Phase 93 — A producción ✅
The release of Phases 87–92, after `prisma/sql/89-modo.sql` and
`prisma/sql/90-vidas.sql` reach `mazo`.

**Done when:** they are in production, and `estado.md` says so.

**Done.** At the owner's word, 2026-11-15, with the word cut off by the end
included: `mazo` took `89-modo.sql` and `90-vidas.sql` before the release
deployed, and the release is **v2.3.0** — a minor, for new things.
**Milestone 9 is closed.**

---

## Asked for after v2.3.0

*The owner, 2026-11-16, reviewing the defaults left for them to correct:
the answer lists stay as they are; +2:00 for a missed word is right, and
so is everything else — but two of those defaults should be the host's to
change in the lobby, like the number of words and the minutes.*

### Phase 94 — El castigo, a elección del host ✅
In «Palabras límite», what a missed word adds to the clock becomes a lobby
setting. **2 minutes stays the default** (the owner's word). On offer
(Mazo's call): 0 («sin castigo»), 1, 2, 3 and 5 minutes as shortcuts, or
any whole number from 0 to 10 typed, as Phase 87 does for words. The rules
page and the board's «+2:00» say whatever the host chose; a race dealt
before this phase keeps its 2 minutes.

**Done when:** a race with a 5-minute penalty adds 5:00 per miss, on the
board and in the ranking; one «sin castigo» adds nothing; a bad number is
refused by the lobby and the server; and an old race still adds 2:00.

**Done.** The state carries `msCastigo` (absent in older races, read as two
minutes by `castigoDe`), and the view hands it to the board, so the clock,
«+5:00 de castigo», the «Era BLUSA · +5:00» of a miss and the finish
screen all say what the host chose — nothing at all «sin castigo».
`Partida.castigo` (`prisma/sql/94-castigo.sql`, on `mazo-dev`), checked
whole from 0 to 10. The lobby's `NumeroConAtajos` learned labels: «Sin»,
«1 min» … «5 min» and «Otro». In the browser: a 5-minute penalty, a word
missed, the clock jumping by 5:00.

### Phase 95 — El cierre, a elección del host ✅
In «Palabras límite», how long the race waits for the rest after the first
player finishes becomes a lobby setting too, and **the default becomes no
limit** — the race waits forever (the owner, 2026-11-16), where today it
closes 30 minutes after the first finish. On offer (Mazo's call): ∞ («sin
límite», the default), 5, 10, 15, 30 and 60 minutes as shortcuts, or any
whole number from 1 to 120 typed. Whatever the setting, the host can still
close it from the finish screen, and the race closes once everyone has
finished or left. A race nobody touches for a day is swept as finished, as
every partida already is (Phase 44), so «forever» never leaves a row open
for good.

*Considered and dropped (the owner, 2026-11-16):* choosing how many must
arrive before the race ends («el primero», «todos menos uno», «todos»).
The race already lets everyone keep arriving after someone wins — what
mattered — and «todos menos uno» ranks exactly as today's «todos» does.

**Done when:** a race «sin límite» stays open long after the first finish
until the last player finishes, leaves, or the host closes it; one with 10
minutes closes 10 minutes after the first finish; the lobby shows the
setting; and an old race keeps its 30 minutes.

**Done.** The state carries `msEspera` — null for «sin límite», the default
now — and `esperaDe` reads a race dealt before as the old half hour, so no
race in play changed its rule. `Partida.espera` (`prisma/sql/95-espera.sql`,
on `mazo-dev`; 0 is «sin límite»), checked whole from 0 to 120. The lobby
shows «Cuánto se espera al resto» with ∞, 5, 10, 15, 30, 60 and «Otro»,
∞ picked; the rules page says the others keep playing after a win. Tests:
twelve hours after the first finish a race «sin límite» is still open and
closes when the last arrives; a 10-minute wait closes on the minute; an old
race closes at 30.

### Phase 96 — Palabras encadenadas ✅
*The owner, 2026-11-16:* an option, in **both** ways to race («Palabras
límite» and «Tiempo límite»), where **each word starts with the one before
already played as its first try**. The first word is COMER; you get it in
four; the next board opens with COMER already in its first row, scored
green, yellow and grey against the new word — a try spent, with no choice.

- **A lobby switch**, «Encadenadas», off by default; the host turns it on.
- **The first word** of the race has nothing before it, and starts empty.
- **After a missed word** (Mazo's call): the next word still starts with
  the one before — the answer, now revealed — not with your last try.
- **The chained try counts** like any other: it is one of the six, it
  counts in the total of tries (Phase 97) and in the tie-breaks, and with
  it you have five left of your own. The bag never repeats a word, so it
  can never be the answer.
- **The server plays it**, in the same request that ends the word before,
  so the next board arrives with its first row already there; on the
  board, that row turns over by itself as the new word comes in, so it is
  seen to be played rather than found already there.
- Shown in the rules page, and in the lobby summary for those who join.

**Done when:** in each mode, with the switch on, every word after the
first opens with the previous answer as a scored first row — after a solve
and after a miss — the player has five tries of their own left, and with
the switch off nothing changes.

**Done.** The state carries `encadenadas`; when a word ends and another
follows, `intentar` opens it with the ended word's answer already scored
against the new one, marked `encadenado` — in the same request, so the
server plays it and the board receives it. `Partida.encadenadas`
(`prisma/sql/96-encadenadas.sql`, on `mazo-dev`). The lobby's «Encadenadas»
switch, in both modes; «· encadenadas» in the summary; a section on the
rules page. On the board, the next word comes in and its first row turns
over tile by tile, the keyboard taking its colours only once it has. In
the browser: ESPIA solved, FUSIL opening with ESPIA — S yellow, I green —
and the keyboard following. Tests: both modes, after a solve and after a
miss, five tries left, nothing chained after the last word or without the
switch.

### Phase 97 — La suma de intentos ✅
*The owner, 2026-11-16:* the board shows **how many tries each player has
spent so far**, all words added up — three on the first and five on the
second is eight — **yours and the others'**, because how many tries it took
is interesting in itself.

- **Yours** under the clock, beside the words solved or the penalty.
- **Each rival's** on their card at the top, live, as they play.
- **In the finish table**, under each column's score.
- Every try counts: the word in play's too, and a chained one (Phase 96).
  A count gives nothing away — it has no letters — so it is shown from the
  first try, not only once you have finished.

**Done when:** after three tries on one word and five on the next, the
board says 8, the rivals' cards show theirs as they move, and the finish
table carries every player's total.

**Done.** `VistaDeRival.intentos` carries each rival's total — a count, so
it is sent from the first try — and the board adds up its own; the finish
table reads `Puesto.intentos`. «2 intentos» under the clock, «3 intentos»
on a rival's card, and under every column of the finish table. In the
browser: two tries for me and three for Leo on the cards, then 3 and 3 in
the table. A test adds a chained try into a rival's six.

### Phase 98 — El ritmo de los bots, en plena partida (bug de Carioca) ✅
*The owner, 2026-11-16:* once a Carioca partida has started, the bots'
thinking time should still be changeable — to speed a partida up or slow
it down — and today **nobody can change it, the host included**: the menu
says «lo decide el host» and every button is disabled.

**Why, found while writing this down:** Phase 28 made pacing changeable
mid-partida, and it is — on a table that plays in the browser (only the
host and bots), where `Juego` hands the menu its own setter. A table the
server referees (more than one person) is fed by `MesaDelServidor`, which
hands the menu no setter at all, so the buttons are disabled for
everybody; and even with one, the server only takes `ajustes` while the
lobby is open (`comoHost` answers `YA_EMPEZO` once dealt).

The fix: a host-only action that changes `segundosBot` on a dealt partida
(the only setting it touches — the rules stay what they were dealt with),
taking effect from the next bot turn; the remote table hands the setter to
the host's menu only, and every other seat sees the new value, read-only,
on its next read. El Mentiroso's table gets checked for the same gap.

**Done when:** at a Carioca table with two people and bots, the host
changes the bots' time from the menu mid-ronda and the next bot turn uses
it, on every screen; the other person sees the new value and cannot change
it; a table of bots alone still changes it as before.

**Done.** A new lobby action, `ritmo`, and `cambiarRitmo` on the server:
host only, taken in the lobby and once dealt (not once the partida is
over), only the menu's values (1, 2, 3, 5 s). The server reads
`segundosBot` whenever it works out a bot's deadline, so the change rules
from the turn in play. The table's answer now says who hosts; the remote
table hands the menu its setter only on the host's phone, shows the change
at once and confirms it on the next read; every other seat sees the value,
read-only, change. **Found on the way:** the shared table's menu showed the
turn in play's clock as the bots' time — 45 s on a person's turn — and now
shows the bots' own. El Mentiroso has no pacing control on its table, so it
had no such gap. In the browser: a Carioca table of two people and three
bots, the host's menu enabled, 5 s chosen, Leo's next read saying 5 and
naming the host. 3 tests, one of them a bot's deadline following the pace.

---

## Milestone 10 — Punto y Fama

*The owner, 2026-11-16: the fourth game — guessing a number of n digits,
none repeated, answered in puntos and famas — in three ways to play (a
race of k numbers, the most numbers in x minutes, and a duel of two, each
setting the other a number), and a bot that guesses your number. The
owner's own `punto-y-fama` repository, beside this one, has the game and
its solver. The rules are `specs/punto-y-fama-rules.md`, drafted from the
brief for the owner to correct — above all the (Mazo's call) ones: 3–6
digits, 0 allowed first, no try limit, the duel's tie-break.*

*Two of its three ways to play are Palabras' races with numbers instead of
words: the same list for everyone, the server holding it, late joiners,
the time limit, the finish table. So the order is el Mentiroso's: first
split what a race shares from what is Palabras' own, then the game on top.
Palabras keeps working, untouched, at every step.*

### Phase 99 — Una carrera, dos juegos ✅
Split Palabras' engine and board into what any guessing race shares — a
list drawn from the seed, one board per player, the clocks (n items or x
minutes), closing, late joiners, the ranking, lives, what a view shows of
the rivals, the finish table — and what is Palabras' own: words, colours,
six tries, the keyboard. No behaviour changes; imports move.

**Done when:** every Palabras test passes with only its imports changed,
the purity test covers the new shared half, and nothing in it names a word
or a colour.

**Done.** `lib/engine/comun/carrera.ts` is the race: boards, the list, the
clocks and both modes, closing and the wait, late joiners, penalties,
lives, chaining, `intentarEn` and the ranking, generic over a game's try.
A game brings a `Regla` — how a try is read, how it is scored against its
secret, how many tries a secret allows (six, or none). `comun/vista-carrera.ts`
is the view, with a try's public half handed in (Palabras' colours).
Palabras is now a thin layer — its words, `puntuar`, `REGLA_PALABRAS` — and
re-exports every name it had, so nothing importing it changed; the race's
constants moved with the race and `opciones.ts` re-exports them for the
client. The server split the same way: `lib/server/carrera.ts` is the
referee (`arbitroDeCarrera`), `lib/server/palabras.ts` runs it with
Palabras' engine under its old names. 953 tests pass with not one line of
a test changed; the purity test took the new shared files by itself. The
board's shared pieces are split in Phase 102, against the second board
that needs them.

### Phase 100 — El motor de Punto y Fama ✅
On the shared race: numbers of n digits without repeats drawn from the
seed (0 allowed first), a guess validated and scored in puntos and famas,
no try limit, the two race modes; and the duel as its own small state
machine — two secrets set, two boards, each scored against the other's
number, the winner once both have finished. Pure, and the bot (Phase 105)
lives here too: the owner's solver, ported from `punto-y-fama`.

**Done when:** tests cover scoring (1325 against 1234 is 1 fama, 2 puntos),
the shape rules (repeats, length, a leading 0), both race modes on the
shared core, the duel both ways and its tie-break, a view never holding a
number its player has not got nor a duel secret before the end; and a soak
of the solver on every number of 4 digits stays at about 5.5 tries on
average and never above 8, as the owner's measured.

**Done.** `lib/engine/puntoyfama/`: `numeros.ts` (shape, `puntuarNumero`,
numbers from a seed, every number), `partida.ts` (both races on the shared
one with `REGLA_PUNTO_Y_FAMA` — digits only, none repeated, no try limit,
so no penalty and no lives), `vista.ts` (a rival's tries as puntos and
famas), `duelo.ts` (two secrets, a 3-2-1 once both are in, each scored
against the other's number, fewer tries → earlier → draw, leaving loses,
a view holding neither the other's number nor their guesses' digits
before the end), `bot.ts` (the owner's solver as it is, ties to the lower
digit as the owner's code breaks them, «Deshacer», contradictions) and a
light `opciones.ts`. **The soak, measured honestly:** over all 5,040
four-digit numbers (`scripts/soak-punto-y-fama.ts`, 28 s) the average is
**5.45** — the owner's 5.5 — and the worst is **9**, for 2 of the 5,040;
8 or fewer for the other 5,038. The first guess is random, so which ones
take 9 changes with it; the owner's 8 was measured on other first guesses.
The suite runs a sample (one in 17) and holds the average under 6 and the
worst at 9. 14 tests.

### Phase 101 — La puerta sabe que hay cuatro juegos ✅
`Partida.juego` learns `'puntoyfama'`; the door gets a fourth button. The
lobby: the way to play («Números límite», «Tiempo límite», «Duelo»), the
digits (3–6), and how many numbers or how many minutes — reusing Palabras'
settings where they are the same. A duel seats exactly two and says so;
the bot is not a partida but a door of its own (Phase 105).

**Done when:** the other three games create, join and play as in the last
release, and a Punto y Fama partida of each way is created, configured and
filled by code.

**Done.** `'puntoyfama'` is a game (`lib/juegos.ts`, 1–8 seats, no bots;
`esDeAdivinar` names the two guessing games), and the door has four
buttons, two by two. **No new columns:** Punto y Fama keeps its numbers in
Palabras' — `palabras` counts numbers (1–50), `largo` counts digits (3–6,
4 by default), `modo` may also be `'duelo'`, `minutos` and `espera` as
they are — each game's ranges checked on the server by the row's game.
The lobby's `AjustesPuntoYFama`: Números / Tiempo / Duelo, the digits,
then how many numbers and the wait, or the minutes; a duel's start waits
for exactly two people and says so. The server deals a race on the shared
one or a duel (`lib/server/puntoyfama.ts`, `/api/partidas/[codigo]/puntoyfama`
for both, the row saying which), takes latecomers into a race and not a
duel, and leaving a duel hands it to the other. 8 server tests, the races
and the duel among them.

### Phase 102 — El tablero de números ✅
The board on a phone: a pad of 0–9 (a digit already in the guess is
dimmed, since none may repeat), the guess being written with the touch-a-
slot writing Palabras has, ENVIAR and ⌫; the list of your guesses with
their answer as marks — famas and puntos — told in beats as each guess
lands; the clock, the number count, the rivals' answers without digits,
the sum of tries. Played against the server from the start, as Palabras is.

**Done when:** a race of three 4-digit numbers is played to the end on a
phone upright and on a computer, a repeated digit or a short guess is
refused with a shake, nothing off screen, no sideways scroll.

**Done.** First the board's shared pieces left Palabras' board for
`components/carrera/`: `comun.tsx` (the time as m:ss, hearts, the 3-2-1,
the rivals' cards with the game's marks handed in, the finish screen with
the game's noun), `tabla.tsx` and `tabla-datos.ts` (the finish table, the
game's small drawing of a secret's tries handed in), and the remote hook
became `useCarreraRemota` (`usePalabrasRemoto` wraps it). Palabras' board
draws exactly as before. Then `components/puntoyfama/tablero.tsx`: the
guesses at the number in play, each with its answer as marks — a green
dot per fama, an amber one per punto, «nada» — coming in one by one; the
guess written in touchable slots (Palabras' writing); a pad of 0–9 where a
digit already in the guess is dimmed and not typed twice; ENVIAR and ⌫,
and the computer's keys; «¡Era 7183! · 2 intentos» on a number got; the
clock, numbers got (against the clock) and the sum of tries; the rivals'
last answers, no digits. In the browser at phone size: three 4-digit
numbers against Leo through the API — 1234 against 7183 answered 0 famas,
2 puntos; a repeated 1 not typed; the finish table opening 7183 to its
guesses.

### Phase 103 — La carrera de números ✅
Both race modes among several people, through Palabras' server path now
shared: everyone on the same numbers, the rivals as answers without
digits, late joiners, the race left open for the slow (no closing by
default, as Phase 95 sets for Palabras), and the finish table with
numbers as rows opening to everyone's guesses.

**Done when:** three people race three numbers from one code, each seeing
the others' answers and never their digits until finishing, and every
screen ends on the same table; and a three-minute race ranks by numbers
got.

**Done.** Both races run on the shared referee with Punto y Fama's engine
(`leerCarreraPF`, `intentarEnCarreraPF`, `cerrarCarreraPF`) and the shared
board pieces, so late joiners, the wait (∞ by default), closing and the
finish table come as Palabras has them. Server tests: two people on the
same numbers, a rival's answers with no digit and no number in the
response, a latecomer seated on the running list, a repeated digit
refused. In the browser: «Números límite» against Leo (above), and a
one-minute race of 3 digits — Leo two numbers, me one — stopping at 0:00
on «Ganó Leo», the table ranking by numbers got. The finish table now
counts in the game's own noun («2 números»).

### Phase 104 — El duelo ✅
Two people, one code. Each **types a secret number** for the other — out of
sight, checked for shape, held by the server — and when both are in, both
guess at once. The board shows your guesses against their number, and
theirs against yours as answers only. The first to get it waits, watching;
the other plays on to the end; then the result — fewer tries wins, the
time breaks a tie — and **both numbers turned over**, with both lists of
guesses.

**Done when:** two phones play a duel to the end in both orders of
finishing, neither response ever holding the other's secret before the
end, and both screens agree on the winner.

**Done.** The duel's referee is `lib/server/puntoyfama.ts` (its numbers
set with `poner`, guesses scored against the other's, compare-and-swap
writes, leaving hands it over) behind the same route as the races, and
`components/puntoyfama/duelo.tsx` is its board: «Tu número para Kari» —
typed on the race's slots and pad, set for good on ENVIAR; «Esperando a
Kari…» until both are in; a 3-2-1; then your guesses with their marks and,
above them, Kari's answers to your number, marks only; «¡Lo tienes en 2
intentos! Esperando a que Kari termine…»; and the result — «¡Ganaste! En
menos intentos.» — with both numbers turned over and both lists of
guesses side by side, yours tinted. In the browser against Kari through
the API: 1234 and 5678 set, Kari's 9012 shown to me as two puntos only,
5678 in two, Kari's 1234 in three, both responses free of the other's
number until the end. The other order of finishing is the engine's and
the server's tests.

### Phase 105 — El bot que adivina tu número ✅
A door of its own, played in the phone alone: you think of a number, the
bot proposes guesses, and you answer each with **two steppers, puntos and
famas** (their sum never above n). It narrows down and guesses again until
it has them all. «Deshacer» takes the last answer back; answers that no
number fits are said plainly, pointing at «Deshacer»; and how many numbers
it still considers possible is shown, shrinking, so it can be seen
thinking.

**Done when:** on a 4-digit number the bot gets it in at most 8 guesses,
an inconsistent answer is caught and undone, and it plays with no
connection at all.

**Done.** `/punto-y-fama/bot` (`components/puntoyfama/bot.tsx`), from a
link on the door under the four games: the digits, «Ya lo pensé», then
each guess big with two steppers — famas and puntos, never adding up past
the digits — «Responder» («¡Esa es!» on all famas), the guesses so far
with their marks, «Le quedan 151 números posibles» shrinking, «Deshacer»
and «Otro número». It is the engine's bot in the phone, no request at
all. In the browser: 0587 answered honestly, got in five (4158, 1402,
5316, 8725, 0587); then with the network cut, an impossible 3 famas and
1 punto said so plainly and «Deshacer» brought the bot back to its guess.

### Phase 106 — Cómo se juega, y a producción ✅
«Cómo se juega» for Punto y Fama — the scoring with a real example, the
three ways to play, and the bot — from its lobby, its board and the other
games' rules pages; the home page naming four games. Then the release,
after the SQL reaches `mazo`.

**Done when:** Punto y Fama is in production, and `estado.md` says so.

**Released as v2.4.0** (the owner, 2026-11-16: «esta versión está lista
para producción»), with Phases 94–98 of Palabras and Carioca; `mazo` took
`94-castigo.sql`, `95-espera.sql` and `96-encadenadas.sql` first.
**Milestone 10 is closed.**

**«Cómo se juega» done.**
`components/puntoyfama/reglas.tsx`: what it is, fama and punto with 1325
against 1234 drawn (one green mark, two amber), no try limit, the three
ways to play and the bot. Entrances: `/como-se-juega/punto-y-fama`, the
lobby, a ⓘ on the race board, and the other three rules pages — each now
naming the other three games. The home page names four games and says
both guessing games are played between people. Production needs, before
`npm run publicar`: `prisma/sql/94-castigo.sql`, `95-espera.sql` and
`96-encadenadas.sql` on `mazo` (Punto y Fama itself added no column).

## Asked for after v2.4.0

*The owner, 2026-11-16, after playing Punto y Fama on production: the
finish table, with everyone's tries side by side, is right as it is. But
the colours already say famas and puntos, so the «2F · 1P» beside them is
noise; and a guess should be typed as freely as it is thought.*

### Phase 107 — Las marcas bastan ✅
A guess's answer is its marks alone: green dots for famas, amber for
puntos, «nada» for none. The «2F · 1P» column goes — from the race, the
duel and the bot. In its place, for whoever is unsure, a ⓘ on every board
(the race had one; the duel gets it) opens a legend — a green dot is a
fama, an amber one a punto — above the full «Cómo se juega».

**Done when:** no board shows «F · P» beside the marks, and from the race
and the duel the ⓘ shows what each colour means.

**Done.** `FilaDeIntento` and the bot's list show the marks alone. The
sheet the ⓘ opens is `HojaDeReglas` (`components/puntoyfama/tablero.tsx`),
shared by the race and the duel: «Las marcas» — a green dot, «Fama: la
cifra está y en su lugar»; an amber one, «Punto: la cifra está, en otro
lugar» — and under it the whole «Cómo se juega». The same `Leyenda` greets
an empty race board. In the browser: three guesses with marks only, and
the ⓘ's sheet.

### Phase 108 — Escribir como uno piensa ✅
A digit may be typed again while a guess is being written — the pad no
longer swallows it nor dims the digits used. What the rules forbid is
*sending* it: ENVIAR on a guess with a digit repeated shakes and says
«Sin cifras repetidas», and the slots holding the repeat are marked, so
it is plain which to fix. The same on the duel's own number.

**Done when:** 1123 can be typed, is refused on ENVIAR with its two 1s
marked, and becomes sendable once one is changed — on the race and the
duel; the server still refuses a repeat sent to it.

### Phase 109 — Primero el punto, luego la fama ✅
The game is called *Punto y Fama*, so it is told in that order: an
answer's marks are its amber puntos first, then its green famas — on every
board, the finish table, the bot's list and the rules' example — and the
bot's steppers read Puntos on the left, Famas on the right. The legend and
the rules define punto before fama. And the bot's «Le quedan 216 números
posibles», which the owner had not seen down by «Deshacer», moves up under
its guess, the number large and redrawn as it shrinks.

**Done when:** 2 puntos and 1 fama are drawn amber, amber, green; the
bot's steppers go Puntos, Famas; and its count sits under its guess.

**Done.** `Marcas` draws puntos before famas, which every board, the
finish table and the rules' example use; `Leyenda`, the rules' list and
the bot's copy name punto first; the bot's `Contador`s swapped, and
`Quedan` under the guess. In the browser: the bot's first guess answered
2 puntos and 1 fama, drawn amber, amber, green, and «Le quedan 216
números posibles» under its second.

### Phase 110 — Apuntes: marcas en las cifras y una nota libre ✅
So nothing has to be kept in one's head while guessing (the owner,
2026-11-16: «yo sé que están el 1 o el 2 y están el 3 o el 4 — ¿cómo
marco esto sin dejarlo en mi propia memoria?»). Two things, and only two
(the owner's word: «color para los que sí están, color para los que no
están. Fin.»; «una sola nota donde yo escribo lo que quiera»):

- **Marks on the pad's digits.** A pencil ✏️ beside ENVIAR turns the pad
  from writing to marking; each tap on a digit goes **está → no está →
  sin marca**. «Está» is blue, «no está» grey and struck through — never
  green or amber, which are fama and punto. A marked digit can still be
  typed; the marks are a note, not a rule.
- **One free note.** A 📝 on the board opens a sheet over it with a
  single text field: write and erase anything, line by line. It touches
  no digit. Closed, its first lines show above the guesses, and tapping
  them opens it again.

Both are private — they never leave the phone — and survive a reload.
Both are the number's: in a race of several numbers, the marks and the
note start clean when the next number opens (Mazo's call; «Borrar nota»
clears it sooner). On the race and on the duel's guessing; not while
setting your number for the other.

**Done when:** on a race, 1 marked «está» and 7 «no está» show blue and
struck, a note «1 o 2 / 3 o 4» is written, both survive a reload, both are
gone on the next number, and typing digits into the note writes nothing
into the guess.

**Done.** `components/puntoyfama/apuntes.tsx`: `useApuntes(clave)` keeps
the marks and the note in `localStorage` under the partida's code and the
number in play (`TGXDK:0`, `TGXDK:1`…; the duel's `…:duelo`), lets go of
any other when it writes, and reads a new key's own when the number
changes. `TecladoNumerico` wears the marks and has the pencil between ⌫
and ENVIAR, which reads «LISTO» while marking and leaves the mode; a line
over the pad says what a tap does. The 📝 sits by the ⓘ, with a dot when
there is a note; the note opens as a sheet with «Borrar nota» and «Listo»,
and its first two lines show above the guesses. Key presses inside the
note never reach the board. In the duel, only once guessing. In the
browser: 1 «está» (blue) and 7 «no está» (struck), «1 o 2 / 3 o 4»
written, a 5 typed in the note leaving the guess empty; all there after a
reload; the number solved in six, and number 2 opened with no mark and no
note.

### Phase 111 — La nota al lado, y el teclado siempre a la vista ✅
The owner, after trying Phase 110 on the phone: the note as a sheet over
the board was awkward — reading it hid the guesses, and «atrás» to close
it left the table. And with many guesses the pad slid off the bottom of
the screen. So: the note sits **beside the guesses**, read at a glance
while playing; a tap writes in it, «Listo» goes back to reading; the 📝
only shows and hides it — nothing to close, nothing to go back from. The
board is never taller than the screen: the guesses scroll inside it,
newest in view, and are smaller, so they fill it slower.

**Done when:** sixteen guesses leave the pad where it was, the newest in
view; the note open beside them on 4 and on 6 digits with nothing cut;
editing it leaves the guess untouched; and open or closed is remembered.

**Done.** `ALTO_DE_TABLERO` holds both boards to the screen under the
site's bar; the list scrolls inside, to the newest. Guess rows went from
36px tiles to 28 (24 on six digits), and on five and six digits the marks
stack in two short rows. `NotaAlLado` (`apuntes.tsx`) replaces the sheet
and the preview: reading by default, «Editar» to a field with 🗑 and
«Listo»; `useNotaAbierta` remembers whether it is shown. In the browser:
16 guesses on 4 digits with the note open and ENVIAR still at the bottom;
6 digits with the note open, nothing cut; a note typed beside the guesses
with the guess's slots left empty.

---

## Asked for after v2.5.0

*The owner, 2026-11-26: in this order of weight — first, **a word set by
each player for the others**; then **statistics** for Palabras; the same
«each one sets one» for Punto y Fama; and the bot that guesses your number
moved inside Punto y Fama. And a door, as `fwc_2026` has: sign in, or
enter as a guest with a name — so the owner can see in the panel who has
come in and when («me hace ilusión poder ver si alguien más usa mi app»).
A light name-only user was planned first and dropped: going straight to
the door is less work than a name now and an account later.*

*«Cada uno pone una» is the duel's idea — set a secret for the others —
grown to any number of players: with four at the table, each sets one
word and guesses the other three. The duel already holds secrets on the
server and keeps them out of every response until the end, so that part
is moved into the race's shared layer first, and both games stand on it.*

*The four that need no sign-in come first (the owner, 2026-11-26): the
sets, in Palabras and Punto y Fama, and the bot moved inside. Then the
door, and the door before statistics, so every board recorded belongs to a
signed-in user from the first day and nothing has to be claimed later.
Nothing played before it is counted.*

### Phase 112 — Cada uno pone uno: el reparto de secretos ✅
Move the duel's secret-setting into `lib/engine/comun/carrera.ts`: a race
whose lists are not drawn from the seed but **set by the players** — each
one sets one item, the server holds it, and each player's list is
**everyone else's**, never their own. The race opens when every seat has
set theirs. Punto y Fama's duel becomes the two-player case of it, with no
behaviour change. The rules go into both rules documents first, as
drafts for the owner:

- **Order (Mazo's call):** your list starts with the item of the seat
  after yours and goes round the table, so no two players chase the same
  word at the same moment.
- **Joining** closes when the host starts the setting; no late joiners —
  their item would be missing from everyone's list.
- **Leaving** before the race opens takes your item with you; once it is
  open, your item stays in the others' lists.
- **Nobody sees an item before the end** but the one who set it.

**Done when:** an engine test plays four seats setting four items and each
guessing the other three in their order; the duel's tests pass unchanged;
and no response, at any point before the end, holds an item to anyone but
its owner.

**Done**, with one change of plan (Mazo's): the duel was **not** moved
onto the shared layer — duels already open keep their own state and play
to the end — and Punto y Fama's lobby offers the new way in its place
(Phase 114). `lib/engine/comun/carrera.ts`: `puestas` on the race,
`ponerEn` (checked by the game's own rule, so a word must be a word),
`bolsaDe`/`autoresDe` (round the table from the seat after yours), every
`Terminada` carrying its `autor`; `retirarJugador` drops a secret not yet
in play and closes the race with one player left; `sumarJugador` refuses.
The view says who has set theirs, never what. The referee gains `poner`.
Tests: `__tests__/engine/puestas.test.ts` (four seats, three each, no
response holding another's) and `__tests__/server/puestas.test.ts`.

### Phase 113 — Palabras: cada uno pone una ✅
A third way to race in Palabras' lobby, beside «Palabras límite» and
«Tiempo límite»: **«Cada uno pone una»**, from 2 to 8 players. After the
host starts, each player types **a word of the chosen length**, refused
on ENVIAR — with a shake and «No está en el diccionario» — unless it is
in the accepted guesses (a real word, not necessarily one of the answers).
«Esperando a Kari y a Tomás…» until all are in; the 3-2-1; then each
plays the n−1 words of the others on the usual board.

- **Ranking** is «Palabras límite»'s: most words guessed, then fewer
  tries, then time; the host's penalty, wait and «Encadenadas» apply as
  they do there (Mazo's call).
- **The finish table** shows each word with **who set it**, how many got
  it and in how many tries — and names the word that resisted most.

**Done when:** three phones play it to the end — each sets a word, a word
not in the dictionary is refused, each guesses the other two — no word is
in any response before the end but its setter's, and the finish table
says who set each one.

**Done.** The lobby's third «Modalidad», «Cada uno pone una», hides
«Cuántas palabras» and says how many each will guess. On the board:
«Escribe una palabra para los demás» on one row of tiles, the keyboard,
«No está en el diccionario» on a word that is not; then «Tu palabra para
los demás», the chips of who has set theirs, «Esperando a tomas…»; the
3-2-1 when the last is in. The finish table's rows are the words — «la
tuya», «de kari» — with «la puso» in the setter's column, and «La que más
costó: COMER, de tomas — la adivinaron 2 de 2». In the browser with three
seats (two through the API): XQZWK refused, PERRO set, waiting for tomas,
GATOS and COMER played, the table as above.

### Phase 114 — Punto y Fama: cada uno pone uno ✅
The duel grows to **2–8 players** on Phase 112: each sets a number for
the others and guesses everyone else's, one after another. «Duelo» keeps
its name for two; with more, the lobby says «Cada uno pone uno». No try
limit, as ever, so everyone gets to finish (the duel's rule); the ranking
is **fewer tries in total**, then time. At the end, every number turned
over, with who set it and each player's guesses.

**Done when:** four phones play it to the end, each guessing three
numbers, no number in any response before the end but its setter's; and
a two-player duel plays exactly as before.

**Done.** `MODOS_PF` gains `'puestas'`, offered instead of «Duelo»
(«Cada uno pone uno … Con dos, es el duelo»); old `'duelo'` partidas
still open the old board. The race ranks finishers by fewer tries, then
time (`orden: 'intentos'`), never closes after the first (no wait), and
the finish screen says «Usaste 3 intentos en total · gana quien usa
menos». In the browser with three seats: 1123 refused, 1234 set, «el
tuyo / de kari / de tomas» at the end, kari first with 2, me second with
3, tomas third with 3 but later.

### Phase 115 — El bot, dentro de Punto y Fama ✅
The bot that guesses your number stops being a door of its own beside the
four games: entering Punto y Fama offers **«Contra el bot»** next to the
ways to play with people, and it opens the same `/punto-y-fama/bot`,
still in the phone alone, still offline. The link under the games goes;
the rules pages point to the new place.

**Done when:** the home page shows four games and no fifth link; the bot
is reached from inside Punto y Fama, and still plays with the network cut.

**Done.** The door's fifth link is gone; Punto y Fama's lobby shows
«Contra el bot» under the table, which leaves the seat (as «Salir») and
opens `/punto-y-fama/bot`, untouched and still offline. The rules say
where it is now. In the browser: the button, the seat gone, the bot open.

### Phase 116 — La puerta: iniciar sesión o entrar como invitado ✅
The app goes behind a door, the way `fwc_2026` is: the first time a phone
opens Mazo it sees **«Iniciar sesión»** (Clerk) or **«Entrar como
invitado»** — a name and nothing more, which becomes the alias at every
table. Not to keep anyone out, but so the owner can see who comes in
(Phase 117), and so a signed-in player's statistics have someone to belong
to (Phase 118).

- **Once per phone.** The entry is remembered for a long time; nobody is
  asked again on every visit. An invitation link opened by a friend asks
  for the name and lands on that table.
- **The guest plays as today**: alias, seats, everything; only statistics
  are kept for signed-in users. A guest's name is a label, not checked.
- **Built on `fwc_2026`'s pieces**: Clerk for the session, a signed cookie
  for the guest (`lib/guest.ts`), the proxy letting either through. The
  per-browser `secreto` stays what claims a seat.
- **Its own Clerk application, «mazo»** (the owner, 2026-11-26: not
  `fwc_2026`'s), installed from the Vercel Marketplace so its keys arrive
  as the project's environment variables. Its development instance, as
  `fwc_2026`: a production instance needs a domain of our own, not
  `*.vercel.app`.
- **Offline**: a phone that has entered once still plays the bots with the
  network cut; entering the first time needs it.
- `tech-stack.md`'s «Auth: None» becomes «Clerk, optional; the guest is a
  name».

**Done when:** a new phone is stopped at the door, enters as a guest with
a name and plays with it as alias; another signs in and stays signed in
after a reload; an invitation link goes door → table; the bots still play
offline on a phone that has entered.

**Done.** `proxy.ts` (Clerk's middleware) lets through a Clerk session or
a guest's signed cookie (`mazo_invitado`, a year; `lib/entrada.ts`, from
`fwc_2026`'s `lib/guest.ts`); anyone else goes to `/entrar?volver=…`, and
an API call without either gets 401. `/entrar` is «Entrar como invitado» —
the phone's alias offered — over Clerk's `<SignIn>`, in Spanish;
`/registro` is `<SignUp>`. `GET/POST/DELETE /api/entrada` read, enter and
leave as a guest. The site's bar shows the name and a «Salir» that signs
out or drops the cookie; an account's name becomes the alias the first
time a phone sees it. Clerk is `fwc_2026`'s application (the owner,
2026-11-26: «usa la de fwc … le puedes cambiar el nombre»); its two keys
went to the project's env vars for all three environments and to
`.env.local`. In the browser: `/partida/ABCDE` sent to the door and back
after «Esteban»; «Salir» back to the door; a test account (made through
Clerk's API — Clerk's bot check, rightly, stops a scripted sign-up) signed
in with a sign-in ticket, its name in the bar and as the alias, and
«Cerrar sesión» back to the door.

### Phase 117 — Quién entró y cuándo ✅
In the owner's panel, **«Entradas»**: every entry, newest first — the
name, user or guest, the date and time. One row per visit, not per page
(`fwc_2026`'s `LoginEvent`, de-duped by a session cookie). And per person,
how many visits and the last one, to see at a glance who comes back.

**Done when:** a guest and a signed-in user entering on two phones appear
in the panel with the right names and times, a reload adds no row, and a
visit the next day does.

**Done.** `Entrada` (`prisma/sql/117-entradas.sql`, on `mazo-dev`; `mazo`
before the release): tipo, quien, nombre, correo, creadaEn. The site's bar
posts `/api/entrada/visita` once it knows who came in; the server writes
one row and sets a session cookie (`mazo_visita`), so a visit is a row and
a page is not. `/panel/entradas`, linked from the panel's tools as «Quién
entró», behind the panel's key: «1 persona · 1 visita», each person with
cuenta or invitado, their email, visits and «la última hace 1 min», then
every visit with its date and time in Bogotá's clock — written by hand,
since Intl's spacing broke hydration. In the browser: Kari entered as a
guest, three pages opened, one visit in the panel.

### Phase 118 — Cada palabra jugada queda guardada ✅
When a Palabras partida ends, the server keeps **one row per signed-in
player and word**: the word, who set it (the bag, or a player), the tries
typed, how many, guessed or missed, the mode, the length, the date. Guests
leave no rows. New tables, by SQL under `prisma/sql/`, on `mazo-dev` and
then `mazo` before the release. No page yet; the panel counts the rows.

**Done when:** a finished partida of two users and a guest over five words
leaves ten rows with their tries, an abandoned seat's unfinished words are
not counted, and nothing is written twice.

**Done.** `prisma/sql/118-palabras-jugadas.sql` (on `mazo-dev`; `mazo`
before the release): `Asiento.usuario` — the Clerk user behind a seat, set
when the partida is created or the seat taken — and two tables,
`PartidaJugada` (place, players, won, words, got, tries) and
`PalabraJugada` (the word, who set it in «cada uno pone una», got or not,
the tries in order). `lib/server/registro.ts` writes them when a Palabras
race closes — from the write that closes it, the read that notices it, or
the departure that causes it — and the unique keys refuse a second copy.
Mazo's call: a race alone counts as played, never as won. Test:
`__tests__/server/registro.test.ts` — two users and a guest, the guest
leaving after one word: two partidas, four words with their tries, nothing
for the guest, nothing written twice.

### Phase 119 — Tus estadísticas ✅
One page for the signed-in player, from the identity sheet and from
Palabras' lobby and finish table — all their numbers together (the owner,
2026-11-26: they are all statistics of the player):

- **The summary:** partidas jugadas, ganadas, % de palabras acertadas, and
  the spread of tries (in 1, 2, … 6, missed) as a bar per try.
- **The words you use most** as tries, with how often.
- **Your table by word:** every word you have played, with **intentada,
  ganada, perdida y promedio de intentos**, sorted by any column, so your
  hardest and easiest are at a glance. A word drawn again adds to its row;
  words set by other players are marked with who set them. No spoiler:
  every word in it is one you have already seen revealed.

By length, five letters by default. A guest is told to sign in to start
counting.

**Done when:** after three partidas under a user, every number on the page
— summary and table — matches the rows by hand, a word played twice shows
2 intentada, and sorting by average tries puts the hardest on top.

**Done.** `/estadisticas` (`lib/server/estadisticas.ts`): three figures —
partidas, ganadas, % acertadas «2 de 2» — then «En cuántos intentos», one
bar per count 1–6 and ✗; «Tu tabla por palabra», sorted by any column,
average tries by default, words set by others «puesta por Kari»; «Las
palabras que más usas»; and «Las que adivinaste», newest first. Tabs by
word length when there is more than one. A guest is told to sign in and
gets a link to `/entrar`, which now lets a guest sign in instead of
sending them away. Entrances: the name in the site's bar, Palabras' lobby
and its finish screen. In the browser: the test account against a guest
(through the API with its own cookie), UNICO in one and CARRO in two
against UNICO in two and CARRO missed — 1 partida, 1 ganada, 100 %, the
bars 1 and 1, the table and the lists as played.

**Changed 2026-11-27** (the owner: «no lo quiero protagonista… mejor
centrarse en palabras»): the page leads with words — palabras jugadas, %
acertadas «8 de 10», and average tries to guess — and the partidas
played and won sit apart, one line at the very end.

### Phase 120 — La tabla, en plena carrera ✅
*The owner, 2026-11-26 — and, the same day, «ni me parece tan prioritaria»: after the door and statistics.* in Palabras, the finish table can be opened
**from a menu while the race is still on** — to go back over earlier words
of the same partida without finishing the word in play or the whole race.
It shows what the finish table shows, with one rule: **a rival's tries are
there only on words you have already ended** — guessed or missed — and
never on the one you are on or any after it.

- **Where:** a button in the board's header opens the table over the
  board; closing it leaves the word in play exactly as it was, the clock
  running (it never stops).
- **What it holds:** your own words in full; each rival's tries on your
  ended words; their standing so far (provisional, as the rivals' cards
  already show). A word you have not reached is not a row.
- **«Cada uno pone una»:** the same, by word (Mazo's call): a rival's
  tries on a word appear once you have ended that word — and on your own
  word, which is no secret to you, as each rival ends it.
- **The view** (`vista-carrera.ts`) is what changes: today a rival's
  `palabras` come only once you are done (Phase 88's rule); from here,
  their ended words that you have also ended come always.

**Done when:** mid-race, after ending two words, the table opens from the
header with those two rows and the rivals' tries on them; the word in
play, and any word a rival is on that you are not past, is in no
response; closing it leaves the typed letters where they were.


**Done.** The view (`vista-carrera.ts`) sends a rival's ended words that
the player looking has ended too — the same place in a shared list, the
same setter in «cada uno pone una», and their own word — where before it
sent none until the player was done (Phase 88's rule, tests changed with
it). A 🗒 (Table2) in Palabras' header, while racing, opens «La tabla,
hasta ahora» over the board: the finish table with only those rows;
«Volver a la carrera» closes it, the letters typed and the clock as they
were. In the browser: Tomás through AGUJA and ARADA, me through AGUJA with
«AR» typed — one row, AGUJA, his PERRO/AGUJA and my CASAS/AGUJA; ARADA in
no response; «AR» still there after closing.
---

## Asked for after v2.6.1

*The owner, 2026-11-27: statistics for Punto y Fama too. «Ahí los números
no son tan importantes»: which number it was matters little — what does is
**how many you have guessed and in how many tries**, with the spread of
tries. So no table by number, unlike Palabras; the spread is the heart of
the page. Partidas won stay apart at the end, as in Palabras (v2.6.1).*

*Only the races count — «Números límite», «Tiempo límite» and «Cada uno
pone uno». The bot is the bot guessing *your* number, and the old duel is
no longer opened (Phase 114 replaced it): neither is recorded. Nothing
played before Phase 121 is counted.*

### Phase 121 — Cada número jugado queda guardado ✅
When a Punto y Fama race closes, each seat with a signed-in user behind it
keeps what Palabras keeps (Phase 118): one row for the partida — mode,
digits, place, players, won — and one per number they ended, with whether
they got it, how many tries and which. The same tables, told apart by the
game: `PalabraJugada` gains `juego` (`prisma/sql/121-numeros-jugados.sql`,
additive, `'palabras'` for every row already there). Written once, by the
request that sees the race close — a last guess, the clock, or a leave.

**Done when:** a race of each kind under a user leaves one partida row and
one row per number ended, with the right tries; a guest beside them leaves
nothing; the Palabras statistics are unchanged by it.

**Done.** `lib/server/registro.ts` records either race (`registrarCarrera`),
hooked into Punto y Fama's referee (`alCerrar`) and its own leave
(`retirarDeCarreraPF`); the duel is skipped. `PalabraJugada.juego` and an
index on both tables by user, game and length (`121-numeros-jugados.sql`,
applied to `mazo-dev`). Tested: a race of two numbers — one at once, one
after a miss — and a guest beside it; a race closed by two leaves.

### Phase 122 — Tus estadísticas de Punto y Fama ✅
The same page, `/estadisticas`, with the game chosen at the top —
**Palabras · Punto y Fama** — and, under Punto y Fama, the number of
digits (four by default) the way Palabras has letters:

- **Three figures:** números adivinados, **promedio de intentos**, and your
  best — the fewest tries a number took.
- **En cuántos intentos — the spread**, one bar per count from 1 to the
  most it has taken, a long tail folded into one last bar («15+»), and a
  bar for those not guessed only when there is any. Your average marked on
  it.
- **Partidas**, apart at the end: played, won.

No table by number and no list of numbers. Entrances: Punto y Fama's lobby
and its finish screen, as Palabras has.

**Done when:** after a few races under a user, every figure and bar
matches the rows by hand, the digits tabs split them, and the Palabras tab
shows exactly what it did before.

**Done.** `estadisticasPF` beside `estadisticasDe`, which now reads
Palabras' rows only. The page's head is shared: title, name, the game as
tabs, and «4 cifras · 5 cifras» or letters. The average is the bold count
on the spread, with a note under it. Lobby and finish screen link to the
game's own tab. In the browser at phone width: fifteen numbers of four
digits and one of five — 7.3 average, best 3, a 21-try number in «15+».

## Asked for after v2.7.0

*The owner, 2026-12-04: two things. Words of interest in Palabras — mark a
word to come back to it and learn it, per profile. And a new game: a path
between two words, changing one letter at a time — «de casa a cota: casa,
cosa, cota» — with a shortest-path search somewhere in it («no la tengo tan
clara… ayúdame a diseñar esto»).*

### Phase 123 — Palabras de interés ✅
A signed-in player can mark any Palabras word they have **already seen
revealed** with a star — an answer or any try, theirs or a rival's — from
the finish table, the table mid-race (Phase 120) and their table by word
(Phase 119). Marked again, it is unmarked.

The list lives in **Tus estadísticas**, in its own section — «Tus palabras
de interés», newest first — each word with when and where it was marked
and a link to its entry in the RAE's dictionary (dle.rae.es) to learn what
it means; there it can be unmarked too. One row per user and word
(`PalabraDeInteres`, a new SQL file). A guest sees no star; nothing is kept
for them.

**Done when:** a word starred in a race's table shows in the list with its
link, starring it again from the statistics removes it, a word not yet
revealed has no star anywhere, and a guest never sees one.

**Done.** `PalabraDeInteres` (`123-palabras-de-interes.sql`, on
`mazo-dev`), `lib/server/interes.ts` and `/api/interes` — GET the list,
null for a guest; POST toggles, real words of 5–8 letters only. The star
(`components/palabras/interes.tsx`) answers at once and is drawn by the
finish table through a `Marca` it is given (Palabras gives it; Punto y
Fama does not): beside each row's word and, in an open row, on every try
in it. In the statistics: «Tus palabras de interés» under the spread —
shown even before any statistics — with the date, «en una partida» when
starred there, and «Qué significa» to dle.rae.es; stars too in the table
by word and on the words used most. In the browser: a race of three
alone, PERRO (a try) and AGUAR starred from the table mid-race, both in
the list after; PERRO unstarred from the list stays gone after a reload;
a guest gets no list and a 401.

## Milestone 11 — Camino de palabras

*The owner's path between words is a known game — Lewis Carroll's
**Doublets** (1877), better known as the **word ladder** — «escalera de
palabras» in Spanish. Carroll's rules are the ones the owner described: the same
number of letters, one letter changed in place at each step, every step a
real word. So the rules start from the standard ones; the owner corrects.
The name is the owner's (2026-12-04): **«Camino de palabras»**, and
just **«Camino»** wherever the full name does not fit — the home card, the
lobby, the game's bar — and in speech («¿jugamos un camino?»). Carroll's
«Word-links» and «Grafo» were weighed; a view of the graph itself may come
later under that name, as a button, not as the game's.*

*Measured on Mazo's own lists (2026-12-04): with **every** real word as a
step, five letters hold together — 98 % of the 10 836 words in one
connected piece, about ten neighbours each, two common words typically 5 to
9 steps apart. With only the common words as steps the graph falls apart
(a third have no neighbour at all). Six letters are much longer and
patchier. So: start and goal are always common words; any real word is a
step; four and five letters. Four needs a list of its own, built from the
same source as Palabras' (`an-array-of-spanish-words`, MIT).*

*Where the shortest path goes — the owner's open question — it does four
jobs, none of them during play: (1) **choosing a ladder**: only a pair with
a path is ever dealt, never a dead pair; (2) **its par**: the length of the
shortest path is the ladder's par, and difficulty is par — 3–4 easy, 5–6
medium, 7+ hard; (3) **the score**: steps over par, as in golf; (4) **the
answer at the end**: one shortest path is shown beside each player's own,
preferring common words when several are equally short, so it reads well.*

### Phase 124 — Las reglas y el camino más corto ✅
The game's pure engine and its rules file (`specs/camino-rules.md`),
drafted from Carroll's and corrected by the owner:

- **A ladder** is a start word and a goal word, both common, both the same
  length. Each step changes **exactly one letter, in place** — no adding,
  removing or reordering — and must be a word of the accepted list. A word
  already on your path is not a step.
- **Going back:** tap any word on your path to go back to it; what was
  after it is dropped. Only the path you finish with counts: dead ends cost
  time, not steps.
- **Arriving:** reaching the goal ends the ladder. Your score is your
  steps against par.
- The four-letter lists (common and accepted) built like Palabras'; the
  word graph; breadth-first search with ties broken toward common words; a
  dealer that draws a pair from a seed at a chosen par.

**Done when:** the dealer, over many seeds, deals only connected pairs at
the par asked for; the shortest path found is never longer than any path a
test walks by hand; every step rule (one letter, in place, real word, not
repeated) has its test.

**Done.** `specs/camino-rules.md`; `lib/engine/camino/` — the graph
(`grafo.ts`: neighbours by a blanked letter, breadth-first distances, the
shortest path with ties to common words), the rules and the dealer
(`partida.ts`, a ladder stored as `INICIO>META>PAR`), the view (`vista.ts`).
It stands on the shared race, which gained three things: `validar` is
given the board and secret, a `meta` (the try that ends a secret), and a
`puntos` score with an `orden: 'puntos'` ranking. **Changed on the way:**
the first shortest paths ran through words nobody knows («deñar»,
«aupes»), so **par walks only known words** — common, plurals in vowel+S,
infinitives, a common word's other gender (4 302 of 10 836) — while any
real word is still a step: a rare shortcut ends under par. Five letters
only at first; four and six came with Phase 127.

### Phase 125 — Un camino, solo ✅
The screen, played alone: the start at the top, the goal at the bottom,
your path between them growing downward. Type the next word on the
keyboard Palabras uses; the letter that changed is marked. Tap a word on
the path to go back to it. On arrival: your path, the shortest one beside
it, and your steps against par. From the home screen, as a game of its own
with one seat.

**Done when:** in the browser, casa → cota is walked in two steps, a dead
end is walked into and back out of, and the end screen shows par 2 and
both paths.

**Done.** Camino is a game on the door («Camino de palabras»; «Camino» in
the lobby's title), on the shared race: `lib/server/camino.ts`, `/api/partidas/[codigo]/camino`,
`components/camino/` (board, rules), `/como-se-juega/camino`. The lobby
offers Caminos or Tiempo, Fácil · Media · Difícil (a new `dificultad`
column, `125-dificultad.sql`, on `mazo-dev`), how many ladders, the wait.
**The row you write in starts as the word you are on**: touch a letter,
type the new one; writing elsewhere puts the first change back, so a step
is never refused for changing two. Letters already where the goal has
them are tinted green; the changed one is ringed. **The dictionary moved
to the engine's shared half** (`lib/engine/comun/diccionario/`), since one
game may not import another; Palabras re-exports it. Casa → cota is four
letters, which is not dealt yet; in the browser instead PLATO → LLAGA,
par 3: PLANO walked into, PLATO touched to go back, then PLATA, PLAGA,
LLAGA — par — and the end screen with both paths.

### Phase 126 — La carrera en la mesa ✅
Everyone at the table gets **the same ladders**, in the same order — as
many as the host chooses, at the length and difficulty chosen. While
playing, a rival shows only how many steps they are on and which ladder —
never their words, which would give the way away. The ranking: fewer steps
over par in all, then time. The finish table shows, ladder by ladder, each
player's path and the shortest one. Leaving, joining late and the host's
options work as in Palabras.

**Done when:** three phones race two ladders: the ranking follows steps
over par, then time; no response mid-race holds a rival's word; the finish
table shows every path.

**Done**, with 125: the race is the shared one, ranked by `orden:
'puntos'`. Mid-race a rival is «2/3 · 2 pasos». The end screen lists the
standings (score, time), then each ladder with every visible path, its
score, and the par path. In the browser: the host and a guest through the
API on three easy ladders — the host's reads held no word of the guest's
and no later ladder; RAMOS from RAMAL (two letters) refused; both at par,
the host first on time. Tested on the server: lobby settings (six letters
and the sets ignored), a race walked, the view, a leave closing it.

### Phase 127 — Cuatro letras, y escoger el largo ✅
*The owner, 2026-12-04: «sería ideal si escojo la longitud de las
palabras».* The lobby's «Letras»: **4, 5 or 6**. Four is Carroll's length
and the owner's example — CASA, COSA, COTA is dealt and walked exactly so.

**Done.** `an-array-of-spanish-words` 2.0.0 downloaded with the owner's
leave; the same process that built the five-letter list rebuilds it word
for word, and gives 2 927 four-letter words (`aceptadas-4.ts`). The common
four-letter words — 391, where ladders start and end — written by hand as
the five-letter answers were, and checked against them
(`respuestas-4.ts`); both in the shared dictionary, which Palabras does
not offer at four. Six letters uses Palabras' lists: fine at fácil and
media, odd words at difícil. The «other gender» rule for known words now
needs -O against -A (it had let MISS in beside MISA). In the browser: the
lobby's «Letras», and MORA → MORO → MOZO → GOZO at par.

### Phase 128 — El teclado no se mueve ✅
*The owner, 2026-12-04, with a screenshot: a long path pushed Camino's
keyboard off the bottom of the phone.* The board is exactly the screen
under the site's bar, as Punto y Fama's has been since Phase 111: the path
scrolls inside it, and the keyboard, the goal and the header never move.

**Done.** `ALTO_DE_TABLERO` moved to the shared race widgets
(`components/carrera/comun.tsx`) and Camino's board uses it; the fixed
parts don't shrink. In the browser at 390×780: twelve steps on a difícil
ladder, the page exactly the screen's height, the latest step and the row
to write in in view above the keyboard.

## Asked for after v2.8.0

*The owner, 2026-12-07, after finding shorter paths than Camino's par:
four things. (1) The shortest path by a real breadth-first search, «para
poder ver un verdadero camino más corto». (2) Hints, to be designed. (3)
Passing on a secret — «como un examen, pasar a otra y luego volver si se
quiere a repasar la que se quedó trabada». (4) A graph of a ladder: the
path walked, every dead end tried («si uso MAPO y MAPE… y al final me
devuelvo, quiero que sean graficadas») and the ideal path.*

*Measured 2026-12-07, 300 ladders per length and level: a path shorter
than par exists in 88 / 257 / 293 of 300 at four letters (fácil / media /
difícil), 66 / 137 / 235 at five, 25 / 42 / 60 at six. MAPA → FUGA was par
8 through TAPO, YOGO and FUGO; MAPA, MAGA, MUGA, FUGA is 3. The «known
words» par was meant to be a path a person finds; it is neither the
shortest nor, with the other-gender rule letting TAPO and YOGO in, one a
person finds.*

*The order matters: hints and the graph both stand on the real distance
to the goal, so the par comes first. Passing changes the race every game
shares, so it goes last and alone.*

### Phase 129 — El par es el camino más corto ✅
- **Par is the breadth-first distance through every accepted word** — the
  same words a player may step on. Nobody finishes under par any more; a
  ladder's score is 0 or more.
- **The path shown at the end** is a shortest one, chosen among all the
  shortest as the one with **the most common words** (not, as now, the
  first common word at each step): a count over the search's layers, so
  it reads as well as a shortest path can.
- **Dealing:** difficulty is the real par — fácil 3–4, media 5–6, difícil
  7–9. A pair is dealt only when its shortest path has **at most two words
  that are not common** — the ladder is short *and* walkable without the
  dictionary. Measure how many pairs this leaves per length and level
  before fixing the number.
- **The «known words» set goes**, other-gender rule and all; the common
  words do its job in dealing.
- Ladders already dealt keep the par they were dealt with (it is stored
  in `INICIO>META>PAR`).

**Done when:** over many seeds at every length and level, the dealt par
equals the unrestricted breadth-first distance; the path shown is never
longer than par and never has fewer common words than another shortest
path; `camino-rules.md` says so.

**Done.** `grafo.ts` lost its «known words»: `distanciasDesde` walks every
word, `comunesPorElCamino` counts, layer by layer, the most common words a
shortest path to each word can hold, and `caminoMasCorto` follows it.
The dealer keeps a pair only when that best path has at most
`MAX_RARAS = 2` words that are not common — measured over every pair, the
scarcest case (four letters, difícil) still has 964. The rules page and
`camino-rules.md` say par is the real shortest. Tested: par equals the
plain breadth-first distance over every level and length; the path shown
has as many common words as the best of all shortest paths (checked by
brute force); MAPA → FUGA is 3. In the browser: four letters, difícil,
RABO → ODIO dealt at par 7 — the real distance — with RAMO walked into and
back out of, then RATO, RUTO, AUTO, APTO, APIO, ADIO, ODIO at par, the
same path shown as «El corto».

### Phase 130 — Pistas en Camino ✅
*Designed for Camino, where the graph makes a hint exact. Palabras and
Punto y Fama could have theirs (a letter in its place; a digit that is
in the number) — the owner's call, after this one is played.*

A **«Pista»** button beside the keyboard. Each press on the same ladder
says a little more, always **from the word you are on**, never from the
start:

1. **«Te faltan 4»** — the steps from here to the goal. Asked again after
   a wrong turn, it says whether you are getting closer.
2. **«Cambia la tercera letra»** — that letter's box ringed in the row you
   write in; any shortest path from here goes through a change there.
3. **«Prueba PALO»** — the next word of a shortest path from here, the
   most common one when several tie.

- **Cost: one point each** (Mazo's call), added to the ladder's score
  beside its steps over par: «+2 · 1 pista». The ranking stays the same
  sum.
- **The host chooses** in the lobby: Pistas sí / no, sí by default. In a
  race, rivals see how many hints each one took — after the ladder, never
  which.
- The server answers a hint (the graph is server-only) through the
  Camino route, as a new action; it is stored on the board with the
  ladder, so a reload, the end screen and the score all see it.

**Done when:** in the browser, the three hints come in order on one
ladder, each from the word you are on (go into a dead end, ask, come
back, ask: the count changes); the score adds them; with Pistas: no the
button is not there and the server refuses one.

**Done.** A new column `pistas` (`130-pistas.sql`, on `mazo-dev`), on by
default; the lobby's «Pistas» switch, and «con / sin pistas» in what the
host chose. In the engine a hint rides among the steps as `?` with its
`pista` — level, the word it was asked from, steps left, the letter, the
word — so reloads, the score and the coming graph all see it; the race's
state carries `pistas`, and races dealt before have them off. **The level
counts the hints since the last step**: a step, or going back, starts again
at «te faltan». After the third, the button goes (all is said); from a
word with no way on, the hint says so. The board shows the hint under the
row, the letter to change ringed in dashed blue, «+1» on the button; the
finish table says «(+4 · 4 pistas)». In the browser: PANEL → YACER, par
4 — three hints from PANEL (4 steps; the fifth letter; PANES), PANES,
one hint from there (3 steps), PACES, PACER, YACER: «+4 · 4 pistas»; with
the switch off, no button.

**Changed after** (the owner, 2026-12-07: «a veces apreto en pista y me
dice: te faltan n pasos. Pero no me dice pista»): **two levels, not
three** — the first hint is the letter to change, the second the word.
The steps left are no longer a hint; how long the shortest path is shows
above the ladder all along, as information: «De LEJOS a LIMAR · el más
corto: 4 pasos · llevas 0». The button says what it gives: «Pista: la
letra (+1)», then «Pista: la palabra (+1)», then it goes. Hints stored in
races before still read («Te faltan n pasos»).

### Phase 131 — El grafo de un camino: los datos ✅
Every word a player typed is already kept, in order — going back is a try
too — so the graph is rebuilt from what is stored, with no new column.

- **Nodes:** every word you stood on, the goal, and the words of the
  shortest path. **Edges:** each step you took, from the word you were on
  to the one you typed (going back is a jump, not an edge), and the
  shortest path's steps.
- Each node is marked: on your final path, a **dead end** (left by going
  back — MAPO and MAPE off MAPA), on the shortest path, or both. Each of
  your edges keeps its order, for the replay.
- **Its row is its distance to the goal** (Phase 129's search, one run
  from the goal): the start sits at par, the goal at 0, and a step that
  went away from the goal visibly climbs. Within a row, words are ordered
  to cross as few edges as can be (each placed at the average place of its
  neighbours above, twice down and up).
- A pure function in the engine (`recorridoDe`), the distances from the
  server's view, sent only for a ladder already ended.

**Done when:** the MAPA example — MAPO and MAPE tried, back to MAPA, then
on — gives both as dead ends hanging from MAPA; a path walked exactly
along the shortest one is a single line with both marks; tested.

**Done.** `lib/engine/camino/recorrido.ts`, pure and without the word
lists (the board imports it by its own path): `recorridoDe` builds nodes
(row, start, goal, on the shortest path, whose final path, whose dead end,
first visits, hints asked there) and edges (who, on the final path or not,
order, time) for any number of players at once — ready for Phase 133 —
plus each player's events in order (step, back, hint) for the replay;
`disponer` places them, the shortest path first, then two sweeps of
averages down and up. A word with no way to the goal sits above the rest.
The view now sends, for every ladder ended in view, each word stood on
with its steps to the goal (`distancias`); the goal's distances are kept
per process (`distanciasALaMeta`, 256 goals), so the shortest paths stop
searching the graph on every read. **Added on the way:** each step now
keeps when it was taken (`en`, ms from the race's start), through the
shared race's `intento(palabra, secreto, en)` — Palabras and Punto y Fama
ignore it — so Phase 133's replay can follow the race's clock. Tested: the
MAPA example, a path along the shortest one, hints and two players on one
word, the layout.

### Phase 132 — Ver el grafo ✅
**«Ver el grafo»** on each ladder of the end screen and the finish table
— yours, and in a race any player's once that ladder is ended for you.

- Drawn in SVG, top to bottom: the start above, the goal below, the
  rows numbered by steps left. **Your final path** in ink, solid; **dead
  ends** grey and dashed, ending in ✗; **the shortest path** green — where
  it is yours too, one line in both; its words you never stood on, hollow
  green.
- **Replay** (in the table's own way: a move is told, not shown at once):
  your steps drawn one by one in the order you took them, dead ends and
  goings-back included; a slider to go to any step.
- On a phone: words as pills; a row wider than the screen scrolls; tap a
  word for its row and, for a common one, a link to the RAE as in
  Palabras de interés.

**Done when:** in the browser at 390 wide, a ladder with two dead ends and
a path over par shows all three kinds of line, the replay walks it step by
step, and a ladder at par is one green-and-ink line.

**Done.** `components/camino/grafo.tsx`: «Ver el grafo» on each ladder of
the finish table opens it full-screen. Rows numbered by steps left; the
final path in ink, dead ends dashed grey with ✗, the shortest path a wide
soft green under everything — where the two coincide, ink on green; its
words you never stood on, green outlines. A step within a row arcs over
the words between. Hints are a blue count on the word they were asked
from. Tapping a word: its steps to the goal, who stood on it at which
step, «Qué significa» (dle.rae.es — for every word, not only the common
ones, since the board does not know which are). **The replay** rebuilds
the graph at each beat from the tries up to it (so a going-back really
drops what came after), on the finished graph's layout (no word moves);
each new step draws its line (`grafo-traza`), the word you are on
breathes, the shortest path comes in last; a slider goes to any beat.
**Fixed on the way:** Camino's board asked for `palabras-sacude`, which
does not exist — a refused word now shakes the row (`palabras-sacudir`).
In the browser at 412×892: POCO → MAMA, par 4 — COCO walked into and back,
FOCO sideways, LOCO walked into and back, then FOCA, FACA, FAMA, MAMA
(+1): both dead ends dashed with ✗, FOCO's arc over COCO, the shortest
path green beside; the replay caught mid-way with COCO already a dead end
and LOCO where you stood.

### Phase 133 — El grafo de todos ✅
*The owner, 2026-12-07: when playing with others, one view of the paths
several players walked and the ideal one, choosing which to see.*

- **One graph per ladder for the whole table**, from the finish table:
  the same rows (distance to the goal), with every player's words and
  steps on it at once. A word two players stood on is one node.
- **A selector above it**: a chip per player and one for **«El corto»**,
  each turned on or off; **you and El corto** are on when it opens. A
  switch **«Callejones»** shows or hides the dead ends, so four players'
  paths stay readable.
- **Each player has a colour** — the same in the chips, the lines and the
  replay — from a fixed palette checked for colour blindness; green stays
  El corto's alone. Where two players took the same step, their lines run
  side by side; a node shows a dot of each colour that stood on it.
- **The replay** (Phase 132) plays the chosen players together on the
  race's own clock — each step drawn when it was taken — so who went where
  first is seen.
- **What may be seen** is the finish table's rule: a rival's path on a
  ladder only once that ladder is ended for you; El corto only once it is
  ended for you too. Mid-race, nothing of a rival's.
- On a phone: the chips wrap above the graph, the graph scrolls; tapping
  a node says who stood on it and at which step.

**Done when:** in the browser, a race of three on one ladder — two with
dead ends, one at par — shows all three paths and El corto; turning a
chip off removes only that player's lines; «Callejones» off leaves only
the final paths; a rival's chip is not offered for a ladder you have not
ended.

**Done.** «Ver el grafo» shows a chip for every player whose path on that
ladder is in your view — the finish table's rule: they ended it and so
did you — with their steps and score, plus «El corto» and «Callejones».
**Three at a time** (Mazo's call, from the dataviz validator): blue,
magenta and yellow (`--jugador-1..3`, light and dark) are the only three
of the reference palette that every reader tells apart in every pair, in
both themes, away from the shortest path's green; a colour is given when
a player is chosen and stays with them while shown; a fourth chip waits
until one is turned off, and says why. The shortest path is told by its
wide soft band, not by green alone. Several players on a word: one node,
a dot of each colour under it; one step taken by several: lines side by
side; a dead end keeps its player's colour, dashed. The replay plays the
chosen players on the race's clock (the step times of Phase 131).
**Asked on the way** (the owner, 2026-12-07, with a screenshot of POCO,
COCO, LOCO and FOCO): «todas las palabras que se hayan usado deben ser
tenidas en cuenta para las conexiones». So the graph also draws **every
other one-letter link** between the words on it — `conexiones` in
`recorridoDe` — faint and thin under the walks, arcing below their row
(the steps arc above), and the layout weighs them too: not a tidy path,
every way that was there. In the browser at 412×892: FUGA → NANA, par 4,
three players — Tú along the shortest path with FUGO and RUTA walked
into and back, Ana by PUGA, PAGA, PANA (par), Leo by FUGO and back, then
FULA, GULA, GALA, GANA (+1): all three in their colours, the links
RUGA–PUGA and RANA–PANA–GANA faint, «Callejones» off leaving the finished
paths, the replay caught with Ana home and Leo on FULA.

**Also asked on the way** (the owner, 2026-12-07, with a picture of a
social network as the idea: «no necesariamente debe haber líneas por
intentos… con ver un color y contar cuántos nodos tiene un camino ya
sabría los intentos»): a second way to draw it, **«Filas · Red»**. As a
network (`disponerComoRed`, forces from the rows' layout: linked words
pull, every pair pushes, the start held alone on top and the goal alone
at the bottom, pills never overlapping), every link is the same thin
line — dead-end steps included — and each path is only its colour: its
words ringed and the links of its final path drawn in it. Counting a
colour's words gives its steps. Rows stay the default, since they show
how far each word is from the goal.

**After v2.9.0** (the owner, 2026-12-07: «que se puedan ver los grafos en
cualquier momento… hasta durante una palabra. Obvio si no se ha llegado a
la solución, no se pinta el camino óptimo y la palabra objetivo queda
desligada a todo»): a graph button on the board's header, mid-race. It
opens on the ladder you are on, with a row of numbers to pick any ladder
you already ended (whole: shortest path, distances, rivals who ended it
too). The one still being walked is drawn from your own tries only —
`recorridoDe` with `distancias: null`: rows count steps from the start
among the words walked, the goal sits alone at the bottom an empty row
apart, linked to nothing, no shortest path, no row numbers, no distance
in a word's details. The server sends nothing new, so nothing leaks. The
keyboard is off while it is open; back closes it. In the browser at
400×850: TODO → TALA with MODO walked and back, then TODA, TOLA — TOLA
one letter from TALA and still no link — then ladder 2 in curso with
ladder 1 whole behind the «1 ✓» button.

**And at the close** (the owner, 2026-12-07: «al terminar la partida se
pueda ver el grafo y el camino de los demás jugadores, así uno no haya
hecho la palabra»): once the race is closed the finish table lists every
ladder anybody walked, not just yours — the ones only rivals ended, and
the walks the close caught half-done (yours or theirs: the ladder in play
and those set aside, `VistaCamino.sinTerminar`, empty until closed) —
each with its paths, «no llegó» on the unfinished, the shortest path and
«Ver el grafo». In the browser: Pedrito ended LISO → TAZA, SEÑA → CODO and
BEBE → AULA; I ended the first and stood on SEDA when the host closed —
ladder 2 shows my SEÑA · SEDA … (no llegaste) beside Pedrito's par, ladder
3 Pedrito's alone («no alcanzaste a jugarla»), both graphs whole.

**Stars too** (the owner, 2026-12-07: the palabras de interés of Phase 123
«también en el juego de caminos de palabras»): a word tapped on the graph
— mid-race or at the end — shows the ☆ beside it in its details, and the
words you starred carry a small ★ on the graph. `palabraValida` takes any
length of the shared dictionary now, so Camino's four-letter words can be
starred; `components/palabras/interes.tsx` moved to `components/interes.tsx`,
shared by both games. Checked in the browser with the stars' API stubbed
(the test browser has no account): SODA starred from its details, CODA
already marked.

### Phase 134 — Pasar y volver: la carrera ✅
*For the three races — Palabras, Punto y Fama, Camino — in «n límite»,
the owner's example.* The shared race today plays secret *k* while *k*
are ended; that rule is the one that changes.

- **A setting of the race** (the owner, 2026-12-07: «un parámetro… que si
  uno le da que sí, se pueda y si le da que no, pues que no se pueda»): the
  host picks **Pasar: sí / no** in the lobby, before the race starts — **no**
  by default, so a race plays as today unless asked. With no, the server
  refuses a pass and the board has no button. Stored with the partida (a
  new column, a new SQL file), fixed once the race starts.
- **Pasar** puts the secret in play aside **with its tries kept** — rows
  in Palabras, rows in Punto y Fama, the path in Camino — and opens the
  next one you have not seen. A secret set aside is still yours to finish;
  its tries and its limit (six in Palabras) carry on where they were.
- **Coming back:** any secret set aside can be opened again at any time
  (the one in play is then set aside in its place). Once every new one is
  seen, the next one to open is the first set aside.
- **You are done** when every secret is ended. A secret still set aside
  when the race closes counts as never ended, like the one in play does
  today, and is not recorded in the statistics.
- **Not offered** (Mazo's call, the owner may correct): in **Tiempo
  límite**, where passing would skip every hard secret for the easy ones;
  and with **encadenadas**, where each secret opens with the one before.
- Rivals see ended secrets as today («3/5»); the ranking does not change.
- The engine: a board keeps which secret is in play and the tries of each
  one set aside; old boards, without either, read as today. Tested on all
  three games, the views (a secret never seen still never leaks), joining
  late and the statistics.

**Done when:** in each game, set aside secret 2 with tries on it, end 3,
4 and 5, come back to 2 with its tries there, end it: the race is done and
recorded; a race closed with one set aside records it nowhere; with Pasar:
no, a pass is refused.

**Done.** A new column `pasar` (`134-pasar.sql`, on `mazo-dev`), off by
default, set in the lobby for the three races and carried into the race
as `pasar`. The shared race (`lib/engine/comun/carrera.ts`) no longer
takes the secret in play to be the one after the ended ones: a board may
say which it is on (`enJuego`), keep those set aside with their tries
(`apartadas`) and how many of the list it has opened (`abiertas`); a
board without them reads as before, so every race already stored plays
on. `pasarEn` sets the one in play aside and opens the next new one — or,
every one seen, the first set aside — or, with `hacia`, the one chosen;
ending a secret opens the next the same way. Every ended secret now keeps
its place in the list (`indice`), and everything that matched secrets by
their order matches them by place: what a rival's ended words you may see
mid-race (the same places you ended), the finish table's rows, Camino's
ladders on its end screen, and the statistics' `indice`. The three
routes take `{ pasar: true, hacia? }`. **Changed from the plan:** «cada uno
pone uno» passes too — each list is the player's own, and it works the
same. Tested on all three games: set aside with tries, the rest ended,
back last with its tries; going back to a chosen one; Palabras' six tries
across visits; nothing to pass to; refused when off, against the clock
and chained; what a rival's view shows; the finish table by place; a
word still aside at the close never ended; on the server, the lobby
switch and the statistics kept at their places.

### Phase 135 — Pasar y volver: en la mesa ✅
The lobby's **«Pasar: sí / no»** for the three games (hidden, and off, in
Tiempo límite and with encadenadas). The button and the strip, only when
it is sí: **«Pasar»** on each board; above it a row of
the secrets — ended ✓, set aside (amber), the one in play, those to come —
where a set-aside one is tapped to go back to it. Rules pages for the
three games say how.

**Done when:** in the browser, in each game, with Pasar: sí a secret set
aside and come back to from the strip, and with no neither button nor
strip — at 390 wide, with the keyboard still in place
(Phase 128).

**Done.** The lobby's **«Pasar»** switch, under each race's settings, for
the three games — hidden against the clock, in the duel and with
encadenadas; a player who is not the host reads «Se puede pasar y
volver». On the boards, under the rivals, **`TiraDePasar`**
(`components/carrera/comun.tsx`): a square per secret — ended ✓, set aside
amber (tap it to go back), the one in play outlined, those to come dashed
— and «Pasar», greyed when there is nothing else to open. The header's
«2/10» is the place of the one in play; the try count adds those set
aside; Punto y Fama's marks and note stay with their number (keyed by
its place). The rules pages of the three games say how. In the browser
at 390×780: Palabras — PERRO tried on the first, «Pasar» to the second
(the first amber), back to the first from the strip with PERRO there;
Punto y Fama — 1234 on the first, passed, back with its try; Camino —
passed and back. With the switch off, no strip.

**Fixed after** (the owner, 2026-12-07: «si apreto el botón atrás del
celular, me lleva hasta la pantalla de inicio»): a layer over the page —
«Ver el grafo», and the boards' «Cómo se juega» and the table mid-race —
now pushes a history entry on the same URL when it opens
(`components/capa.ts`, `useCapa`), so the phone's back closes it and
leaves you where you were; its own ✕ goes back too. In the browser: back
on a graph returns to the finish table; back on the rules mid-race
returns to the board; back with nothing open leaves the page as before.

## Asked for after v2.11.1

*The owner, 2026-12-15, on learning the app finds a shortest path but only
between words it picks: a window to give it two words, «que se pueda ver
el bfs en acción… cómo se va abriendo hasta que llega y resalta el primer
camino encontrado», with every word involved visible.*

### Phase 136 — Buscar un camino ✅
- **«Buscar un camino»** (`/panel/camino`, behind the panel's key — the
  owner, 2026-12-15: open to all it would solve a race's ladder): two words
  of the same length, 4–6 letters, both in the accepted list.
- **The plain breadth-first search**, kept in order: a queue, each word's
  neighbours alphabetically, stopping the moment the goal is discovered.
  The path shown is **the first one found** — the goal's parents back to
  the start: always a shortest path, not always the one Camino shows
  (that one prefers common words).
- **Told, not shown at once:** the start in the middle, a ring per level;
  each word appears as it is discovered, the word being expanded marked;
  the goal turns up, then the path draws itself back to the start. Play,
  pause, ×4, a slider to any moment, the end.
- **Every word there:** a search can see thousands (median ~1 900 at four
  letters, ~6 600 at five, ~13 600 at six — measured), so words are dots
  and get their names when zoomed in; tap one for its level and its chain
  to the start; all of them by level, below.

**Done when:** at 412 wide, POCO → MAMA and PERRO → GATOS play from the
start to the path; a word tapped shows its chain; tested.

**Done.** `lib/engine/camino/busqueda.ts` (`buscarCamino`,
`caminoEncontrado`, `nivelesDe`), tested; a Server Action
(`app/panel/camino/acciones.ts`) checks the key again and sends the words
as one string and the parents as indexes; the page
(`components/camino/busqueda.tsx`) draws on a canvas — a radial tree, each
word in its parent's slice, rings sized by the words they hold so the
density stays even; the camera follows the level being discovered until
you pan or pinch, «seguir» gives it back. Names are drawn without overlap
when at most 400 words are on screen. In the browser at 412×892: PERRO →
GATOS, level 6 after 5 532 of 10 836 words, path PERRO PARRO PARAO PARAS
GARAS GAROS GATOS; FERRO picked from level 1's list, centred with its
chain.

## Asked for after v2.12.0

*The owner, 2026-12-15, looking at the whole site: «se nota que es hecho en
ia por inexpertos» — functional, but nothing about it says a professional
made it. Then, after the first pass: «transforma la experiencia del juego
desde el front». No yellow anywhere new (the owner hates it); Carioca's own
amber may stay — «ni siquiera con el amarillo que se ve ahí»; the cards and
the comodines' faces are the owner's and stay as they are; Mentiroso is
not touched — the owner may take it off the list.*

### Phase 137 — Mazo's own look ✅
- **One identity for every page:** the felt, the card stock and a display
  face, set as tokens in `app/globals.css` (oklch), so the lobby, the home
  page and the panel look like the same house as the tables.
- **Ivory, not brass:** the accent that first came out brass read as
  yellow; it is ivory, and Clerk's forms wear Mazo's colours.

**Done.** `abe6511`, `13f3fc5`, on dev.

### Phase 138 — The audit ✅
- **Web Interface Guidelines, every page:** keys, tap targets, motion
  (reduced-motion respected), the notch's safe areas, and what a screen
  reader hears. Clerk's sign-in checked by hand.

**Done.** `7e0fefa`, on dev. Left for later, written down below: Escape on
every layer, Camino's graph by keyboard, Palabras' colours announced, a
confirmation before the panel's «Cerrar» and «Borrar terminadas».

### Phase 139 — The game is touched ✅
- **Boards as rooms:** Palabras, Punto y Fama and Camino fill the screen
  (`.escena`), with a HUD — progress pips, the clock as a chip, rivals as
  coloured fichas — instead of a page with a board in it.
- **Tiles of card stock, keys that go down:** letters and digits are
  `ficha`s in `hueco`s; the keyboard's `tecla`s and every button you commit
  with have a lip that presses; a wrong word shakes and vibrates, a right
  one too, differently (`lib/vibrar.ts`).
- **The arrival:** a medal, confeti, «¡Llegaste!»; the duel too.
- **The lobby and the home page:** the code dealt as tiles on a card, the
  seats as fichas with empty chairs, an illustration per game.

**Done.** `c5d3b8d`, on dev.

### Phase 140 — The note, narrow ✅
- Punto y Fama's open note is a narrow column beside the guesses, never
  over the numbers (the owner: «el ancho se puede recortar bastante»).

**Done.** `42f5746`, on dev.

### Phase 141 — Carioca: the table ✅
- **The room and the felt:** a lit room around a felt with no wooden rail;
  the rivals' fichas larger, catching the lamp, a ring that breathes while
  they think, their hand as a small fan of backs.
- **The contract on the felt:** a card with the ronda and its contract in
  the middle while nobody is down; the first bajada clears it; the menu's
  pill keeps it after.
- **The piles stay in the bottom-left corner** — moved to the middle at
  first, and put back at the owner's word: «eso en la mitad le quita mucho
  espacio a los juegos que se ponen en la mesa». The mesa is the grupos'.

**Done.** `b3a4aa5`, `097ba92`, on dev.

### Phase 142 — Carioca: your side of the table, upright ✅
- **The whole hand, always:** upright, a full hand and the card just drawn
  fit across the screen with every corner showing — they used to scroll
  off the right edge beside the piles.
- **The turn's buttons under the hand:** upright, «Armar · Bajarme ·
  Botar» are a row of their own under the hand, where the thumb is, and
  no longer climb onto the felt; their room is kept always, so the hand
  does not jump when the turn begins. Lying down nothing changes.
- **Buttons with a lip,** like every committing button in Mazo; Carioca's
  colours.

**Done when:** at 412×892 a thirteen-card hand shows every card, and the
buttons cover nothing; at 844×390 the table is as it was; tested.

**Done.** Upright, your side of the table is three rows (a grid in
`app/globals.css`, unlayered so it wins over the table's utilities): the
piles with the hand's heading beside them, the hand, the buttons. The hand's
card height is capped by the width upright.

### Phase 143 — The door's cards, all of them dark ✅
- **The dark deck on the home page,** every card: Carioca's three, the
  fan beside the title «Mazo», and el Mentiroso's «?» — the owner: «quiero
  todas las cartas en su versión oscura». v2.13.0 had darkened only
  Carioca's.
- **Every card a 3·2·3,** and Punto y Fama's number 023 (v2.13.0).

**Done.** `components/ilustraciones.tsx`: one `CARTA_OSCURA` for every
face on the door (near-black, the dark deck's red). On dev.

## Asked for after v2.13.0 — first in line

*The owner, 2026-12-15, prioritised ahead of everything proposed below:
«me encantó la animación del bfs, así todos podrán tener eso disponible
pero no usarlo para hacer trampa»; and a new way to play Camino between
two.*

### Phase 144 — The search, on the race's graph ✅
- **«Ver la búsqueda»** in every graph view of a race — the finish
  table's «Ver el grafo» (Phases 132–133) — beside the replay: the
  breadth-first search of Phase 136 between that ladder's two words,
  played ring by ring until the first path is found, with its controls
  (play, pause, ×4, a slider, the end).
- **The players on it:** the paths of you and of the rivals whose
  ladder is in your view drawn over the search, each in their colour
  (`--jugador-1..3`, three at a time as in Phase 133); their words found
  by the search carry that colour too, so where each one walked is seen
  against everything the search opened.
- **No cheating:** the same rule as the graph — only for a ladder already
  ended for you, never mid-race; the rivals' paths only once ended for
  them too.
- **One search, two homes:** `/panel/camino` keeps its own; the drawing
  (`components/camino/busqueda.tsx`) is shared, fed the ladder's words
  instead of two typed ones.

**Done when:** at 412×892, after a race of three, the finish table opens a
ladder's search, plays to the path, and shows the three paths in their
colours over it; a ladder not ended offers no search; tested.

**Done.** «Ver el grafo» has two tabs, **Grafo** and **Ver la búsqueda**,
the second only on a ladder ended for you. The server gives the search
(`busquedaEnCamino`, `GET /api/partidas/[codigo]/camino/busqueda`) only for
a ladder whose shortest path your view already holds — so it tells nothing
you could still use. The panel's drawing is shared
(`BusquedaEnAccion`, now with `jugadores`): each chosen player's words
light in their colour as the search finds them, and their paths are drawn
once it is over, under the green one it found; words a player walked
deeper than the goal are not reached by the search and are said apart.
Tested on the server (refused mid-race, for a rival's ladder, for a stranger;
given whole after). In the browser at 412×892: a race of three on SALSA →
SUECO, par 5 — a dead end each for two of them — played to the goal with
the three paths over it.

### Phase 145 — Camino a dos: each one puts a word ✅
- **A new mode of Camino, for exactly two players** (host and guest):
  instead of drawn ladders, **each one types a word** of the length the
  host chose, from the accepted list, without seeing the other's.
- **The server checks the pair with the search:** if there is a path from
  the host's word to the guest's, both are told **the length of the
  shortest path** and play that ladder — **from the host's word to the
  guest's** — as a race, by Camino's usual rules.
- **No path:** both are told so, and **each one types another word**;
  again until a pair has a path.
- **One pair per partida** (the owner, 2026-12-15).
- **The result as in the other races** (the owner): the finish table
  shows each one's **time and steps**; the ranking is Camino's — score
  (steps over par), then time.
- The same word on both sides is no pair (a path of nothing); it is asked
  again like a pair with no path.

**Done when:** two browsers play a partida a dos: a pair with no path
asks again, a pair with a path shows its length and races host → guest;
tested.

**Done.** A third modality in Camino's lobby, **A dos** (`modo: 'pareja'`;
no SQL — `Partida.modo` is a string): exactly two people, no latecomers,
no difficulty or count (the words are theirs), no passing. It stands on
the shared race's «cada uno pone uno»: each puts a word
(`ponerEnCamino`); when both are in, the search from the host's word to
the guest's decides — a path makes the race one ordinary ladder, par the
shortest path, and the 3-2-1 says «Hay camino: el más corto de X a Y tiene
n pasos»; no path, or one word twice, clears both and says so. While the
words are being put the view holds no ladder — it would have been the
other's word (caught by the test). Tested on the server (two only, the
same word, no path, a path raced and ranked); in two browsers: PERRO twice
asked again, PERRO → ZURDA opened at 4 steps.

### Phase 146 — Words in Spanish, not the dictionary's attic ✅
*The owner, 2026-12-15, on a shortest path through ACLLA: «necesito
palabras en español… qué es esta estupidez???»*

- **The accepted lists cleaned by use:** a word stays if it is an answer
  or appears at least 10 times in the Spanish subtitles of OpenSubtitles
  2018, as counted by FrequencyWords (Hermit Dave, CC BY-SA 4.0 — the
  owner allowed the download). The 50 000-word list was tried first and
  was too short: it lost LIGAN, ERRAN and even answers like HABA.
- **What slips through by hand:** names and typos in the subtitles that
  spell a rare word (LARRA, MUTO) go in `excluidas.ts`, with why.

**Done.** `scripts/limpiar-diccionario.ts` (the frequency file stays out
of the repository; the script says where to get it). Four letters 2 927 →
2 213, five 10 836 → 5 588, six 25 409 → 9 128, seven 49 133 → 13 538,
eight 75 486 → 16 061. Every answer kept; Camino still deals 20 ladders
at every length and difficulty. Tested (`__tests__/engine/diccionario.test.ts`).
On dev.

### Phase 147 — The words, in the panel ✅
*The owner, 2026-12-15: «agregues la lista de excluidas al panel. Así yo
puedo mirar e incluir yo mismo lo que queda excluido.»*

- **«Las palabras» in the panel** (`/panel/palabras`, behind the key): look
  a word up and see where it stands — a common word (always in), in play,
  taken out by the cleaning, taken out by hand in code, or in no list.
- **Keep it out or let it in,** with a reason if wanted. A word in no list
  can be added too. A common word cannot be kept out: ladders and secret
  words come from them.
- **Decided by hand:** the panel's edits and `excluidas.ts`, each with its
  reason and one tap to reverse it.
- **What the cleaning took out,** browsed by length and first letters, a
  tap to look at one and bring it back.
- **No deploy:** the edits live in the database (`AjusteDePalabra`) and are
  laid over the lists in code; every instance reads them at most every 15
  seconds, and Camino's graphs are rebuilt when they change.

**Done.** `prisma/sql/147-ajustes-de-palabras.sql` (additive) applied to
`mazo-dev`; `mazo` takes it before the release. `lib/server/diccionario.ts`;
the words the cleaning took out kept in `retiradas-{4..8}.ts`, loaded only
by the panel. Tested (`__tests__/server/diccionario.test.ts`), and walked
through in the browser. On dev.

### Phase 148 — Camino with seven letters ✅
*The owner, 2026-12-15: «que el juego de camino de palabras pueda ir hasta
palabras de longitud 7. Eso no está aún y lo quiero.» Then: «implementa el
camino a longitud 7.»*

- **7 among the lengths** in the lobby: 4, 5, 6 or 7, with its line
  («Las más largas: muchos caminos pasan por participios»).
- **The worry, measured, was smaller than it looked:** the largest piece
  of the seven-letter graph holds only 104 common words, but the other
  pieces hold many more. Counting every ladder the dealer could make
  (par within the difficulty, at most two uncommon words on the best
  path): 2 194 at fácil, 1 818 at media, 1 012 at difícil — fewer than six
  letters' 5 756 / 5 968 / 3 056, plenty for a race of 40 «contra reloj»,
  dealt in milliseconds. Many ladders walk through participles
  (TENTADO → MENTADO → MONTADO → CONTADO → CANTADO → CAPTADO → RAPTADO).
  The dealer needed no change.
- **The tiles step down at seven** so a 360 px phone holds the word
  (the big row would have been 384 px).
- Camino a dos and «Buscar un camino» take seven too; at seven, two words
  often have no path between them, and the alert says so as always.

**Done.** `LARGOS_CAMINO` gains 7; the lobby, the tiles, the specs. Tested
(dealing at seven, at every difficulty), and a seven-letter race walked
in the browser at 360 px. On dev. No SQL.

### Phase 149 — «Buscar un camino» over either dictionary ✅
*The owner, 2026-12-15, asking whether the words from before were gone
(they are not: the cleaned lists plus `retiradas-{4..8}.ts` are the old
lists word for word): «quiero que el buscar camino del panel me permita
escoger entre las comunes o el diccionario completo».*

- **«Las comunes» / «Diccionario completo»** above the two words. The
  first is the game's words; the second every word of the dictionary as
  it was before Phase 146 — the rare ones and those taken out by hand
  too — plus any word added in the panel.
- **Only the panel:** games always play the cleaned lists. The whole
  graph is built only when the panel asks, once per length and instance.
- A word only in the whole dictionary says so: «ACLLA no está entre las
  palabras comunes. Prueba con el diccionario completo.» The choice rides
  in the link (`?dic=completo`).

**Done.** `construirGrafo` out of `grafoDe`; `grafoCompletoDe` in
`lib/server/diccionario.ts`. Tested, and ACLLA → AULLA searched both
ways in the browser. On dev. No SQL.

## Asked for after v2.15.0
*The owner, 2026-12-15: «vamos con los puntos 1, 2, 3 y 4» — the four
proposals. Done in the order 153, 152, 151, 150: shortest first.*

### Phase 150 — Carioca: the table tells it ✅
Cards that travel with weight, a «te toca» that arrives, the end of a ronda
and of the partida celebrated before the marcador.

- **Cards with weight:** a card no longer slides in a straight line. It
  is lifted off the pile in an arc, a little bigger and tilted the way
  it goes, its shadow longer, and set down settling a hair below its size;
  where it lands gives under it and comes back. Same timing as before, so
  the told sequence (Phases 58–60) is untouched; the fade still ends on
  landing. Reduced motion: no trip.
- **«Te toca» arrives:** when your turn comes — once the table has told
  every move before it — «Te toca» drops onto the middle of the felt,
  holds a breath and lifts away; the «Tu turno» badge by the hand pops in.
  Ivory, not amber: no new yellow.
- **The end, told before it is counted:** a ronda's end opens on who won,
  dropped in with weight — confetti and the chime when it is you — then
  the mesa as it was left, then the marcador. The partida's end the same,
  bigger: a trophy, more confetti, «¡Ganaste la partida!» or who won.
  A tap skips it.

**Done.** Walked through in the browser at 412 × 892, shot mid-motion:
cards in the air, «Te toca» landing, a ronda's end dropping in before the
mesa. On dev. No SQL.

### Phase 151 — Sounds ✅
Short and quiet, in every game — a key, a tile turning, right, wrong — with
a switch to silence them. Not in el Mentiroso (left alone).

- **Made on the spot** with Web Audio (`lib/sonido.ts`): no files, nothing
  to license, quiet (the whole mix at 0.16).
- **Palabras:** a click per key; each tile knocks as it turns, lower for
  grey, higher for green; a rising chime for a word found, two falling
  notes for one missed; a double low thud for a refusal.
- **Punto y Fama** (race and duel): a knock per mark as it lands, puntos
  then famas higher, one low for «nada»; the same chime, fall and thud.
- **Camino:** a click per key, a rising tick per step taken, the chime at
  the goal, the thud for a refused step.
- **Carioca:** a card lands with a soft slap; your turn arrives with two
  notes; the end of a ronda with four.
- **The switch:** in every game's «Cómo se juega», in Carioca's menu and in
  the header's «Pantalla» — one choice, kept in this browser; on by
  default. Nothing plays in a hidden tab.

**Done.** Tested (`__tests__/app/sonido.test.ts`); a Palabras race played in
the browser made 22 notes and no error. On dev. No SQL.

### Phase 152 — The rules as sheets ✅
«Cómo se juega» rises from the bottom over the game, which stays in view
above it, in Camino, Palabras, Punto y Fama and Carioca. Not in el
Mentiroso.

- **One sheet for all** (`components/hoja.tsx`): it rises with a little
  weight (a slight overshoot), the game dimmed above it; a tap there, its
  ✕, Escape or a drag down on its handle closes it, and it goes down
  before it is gone. The focus goes in and comes back. Reduced motion:
  no travel.
- **Carioca's other layers too:** the descarte, «Lo que ha pasado» and the
  comodines rise the same way — they were boxes in the middle with no
  Escape.

**Done.** Walked through in the browser on Carioca at 412 × 892: the sheet
over the felt, Escape back onto the menu, Escape again onto the table.
On dev. No SQL.

### Phase 153 — The audit's leftovers ✅
- **Escape closes the layer on top, and only that one** — every layer the
  phone's back closes, Carioca's menu, the graph's window, a photo in the
  gallery. A shared stack (`useEscape`, `components/capa.ts`): the one
  opened last is on top; of two opened together, the innermost.
- **Camino's graph by keyboard:** every word is a button in the tab order,
  arrows go to the nearest word that way, Enter or space shows it; a ring
  shows where the focus is; each word says if it is the start or the goal,
  how far from the goal, a dead end.
- **Palabras' colours said aloud:** a scored row reads «Intento 2, PERRO:
  P en su lugar, E no está, …», and the newest try is announced once its
  tiles have turned.
- **The panel asks before «Cerrar» and «Borrar terminadas»,** in place, with
  «Sí» and «No» — no browser dialog.

**Done.** Tested (`__tests__/app/escape.test.tsx`). On dev. No SQL.

## Asked for after v2.16.1

### Phase 154 — Every player's walk in the search ✅
The owner: in «Ver la búsqueda», a player's path sometimes vanished — it
went through words the search never reached, since it stops at the goal.
«Quiero ver los caminos de todos… cómo cada participante transita por las
palabras hasta llegar a la palabra destino.»
- **The search goes on for the players** (`buscarConJugadores`): told up to
  the goal exactly as before, then carried on until it has met every word
  typed on that ladder that this seat may already see. Of what it met past
  the goal only those words are sent, with the chain each hangs from.
- **They sit in their true ring:** past the search's last ring, each level
  gets a narrow band; the camera opens to the farthest word walked.
- **Then they walk:** after the path found, every player chosen walks their
  words step by step, all at once — solid on the path they stand on,
  dashed what they undid, a ring where each one is, the words they undid
  named in their colour. «Al final» shows it all.

**Done.** Tested (`__tests__/engine/camino-busqueda.test.ts`). On dev. No SQL.

### Phase 155 — The groups of words ✅
The owner (2026-12-19): «poder encontrar todos los grupos de palabras que
hay… escoja la longitud… el total de palabras… por diccionario… hacer y
poder visualizar el bfs de todo… lo bonito acá es la visualización.»
`/panel/camino/grupos`, behind the key.
- **A length and a dictionary,** each dictionary's count on its button; the
  server sends the chosen words, the page splits them (`lib/engine/camino/
  grupos.ts`: `vecindario`, `recorrerGrupos`, `buscarDesde`).
- **The map of every group:** each word a dot, each group a circle by its
  words (`d3-hierarchy`'s packing), the biggest in the middle. Playing it is
  the search over everything: from the seed, each group's words light in
  the order found, laid out as a sunflower so its levels open as rings, then
  the next group from the first word nobody visited. Green to violet by
  level, never yellow; zoom names the words, a tap tells a word's group.
- **The seed:** the first word alphabetically, or any written (the owner:
  «mejor poder poner otra semilla»); it starts the map and walks its group.
- **One group at a time** with «Buscar un camino»'s drawing, from a tapped
  word, a written one, or «Otro grupo al azar» among the ones not seen yet.
- **The list:** every group by size or by when found; the lonely words apart.

**Done.** Tested (`__tests__/engine/camino-grupos.test.ts`). On dev. No SQL.

### Proposed, waiting for the owner's word
- **Mentiroso:** whether it stays on the list.

## After

Not scheduled, and not to be started before Milestone 3 — online play:

- Opening the app with no network at all. *Playing* bots offline is Phase
  34's two-homes rule; what remains is a service worker so the app itself
  loads without a connection. Installing to the home screen was pulled
  forward into Phase 18, for the screen space rather than for the install.
- Replays from seed and move list.
- Private leaderboards among friends.
- A Palabras bot with a level — slower, more tries — to race alone against.
- A daily Palabras bag, the same for everyone that day.
- Camino de palabras: a daily ladder; its statistics. (Its hint and its
  graph are Phases 130–133.)
- Hints in Palabras and Punto y Fama, if Camino's are liked (Phase 130).
- Passing in Tiempo límite, if the owner wants it there too (Phase 134).
