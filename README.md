# daily-classic-game-2026-05-12-line-rider-gravity-changes

<p align="center"><strong>Line Rider reimagined as a deterministic gravity-flip course builder where you sketch four missing rails, launch a chalk sled into a moonlit circuit, then survive an inversion gate and a return drop.</strong></p>

<p align="center">
  <img src="artifacts/playwright/shot-1-setup-draw.png" width="48%" alt="Build shell with all four rails sketched in" />
  <img src="artifacts/playwright/shot-4-finish-banner.png" width="48%" alt="Finished gravity run with the finish banner overlay" />
</p>

## Quick Start

```bash
pnpm install
pnpm dev
pnpm test
pnpm capture
```

## How To Play

- Click one glowing anchor, then its matching partner, to sketch a missing rail.
- Finish all four rails before you launch, or the sled will leave the chalk line at the first gap.
- Press `Enter` or click `Launch Run` to start the ride.
- Press `P` or click `Pause` to freeze the run.
- Press `Backspace` or click `Undo Rail` before launch to remove the last rail.
- Press `R` or click `Reset Build` to clear every rail and return to the build shell.

## Rules

- The route is a single fixed circuit with four missing slot rails:
  `Ridge Bridge`, `Canyon Link`, `Ceiling Ribbon`, and `Landing Spine`.
- Gravity starts `down`, flips `up` at the `Inversion Gate`, then flips back `down` at the `Return Gate`.
- The sled must hit the ceiling segment with enough speed to stay attached through the inversion.
- Missing rails, low-speed stalls, or failed gate entries end the run immediately.
- `Enter` from a wipeout or finish reruns the current build. `R` clears the build entirely.

## Scoring

- Track progress scores continuously as the sled moves.
- Each lumen star awards `+120`.
- Each gravity gate awards `+180`.
- The finish bonus combines completion time, exit speed, and collected stars.
- The deterministic proof run finishes in `4.26s` with `3/3` stars, `2/2` gates, and a final score of `2164`.

## Twist

`Gravity changes`

The twist turns Line Rider into a two-phase course: a downhill chalk build that must convert into enough speed for an upside-down ceiling glide, then a controlled gravity reset into the final landing spine and finish banner.

## Verification

- `pnpm test`
- `pnpm build`
- `pnpm capture`
- Browser hooks:
  `window.advanceTime(ms)` advances the deterministic simulation.
  `window.render_game_to_text()` returns the current proof payload as JSON text.
- The scripted proof path uses real mouse clicks to place all four rails, then verifies the run reaches `100%` progress, crosses both gates, collects all three stars, preserves paused time, and resets cleanly to the build shell.
- Playwright artifacts:
  `artifacts/playwright/shot-0-build-shell.png`
  `artifacts/playwright/shot-1-setup-draw.png`
  `artifacts/playwright/shot-2-ceiling-flip.png`
  `artifacts/playwright/shot-3-paused.png`
  `artifacts/playwright/shot-4-finish-banner.png`
  `artifacts/playwright/shot-5-reset-build.png`
  `artifacts/playwright/render_game_to_text.txt`
  `artifacts/playwright/action_payload.json`

### GIF Captures

- `Setup draw`: `assets/gifs/clip-01-setup-draw.gif`
- `Ceiling flip`: `assets/gifs/clip-02-ceiling-flip.gif`
- `Finish banner`: `assets/gifs/clip-03-finish-banner.gif`

## Project Layout

```text
src/                 deterministic game core, autopilot proof path, and renderer
scripts/             self-check and Playwright capture entry points
tests/               simulation-level automation tests
artifacts/playwright/ screenshots, state dumps, and action payloads
assets/gifs/         exported GIF clips for the README
docs/plans/          run-local implementation plan
```
