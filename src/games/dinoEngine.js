export const DINO_X = -4.2;
export const DINO_GROUND_Y = -1.9;
export const DINO_SPAWN_X = 14.0;
export const DINO_DESPAWN_X = -11.5;

const GRAVITY = 0.0175;
const JUMP_VY = 0.345;
const DOUBLE_JUMP_VY = 0.285;

export function createDinoEngine(level = 'beginner') {
  const baseSpeedOffset = level === 'pro' ? 1.5 : level === 'intermediate' ? 0.6 : 0;

  const mountains = Array.from({ length: 8 }, (_, i) => ({
    id: i,
    x: -14 + i * 4.2,
    z: -6.5 - (i % 2) * 2.5,
    scale: 1.4 + (i % 3) * 0.65,
  }));

  const engine = {
    level,
    score: 0,
    gameSpeed: 5 + baseSpeedOffset,
    frames: 0,
    scoreFrames: 0,
    nextMilestone: 100,
    dying: false,
    dead: false,
    deathElapsedMs: 0,
    spawnCooldown: 48,
    trackOffset: 0,
    dino: {
      x: DINO_X,
      y: DINO_GROUND_Y,
      vy: 0,
      jumpsUsed: 0,
      ducking: false,
      runPhase: 0,
      deathSpin: 0,
    },
    obstacles: [],
    mountains,
    nextId: 1,
    events: [],
  };

  function jump() {
    if (engine.dying || engine.dead) return false;
    const d = engine.dino;
    if (d.jumpsUsed < 2) {
      d.jumpsUsed += 1;
      d.vy = d.jumpsUsed === 1 ? JUMP_VY : DOUBLE_JUMP_VY;
      d.ducking = false;
      engine.events.push({
        type: 'jump',
        double: d.jumpsUsed === 2,
      });
      return true;
    }
    return false;
  }

  function spawnObstacle() {
    const canPtero = engine.score >= 300 && Math.random() < 0.32;
    if (canPtero) {
      const heights = [DINO_GROUND_Y + 0.55, DINO_GROUND_Y + 1.45, DINO_GROUND_Y + 2.35];
      const y = heights[Math.floor(Math.random() * heights.length)];
      engine.obstacles.push({
        id: engine.nextId++,
        kind: 'ptero',
        variant: 1,
        x: DINO_SPAWN_X,
        y,
        halfW: 0.56,
        halfH: 0.34,
        wingPhase: Math.random() * Math.PI * 2,
      });
    } else {
      const variant = 1 + Math.floor(Math.random() * 3); // 1, 2, or 3 stems
      const halfW = 0.24 + variant * 0.16;
      const halfH = variant === 1 ? 0.55 : variant === 2 ? 0.65 : 0.72;
      engine.obstacles.push({
        id: engine.nextId++,
        kind: 'cactus',
        variant,
        x: DINO_SPAWN_X,
        y: DINO_GROUND_Y + halfH,
        halfW,
        halfH,
      });
    }
  }

  function step(deltaMs, input = {}) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;

    if (engine.dying) {
      engine.deathElapsedMs += Math.min(deltaMs, 64);
      const d = engine.dino;
      d.vy -= GRAVITY * dt;
      d.y += d.vy * dt;
      d.deathSpin += 0.22 * dt;
      if (d.y < DINO_GROUND_Y - 1.2) {
        d.y = DINO_GROUND_Y - 1.2;
        d.vy = 0;
      }
      if (engine.deathElapsedMs >= 1200) {
        engine.dead = true;
        engine.events.push({ type: 'gameover', score: engine.score });
      }
      const events = engine.events;
      engine.events = [];
      return events;
    }

    engine.frames += dt;
    engine.scoreFrames += dt;

    // Speed progression: min(15, 5 + floor(score/200)*0.5) + level offset
    engine.gameSpeed = Math.min(15, 5 + baseSpeedOffset + Math.floor(engine.score / 200) * 0.5);
    const worldSpd = engine.gameSpeed * 0.0245;
    engine.trackOffset = (engine.trackOffset + worldSpd * dt) % 2;

    // Distant mountain parallax
    for (const m of engine.mountains) {
      m.x -= worldSpd * 0.14 * dt;
      if (m.x < -16) m.x = 16;
    }

    // Score increments every 10 frames +10 bonus every 100 pts
    while (engine.scoreFrames >= 10) {
      engine.scoreFrames -= 10;
      engine.score += 1;
      engine.events.push({ type: 'score', score: engine.score });
      if (engine.score >= engine.nextMilestone) {
        engine.score += 10;
        engine.nextMilestone += 100;
        engine.events.push({
          type: 'milestone',
          score: engine.score,
          text: `🏆 ${engine.score} PTS BONUS!`,
        });
      }
    }

    // Dino vertical physics & crouch
    const d = engine.dino;
    const grounded = d.y <= DINO_GROUND_Y + 0.001;
    if (input.duck) {
      if (!grounded) {
        d.vy = Math.min(d.vy, -0.26);
      } else {
        d.ducking = true;
      }
    } else {
      d.ducking = false;
    }

    d.vy -= GRAVITY * dt;
    d.y += d.vy * dt;
    if (d.y <= DINO_GROUND_Y) {
      d.y = DINO_GROUND_Y;
      d.vy = 0;
      d.jumpsUsed = 0;
    }
    d.runPhase += 0.24 * dt * (engine.gameSpeed / 5);

    // Obstacle spawn
    engine.spawnCooldown -= dt;
    if (engine.spawnCooldown <= 0) {
      spawnObstacle();
      const minGap = Math.max(32, 68 - engine.gameSpeed * 2.1);
      engine.spawnCooldown = minGap + Math.random() * 28;
    }

    // Obstacle motion & AABB collision
    const dinoCenterY = d.y + (d.ducking ? 0.34 : 0.62);
    const dinoHalfW = d.ducking ? 0.50 : 0.38;
    const dinoHalfH = d.ducking ? 0.32 : 0.56;

    for (let i = engine.obstacles.length - 1; i >= 0; i--) {
      const o = engine.obstacles[i];
      o.x -= (o.kind === 'ptero' ? worldSpd * 1.15 : worldSpd) * dt;
      if (o.wingPhase !== undefined) o.wingPhase += 0.25 * dt;

      if (
        Math.abs(o.x - d.x) < o.halfW + dinoHalfW - 0.08 &&
        Math.abs(o.y - dinoCenterY) < o.halfH + dinoHalfH - 0.08
      ) {
        engine.dying = true;
        engine.deathElapsedMs = 0;
        d.vy = 0.22;
        engine.events.push({
          type: 'die',
          x: d.x,
          y: dinoCenterY,
          score: engine.score,
        });
        break;
      }

      if (o.x < DINO_DESPAWN_X) {
        engine.obstacles.splice(i, 1);
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  return {
    engine,
    step,
    jump,
  };
}
