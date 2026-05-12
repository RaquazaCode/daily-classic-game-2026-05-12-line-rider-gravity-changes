export const WORLD_WIDTH = 1560;
export const WORLD_HEIGHT = 840;
export const FIXED_STEP_MS = 20;

const SCORE_PER_PX = 0.16;
const STAR_BONUS = 120;
const GATE_BONUS = 180;
const BUILD_HINT_BONUS = 0;
const START_SPEED = 200;
const MAX_SPEED = 520;
const DRAG_PER_SECOND = 32;
const GRAVITY_ACCEL = 470;
const STALL_SPEED = 72;
const MAX_RECENT_EVENTS = 8;

const ANCHORS = [
  { id: 'start', label: 'Start', x: 124, y: 248 },
  { id: 'ridge', label: 'Ridge', x: 294, y: 332 },
  { id: 'valley', label: 'Valley', x: 482, y: 418 },
  { id: 'cliff', label: 'Cliff', x: 676, y: 510 },
  { id: 'inversion', label: 'Inversion', x: 874, y: 350 },
  { id: 'ceiling', label: 'Ceiling', x: 1064, y: 292 },
  { id: 'descent', label: 'Descent', x: 1236, y: 398 },
  { id: 'landing', label: 'Landing', x: 1438, y: 536 },
  { id: 'finish', label: 'Finish', x: 1548, y: 584 },
];

const ANCHOR_MAP = Object.fromEntries(ANCHORS.map((anchor) => [anchor.id, anchor]));

const TRACK_LAYOUT = [
  {
    id: 'launch-ramp',
    label: 'Launch Ramp',
    type: 'fixed',
    start: 'start',
    end: 'ridge',
  },
  {
    id: 'ridge-bridge',
    label: 'Ridge Bridge',
    type: 'slot',
    slotId: 'ridge-bridge',
    start: 'ridge',
    end: 'valley',
    starId: 'lumen-1',
    starT: 0.62,
  },
  {
    id: 'canyon-link',
    label: 'Canyon Link',
    type: 'slot',
    slotId: 'canyon-link',
    start: 'valley',
    end: 'cliff',
  },
  {
    id: 'inversion-ramp',
    label: 'Inversion Ramp',
    type: 'fixed',
    start: 'cliff',
    end: 'inversion',
    starId: 'lumen-2',
    starT: 0.55,
  },
  {
    id: 'ceiling-ribbon',
    label: 'Ceiling Ribbon',
    type: 'slot',
    slotId: 'ceiling-ribbon',
    start: 'inversion',
    end: 'ceiling',
    entryGate: 'up',
    entryGateLabel: 'Inversion Gate',
    entryMinSpeed: 178,
    starId: 'lumen-3',
    starT: 0.44,
  },
  {
    id: 'descent-ramp',
    label: 'Descent Ramp',
    type: 'fixed',
    start: 'ceiling',
    end: 'descent',
    entryGate: 'down',
    entryGateLabel: 'Return Gate',
  },
  {
    id: 'landing-spine',
    label: 'Landing Spine',
    type: 'slot',
    slotId: 'landing-spine',
    start: 'descent',
    end: 'landing',
    entryMinSpeed: 162,
  },
  {
    id: 'finish-run',
    label: 'Finish Run',
    type: 'fixed',
    start: 'landing',
    end: 'finish',
  },
];

