export const FLAPPY_BIRD_X = -3.6;
export const FLAPPY_TOP_Y = 4.6;
export const FLAPPY_FLOOR_Y = -4.1;
export const FLAPPY_SPAWN_X = 11.5;
export const FLAPPY_DESPAWN_X = -11.5;

const GRAVITY = 0.013;
const FLAP_VEL = 0.205;

export function createFlappyEngine(level = 'beginner') {
  const levelSpeedMult = level === 'pro' ? 1.15 : level === 'intermediate' ? 1.05 : 1.0;

  const clouds = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    x: -10 + i * 2.2,
    y: 1.5 + (i % 4) * 1.1,
    z: -3.2 - (i % 3) * 1.8,
    scale: 0.7 + (i % 3) * 0.3,
    speed: 0.014 + (i % 4) * 0.004,
  }));

  const engine = {
    level,
    levelSpeedMult,
    score: 0,
    lives: 3,
    maxLives: 6,
    waitingForStart: true,
    dead: false,
    frames: 0,
    scrollOffset: 0,
    spawnTimer: 45,
    pipesSpawned: 0,
    bird: {
      x: FLAPPY_BIRD_X,
      y: 0.4,
      vy: 0,
      tilt: 0,
      flapAnim: 0,
      shieldTimer: 0,
      invulnTimer: 0,
    },
    pipes: [],
    powerups: [],
    clouds,
    nextId: 1,
    events: [],
  };

  function getPipeGapHeight() {
    return 2.45 + Math.max(0, 1.15 - engine.score * 0.036);
  }

  function getPipeSpeed() {
    return (0.068 + Math.min(engine.score, 50) * 0.0022) * engine.levelSpeedMult;
  }

  function spawnPipe() {
    const gapH = getPipeGapHeight();
    const minCenter = FLAPPY_FLOOR_Y + 1.25 + gapH / 2;
    const maxCenter = FLAPPY_TOP_Y - 1.0 - gapH / 2;
    const gapY = minCenter + Math.random() * Math.max(0.5, maxCenter - minCenter);

    engine.pipesSpawned += 1;
    engine.pipes.push({
      id: engine.nextId++,
      x: FLAPPY_SPAWN_X,
      gapY,
      gapH,
      passed: false,
      radius: 0.72,
    });

    // Spawn a collectible every ~5 pipes cleanly centered near gap
    if (engine.pipesSpawned % 5 === 0) {
      const types = ['heart', 'shield', 'electric'];
      const type = types[Math.floor(Math.random() * types.length)];
      engine.powerups.push({
        id: engine.nextId++,
        x: FLAPPY_SPAWN_X + 2.4,
        y: Math.max(FLAPPY_FLOOR_Y + 1.2, Math.min(FLAPPY_TOP_Y - 1.0, gapY + (Math.random() - 0.5) * 0.8)),
        type,
        rot: 0,
      });
    }
  }

  function flap() {
    if (engine.dead) return false;
    if (engine.waitingForStart) {
      engine.waitingForStart = false;
      spawnPipe();
      engine.spawnTimer = 82;
    }
    engine.bird.vy = FLAP_VEL;
    engine.bird.flapAnim = 1.0;
    engine.events.push({ type: 'flap' });
    return true;
  }

  function handleCollision(pipeIndex = -1, hitFloor = false) {
    const b = engine.bird;
    if (b.shieldTimer > 0) {
      b.shieldTimer = 0;
      b.invulnTimer = 55;
      if (pipeIndex >= 0) engine.pipes.splice(pipeIndex, 1);
      if (hitFloor) {
        b.y = FLAPPY_FLOOR_Y + 0.8;
        b.vy = FLAP_VEL * 0.85;
      }
      engine.events.push({
        type: 'shieldSave',
        x: b.x,
        y: b.y,
        text: '🛡️ SHIELD SAVED!',
      });
      return;
    }

    if (b.invulnTimer > 0) {
      if (hitFloor) {
        b.y = FLAPPY_FLOOR_Y + 0.55;
        b.vy = FLAP_VEL * 0.7;
      }
      return;
    }

    engine.lives = Math.max(0, engine.lives - 1);
    b.invulnTimer = 90;
    if (hitFloor) {
      b.y = FLAPPY_FLOOR_Y + 0.9;
      b.vy = FLAP_VEL * 0.85;
    }
    engine.events.push({
      type: 'hit',
      x: b.x,
      y: b.y,
      text: hitFloor ? '💥 FLOOR HIT!' : '💥 PIPE HIT!',
    });

    if (engine.lives <= 0) {
      engine.dead = true;
      engine.events.push({ type: 'gameover', score: engine.score });
    }
  }

  function step(deltaMs) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    engine.frames += dt;

    // Gentle cloud parallax
    for (const c of engine.clouds) {
      c.x -= c.speed * dt;
      if (c.x < -13) c.x = 13;
    }

    const b = engine.bird;
    if (b.flapAnim > 0) b.flapAnim = Math.max(0, b.flapAnim - 0.08 * dt);

    if (engine.waitingForStart) {
      b.y = 0.4 + Math.sin(engine.frames * 0.08) * 0.25;
      b.tilt = Math.cos(engine.frames * 0.08) * 0.1;
      const events = engine.events;
      engine.events = [];
      return events;
    }

    if (b.shieldTimer > 0) b.shieldTimer = Math.max(0, b.shieldTimer - dt);
    if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);

    // Physics
    b.vy = Math.max(-0.28, b.vy - GRAVITY * dt);
    b.y += b.vy * dt;
    b.tilt = Math.max(-0.65, Math.min(0.55, b.vy * 2.6));

    // Ceiling clamp
    if (b.y > FLAPPY_TOP_Y) {
      b.y = FLAPPY_TOP_Y;
      b.vy = Math.min(0, b.vy);
    }

    // Floor check
    if (b.y <= FLAPPY_FLOOR_Y + 0.34) {
      handleCollision(-1, true);
      if (engine.dead) {
        const events = engine.events;
        engine.events = [];
        return events;
      }
    }

    const pipeSpd = getPipeSpeed();
    engine.scrollOffset = (engine.scrollOffset + pipeSpd * dt) % 2;

    // Spawn pipes
    engine.spawnTimer -= dt;
    if (engine.spawnTimer <= 0) {
      spawnPipe();
      engine.spawnTimer = Math.max(54, 86 - engine.score * 0.35);
    }

    // Pipes move + collision + pass check
    for (let i = engine.pipes.length - 1; i >= 0; i--) {
      const p = engine.pipes[i];
      p.x -= pipeSpd * dt;

      if (!p.passed && p.x < b.x - 0.35) {
        p.passed = true;
        engine.score += 1;
        engine.events.push({ type: 'score', score: engine.score });
      }

      const birdR = 0.32;
      const inPipeX = Math.abs(b.x - p.x) < p.radius + birdR * 0.85;
      if (inPipeX) {
        const gapTop = p.gapY + p.gapH / 2;
        const gapBot = p.gapY - p.gapH / 2;
        if (b.y + birdR * 0.8 > gapTop || b.y - birdR * 0.8 < gapBot) {
          handleCollision(i, false);
          if (engine.dead) break;
          continue;
        }
      }

      if (p.x < FLAPPY_DESPAWN_X) {
        engine.pipes.splice(i, 1);
      }
    }

    // Powerups move + collect
    for (let i = engine.powerups.length - 1; i >= 0; i--) {
      const pu = engine.powerups[i];
      pu.x -= pipeSpd * dt;
      pu.rot += 0.06 * dt;

      if ((pu.x - b.x) ** 2 + (pu.y - b.y) ** 2 <= 0.88 * 0.88) {
        if (pu.type === 'heart') {
          engine.lives = Math.min(engine.maxLives, engine.lives + 1);
          engine.events.push({ type: 'powerup', powerupType: 'heart', x: pu.x, y: pu.y, text: '❤️ +1 LIFE!' });
        } else if (pu.type === 'shield') {
          b.shieldTimer = 400;
          engine.events.push({ type: 'powerup', powerupType: 'shield', x: pu.x, y: pu.y, text: '🛡️ SHIELD ACTIVE!' });
        } else if (pu.type === 'electric') {
          const removeCount = Math.min(10, Math.max(1, Math.ceil(engine.pipes.length / 2)));
          const zapped = engine.pipes.splice(0, removeCount);
          engine.score += 10;
          engine.events.push({
            type: 'electric',
            x: pu.x,
            y: pu.y,
            zappedPositions: zapped.map((zp) => ({ x: zp.x, y: zp.gapY })),
            text: '⚡ +10 ZAP BONUS!',
          });
        }
        engine.powerups.splice(i, 1);
        continue;
      }

      if (pu.x < FLAPPY_DESPAWN_X) {
        engine.powerups.splice(i, 1);
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  return {
    engine,
    step,
    flap,
  };
}
