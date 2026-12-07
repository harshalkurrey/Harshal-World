export const SPACE_ARENA_HALF_W = 7.2;
export const SPACE_PLAYER_MIN_Z = -1.5;
export const SPACE_PLAYER_MAX_Z = 7.2;
export const SPACE_SPAWN_Z = -11.5;
export const SPACE_DESPAWN_Z = 9.5;

const MILESTONES = [50, 100, 200, 350, 500, 750, 1000];

const ENEMY_SPECS = {
  yellow: { hp: 1, pts: 10, xp: 10, color: '#eab308', accent: '#ca8a04', radius: 0.54, baseSpeed: 0.058, shoots: null },
  darkRed: { hp: 1, pts: 20, xp: 16, color: '#e11d48', accent: '#9f1239', radius: 0.58, baseSpeed: 0.052, shoots: 'fire' },
  white: { hp: 1, pts: 20, xp: 18, color: '#06b6d4', accent: '#0e7490', radius: 0.58, baseSpeed: 0.050, shoots: 'ice' },
  blue: { hp: 3, pts: 50, xp: 35, color: '#4f46e5', accent: '#312e81', radius: 0.78, baseSpeed: 0.042, shoots: 'mixed' },
};

const LEVEL_SPEED_SCALE = {
  beginner: 0.9,
  intermediate: 1.0,
  pro: 1.15,
};

function getTierConfig(frames) {
  if (frames < 900) {
    return {
      tier: 1,
      spawnInterval: 78,
      maxEnemies: 2,
      speedMult: 1.0,
      types: ['yellow', 'yellow', 'yellow', 'darkRed'],
      moves: ['straight', 'straight', 'zigzag'],
    };
  }
  if (frames < 1800) {
    return {
      tier: 2,
      spawnInterval: 64,
      maxEnemies: 3,
      speedMult: 1.1,
      types: ['yellow', 'yellow', 'darkRed', 'white'],
      moves: ['straight', 'zigzag', 'zigzag'],
    };
  }
  if (frames < 3000) {
    return {
      tier: 3,
      spawnInterval: 54,
      maxEnemies: 4,
      speedMult: 1.22,
      types: ['yellow', 'darkRed', 'white', 'blue'],
      moves: ['straight', 'zigzag', 'orbit'],
    };
  }
  if (frames < 4500) {
    return {
      tier: 4,
      spawnInterval: 44,
      maxEnemies: 5,
      speedMult: 1.34,
      types: ['yellow', 'darkRed', 'white', 'blue'],
      moves: ['straight', 'zigzag', 'orbit', 'flanker'],
    };
  }
  if (frames < 6300) {
    return {
      tier: 5,
      spawnInterval: 36,
      maxEnemies: 6,
      speedMult: 1.48,
      types: ['darkRed', 'white', 'blue', 'yellow'],
      moves: ['straight', 'zigzag', 'orbit', 'flanker'],
    };
  }
  return {
    tier: 6,
    spawnInterval: 28,
    maxEnemies: 7,
    speedMult: 1.62,
    types: ['darkRed', 'white', 'blue', 'blue'],
    moves: ['zigzag', 'orbit', 'flanker', 'straight'],
  };
}

