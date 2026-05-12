import './style.css';
import {
  FIXED_STEP_MS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  createGame,
  renderGameToText,
} from './game-core.js';
import { advanceWithPilot } from './autopilot.js';

const params = new URLSearchParams(window.location.search);
const manualClock = params.get('manual_clock') === '1';
const scriptedDemo = params.get('scripted_demo') === '1';
const game = createGame({ seed: 20260512 });

const app = document.querySelector('#app');
app.innerHTML = `
  <main class="page-shell">
    <header class="topbar">
      <div class="brand-block">
        <div class="brand-lockup">
          <span class="brand-title">LINE RIDER</span>
          <span class="brand-subtitle">GRAVITY CHANGES</span>
        </div>
      </div>
      <nav class="mode-strip" aria-label="Mode strip">
        <button type="button" class="mode-pill mode-pill-active">Build</button>
        <button type="button" class="mode-pill" disabled>Play</button>
        <button type="button" class="mode-pill" disabled>Share</button>
      </nav>
      <div class="status-chip">Tracksmith Pro</div>
    </header>

    <section class="workspace">
      <section class="stage-card">
        <div class="stage-toolbar">
          <button type="button" data-action="undo">Undo Rail</button>
          <button type="button" data-action="start">Launch Run</button>
          <button type="button" data-action="pause">Pause</button>
          <button type="button" data-action="reset">Reset Build</button>
        </div>
        <canvas id="game-canvas" width="${WORLD_WIDTH}" height="${WORLD_HEIGHT}" aria-label="Line Rider gravity changes stage"></canvas>
      </section>

      <aside class="sidebar">
        <section class="panel panel-track">
          <div class="panel-kicker">Current Track</div>
          <h1 class="track-title">Dusk Circuit</h1>
          <dl class="scoreboard">
            <div><dt>Mode</dt><dd id="mode-value">title</dd></div>
            <div><dt>Gravity</dt><dd id="gravity-value">down</dd></div>
            <div><dt>Score</dt><dd id="score-value">0</dd></div>
            <div><dt>Best</dt><dd id="best-value">0</dd></div>
            <div><dt>Speed</dt><dd id="speed-value">0 px/s</dd></div>
            <div><dt>Progress</dt><dd id="progress-value">0%</dd></div>
            <div><dt>Stars</dt><dd id="stars-value">0 / 3</dd></div>
            <div><dt>Gates</dt><dd id="gates-value">0 / 2</dd></div>
          </dl>
        </section>

        <section class="panel">
          <div class="panel-kicker">Build Slots</div>
          <ul id="slot-list" class="slot-list"></ul>
        </section>

        <section class="panel">
          <div class="panel-kicker">Play Controls</div>
          <div class="control-list">
            <button type="button" data-action="start" class="primary-control">Launch Run</button>
            <button type="button" data-action="pause">Pause</button>
            <button type="button" data-action="undo">Undo Rail</button>
            <button type="button" data-action="reset">Reset Build</button>
          </div>
          <p id="status-line" class="status-line"></p>
        </section>
      </aside>
    </section>

    <section class="bottom-grid">
      <article class="panel">
        <div class="panel-kicker">Event Log</div>
        <ul id="event-feed" class="event-feed"></ul>
      </article>

      <article class="panel panel-guide">
        <div class="panel-kicker">How To Ride</div>
        <div class="guide-grid">
          <div class="guide-step">
            <span class="guide-icon">1</span>
            <h2>Draw rails</h2>
            <p>Click one glowing anchor, then its matching partner, to sketch the missing chalk rail.</p>
          </div>
          <div class="guide-step">
            <span class="guide-icon">2</span>
            <h2>Flip gravity</h2>
            <p>Build enough speed to survive the inversion gate and hold the ceiling ribbon cleanly.</p>
          </div>
          <div class="guide-step">
            <span class="guide-icon">3</span>
            <h2>Stick the landing</h2>
            <p>Catch the return slope, gather the last star, and ride into the finish banner.</p>
          </div>
        </div>
      </article>

      <article class="panel">
        <div class="panel-kicker">Automation Proof</div>
        <pre id="proof-output" class="proof-output"></pre>
      </article>
    </section>
  </main>
`;

const canvas = document.querySelector('#game-canvas');
const ctx = canvas.getContext('2d');
const slotList = document.querySelector('#slot-list');
const modeValue = document.querySelector('#mode-value');
const gravityValue = document.querySelector('#gravity-value');
const scoreValue = document.querySelector('#score-value');
const bestValue = document.querySelector('#best-value');
const speedValue = document.querySelector('#speed-value');
const progressValue = document.querySelector('#progress-value');
const starsValue = document.querySelector('#stars-value');
const gatesValue = document.querySelector('#gates-value');
const statusLine = document.querySelector('#status-line');
const eventFeed = document.querySelector('#event-feed');
const proofOutput = document.querySelector('#proof-output');

