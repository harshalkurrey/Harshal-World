export const SUBWAY_LANES = [-2.4, 0, 2.4];
export const SUBWAY_SPAWN_Z = -96;
export const SUBWAY_DESPAWN_Z = 14;
export const SUBWAY_TRAIN_ROOF_Y = 2.15;

const GRAVITY = 0.0138;

const TRAIN_PALETTES = [
  { color: '#0284c7', accent: '#38bdf8', roof: '#e2e8f0' },
  { color: '#dc2626', accent: '#fbbf24', roof: '#f8fafc' },
  { color: '#7c3aed', accent: '#f472b6', roof: '#e2e8f0' },
  { color: '#d97706', accent: '#fde047', roof: '#f1f5f9' },
];

export const POWERUP_TYPES = {
  jetpack: { id: 'jetpack', label: 'JETPACK', icon: '🚀', color: '#db2777', duration: 360 },
  sneakers: { id: 'sneakers', label: 'SUPER SNEAKERS', icon: '👟', color: '#16a34a', duration: 480 },
  magnet: { id: 'magnet', label: 'COIN MAGNET', icon: '🧲', color: '#0284c7', duration: 520 },
  mult: { id: 'mult', label: '2X MULTIPLIER', icon: '⚡', color: '#f59e0b', duration: 540 },
  board: { id: 'board', label: 'HOVERBOARD', icon: '🛹', color: '#7c3aed', duration: 720 },
};

