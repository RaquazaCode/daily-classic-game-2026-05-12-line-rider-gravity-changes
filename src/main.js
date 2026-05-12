import './style.css';
import { WORLD_HEIGHT, WORLD_WIDTH, createGame, renderGameToText } from './game-core.js';

const game = createGame();
const app = document.querySelector('#app');

app.innerHTML = `
  <main class="shell">
    <section class="hero">
      <div class="copy">
        <p class="eyebrow">Daily Classic Game · 2026-05-12</p>
        <h1>Line Rider: Gravity Changes</h1>
        <p class="lede">Scaffold committed on main. Full gameplay is being built on the feature branch.</p>
      </div>
      <canvas id="game-canvas" width="${WORLD_WIDTH}" height="${WORLD_HEIGHT}"></canvas>
    </section>
    <section class="panel-grid">
      <article class="panel">
        <h2>Status</h2>
        <p id="status-line"></p>
      </article>
      <article class="panel">
        <h2>Automation Proof</h2>
        <pre id="proof-output"></pre>
      </article>
    </section>
  </main>
`;

const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');
const statusLine = document.querySelector('#status-line');
const proofOutput = document.querySelector('#proof-output');

function render() {
  const state = game.getState();
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#0c1320');
  sky.addColorStop(1, '#16263d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.strokeStyle = '#f3efe6';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(140, 580);
  ctx.lineTo(420, 420);
  ctx.lineTo(680, 360);
  ctx.lineTo(940, 220);
  ctx.stroke();

  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(980, 240, 38, 0, Math.PI * 2);
  ctx.fill();

  statusLine.textContent = state.statusLine;
  proofOutput.textContent = renderGameToText(state);
}

window.advanceTime = () => {
  game.advance();
  render();
  return game.getState();
};

window.render_game_to_text = () => renderGameToText(game.getState());

render();
