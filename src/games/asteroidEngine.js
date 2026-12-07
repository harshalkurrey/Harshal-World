export const ASTEROID_HALF_W = 7.2;
export const ASTEROID_HALF_D = 6.2;

const ROCK_PALETTES = [
  { color: '#64748b', accent: '#334155' },
  { color: '#7c3aed', accent: '#4c1d95' },
  { color: '#0891b2', accent: '#164e63' },
  { color: '#d97706', accent: '#78350f' },
];

export function createAsteroidEngine(level = 'beginner') {
  const levelMult = level === 'pro' ? 1.15 : level === 'intermediate' ? 1.05 : 1.0;

  const engine = {
    level,
    levelMult,
    score: 0,
    lives: 3,
    dead: false,
    frames: 0,
    scoreFrames: 0,
    spawnTimer: 45,
    speedFactor: 2.0,
    player: {
      x: 0,
      y: 0.52,
      z: 2.4,
      vx: 0,
      vz: 0,
      radius: 0.48,
      invulnTimer: 0,
      trail: Array.from({ length: 12 }, () => ({ x: 0, y: 0.45, z: 2.4 })),
      trailTick: 0,
    },
    asteroids: [],
    nextId: 1,
    events: [],
  };

  function spawnAsteroid() {
    const sideRoll = Math.random();
    const baseSpeed = Math.min(2 + engine.frames / 800, 5.5) * engine.levelMult;
    const worldSpd = baseSpeed * 0.038;
    const radius = 0.44 + Math.random() * 0.46;

    let x = 0;
    let z = 0;
    let vx = 0;
    let vz = 0;

    if (sideRoll < 0.52) {
      // Top spawn
      x = (Math.random() - 0.5) * (ASTEROID_HALF_W * 2);
      z = -ASTEROID_HALF_D - 3.0;
      const aimX = (Math.random() - 0.5) * (ASTEROID_HALF_W * 1.1) - x;
      const aimZ = ASTEROID_HALF_D + 1 - z;
      const len = Math.hypot(aimX, aimZ) || 1;
      vx = (aimX / len) * worldSpd;
      vz = (aimZ / len) * worldSpd;
    } else if (sideRoll < 0.76) {
      // Left spawn
      x = -ASTEROID_HALF_W - 2.6;
      z = (Math.random() - 0.5) * (ASTEROID_HALF_D * 1.7);
      vx = worldSpd * (0.85 + Math.random() * 0.3);
      vz = (Math.random() - 0.35) * worldSpd * 0.65;
    } else {
      // Right spawn
      x = ASTEROID_HALF_W + 2.6;
      z = (Math.random() - 0.5) * (ASTEROID_HALF_D * 1.7);
      vx = -worldSpd * (0.85 + Math.random() * 0.3);
      vz = (Math.random() - 0.35) * worldSpd * 0.65;
    }

    const palette = ROCK_PALETTES[Math.floor(Math.random() * ROCK_PALETTES.length)];
    engine.asteroids.push({
      id: engine.nextId++,
      x,
      y: 0.52,
      z,
      vx,
      vz,
      radius,
      rotX: Math.random() * Math.PI,
      rotY: Math.random() * Math.PI,
      vRotX: (Math.random() - 0.5) * 0.08,
      vRotY: (Math.random() - 0.5) * 0.08,
      color: palette.color,
      accent: palette.accent,
    });
  }

  function movePlayerToward(targetX, targetZ, alpha = 0.25) {
    const tx = Math.max(-ASTEROID_HALF_W, Math.min(ASTEROID_HALF_W, targetX));
    const tz = Math.max(-ASTEROID_HALF_D, Math.min(ASTEROID_HALF_D, targetZ));
    engine.player.x += (tx - engine.player.x) * alpha;
    engine.player.z += (tz - engine.player.z) * alpha;
  }

  function step(deltaMs, input = {}) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    engine.frames += dt;
    engine.scoreFrames += dt;
    engine.speedFactor = Math.min(2 + engine.frames / 800, 5.5);

    const p = engine.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    let dx = 0;
    let dz = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dz -= 1;
    if (input.down) dz += 1;
    if (dx !== 0 && dz !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dz *= inv;
    }

    const moveSpd = 0.14 * dt;
    p.vx = dx * moveSpd;
    p.vz = dz * moveSpd;
    p.x = Math.max(-ASTEROID_HALF_W, Math.min(ASTEROID_HALF_W, p.x + p.vx));
    p.z = Math.max(-ASTEROID_HALF_D, Math.min(ASTEROID_HALF_D, p.z + p.vz));

    p.trailTick += dt;
    if (p.trailTick >= 2.2) {
      p.trailTick = 0;
      p.trail.pop();
      p.trail.unshift({ x: p.x, y: p.y - 0.05, z: p.z });
    }

    // Survival score +1 every 60 frames
    while (engine.scoreFrames >= 60) {
      engine.scoreFrames -= 60;
      engine.score += 1;
      engine.events.push({ type: 'score', score: engine.score });
      if (engine.score > 0 && engine.score % 15 === 0) {
        engine.events.push({
          type: 'milestone',
          text: `🌠 ${engine.score}s SURVIVED!`,
        });
      }
    }

    // Spawn interval: max(40, 90 - floor(frameCount/200)*10)
    const interval = Math.max(40, 90 - Math.floor(engine.frames / 200) * 10);
    engine.spawnTimer -= dt;
    if (engine.spawnTimer <= 0) {
      spawnAsteroid();
      engine.spawnTimer = interval;
    }

    // Update asteroids & check collisions
    for (let i = engine.asteroids.length - 1; i >= 0; i--) {
      const a = engine.asteroids[i];
      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.rotX += a.vRotX * dt;
      a.rotY += a.vRotY * dt;

      if (p.invulnTimer <= 0) {
        const hitR = a.radius + p.radius * 0.78;
        if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 <= hitR * hitR) {
          engine.asteroids.splice(i, 1);
          engine.lives = Math.max(0, engine.lives - 1);
          p.invulnTimer = 90;
          engine.events.push({
            type: 'hit',
            x: p.x,
            y: p.y,
            z: p.z,
            color: a.color,
            text: '☄️ METEOR IMPACT!',
          });
          if (engine.lives <= 0) {
            engine.dead = true;
            engine.events.push({ type: 'gameover', score: engine.score });
          }
          continue;
        }
      }

      if (Math.abs(a.x) > ASTEROID_HALF_W + 4.5 || Math.abs(a.z) > ASTEROID_HALF_D + 5.0) {
        engine.asteroids.splice(i, 1);
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  return {
    engine,
    step,
    movePlayerToward,
  };
}
