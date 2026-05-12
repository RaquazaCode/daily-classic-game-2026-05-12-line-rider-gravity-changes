# Design

## Concept

Build a premium, moonlit Line Rider control surface with a chalk-white circuit, neon gravity gates, and a right-rail operator panel. The player sketches four missing rails, launches the sled, rides one inverted ceiling segment, then settles a downhill landing into the finish banner.

## Visual Direction

- Deep teal and near-black panels with a dusk gradient behind the stage.
- Chalk-white rails and warm anchor glows so the course reads clearly before launch.
- Neon green gravity gates as the signature accent and state indicator.
- Condensed display type and compact cards to echo a tuned challenge tool instead of a toy editor.

## Systems

- Deterministic fixed-step slope simulation with two gravity modes.
- Ordered circuit with four buildable slot rails and two gate transitions.
- Scoring from progress, lumen stars, gate clears, and finish bonus.
- Launch reruns the current build. Reset clears all rails.

## Automation Contract

- `window.advanceTime(ms)` and `window.render_game_to_text()` stay exposed for proof automation.
- `scripts/playwright-capture.mjs` uses real mouse clicks for rail placement and button actions.
- The proof run finishes in `4.26s`, scores `2164`, and collects `3/3` stars with `2/2` gates.
