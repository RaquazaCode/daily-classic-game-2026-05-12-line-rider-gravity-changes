import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright';

const root = process.cwd();
const outDir = path.join(root, 'artifacts', 'playwright');
const gifDir = path.join(root, 'assets', 'gifs');

mkdirSync(outDir, { recursive: true });
mkdirSync(gifDir, { recursive: true });

const server = spawn('pnpm', ['dev', '--host', '127.0.0.1', '--port', '4173'], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let ready = false;
const logs = [];

function collect(chunk) {
  const text = chunk.toString();
  logs.push(text);
  if (text.includes('http://127.0.0.1:4173')) {
    ready = true;
  }
}

server.stdout.on('data', collect);
server.stderr.on('data', collect);

async function waitReady(timeoutMs = 30000) {
  const startedAt = Date.now();
  while (!ready) {
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error('dev server did not become ready in time');
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

function writeJson(fileName, payload) {
  writeFileSync(path.join(outDir, fileName), `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

async function getState(page) {
  return JSON.parse(await page.evaluate(() => window.render_game_to_text()));
}

async function advanceUntil(page, predicate, { stepMs = 100, maxSteps = 260 } = {}) {
  for (let index = 0; index < maxSteps; index += 1) {
    const state = await getState(page);
    if (predicate(state)) {
      return state;
    }
    await page.evaluate((ms) => {
      window.advanceTime(ms);
    }, stepMs);
  }

  throw new Error('advanceUntil predicate was not met');
}

function createGif(framesDir, outputFile) {
  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-framerate',
      '6',
      '-i',
      path.join(framesDir, 'frame-%02d.png'),
      '-vf',
      'scale=1120:-1:flags=lanczos',
      outputFile,
    ],
    { encoding: 'utf8' }
  );

  if (result.status !== 0) {
    throw new Error(`ffmpeg failed for ${outputFile}: ${result.stderr || result.stdout}`);
  }
}

async function createFramesDir(name) {
  const dir = path.join(outDir, `frames-${name}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

async function captureFrame(page, dir, index) {
  await page.screenshot({
    path: path.join(dir, `frame-${String(index).padStart(2, '0')}.png`),
    fullPage: true,
  });
}

async function buttonCenter(locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('expected button box');
  }
  return {
    x: Math.round(box.x + box.width / 2),
    y: Math.round(box.y + box.height / 2),
  };
}

async function anchorScreenPoint(page, anchorId) {
  const state = await getState(page);
  const anchor = state.anchors.find((entry) => entry.id === anchorId);
  if (!anchor) {
    throw new Error(`anchor ${anchorId} not found`);
  }

  const box = await page.locator('#game-canvas').boundingBox();
  if (!box) {
    throw new Error('canvas not found');
  }

  return {
    x: Math.round(box.x + (anchor.x / state.world.width) * box.width),
    y: Math.round(box.y + (anchor.y / state.world.height) * box.height),
  };
}

async function clickAnchor(page, anchorId, actionPayload) {
  const point = await anchorScreenPoint(page, anchorId);
  await page.mouse.click(point.x, point.y);
  actionPayload.push({
    buttons: ['left_mouse_button'],
    mouse_x: point.x,
    mouse_y: point.y,
    frames: 1,
  });
}

(async () => {
  let browser;
  try {
    await waitReady();
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1400 } });
    const url = process.env.WEB_GAME_URL ?? 'http://127.0.0.1:4173/?manual_clock=1';
    const actionPayload = [];

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.advanceTime === 'function');
    await page.waitForFunction(() => typeof window.render_game_to_text === 'function');

    const setupFrames = await createFramesDir('setup-draw');
    const ceilingFrames = await createFramesDir('ceiling-flip');
    const finishFrames = await createFramesDir('finish-banner');
    const resetFrames = await createFramesDir('reset-build');

    const titleState = await getState(page);
    await page.screenshot({ path: path.join(outDir, 'shot-0-build-shell.png'), fullPage: true });
    writeJson('state-0-build-shell.json', titleState);
    await captureFrame(page, setupFrames, 0);

    const buildPairs = [
      ['ridge', 'valley'],
      ['valley', 'cliff'],
      ['inversion', 'ceiling'],
      ['descent', 'landing'],
    ];

    let frameIndex = 1;
    for (const [first, second] of buildPairs) {
      await clickAnchor(page, first, actionPayload);
      await clickAnchor(page, second, actionPayload);
      await captureFrame(page, setupFrames, frameIndex);
      frameIndex += 1;
    }

    const builtState = await getState(page);
    await page.screenshot({ path: path.join(outDir, 'shot-1-setup-draw.png'), fullPage: true });
    writeJson('state-1-setup-draw.json', builtState);

    const launchButton = page.locator('[data-action="start"]').first();
    const launchPoint = await buttonCenter(launchButton);
    await launchButton.click();
    actionPayload.push({
      buttons: ['left_mouse_button'],
      mouse_x: launchPoint.x,
      mouse_y: launchPoint.y,
      frames: 1,
    });

    await page.evaluate(() => {
      window.advanceTime(140);
    });
    await captureFrame(page, setupFrames, frameIndex);

    const gateState = await advanceUntil(page, (state) => state.gatesCrossed >= 1, {
      stepMs: 80,
      maxSteps: 160,
    });
    await page.screenshot({ path: path.join(outDir, 'shot-2-ceiling-flip.png'), fullPage: true });
    writeJson('state-2-ceiling-flip.json', gateState);

    for (let index = 0; index < 7; index += 1) {
      await page.evaluate(() => {
        window.advanceTime(80);
      });
      await captureFrame(page, ceilingFrames, index);
    }

    const pauseButton = page.locator('[data-action="pause"]').first();
    const pausePoint = await buttonCenter(pauseButton);
    await pauseButton.click();
    actionPayload.push({
      buttons: ['left_mouse_button'],
      mouse_x: pausePoint.x,
      mouse_y: pausePoint.y,
      frames: 1,
    });
    const pausedBefore = await getState(page);
    await page.evaluate(() => {
      window.advanceTime(500);
    });
    const pausedAfter = await getState(page);
    await page.screenshot({ path: path.join(outDir, 'shot-3-paused.png'), fullPage: true });
    writeJson('state-3-paused.json', {
      before: pausedBefore,
      after: pausedAfter,
    });
    await pauseButton.click();
    actionPayload.push({
      buttons: ['left_mouse_button'],
      mouse_x: pausePoint.x,
      mouse_y: pausePoint.y,
      frames: 1,
    });

    const finishState = await advanceUntil(page, (state) => state.mode === 'finished', {
      stepMs: 100,
      maxSteps: 220,
    });
    await page.screenshot({ path: path.join(outDir, 'shot-4-finish-banner.png'), fullPage: true });
    writeJson('state-4-finish-banner.json', finishState);
    writeFileSync(path.join(outDir, 'render_game_to_text.txt'), `${JSON.stringify(finishState, null, 2)}\n`, 'utf8');

    for (let index = 0; index < 5; index += 1) {
      await captureFrame(page, finishFrames, index);
    }

    const resetButton = page.locator('[data-action="reset"]').first();
    const resetPoint = await buttonCenter(resetButton);
    await resetButton.click();
    actionPayload.push({
      buttons: ['left_mouse_button'],
      mouse_x: resetPoint.x,
      mouse_y: resetPoint.y,
      frames: 1,
    });
    const resetState = await getState(page);
    await page.screenshot({ path: path.join(outDir, 'shot-5-reset-build.png'), fullPage: true });
    writeJson('state-5-reset-build.json', resetState);

    for (let index = 0; index < 5; index += 1) {
      await captureFrame(page, resetFrames, index);
    }

    createGif(setupFrames, path.join(gifDir, 'clip-01-setup-draw.gif'));
    createGif(ceilingFrames, path.join(gifDir, 'clip-02-ceiling-flip.gif'));

    const finishResetFrames = await createFramesDir('finish-reset');
    const finishSources = [
      ...Array.from({ length: 5 }, (_, index) =>
        path.join(finishFrames, `frame-${String(index).padStart(2, '0')}.png`)
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        path.join(resetFrames, `frame-${String(index).padStart(2, '0')}.png`)
      ),
    ];
    finishSources.forEach((source, index) => {
      copyFileSync(source, path.join(finishResetFrames, `frame-${String(index).padStart(2, '0')}.png`));
    });
    createGif(finishResetFrames, path.join(gifDir, 'clip-03-finish-banner.gif'));

    [setupFrames, ceilingFrames, finishFrames, resetFrames, finishResetFrames].forEach((dir) => {
      rmSync(dir, { recursive: true, force: true });
    });

    writeJson('action_payload.json', actionPayload);
    writeFileSync(path.join(outDir, 'dev-server.log'), logs.join(''), 'utf8');

    await browser.close();
    server.kill('SIGTERM');
    console.log('playwright capture complete');
  } catch (error) {
    writeFileSync(path.join(outDir, 'dev-server.log'), logs.join(''), 'utf8');
    if (browser) {
      await browser.close();
    }
    server.kill('SIGTERM');
    console.error(error);
    process.exit(1);
  }
})();