const TRACK_SEGMENTS = TRACK_LAYOUT.map((entry, index) => {
  const startPoint = ANCHOR_MAP[entry.start];
  const endPoint = ANCHOR_MAP[entry.end];
  const dx = endPoint.x - startPoint.x;
  const dy = endPoint.y - startPoint.y;
  const length = Math.hypot(dx, dy);

  return {
    ...entry,
    index,
    startPoint,
    endPoint,
    dx,
    dy,
    length,
    tangent: {
      x: dx / length,
      y: dy / length,
    },
    angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
});

const TRACK_LENGTH_PX = TRACK_SEGMENTS.reduce((sum, segment) => sum + segment.length, 0);
const SLOT_DEFS = TRACK_SEGMENTS.filter((segment) => segment.type === 'slot').map((segment) => ({
  id: segment.slotId,
  label: segment.label,
  start: segment.start,
  end: segment.end,
}));
const SLOT_MAP = Object.fromEntries(SLOT_DEFS.map((slot) => [slot.id, slot]));
const GATES = [
  {
    id: 'inversion-gate',
    x: 874,
    y: 514,
    height: 180,
    mode: 'up',
    label: 'Inversion',
  },
  {
    id: 'return-gate',
    x: 1064,
    y: 220,
    height: 174,
    mode: 'down',
    label: 'Return',
  },
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function normalizeSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return Math.abs(Math.trunc(seed)) || 1;
  }

  const text = String(seed ?? 'line-rider-gravity-changes');
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

function pushEvent(state, message) {
  state.recentEvents.push(message);
  if (state.recentEvents.length > MAX_RECENT_EVENTS) {
    state.recentEvents.shift();
  }
}

function syncBestScore(state) {
  state.bestScore = Math.max(state.bestScore, state.score);
}

function addScore(state, points, message = null) {
  if (points <= 0) {
    return;
  }
  state.score += points;
  syncBestScore(state);
  if (message) {
    pushEvent(state, `${message} +${points}.`);
  }
}

function getGravityVector(mode) {
  return mode === 'up' ? { x: 0, y: -1 } : { x: 0, y: 1 };
}

function getSegmentBySlotId(slotId) {
  return TRACK_SEGMENTS.find((segment) => segment.slotId === slotId) ?? null;
}

function getSegmentAtIndex(index) {
  return TRACK_SEGMENTS[index] ?? null;
}

function segmentPoint(segment, offsetPx) {
  const ratio = clamp(offsetPx / segment.length, 0, 1);
  return {
    x: segment.startPoint.x + segment.dx * ratio,
    y: segment.startPoint.y + segment.dy * ratio,
  };
}

function findSlotByAnchors(anchorA, anchorB) {
  return (
    SLOT_DEFS.find(
      (slot) =>
        (slot.start === anchorA && slot.end === anchorB) || (slot.start === anchorB && slot.end === anchorA)
    ) ?? null
  );
}

function getFirstMissingSlotId(state) {
  return SLOT_DEFS.find((slot) => !state.placedSlotIds.includes(slot.id))?.id ?? null;
}

function getTrackProgressBeforeSegment(index) {
  return TRACK_SEGMENTS.slice(0, index).reduce((sum, segment) => sum + segment.length, 0);
}

function createBuildState(seed, sessionBestScore = 0, placedSlotIds = [], placementHistory = []) {
  return {
    seed,
    mode: 'title',
    elapsedMs: 0,
    finishTimeMs: null,
    score: 0,
    bestScore: sessionBestScore,
    scoreCarry: 0,
    gravityMode: 'down',
    gatesCrossed: 0,
    speed: 0,
    segmentIndex: 0,
    segmentOffsetPx: 0,
    totalTrackProgressPx: 0,
    placedSlotIds: [...placedSlotIds],
    placementHistory: [...placementHistory],
    selectedAnchorId: null,
    starsCollected: [],
    statusLine:
      'Click glowing anchors to draw the four missing rails, then press Enter or Launch Run to test the gravity course.',
    recentEvents: [
      'Sketch the missing rails between glowing anchors.',
      'The first gate flips gravity upward onto the ceiling ribbon.',
      'Press Backspace to undo a rail, P to pause, and R to clear the build.',
    ],
    crash: null,
  };
}

function createRunState(previousState) {
  return {
    ...createBuildState(
      previousState.seed,
      Math.max(previousState.bestScore, previousState.score),
      previousState.placedSlotIds,
      previousState.placementHistory
    ),
    mode: 'running',
    speed: START_SPEED,
    statusLine:
      previousState.placedSlotIds.length === SLOT_DEFS.length
        ? 'Run live. Hold the line through the inversion gate and ride the return slope cleanly.'
        : 'Run live. Missing rails will break the ride, but the course still launches.',
    recentEvents: [
      ...previousState.recentEvents.slice(-4),
      'Launch engaged. Ride the chalk line into the first valley.',
    ],
  };
}

function getCurrentSegment(state) {
  return getSegmentAtIndex(state.segmentIndex);
}

function collectStar(state, segment) {
  if (!segment.starId || state.starsCollected.includes(segment.starId)) {
    return;
  }
  state.starsCollected.push(segment.starId);
  addScore(state, STAR_BONUS, 'Lumen star');
  state.statusLine = `Collected ${state.starsCollected.length}/3 lumen stars.`;
}

function maybeCollectStars(state, segment, previousOffsetPx, nextOffsetPx) {
  if (!segment.starId || typeof segment.starT !== 'number') {
    return;
  }

  const threshold = segment.length * segment.starT;
  if (previousOffsetPx < threshold && nextOffsetPx >= threshold) {
    collectStar(state, segment);
  }
}

function getRiderPose(state) {
  if (state.crash) {
    return {
      x: state.crash.x,
      y: state.crash.y,
      angleDeg: state.crash.angleDeg,
    };
  }

  if (state.mode === 'title') {
    return {
      x: ANCHOR_MAP.start.x,
      y: ANCHOR_MAP.start.y,
      angleDeg: TRACK_SEGMENTS[0].angleDeg,
    };
  }

  const segment = getCurrentSegment(state) ?? TRACK_SEGMENTS[TRACK_SEGMENTS.length - 1];
  const point = segmentPoint(segment, state.segmentOffsetPx);
  return {
    x: point.x,
    y: point.y,
    angleDeg: segment.angleDeg,
  };
}

function crashRun(state, reason) {
  state.mode = 'gameover';
  state.speed = 0;
  state.crash = getRiderPose(state);
  state.statusLine = `${reason} Press Enter to retry this build or R to clear it.`;
  syncBestScore(state);
  pushEvent(state, reason);
}

function applySegmentEntryEffects(state, segment) {
  if (segment.entryGate && state.gravityMode !== segment.entryGate) {
    state.gravityMode = segment.entryGate;
    state.gatesCrossed += 1;
    addScore(state, GATE_BONUS, segment.entryGateLabel ?? 'Gravity gate');
    state.statusLine =
      segment.entryGate === 'up'
        ? 'Gravity flipped upward. Hold the ceiling ribbon.'
        : 'Gravity reset downward. Settle the landing spine.';
  }

  if (segment.entryMinSpeed && state.speed < segment.entryMinSpeed) {
    crashRun(
      state,
      segment.entryGate === 'up'
        ? 'The sled reached the inversion gate without enough speed to stick the ceiling.'
        : 'The return drop bucked the sled before the landing spine could catch it.'
    );
    return false;
  }

  return true;
}

function finishRun(state) {
  state.mode = 'finished';
  state.finishTimeMs = state.elapsedMs;
  state.totalTrackProgressPx = TRACK_LENGTH_PX;
  state.segmentIndex = TRACK_SEGMENTS.length - 1;
  state.segmentOffsetPx = TRACK_SEGMENTS[TRACK_SEGMENTS.length - 1].length;
  const finishBonus =
    420 +
    state.starsCollected.length * 70 +
    Math.round(state.speed * 0.8) +
    Math.max(0, 180 - Math.round(state.elapsedMs / 100));
  addScore(state, finishBonus, 'Finish bonus');
  state.statusLine = `Finish in ${(state.finishTimeMs / 1000).toFixed(2)}s. Enter reruns this build, R clears it.`;
  pushEvent(
    state,
    `Run complete with ${state.starsCollected.length}/3 stars and ${state.gatesCrossed} gravity gates.`
  );
}

function advanceSegment(state, segment, deltaPx) {
  let remaining = deltaPx;

  while (remaining > 0 && state.mode === 'running') {
    const currentSegment = getCurrentSegment(state);
    if (!currentSegment) {
      finishRun(state);
      return;
    }

    const previousOffsetPx = state.segmentOffsetPx;
    const segmentRemainingPx = currentSegment.length - state.segmentOffsetPx;

    if (remaining < segmentRemainingPx) {
      state.segmentOffsetPx += remaining;
      state.totalTrackProgressPx += remaining;
      maybeCollectStars(state, currentSegment, previousOffsetPx, state.segmentOffsetPx);
      return;
    }

    state.segmentOffsetPx = currentSegment.length;
    state.totalTrackProgressPx += segmentRemainingPx;
    maybeCollectStars(state, currentSegment, previousOffsetPx, state.segmentOffsetPx);
    remaining -= segmentRemainingPx;

    const nextSegment = getSegmentAtIndex(state.segmentIndex + 1);
    if (!nextSegment) {
      finishRun(state);
      return;
    }

    if (nextSegment.type === 'slot' && !state.placedSlotIds.includes(nextSegment.slotId)) {
      crashRun(state, `${nextSegment.label} was missing, and the sled left the chalk line.`);
      return;
    }

    state.segmentIndex += 1;
    state.segmentOffsetPx = 0;

    if (!applySegmentEntryEffects(state, nextSegment)) {
      return;
    }

    state.statusLine =
      nextSegment.type === 'slot'
        ? `Riding ${nextSegment.label}.`
        : state.statusLine;
  }
}

function advanceRunner(state, stepMs) {
  const segment = getCurrentSegment(state);
  if (!segment) {
    finishRun(state);
    return;
  }

  const dt = stepMs / 1000;
  const gravityVector = getGravityVector(state.gravityMode);
  const tangentAcceleration =
    gravityVector.x * segment.tangent.x * GRAVITY_ACCEL + gravityVector.y * segment.tangent.y * GRAVITY_ACCEL;

  state.elapsedMs += stepMs;
  state.speed = clamp(state.speed + tangentAcceleration * dt - DRAG_PER_SECOND * dt, 0, MAX_SPEED);

  if (state.speed < STALL_SPEED) {
    crashRun(state, 'The sled stalled before it could carry the line forward.');
    return;
  }

  const deltaPx = state.speed * dt;
  advanceSegment(state, segment, deltaPx);

  state.scoreCarry += deltaPx * SCORE_PER_PX;
  if (state.scoreCarry >= 1) {
    const points = Math.floor(state.scoreCarry);
    state.scoreCarry -= points;
    state.score += points;
    syncBestScore(state);
  }
}

function snapshotState(state) {
  const rider = getRiderPose(state);
  const currentSegment = getCurrentSegment(state);
  const nextRequiredSlotId = getFirstMissingSlotId(state);
  const builtSlotSet = new Set(state.placedSlotIds);

  return {
    seed: state.seed,
    mode: state.mode,
    elapsedMs: state.elapsedMs,
    finishTimeMs: state.finishTimeMs,
    score: state.score,
    bestScore: state.bestScore,
    gravityMode: state.gravityMode,
    gatesCrossed: state.gatesCrossed,
    speedPxPerSec: round(state.speed),
    totalTrackProgressPx: round(state.totalTrackProgressPx),
    trackLengthPx: round(TRACK_LENGTH_PX),
    progressPercent: round((state.totalTrackProgressPx / TRACK_LENGTH_PX) * 100),
    segmentIndex: state.segmentIndex,
    segmentId: currentSegment?.id ?? null,
    selectedAnchorId: state.selectedAnchorId,
    placedSlotIds: [...state.placedSlotIds],
    lineBudget: SLOT_DEFS.length,
    remainingSlots: SLOT_DEFS.length - state.placedSlotIds.length,
    nextRequiredSlotId,
    starsCollected: [...state.starsCollected],
    starsCollectedCount: state.starsCollected.length,
    statusLine: state.statusLine,
    recentEvents: [...state.recentEvents],
    world: {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
    },
    rider: {
      x: round(rider.x),
      y: round(rider.y),
      angleDeg: round(rider.angleDeg),
    },
    anchors: ANCHORS.map((anchor) => ({
      ...anchor,
      selected: state.selectedAnchorId === anchor.id,
    })),
    slots: SLOT_DEFS.map((slot) => ({
      ...slot,
      built: builtSlotSet.has(slot.id),
    })),
    track: TRACK_SEGMENTS.map((segment) => ({
      id: segment.id,
      label: segment.label,
      type: segment.type,
      slotId: segment.slotId ?? null,
      built: segment.type === 'fixed' || builtSlotSet.has(segment.slotId),
      start: { x: segment.startPoint.x, y: segment.startPoint.y },
      end: { x: segment.endPoint.x, y: segment.endPoint.y },
    })),
    gates: GATES.map((gate) => ({
      ...gate,
      active:
        gate.mode === 'up'
          ? state.gravityMode === 'up' || state.gatesCrossed >= 1
          : state.gatesCrossed >= 2,
    })),
  };
}

export function renderGameToText(stateLike) {
  const payload =
    stateLike && typeof stateLike === 'object' && 'anchors' in stateLike && 'rider' in stateLike
      ? stateLike
      : snapshotState(stateLike);
  return JSON.stringify(payload, null, 2);
}

export function createGame({ seed = 20260512 } = {}) {
  const normalizedSeed = normalizeSeed(seed);
  let sessionBestScore = 0;
  let state = createBuildState(normalizedSeed, sessionBestScore);

  function replace(nextState) {
    state = nextState;
  }

  function ensureBestScore() {
    sessionBestScore = Math.max(sessionBestScore, state.bestScore, state.score);
    state.bestScore = Math.max(state.bestScore, sessionBestScore);
  }

  return {
    start() {
      if (state.mode === 'running') {
        return;
      }

      if (state.mode === 'paused') {
        state.mode = 'running';
        state.statusLine = 'Run resumed.';
        pushEvent(state, 'Pause lifted. The sled is moving again.');
        return;
      }

      ensureBestScore();
      replace(createRunState(state));
    },

    reset() {
      ensureBestScore();
      replace(createBuildState(normalizedSeed, sessionBestScore));
    },

    togglePause() {
      if (state.mode === 'running') {
        state.mode = 'paused';
        state.statusLine = 'Paused. Press P or the Pause button again to continue.';
        return;
      }

      if (state.mode === 'paused') {
        state.mode = 'running';
        state.statusLine = 'Pause released. Ride the line.';
      }
    },

    buildSlot(slotId) {
      if (state.mode === 'running') {
        return false;
      }

      if (!SLOT_MAP[slotId] || state.placedSlotIds.includes(slotId)) {
        return false;
      }

      state.placedSlotIds.push(slotId);
      state.placementHistory.push(slotId);
      state.selectedAnchorId = null;
      if (BUILD_HINT_BONUS > 0) {
        addScore(state, BUILD_HINT_BONUS, 'Blueprint placement');
      }
      pushEvent(state, `${SLOT_MAP[slotId].label} drawn.`);
      state.statusLine = `${SLOT_MAP[slotId].label} is locked in.`;
      return true;
    },

    undoLastPlacement() {
      if (state.mode === 'running') {
        return false;
      }

      const last = state.placementHistory.pop();
      if (!last) {
        return false;
      }

      state.placedSlotIds = state.placedSlotIds.filter((slotId) => slotId !== last);
      state.selectedAnchorId = null;
      pushEvent(state, `${SLOT_MAP[last].label} erased.`);
      state.statusLine = `${SLOT_MAP[last].label} was removed from the build.`;
      return true;
    },

    clickAnchor(anchorId) {
      if (!ANCHOR_MAP[anchorId] || state.mode === 'running') {
        return false;
      }

      if (!state.selectedAnchorId) {
        state.selectedAnchorId = anchorId;
        state.statusLine = `${ANCHOR_MAP[anchorId].label} selected. Click a matching anchor to draw the rail.`;
        return true;
      }

      if (state.selectedAnchorId === anchorId) {
        state.selectedAnchorId = null;
        state.statusLine = 'Anchor deselected.';
        return true;
      }

      const slot = findSlotByAnchors(state.selectedAnchorId, anchorId);
      if (slot) {
        return this.buildSlot(slot.id);
      }

      state.selectedAnchorId = anchorId;
      state.statusLine = `${ANCHOR_MAP[anchorId].label} selected.`;
      return true;
    },

    advance(ms = FIXED_STEP_MS) {
      if (state.mode !== 'running') {
        return;
      }

      let remaining = Math.max(0, ms);
      while (remaining > 0 && state.mode === 'running') {
        const step = Math.min(FIXED_STEP_MS, remaining);
        advanceRunner(state, step);
        remaining -= step;
      }
    },

    getState() {
      return snapshotState(state);
    },
  };
}