export function createSpaceEngine(level = 'beginner') {
  const speedScale = LEVEL_SPEED_SCALE[level] || 1.0;

  const stars = Array.from({ length: 42 }, (_, i) => ({
    id: i,
    x: (Math.random() - 0.5) * 18,
    y: -0.25 + Math.random() * 4.5,
    z: -15 + Math.random() * 25,
    speed: 0.08 + Math.random() * 0.14,
    scale: 0.06 + Math.random() * 0.09,
  }));

  const engine = {
    level,
    speedScale,
    score: 0,
    xp: 0,
    lives: 3,
    maxLives: 7,
    bombs: 1,
    tier: 1,
    dead: false,
    frames: 0,
    spawnCooldown: 30,
    nextMilestoneIdx: 0,
    player: {
      x: 0,
      y: 0.45,
      z: 5.8,
      vx: 0,
      bank: 0,
      shootCooldown: 0,
      tripleTimer: 0,
      bigTimer: 0,
      frozenTimer: 0,
      invulnTimer: 0,
    },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    powerups: [],
    stars,
    nextId: 1,
    events: [],
  };

  function spawnPowerup(x, z) {
    const roll = Math.random();
    if (roll > 0.22) return;
    const types = ['TRIPLE', 'BIG', 'BOMB', 'LIFE'];
    const type = types[Math.floor(Math.random() * types.length)];
    engine.powerups.push({
      id: engine.nextId++,
      x,
      y: 0.48,
      z,
      type,
      rot: 0,
    });
  }

  function spawnEnemy(cfg) {
    if (engine.enemies.length >= cfg.maxEnemies) return;
    const type = cfg.types[Math.floor(Math.random() * cfg.types.length)];
    const moveType = cfg.moves[Math.floor(Math.random() * cfg.moves.length)];
    const spec = ENEMY_SPECS[type];
    const spawnX = (Math.random() - 0.5) * (SPACE_ARENA_HALF_W * 1.65);

    engine.enemies.push({
      id: engine.nextId++,
      type,
      moveType,
      color: spec.color,
      accent: spec.accent,
      hp: spec.hp,
      maxHp: spec.hp,
      pts: spec.pts,
      xp: spec.xp,
      radius: spec.radius,
      x: spawnX,
      baseX: spawnX,
      y: 0.55,
      z: SPACE_SPAWN_Z,
      speed: spec.baseSpeed * cfg.speedMult * engine.speedScale,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      hitFlash: 0,
      shootTimer: spec.shoots ? 65 + Math.floor(Math.random() * 75) : 99999,
      shoots: spec.shoots,
    });
  }

  function checkMilestones() {
    while (
      engine.nextMilestoneIdx < MILESTONES.length &&
      engine.score >= MILESTONES[engine.nextMilestoneIdx]
    ) {
      const m = MILESTONES[engine.nextMilestoneIdx];
      engine.nextMilestoneIdx++;
      engine.xp += 25;
      if (m === 200 || m === 500) {
        engine.bombs = Math.min(3, engine.bombs + 1);
      }
      engine.events.push({
        type: 'milestone',
        milestone: m,
        text: `🏆 ${m} PTS MILESTONE!`,
      });
    }
  }

  function triggerBomb(source = 'powerup') {
    if (source === 'manual') {
      if (engine.bombs <= 0 || engine.dead) return false;
      engine.bombs -= 1;
    }

    let ptsGain = 0;
    let xpGain = 0;
    const clearedPositions = [];
    for (const enemy of engine.enemies) {
      ptsGain += enemy.pts;
      xpGain += enemy.xp;
      clearedPositions.push({ x: enemy.x, y: enemy.y, z: enemy.z, color: enemy.color });
    }
    engine.enemies = [];
    engine.enemyBullets = [];
    engine.score += ptsGain;
    engine.xp += xpGain + 15;
    engine.events.push({
      type: 'bomb',
      clearedPositions,
      text: source === 'manual' ? '💣 NOVA BOMB BLAST!' : '💥 NOVA POWER-UP!',
    });
    checkMilestones();
    return true;
  }

  function fireBullet() {
    if (engine.dead || engine.player.shootCooldown > 0) return false;
    const p = engine.player;
    const isBig = p.bigTimer > 0;
    const isTriple = p.tripleTimer > 0;
    const offsets = isTriple ? [-0.075, 0, 0.075] : [0];

    for (const vx of offsets) {
      engine.bullets.push({
        id: engine.nextId++,
        x: p.x + vx * 4.5,
        y: 0.45,
        z: p.z - 0.85,
        vx,
        vz: -0.36,
        radius: isBig ? 0.30 : 0.14,
        damage: isBig ? 2 : 1,
        big: isBig,
      });
    }

    p.shootCooldown = isBig ? 13 : 10;
    engine.events.push({ type: 'shoot' });
    return true;
  }

  function setPlayerSliderPct(pct) {
    const clamped = Math.max(0, Math.min(1, pct));
    engine.player.x = (clamped - 0.5) * (SPACE_ARENA_HALF_W * 1.9);
  }

  function damagePlayer(cause = 'hit') {
    const p = engine.player;
    if (p.invulnTimer > 0 || engine.dead) return;
    engine.lives = Math.max(0, engine.lives - 1);
    p.invulnTimer = 50;
    engine.events.push({
      type: 'playerHit',
      cause,
      x: p.x,
      y: p.y,
      z: p.z,
      text: cause === 'ice' ? '❄️ FROZEN HIT!' : '💥 HULL HIT!',
    });
    if (engine.lives <= 0) {
      engine.dead = true;
      engine.events.push({ type: 'gameover', score: engine.score });
    }
  }

  function step(deltaMs, input = {}) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    engine.frames += dt;

    const p = engine.player;
    if (p.shootCooldown > 0) p.shootCooldown = Math.max(0, p.shootCooldown - dt);
    if (p.tripleTimer > 0) p.tripleTimer = Math.max(0, p.tripleTimer - dt);
    if (p.bigTimer > 0) p.bigTimer = Math.max(0, p.bigTimer - dt);
    if (p.frozenTimer > 0) p.frozenTimer = Math.max(0, p.frozenTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    // Stars scroll
    for (const s of engine.stars) {
      s.z += s.speed * dt;
      if (s.z > 10.5) {
        s.z = -15;
        s.x = (Math.random() - 0.5) * 18;
      }
    }

    // Movement
    let dx = 0;
    let dz = 0;
    if (input.left) dx -= 1;
    if (input.right) dx += 1;
    if (input.up) dz -= 1;
    if (input.down) dz += 1;

    const moveSpeed = (p.frozenTimer > 0 ? 0.085 : 0.165) * dt;
    p.x = Math.max(-SPACE_ARENA_HALF_W, Math.min(SPACE_ARENA_HALF_W, p.x + dx * moveSpeed));
    p.z = Math.max(SPACE_PLAYER_MIN_Z, Math.min(SPACE_PLAYER_MAX_Z, p.z + dz * moveSpeed * 0.85));
    const targetBank = -dx * 0.38;
    p.bank += (targetBank - p.bank) * Math.min(1, 0.18 * dt);

    if (input.fire) {
      fireBullet();
    }
    if (input.bomb) {
      triggerBomb('manual');
    }

    // Difficulty tier & spawns
    const cfg = getTierConfig(engine.frames);
    if (cfg.tier > engine.tier) {
      engine.tier = cfg.tier;
      engine.events.push({
        type: 'tierUp',
        tier: cfg.tier,
        text: `⚡ WAVE TIER ${cfg.tier}!`,
      });
    }

    engine.spawnCooldown -= dt;
    if (engine.spawnCooldown <= 0) {
      spawnEnemy(cfg);
      engine.spawnCooldown = cfg.spawnInterval;
    }

    // Player bullets
    for (let i = engine.bullets.length - 1; i >= 0; i--) {
      const b = engine.bullets[i];
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.z < SPACE_SPAWN_Z - 2 || Math.abs(b.x) > SPACE_ARENA_HALF_W + 2) {
        engine.bullets.splice(i, 1);
      }
    }

    // Enemy bullets
    for (let i = engine.enemyBullets.length - 1; i >= 0; i--) {
      const eb = engine.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.z += eb.vz * dt;

      const distSq = (eb.x - p.x) ** 2 + (eb.z - p.z) ** 2;
      if (distSq < 0.72 * 0.72) {
        if (eb.kind === 'ice') {
          p.frozenTimer = 180;
        }
        engine.enemyBullets.splice(i, 1);
        damagePlayer(eb.kind === 'ice' ? 'ice' : 'fire');
        continue;
      }

      if (eb.z > SPACE_DESPAWN_Z + 1 || eb.z < SPACE_SPAWN_Z - 3 || Math.abs(eb.x) > SPACE_ARENA_HALF_W + 3) {
        engine.enemyBullets.splice(i, 1);
      }
    }

    // Enemies update & bullet collisions
    for (let i = engine.enemies.length - 1; i >= 0; i--) {
      const e = engine.enemies[i];
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.moveType === 'straight') {
        e.z += e.speed * dt;
      } else if (e.moveType === 'zigzag') {
        e.z += e.speed * 0.94 * dt;
        e.x = Math.max(
          -SPACE_ARENA_HALF_W,
          Math.min(SPACE_ARENA_HALF_W, e.baseX + Math.sin(e.age * 0.065 + e.phase) * 2.1)
        );
      } else if (e.moveType === 'orbit') {
        if (e.z < -4.2) {
          e.z += e.speed * 1.05 * dt;
        } else {
          e.z += e.speed * 0.35 * dt;
        }
        e.x = Math.max(
          -SPACE_ARENA_HALF_W,
          Math.min(SPACE_ARENA_HALF_W, e.baseX + Math.cos(e.age * 0.055 + e.phase) * 2.5)
        );
      } else {
        // flanker
        e.z += e.speed * 0.96 * dt;
        const steer = Math.sign(p.x - e.x);
        e.x += steer * 0.025 * dt;
      }

      // Enemy firing
      if (e.shoots) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && e.z > SPACE_SPAWN_Z + 1 && e.z < p.z - 2) {
          const kind =
            e.shoots === 'mixed' ? (Math.random() < 0.5 ? 'fire' : 'ice') : e.shoots;
          const dxTarget = p.x - e.x;
          const dzTarget = p.z - e.z;
          const len = Math.hypot(dxTarget, dzTarget) || 1;
          const spd = kind === 'ice' ? 0.145 : 0.165;
          engine.enemyBullets.push({
            id: engine.nextId++,
            x: e.x,
            y: 0.48,
            z: e.z + 0.5,
            vx: (dxTarget / len) * spd * 0.55,
            vz: (dzTarget / len) * spd,
            kind,
          });
          e.shootTimer = Math.max(55, 130 - cfg.tier * 10) + Math.random() * 45;
        }
      }

      // Check bullets vs enemy
      let destroyed = false;
      for (let bi = engine.bullets.length - 1; bi >= 0; bi--) {
        const b = engine.bullets[bi];
        const hitDist = e.radius + b.radius + 0.22;
        if ((b.x - e.x) ** 2 + (b.z - e.z) ** 2 <= hitDist * hitDist) {
          e.hp -= b.damage;
          e.hitFlash = 8;
          engine.bullets.splice(bi, 1);

          if (e.hp <= 0) {
            engine.score += e.pts;
            engine.xp += e.xp;
            engine.events.push({
              type: 'enemyKilled',
              enemyType: e.type,
              pts: e.pts,
              x: e.x,
              y: e.y,
              z: e.z,
              color: e.color,
            });
            spawnPowerup(e.x, e.z);
            checkMilestones();
            engine.enemies.splice(i, 1);
            destroyed = true;
            break;
          } else {
            engine.events.push({
              type: 'enemyDamaged',
              x: e.x,
              y: e.y,
              z: e.z,
              color: e.color,
            });
          }
        }
      }
      if (destroyed) continue;

      // Player ship collision
      const pDist = e.radius + 0.62;
      if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 <= pDist * pDist) {
        engine.enemies.splice(i, 1);
        damagePlayer('collision');
        continue;
      }

      // Escaped past bottom
      if (e.z > SPACE_DESPAWN_Z) {
        engine.enemies.splice(i, 1);
        engine.events.push({ type: 'enemyEscaped' });
      }
    }

    // Powerups update & pickup
    for (let i = engine.powerups.length - 1; i >= 0; i--) {
      const pu = engine.powerups[i];
      pu.z += 0.065 * dt;
      pu.rot += 0.05 * dt;

      if ((pu.x - p.x) ** 2 + (pu.z - p.z) ** 2 <= 1.05 * 1.05) {
        if (pu.type === 'TRIPLE') {
          p.tripleTimer = 420;
          engine.events.push({ type: 'powerup', powerupType: 'TRIPLE', text: '🔱 TRIPLE SHOT!', x: pu.x, y: pu.y, z: pu.z });
        } else if (pu.type === 'BIG') {
          p.bigTimer = 360;
          engine.events.push({ type: 'powerup', powerupType: 'BIG', text: '💥 MEGA PLASMA!', x: pu.x, y: pu.y, z: pu.z });
        } else if (pu.type === 'BOMB') {
          triggerBomb('powerup');
        } else if (pu.type === 'LIFE') {
          engine.lives = Math.min(engine.maxLives, engine.lives + 1);
          engine.events.push({ type: 'powerup', powerupType: 'LIFE', text: '❤️ +1 LIFE!', x: pu.x, y: pu.y, z: pu.z });
        }
        engine.powerups.splice(i, 1);
        continue;
      }

      if (pu.z > SPACE_DESPAWN_Z) {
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
    fireBullet,
    triggerBomb,
    setPlayerSliderPct,
  };
}