function drawRoundedRect(x, y, width, height, radius, fillStyle, strokeStyle = null, lineWidth = 1.5) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawBackground(snapshot) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#0a1018');
  sky.addColorStop(0.48, '#161f2f');
  sky.addColorStop(1, '#34261f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let index = 0; index < 100; index += 1) {
    const x = (index * 151) % WORLD_WIDTH;
    const y = 20 + ((index * 67) % 320);
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = 'rgba(255, 243, 220, 0.88)';
  ctx.beginPath();
  ctx.arc(340, 186, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b121d';
  ctx.beginPath();
  ctx.arc(354, 178, 34, 0, Math.PI * 2);
  ctx.fill();

  const ridgeGradient = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  ridgeGradient.addColorStop(0, 'rgba(17, 27, 39, 0)');
  ridgeGradient.addColorStop(1, 'rgba(6, 10, 15, 0.9)');
  ctx.fillStyle = ridgeGradient;

  const mountains = [
    [0, 510, 140, 430, 280, 540, 470, 378, 650, 560, 840, 410, 1100, 550, 1320, 420, 1560, 560],
    [0, 600, 180, 512, 340, 612, 510, 456, 720, 618, 930, 500, 1190, 640, 1360, 520, 1560, 660],
  ];
  mountains.forEach((points, layer) => {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let index = 2; index < points.length; index += 2) {
      ctx.lineTo(points[index], points[index + 1]);
    }
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.lineTo(0, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fillStyle = layer === 0 ? 'rgba(16, 22, 30, 0.68)' : 'rgba(7, 11, 16, 0.88)';
    ctx.fill();
  });

  for (let row = 0; row < 240; row += 1) {
    const x = (row * 29) % WORLD_WIDTH;
    const y = 560 + ((row * 47) % 120);
    ctx.fillStyle = `rgba(255, 214, 154, ${0.08 + ((row % 4) * 0.03)})`;
    ctx.fillRect(x, y, 3, 2);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  for (let strip = 0; strip < 12; strip += 1) {
    ctx.fillRect(0, 70 + strip * 54, WORLD_WIDTH, 10);
  }
}

function drawGate(gate, active) {
  const top = gate.y - gate.height / 2;
  const glow = active ? 'rgba(146, 255, 160, 0.28)' : 'rgba(146, 255, 160, 0.12)';
  const edge = active ? '#adff89' : 'rgba(173, 255, 137, 0.45)';
  drawRoundedRect(gate.x - 22, top, 44, gate.height, 18, glow, edge, 2.2);

  ctx.strokeStyle = edge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gate.x, top + 20);
  ctx.lineTo(gate.x - 10, top + 34);
  ctx.moveTo(gate.x, top + 20);
  ctx.lineTo(gate.x + 10, top + 34);
  ctx.moveTo(gate.x, top + gate.height - 20);
  ctx.lineTo(gate.x - 10, top + gate.height - 34);
  ctx.moveTo(gate.x, top + gate.height - 20);
  ctx.lineTo(gate.x + 10, top + gate.height - 34);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(gate.x, gate.y, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = active ? '#d8ffd6' : 'rgba(216, 255, 214, 0.7)';
  ctx.font = '600 16px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(gate.label.toUpperCase(), gate.x, top - 12);
  ctx.textAlign = 'left';
}

function drawTrack(snapshot) {
  snapshot.gates.forEach((gate) => drawGate(gate, gate.active));

  snapshot.track.forEach((segment) => {
    const built = segment.built;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = built ? 9 : 6;
    ctx.strokeStyle = built ? '#f5efe5' : 'rgba(245, 239, 229, 0.38)';
    if (!built) {
      ctx.setLineDash([20, 14]);
    }

    ctx.beginPath();
    ctx.moveTo(segment.start.x, segment.start.y);
    ctx.lineTo(segment.end.x, segment.end.y);
    ctx.stroke();

    if (built) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 209, 138, 0.22)';
      ctx.beginPath();
      ctx.moveTo(segment.start.x, segment.start.y);
      ctx.lineTo(segment.end.x, segment.end.y);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawAnchors(snapshot) {
  snapshot.anchors.forEach((anchor) => {
    const selected = anchor.selected;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, selected ? 13 : 10, 0, Math.PI * 2);
    ctx.fillStyle = selected ? '#ffd58a' : '#f7e8c5';
    ctx.fill();
    ctx.lineWidth = selected ? 4 : 3;
    ctx.strokeStyle = selected ? '#fff7e7' : 'rgba(255, 225, 173, 0.66)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 242, 216, 0.72)';
    ctx.font = '600 14px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(anchor.label, anchor.x, anchor.y - 18);
  });
  ctx.textAlign = 'left';
}

function drawFinishBanner() {
  const x = 1502;
  ctx.fillStyle = '#efe9dc';
  ctx.fillRect(x, 486, 10, 122);
  ctx.fillRect(x + 48, 486, 10, 122);
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      ctx.fillStyle = (row + column) % 2 === 0 ? '#0c1420' : '#efe9dc';
      ctx.fillRect(x + 10 + column * 12, 490 + row * 22, 12, 22);
    }
  }
}

function drawRider(snapshot) {
  const { x, y, angleDeg } = snapshot.rider;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);

  ctx.strokeStyle = snapshot.mode === 'gameover' ? '#ff8a80' : '#f8f4eb';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, 10);
  ctx.quadraticCurveTo(0, 18, 22, 10);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(10, 8);
  ctx.moveTo(-2, -16);
  ctx.lineTo(4, -4);
  ctx.lineTo(0, 12);
  ctx.moveTo(4, -4);
  ctx.lineTo(18, -12);
  ctx.moveTo(0, 12);
  ctx.lineTo(-12, 20);
  ctx.moveTo(2, 12);
  ctx.lineTo(18, 18);
  ctx.stroke();

  ctx.fillStyle = '#0a1018';
  ctx.beginPath();
  ctx.arc(-4, -20, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8f4eb';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawStageHud(snapshot) {
  drawRoundedRect(34, 34, 280, 114, 22, 'rgba(8, 12, 20, 0.76)', 'rgba(255,255,255,0.08)');
  ctx.fillStyle = '#e4ecef';
  ctx.font = '700 32px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillText(`Score ${snapshot.score}`, 52, 78);
  ctx.font = '600 18px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#90f2ae';
  ctx.fillText(`Gravity ${snapshot.gravityMode.toUpperCase()}`, 52, 110);
  ctx.fillStyle = '#d9dfeb';
  ctx.fillText(`Speed ${snapshot.speedPxPerSec.toFixed(0)} px/s`, 52, 132);

  drawRoundedRect(1240, 34, 270, 92, 22, 'rgba(8, 12, 20, 0.76)', 'rgba(255,255,255,0.08)');
  ctx.fillStyle = '#d9dfeb';
  ctx.font = '700 24px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillText(`Progress ${snapshot.progressPercent.toFixed(1)}%`, 1262, 76);
  ctx.fillStyle = '#90f2ae';
  ctx.fillText(`Stars ${snapshot.starsCollectedCount}/3 · Gates ${snapshot.gatesCrossed}/2`, 1262, 108);
}

