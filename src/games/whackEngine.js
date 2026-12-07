export const WHACK_GRID_SIZE = 3;
export const WHACK_DURATION_MS = 60000;

export const HOLE_COORDS = Array.from({ length: 9 }, (_, i) => {
  const row = Math.floor(i / 3);
  const col = i % 3;
  return {
    idx: i,
    row,
    col,
    x: (col - 1) * 3.1,
    z: (row - 1) * 2.8,
  };
});

export function createWhackEngine(level = 'beginner') {
  const levelRateMult = level === 'pro' ? 0.85 : level === 'intermediate' ? 0.94 : 1.0;

  const holes = HOLE_COORDS.map((pos) => ({
    ...pos,
    active: false,
    whacked: false,
    height: 0, // 0 = hidden, 1 = full pop-up
    stayFrames: 0,
    flashFrames: 0,
  }));

  const engine = {
    level,
    levelRateMult,
    score: 0,
    misses: 0,
    hits: 0,
    timeLeftMs: WHACK_DURATION_MS,
    timeLeftSec: 60,
    dead: false,
    spawnCooldownMs: 320,
    holes,
    events: [],
  };

  function getBearStayFrames() {
    return Math.max(40, (80 - Math.floor(engine.score / 5) * 5) * engine.levelRateMult);
  }

  function getSpawnIntervalMs() {
    return Math.max(400, (900 - engine.score * 15) * engine.levelRateMult);
  }

  function spawnBear() {
    const free = engine.holes.filter((h) => !h.active && h.height < 0.05);
    if (!free.length) return false;
    const picked = free[Math.floor(Math.random() * free.length)];
    picked.active = true;
    picked.whacked = false;
    picked.stayFrames = getBearStayFrames();
    return true;
  }

  function awardPoints(points = 1) {
    const pts = Math.max(1, Math.floor(points));
    engine.score += pts;
    return engine.score;
  }

  function whackHole(idx, comboPoints = 1) {
    if (engine.dead) return { hit: false };
    const hole = engine.holes[idx];
    if (!hole) return { hit: false };

    if (hole.active && !hole.whacked) {
      hole.whacked = true;
      hole.active = false;
      hole.flashFrames = 14;
      engine.hits += 1;
      const pts = Math.max(1, Math.floor(comboPoints));
      engine.score += pts;
      engine.events.push({
        type: 'hit',
        idx,
        pts,
        x: hole.x,
        z: hole.z,
      });
      return { hit: true, pts };
    }

    engine.misses += 1;
    engine.events.push({
      type: 'miss',
      idx,
      x: hole.x,
      z: hole.z,
    });
    return { hit: false };
  }

  function step(deltaMs) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    const clampedMs = Math.min(deltaMs, 64);

    engine.timeLeftMs = Math.max(0, engine.timeLeftMs - clampedMs);
    const nextSec = Math.ceil(engine.timeLeftMs / 1000);
    if (nextSec !== engine.timeLeftSec) {
      engine.timeLeftSec = nextSec;
      engine.events.push({ type: 'tick', seconds: nextSec });
    }

    if (engine.timeLeftMs <= 0) {
      engine.dead = true;
      engine.events.push({ type: 'gameover', score: engine.score });
      const events = engine.events;
      engine.events = [];
      return events;
    }

    engine.spawnCooldownMs -= clampedMs;
    if (engine.spawnCooldownMs <= 0) {
      spawnBear();
      engine.spawnCooldownMs = getSpawnIntervalMs();
    }

    for (const h of engine.holes) {
      if (h.flashFrames > 0) h.flashFrames = Math.max(0, h.flashFrames - dt);

      if (h.active) {
        h.height = Math.min(1, h.height + 0.18 * dt);
        h.stayFrames -= dt;
        if (h.stayFrames <= 0) {
          h.active = false;
          engine.misses += 1;
          engine.events.push({
            type: 'timeoutMiss',
            idx: h.idx,
            x: h.x,
            z: h.z,
          });
        }
      } else {
        h.height = Math.max(0, h.height - 0.16 * dt);
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  return {
    engine,
    step,
    whackHole,
    awardPoints,
    spawnBear,
  };
}