export function createSubwayEngine(difficultyProfile = 'beginner') {
  const startSpeed =
    difficultyProfile === 'pro' ? 0.48 : difficultyProfile === 'intermediate' ? 0.43 : 0.39;

  const engine = {
    difficultyProfile,
    baseSpeed: startSpeed,
    speed: startSpeed,
    distance: 0,
    score: 0,
    coinsCollected: 0,
    baseMultiplier: 1,
    multiplier: 1,
    trackScroll: 0,
    dead: false,
    bustReason: '',
    player: {
      lane: 1,
      prevLane: 1,
      x: 0,
      y: 0,
      vy: 0,
      tilt: 0,
      rollTimer: 0,
      runPhase: 0,
      onTrainRoof: false,
      invulnTimer: 0,
      stumbleTimer: 0,
      stumbles: 0,
      jetpackTimer: 0,
      sneakerTimer: 0,
      magnetTimer: 0,
      multTimer: 0,
      boardTimer: 0,
    },
    chaser: {
      z: 3.8,
      stridePhase: 0,
    },
    trains: [],
    barriers: [],
    coins: [],
    pickups: [],
    spawnWaveTimer: 18,
    spawnPickupTimer: 165,
    nextId: 1,
    events: [],
  };

  function swipeLeft() {
    if (engine.dead) return false;
    const p = engine.player;
    if (p.lane <= 0) return false;
    p.prevLane = p.lane;
    p.lane -= 1;
    engine.events.push({ type: 'swipe', dir: 'left' });
    return true;
  }

  function swipeRight() {
    if (engine.dead) return false;
    const p = engine.player;
    if (p.lane >= 2) return false;
    p.prevLane = p.lane;
    p.lane += 1;
    engine.events.push({ type: 'swipe', dir: 'right' });
    return true;
  }

  function getFloorHeightAtPlayer() {
    const p = engine.player;
    let floorY = 0;
    for (const tr of engine.trains) {
      const laneX = SUBWAY_LANES[tr.lane];
      if (Math.abs(p.x - laneX) > 1.05) continue;
      const frontZ = tr.z + tr.length * 0.5;
      const backZ = tr.z - tr.length * 0.5;

      // Train Roof
      if (backZ <= 0.35 && frontZ >= -0.35 && p.y >= SUBWAY_TRAIN_ROOF_Y - 0.45) {
        floorY = Math.max(floorY, SUBWAY_TRAIN_ROOF_Y);
      }
      // Sloped boarding ramp in front of train (from frontZ+3.5 -> frontZ)
      if (tr.hasRamp && frontZ < 0 && frontZ + 3.5 >= 0) {
        const tRamp = Math.max(0, Math.min(1, (frontZ + 3.5) / 3.5));
        const rampH = tRamp * SUBWAY_TRAIN_ROOF_Y;
        if (p.y >= rampH - 0.6) {
          floorY = Math.max(floorY, rampH);
        }
      }
    }
    return floorY;
  }

  function jump() {
    if (engine.dead) return false;
    const p = engine.player;
    if (p.jetpackTimer > 0) return false;
    const floorY = getFloorHeightAtPlayer();
    if (p.y <= floorY + 0.14) {
      p.rollTimer = 0;
      p.vy = p.sneakerTimer > 0 ? 0.335 : 0.255;
      engine.events.push({ type: 'jump', high: p.sneakerTimer > 0 });
      return true;
    }
    return false;
  }

  function rollDown() {
    if (engine.dead) return false;
    const p = engine.player;
    if (p.jetpackTimer > 0) return false;
    const floorY = getFloorHeightAtPlayer();
    if (p.y > floorY + 0.12) {
      // Mid-air fast slam down!
      p.vy = Math.min(p.vy, -0.44);
    }
    p.rollTimer = 38;
    engine.events.push({ type: 'roll' });
    return true;
  }

  function spawnCoinLine(lane, startZ, count = 5, baseY = 0.55, arcHigh = false) {
    for (let i = 0; i < count; i++) {
      const mid = (count - 1) / 2;
      const arcOffset = arcHigh ? (1 - Math.pow((i - mid) / Math.max(1, mid), 2)) * 1.4 : 0;
      engine.coins.push({
        id: engine.nextId++,
        lane,
        x: SUBWAY_LANES[lane],
        y: baseY + arcOffset,
        z: startZ - i * 1.75,
        rot: i * 0.45,
        collected: false,
      });
    }
  }

  function spawnWave() {
    if (engine.trains.length >= 10) return;

    // Pick 1 guaranteed passable/low/ramp lane so every wave stays fair & thrilling
    const lanes = [0, 1, 2];
    const safeLane = Math.floor(Math.random() * 3);
    const zBase = SUBWAY_SPAWN_Z;

    for (const lane of lanes) {
      if (lane === safeLane) {
        const safeRoll = Math.random();
        if (safeRoll < 0.38) {
          // Open coin track!
          spawnCoinLine(lane, zBase + 1, 5, 0.55, false);
        } else if (safeRoll < 0.7) {
          // Low Hurdle Barrier -> Jump + coin arc!
          engine.barriers.push({
            id: engine.nextId++,
            lane,
            kind: 'low',
            z: zBase,
          });
          spawnCoinLine(lane, zBase + 2.6, 5, 0.55, true);
        } else {
          // High Overhead Signal -> Roll/Slide underneath!
          engine.barriers.push({
            id: engine.nextId++,
            lane,
            kind: 'high',
            z: zBase,
          });
          spawnCoinLine(lane, zBase + 1.5, 4, 0.45, false);
        }
        continue;
      }

      const roll = Math.random();
      if (roll < 0.62) {
        const pal = TRAIN_PALETTES[Math.floor(Math.random() * TRAIN_PALETTES.length)];
        const hasRamp = Math.random() < 0.45;
        const moving = !hasRamp && engine.distance > 90 && Math.random() < 0.42;
        const len = 12 + Math.floor(Math.random() * 2) * 4;
        engine.trains.push({
          id: engine.nextId++,
          lane,
          z: zBase - len * 0.35,
          length: len,
          movingSpeed: moving ? 0.2 : 0,
          hasRamp,
          color: pal.color,
          accent: pal.accent,
          roof: pal.roof,
        });
        if (hasRamp) {
          spawnCoinLine(lane, zBase - 1.5, 5, SUBWAY_TRAIN_ROOF_Y + 0.55, false);
        }
      } else if (roll < 0.85) {
        engine.barriers.push({
          id: engine.nextId++,
          lane,
          kind: Math.random() < 0.5 ? 'low' : 'high',
          z: zBase,
        });
      }
    }
  }

  function spawnPowerup() {
    if (engine.pickups.length >= 2) return;
    const keys = Object.keys(POWERUP_TYPES);
    const key = keys[Math.floor(Math.random() * keys.length)];
    const lane = Math.floor(Math.random() * 3);
    engine.pickups.push({
      id: engine.nextId++,
      type: key,
      lane,
      x: SUBWAY_LANES[lane],
      y: 0.9,
      z: SUBWAY_SPAWN_Z - 6,
      rot: 0,
    });
  }

  function absorbWithBoardOrBust(reason, x, y, z) {
    const p = engine.player;
    if (p.boardTimer > 0) {
      p.boardTimer = 0;
      p.invulnTimer = 65;
      p.stumbleTimer = 0;
      // Clear nearby hazards cleanly like Subway Surfers hoverboard shockwave!
      engine.barriers = engine.barriers.filter((b) => Math.abs(b.z) > 10);
      engine.trains = engine.trains.filter((t) => t.z + t.length * 0.5 < -10 || t.z - t.length * 0.5 > 6);
      engine.events.push({ type: 'boardSave', x, y, z, text: '🛹 HOVERBOARD SAVED!' });
      return false;
    }
    engine.dead = true;
    engine.bustReason = reason;
    engine.events.push({ type: 'gameover', score: Math.floor(engine.score), reason });
    return true;
  }

  function triggerStumble(x, y, z) {
    const p = engine.player;
    if (p.invulnTimer > 0 || p.jetpackTimer > 0) return;
    if (p.stumbleTimer > 0) {
      absorbWithBoardOrBust('CAUGHT BY INSPECTOR!', x, y, z);
      return;
    }
    p.stumbleTimer = 260;
    p.invulnTimer = 32;
    p.stumbles += 1;
    engine.chaser.z = 1.65;
    engine.events.push({ type: 'stumble', text: '⚠️ INSPECTOR RIGHT BEHIND YOU!' });
  }

  function step(deltaMs, input = {}) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    const p = engine.player;

    // Edge inputs (also callable directly via swipeLeft / swipeRight / jump / rollDown)
    if (input.leftOnce) swipeLeft();
    if (input.rightOnce) swipeRight();
    if (input.upOnce) jump();
    if (input.downOnce) rollDown();

    // Progressive Subway Surfers Speed Scaling
    engine.speed = Math.min(0.74, engine.baseSpeed + engine.distance * 0.00022);
    const activeSpeed = p.jetpackTimer > 0 ? engine.speed * 1.48 : engine.speed;

    // Timers
    if (p.rollTimer > 0) p.rollTimer = Math.max(0, p.rollTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.stumbleTimer > 0) p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
    if (p.jetpackTimer > 0) p.jetpackTimer = Math.max(0, p.jetpackTimer - dt);
    if (p.sneakerTimer > 0) p.sneakerTimer = Math.max(0, p.sneakerTimer - dt);
    if (p.magnetTimer > 0) p.magnetTimer = Math.max(0, p.magnetTimer - dt);
    if (p.multTimer > 0) p.multTimer = Math.max(0, p.multTimer - dt);
    if (p.boardTimer > 0) p.boardTimer = Math.max(0, p.boardTimer - dt);

    engine.multiplier = engine.baseMultiplier * (p.multTimer > 0 ? 2 : 1);

    // Chaser guard + dog position (hovers close whenever stumbled!)
    const targetChaserZ = p.stumbleTimer > 0 ? 1.75 : engine.distance < 35 ? 2.4 : 4.6;
    engine.chaser.z += (targetChaserZ - engine.chaser.z) * Math.min(1, 0.08 * dt);
    engine.chaser.stridePhase += 0.34 * dt;

    // Smooth Lane Horizontal Glide & Lean Tilt
    const targetX = SUBWAY_LANES[p.lane];
    const dxLane = targetX - p.x;
    p.x += dxLane * Math.min(1, 0.34 * dt);
    p.tilt = Math.max(-0.42, Math.min(0.42, -dxLane * 0.25));
    p.runPhase += activeSpeed * 0.72 * dt;

    // Move Trains, Ramp Surfaces & Barriers
    for (let i = engine.trains.length - 1; i >= 0; i--) {
      const tr = engine.trains[i];
      tr.z += (activeSpeed + tr.movingSpeed) * dt;
      if (tr.z - tr.length * 0.5 > SUBWAY_DESPAWN_Z) {
        engine.trains.splice(i, 1);
      }
    }

    for (let i = engine.barriers.length - 1; i >= 0; i--) {
      const br = engine.barriers[i];
      br.z += activeSpeed * dt;
      if (br.z > SUBWAY_DESPAWN_Z) {
        engine.barriers.splice(i, 1);
      }
    }

    // Vertical Physics (Jetpack flight vs Train-roof floor vs Ground)
    const floorY = getFloorHeightAtPlayer();
    p.onTrainRoof = floorY >= SUBWAY_TRAIN_ROOF_Y - 0.1;

    if (p.jetpackTimer > 0) {
      p.y += (5.4 - p.y) * Math.min(1, 0.14 * dt);
      p.vy = 0;
    } else {
      const impactVy = p.vy;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= floorY) {
        if (impactVy < -0.15) {
          engine.events.push({ type: 'land', x: p.x, y: floorY, z: 0 });
        }
        p.y = floorY;
        p.vy = 0;
      }
    }

    // Distance & Score
    engine.trackScroll += activeSpeed * dt;
    const prevIntDist = Math.floor(engine.distance);
    engine.distance += activeSpeed * 1.45 * dt;
    if (Math.floor(engine.distance) > prevIntDist) {
      engine.score += 1 * engine.multiplier;
    }

    // Spawns
    engine.spawnWaveTimer -= activeSpeed * dt;
    if (engine.spawnWaveTimer <= 0) {
      spawnWave();
      engine.spawnWaveTimer = Math.max(17, 25 - engine.distance * 0.008);
    }

    engine.spawnPickupTimer -= dt;
    if (engine.spawnPickupTimer <= 0) {
      spawnPowerup();
      engine.spawnPickupTimer = 210 + Math.random() * 140;
    }

    // Pickups Collection
    for (let i = engine.pickups.length - 1; i >= 0; i--) {
      const pk = engine.pickups[i];
      pk.z += activeSpeed * dt;
      pk.rot += 0.08 * dt;

      if (Math.abs(pk.x - p.x) < 1.15 && Math.abs(pk.z) < 1.05 && Math.abs(pk.y - (p.y + 0.8)) < 1.5) {
        const spec = POWERUP_TYPES[pk.type];
        if (pk.type === 'jetpack') {
          p.jetpackTimer = spec.duration;
          // Spawn sky coin trail!
          for (let c = 0; c < 12; c++) {
            const cLane = Math.floor(c / 4) % 3;
            engine.coins.push({
              id: engine.nextId++,
              lane: cLane,
              x: SUBWAY_LANES[cLane],
              y: 5.4,
              z: -16 - c * 2.2,
              rot: c * 0.4,
              collected: false,
            });
          }
        } else if (pk.type === 'sneakers') p.sneakerTimer = spec.duration;
        else if (pk.type === 'magnet') p.magnetTimer = spec.duration;
        else if (pk.type === 'mult') p.multTimer = spec.duration;
        else if (pk.type === 'board') p.boardTimer = spec.duration;

        engine.events.push({ type: 'powerup', powerType: pk.type, text: `${spec.icon} ${spec.label}!` });
        engine.pickups.splice(i, 1);
        continue;
      }

      if (pk.z > SUBWAY_DESPAWN_Z) engine.pickups.splice(i, 1);
    }

    // Coins Move & Magnet Pull
    for (let i = engine.coins.length - 1; i >= 0; i--) {
      const cn = engine.coins[i];
      cn.z += activeSpeed * dt;
      cn.rot += 0.1 * dt;

      if (p.magnetTimer > 0) {
        const dist = Math.hypot(p.x - cn.x, p.y + 0.8 - cn.y, -cn.z);
        if (dist < 10.5) {
          cn.x += (p.x - cn.x) * Math.min(1, 0.25 * dt);
          cn.y += (p.y + 0.75 - cn.y) * Math.min(1, 0.25 * dt);
          cn.z += (0 - cn.z) * Math.min(1, 0.25 * dt);
        }
      }

      if (Math.hypot(cn.x - p.x, cn.y - (p.y + 0.7), cn.z) < 1.25) {
        engine.coinsCollected += 1;
        engine.score += 5 * engine.multiplier;
        engine.events.push({ type: 'coin', x: cn.x, y: cn.y, z: cn.z });
        engine.coins.splice(i, 1);
        continue;
      }

      if (cn.z > SUBWAY_DESPAWN_Z) engine.coins.splice(i, 1);
    }

    // Collisions (Skipped safely when flying on Jetpack!)
    if (p.jetpackTimer <= 0 && p.invulnTimer <= 0) {
      const playerTop = p.y + (p.rollTimer > 0 ? 0.65 : 1.55);

      // 1. Barrier Collisions
      for (let i = engine.barriers.length - 1; i >= 0; i--) {
        const br = engine.barriers[i];
        if (Math.abs(br.z) > 0.65) continue;
        const bx = SUBWAY_LANES[br.lane];
        if (Math.abs(p.x - bx) > 0.85) continue;

        if (br.kind === 'low') {
          if (p.y < 0.72) {
            if (absorbWithBoardOrBust('TRIPPED ON BARRIER!', bx, 0.5, 0)) break;
          }
        } else if (br.kind === 'high') {
          if (playerTop > 0.92 && p.y < 2.2) {
            if (absorbWithBoardOrBust('HIT OVERHEAD SIGNAL!', bx, 1.3, 0)) break;
          }
        }
      }

      // 2. Train Body & Front Impact Collisions
      if (!engine.dead) {
        for (const tr of engine.trains) {
          const tx = SUBWAY_LANES[tr.lane];
          if (Math.abs(p.x - tx) > 0.95) continue;
          const frontZ = tr.z + tr.length * 0.5;
          const backZ = tr.z - tr.length * 0.5;

          // If standing or walking on ramp or roof, no collision!
          if (p.y >= SUBWAY_TRAIN_ROOF_Y - 0.4) continue;
          if (tr.hasRamp && frontZ < 0 && frontZ + 3.5 >= 0) continue;

          // Direct Head-on Impact on Train Front Face
          if (frontZ > -0.65 && frontZ < 0.85) {
            absorbWithBoardOrBust('CRASHED INTO METRO TRAIN!', tx, 1.0, 0);
            break;
          }

          // Side-scrape against Train Wall -> Stumble!
          if (frontZ >= 0.85 && backZ <= -0.3) {
            p.lane = p.prevLane;
            triggerStumble(tx, 0.8, 0);
            break;
          }
        }
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  return {
    engine,
    step,
    swipeLeft,
    swipeRight,
    jump,
    rollDown,
  };
}