function drawStatusStrip(snapshot) {
  drawRoundedRect(340, 730, 880, 70, 24, 'rgba(8, 12, 20, 0.84)', 'rgba(255,255,255,0.08)');
  ctx.fillStyle = '#eef1f7';
  ctx.font = '600 22px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillText(snapshot.statusLine, 368, 773);
}

function drawTitleOverlay(snapshot) {
  if (snapshot.mode !== 'title') {
    return;
  }

  drawRoundedRect(486, 180, 584, 184, 28, 'rgba(8, 12, 20, 0.88)', 'rgba(255,255,255,0.1)', 2.4);
  ctx.fillStyle = '#f8f4eb';
  ctx.font = '700 46px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sketch the missing rails', 778, 240);
  ctx.font = '600 22px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#d8dfeb';
  ctx.fillText('Four anchor-to-anchor links hold the full gravity circuit together.', 778, 286);
  ctx.fillText('Click anchors, launch the sled, then survive the ceiling inversion and final drop.', 778, 320);
  ctx.fillStyle = '#90f2ae';
  ctx.fillText('Enter launches · Backspace undoes · R clears the build', 778, 352);
  ctx.textAlign = 'left';
}

function drawPausedOverlay(snapshot) {
  if (snapshot.mode !== 'paused') {
    return;
  }

  ctx.fillStyle = 'rgba(2, 6, 10, 0.44)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawRoundedRect(612, 294, 336, 132, 26, 'rgba(8, 12, 20, 0.92)', 'rgba(255,255,255,0.12)');
  ctx.fillStyle = '#f8f4eb';
  ctx.font = '700 38px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', 780, 348);
  ctx.font = '600 20px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#d8dfeb';
  ctx.fillText('Press P or click Pause again to continue.', 780, 388);
  ctx.textAlign = 'left';
}

