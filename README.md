# daily-classic-game-2026-05-12-line-rider-gravity-changes

<p align="center"><strong>Scaffold in progress for a deterministic Line Rider-inspired gravity-flip course builder.</strong></p>

<p align="center">Media and verification artifacts will be refreshed after implementation.</p>

## Quick Start

```bash
pnpm install
pnpm dev
pnpm test
pnpm capture
```

## How To Play

- Click anchors to sketch the missing rails.
- Press `Enter` or click `Launch` to send the rider down the line.
- Press `P` to pause and `R` to reset.

## Rules

- Place the missing rails before launch.
- Gravity gates will alter the course mid-run.
- Missing rails or failed landings wipe out the ride.

## Scoring

- Distance progress and gravity gates award points.
- Final scoring details are finalized during implementation.

## Twist

`Gravity changes`

## Verification

- `pnpm test`
- `pnpm build`
- `pnpm capture`

### GIF Captures

- `Scaffold clip 1`: `assets/gifs/clip-01-scaffold.gif`
- `Scaffold clip 2`: `assets/gifs/clip-02-scaffold.gif`
- `Scaffold clip 3`: `assets/gifs/clip-03-scaffold.gif`

## Project Layout

```text
src/                 game logic and renderer
scripts/             verification and capture entry points
tests/               deterministic simulation tests
artifacts/playwright/ screenshots and state dumps
assets/gifs/         generated GIF clips for the README
docs/plans/          run-local implementation plan
```