function drawEndOverlay(snapshot) {
  if (snapshot.mode !== 'finished' && snapshot.mode !== 'gameover') {
    return;
  }

  const success = snapshot.mode === 'finished';
  drawRoundedRect(520, 166, 522, 176, 28, 'rgba(8, 12, 20, 0.9)', 'rgba(255,255,255,0.12)');
  ctx.fillStyle = success ? '#90f2ae' : '#ff998a';
  ctx.font = '700 40px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(success ? 'Finish Banner Hit' : 'Wipeout', 782, 226);
  ctx.font = '600 22px "Avenir Next Condensed", "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#e6edf6';
  const line = success
    ? `Time ${(snapshot.finishTimeMs / 1000).toFixed(2)}s · Score ${snapshot.score}`
    : `Score ${snapshot.score} · Rebuild the missing line or take another run.`;
  ctx.fillText(line, 782, 268);
  ctx.fillText('Enter reruns this build. R clears every rail back to the build shell.', 782, 304);
  ctx.textAlign = 'left';
}

function render(snapshot = game.getState()) {
  drawBackground(snapshot);
  drawTrack(snapshot);
  drawFinishBanner();
  drawAnchors(snapshot);
  drawRider(snapshot);
  drawStageHud(snapshot);
  drawStatusStrip(snapshot);
  drawTitleOverlay(snapshot);
  drawPausedOverlay(snapshot);
  drawEndOverlay(snapshot);

  modeValue.textContent = snapshot.mode;
  gravityValue.textContent = snapshot.gravityMode;
  scoreValue.textContent = String(snapshot.score);
  bestValue.textContent = String(snapshot.bestScore);
  speedValue.textContent = `${snapshot.speedPxPerSec.toFixed(0)} px/s`;
  progressValue.textContent = `${snapshot.progressPercent.toFixed(1)}%`;
  starsValue.textContent = `${snapshot.starsCollectedCount} / 3`;
  gatesValue.textContent = `${snapshot.gatesCrossed} / 2`;
  statusLine.textContent = snapshot.statusLine;

  slotList.innerHTML = snapshot.slots
    .map(
      (slot) => `
        <li class="slot-item ${slot.built ? 'slot-item-built' : ''}">
          <span>
            <strong>${slot.label}</strong>
            <small>${slot.start} → ${slot.end}</small>
          </span>
          <span class="slot-state">${slot.built ? 'Built' : 'Missing'}</span>
        </li>
      `
    )
    .join('');

  eventFeed.innerHTML = snapshot.recentEvents
    .slice()
    .reverse()
    .map((event) => `<li>${event}</li>`)
    .join('');
  proofOutput.textContent = renderGameToText(snapshot);
}

function applyAction(action) {
  switch (action) {
    case 'start':
      game.start();
      break;
    case 'pause':
      game.togglePause();
      break;
    case 'reset':
      game.reset();
      break;
    case 'undo':
      game.undoLastPlacement();
      break;
    default:
      break;
  }

  render();
}

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => applyAction(button.dataset.action));
});

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = WORLD_WIDTH / rect.width;
  const scaleY = WORLD_HEIGHT / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  const snapshot = game.getState();
  const anchor = snapshot.anchors.find((candidate) => Math.hypot(candidate.x - x, candidate.y - y) <= 24);
  if (!anchor) {
    return;
  }
  game.clickAnchor(anchor.id);
  render();
});

window.addEventListener('keydown', (event) => {
  if (['Enter', 'KeyP', 'KeyR', 'Backspace'].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === 'Enter') {
    applyAction('start');
  } else if (event.code === 'KeyP') {
    applyAction('pause');
  } else if (event.code === 'KeyR') {
    applyAction('reset');
  } else if (event.code === 'Backspace') {
    applyAction('undo');
  }
});

let lastFrameAt = performance.now();
function tick(now) {
  const delta = now - lastFrameAt;
  lastFrameAt = now;
  const snapshot = scriptedDemo ? advanceWithPilot(game, delta) : (game.advance(delta), game.getState());
  render(snapshot);
  window.requestAnimationFrame(tick);
}

window.advanceTime = (ms) => {
  const snapshot = scriptedDemo ? advanceWithPilot(game, ms) : (game.advance(ms), game.getState());
  render(snapshot);
  return snapshot;
};

window.render_game_to_text = () => renderGameToText(game.getState());

render();

if (!manualClock) {
  window.requestAnimationFrame(tick);
}
