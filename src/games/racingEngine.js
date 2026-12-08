export const RACING_ROAD_HALF_W = 5.8;
export const RACING_SPAWN_Z = -95;
export const RACING_DESPAWN_Z = 14;
export const RACING_LAP_DISTANCE = 800;

const GRAVITY = 0.016;
const LANE_CENTERS = [-4.0, -1.35, 1.35, 4.0];

export const ENGINE_TIERS = [
  { tier: 1, name: 'Stock EV', maxSpeed: 0.78, accel: 0.012, color: '#0f172a' },
  { tier: 2, name: 'Twin Turbo', maxSpeed: 0.94, accel: 0.016, color: '#0284c7' },
  { tier: 3, name: 'V10 Carbon', maxSpeed: 1.12, accel: 0.02, color: '#7c3aed' },
  { tier: 4, name: 'Apex Hyper', maxSpeed: 1.32, accel: 0.025, color: '#db2777' },
];

const RIVAL_CLASSES = {
  cruiser: { label: 'Sport Sedan', color: '#334155', width: 1.35, length: 2.9, speed: 0.34, hp: 1 },
  blocker: { label: 'Heavy SUV', color: '#991b1b', width: 1.65, length: 3.3, speed: 0.28, hp: 2 },
  sprinter: { label: 'GT Coupe', color: '#6d28d9', width: 1.35, length: 2.8, speed: 0.48, hp: 1 },
  boss: { label: 'Apex Boss GT', color: '#090d16', width: 1.75, length: 3.6, speed: 0.56, hp: 3 },
};

function computeGearAndRpm(speed, maxSpeed) {
  const ratio = Math.max(0, Math.min(1.45, speed / Math.max(0.4, maxSpeed)));
  const breakpoints = [0, 0.22, 0.42, 0.62, 0.82, 1.02, 1.48];
  let gear = 1;
  for (let i = 1; i < breakpoints.length; i++) {
    if (ratio >= breakpoints[i - 1]) gear = i;
  }
  const low = breakpoints[gear - 1];
  const high = breakpoints[gear] || 1.48;
  const band = Math.max(0.01, (ratio - low) / (high - low));
  const rpm = Math.round(2200 + band * 6400);
  return { gear, rpm: Math.min(8900, Math.max(1600, rpm)) };
}

export function createRacingEngine(difficultyProfile = 'beginner') {
  const baseFactor = difficultyProfile === 'pro' ? 1.14 : difficultyProfile === 'intermediate' ? 1.06 : 1.0;

  const engine = {
    difficultyProfile,
    baseFactor,
    unlimitedMode: false,
    score: 0,
    distance: 0,
    lap: 1,
    sector: 1,
    lapTimeFrames: 0,
    bestLapSec: null,
    lapClean: true,
    cleanStreak: 0,
    overtakes: 0,
    nearMisses: 0,
    slipstreamOvertakes: 0,
    driftScoreFrames: 0,
    nextBossDist: 500,
    roadScroll: 0,
    curvePhase: 0,
    dead: false,
    car: {
      x: 0,
      y: 0,
      vy: 0,
      z: 2.0,
      vx: 0,
      yaw: 0,
      roll: 0,
      pitch: 0,
      steerAngle: 0,
      speed: 0.42,
      gear: 2,
      rpm: 3800,
      braking: false,
      drifting: false,
      driftHoldFrames: 0,
      boosting: false,
      drafting: false,
      draftCharge: 0,
      draftTargetId: null,
      nitro: 70,
      hp: 100,
      maxHp: 100,
      hull: 5,
      maxHull: 5,
      lastHitDmg: 0,
      onFire: false,
      fireTimer: 0,
      fireBurnAccum: 0,
      shiftKickTimer: 0,
      suspensionOffset: 0,
      shieldTimer: 0,
      invulnTimer: 0,
      engineTierIdx: 0,
      wheelSpin: 0,
    },
    rivals: [],
    wrecks: [],
    pickups: [],
    ramps: [],
    spawnRivalTimer: 26,
    spawnPickupTimer: 45,
    spawnRampTimer: 95,
    nextId: 1,
    events: [],
  };

  function getEngineSpec() {
    return ENGINE_TIERS[engine.car.engineTierIdx] || ENGINE_TIERS[0];
  }

  function syncHullFromHp(car) {
    car.hull = car.hp <= 0 ? 0 : Math.max(1, Math.ceil((car.hp / car.maxHp) * car.maxHull));
  }

  function applyHpDamage(amount) {
    if (engine.unlimitedMode) return false;
    const c = engine.car;
    c.hp = Math.max(0, c.hp - amount);
    c.lastHitDmg = amount;
    syncHullFromHp(c);
    if (c.hp <= 0) {
      engine.dead = true;
      engine.events.push({ type: 'gameover', score: engine.score });
      return true;
    }
    return false;
  }

  function toggleUnlimitedMode() {
    engine.unlimitedMode = !engine.unlimitedMode;
    engine.events.push({
      type: 'info',
      text: engine.unlimitedMode ? '♾️ Free Practice Mode ON' : '🏁 Grand Prix HP Mode ON',
    });
    return engine.unlimitedMode;
  }

  function pickClearSpawnLane() {
    const shuffled = [...LANE_CENTERS].sort(() => Math.random() - 0.5);
    for (const laneX of shuffled) {
      const blocked = engine.rivals.some(
        (r) => Math.abs(r.x - laneX) < 1.8 && r.z < RACING_SPAWN_Z + 16
      );
      if (!blocked) return laneX;
    }
    return null;
  }

  function spawnRival(forceBoss = false) {
    if (!forceBoss && engine.rivals.length >= 14) return;
    const x = pickClearSpawnLane() ?? LANE_CENTERS[Math.floor(Math.random() * LANE_CENTERS.length)];
    // Respect spacing if even fallback lane is tight
    const tooClose = !forceBoss && engine.rivals.some(
      (r) => Math.abs(r.x - x) < 1.6 && r.z < RACING_SPAWN_Z + 10
    );
    if (tooClose) return;

    let clsKey = 'cruiser';
    if (forceBoss) clsKey = 'boss';
    else if (engine.distance > 250 && Math.random() < 0.36) clsKey = 'sprinter';
    else if (engine.distance > 120 && Math.random() < 0.34) clsKey = 'blocker';

    const spec = RIVAL_CLASSES[clsKey];
    const speedVar = (Math.random() - 0.5) * 0.04;
    const initSpeed = spec.speed * baseFactor + Math.min(0.24, engine.distance * 0.00018) + speedVar;
    engine.rivals.push({
      id: engine.nextId++,
      kind: clsKey,
      color: spec.color,
      width: spec.width,
      length: spec.length,
      x,
      targetX: x,
      z: RACING_SPAWN_Z,
      speed: initSpeed,
      baseSpeed: initSpeed,
      nearMissed: false,
      draftPassed: false,
      braking: false,
      indicator: 0, // -1 left blink, 1 right blink
      indicatorTimer: 0,
      laneCooldown: 85 + Math.random() * 85,
    });

    if (forceBoss) {
      engine.events.push({ type: 'boss', text: '👑 APEX RIVAL ENTERED TRACK!' });
    }
  }

  function spawnPickup() {
    if (engine.pickups.length >= 8) return;
    const x = LANE_CENTERS[Math.floor(Math.random() * LANE_CENTERS.length)];
    const roll = Math.random();
    let type = 'nitro';
    if (roll < 0.30) type = 'nitro';
    else if (roll < 0.54) type = 'coin';
    else if (roll < 0.72) type = 'shield';
    else if (roll < 0.88) type = 'turbo';
    else type = 'repair';

    engine.pickups.push({
      id: engine.nextId++,
      type,
      x,
      z: RACING_SPAWN_Z - 6,
      rot: 0,
    });
  }

  function spawnRamp() {
    if (engine.ramps.length >= 3) return;
    const laneXs = [-3.2, 0, 3.2];
    const x = laneXs[Math.floor(Math.random() * laneXs.length)];
    engine.ramps.push({
      id: engine.nextId++,
      x,
      z: RACING_SPAWN_Z - 4,
      width: 2.3,
      length: 4.4,
      jumped: false,
    });
  }

  function spawnWreck(rival, cause, pushDir) {
    if (engine.wrecks.length >= 6) engine.wrecks.shift();
    const dir = pushDir || (Math.random() < 0.5 ? -1 : 1);
    const isKill = cause === 'kill';
    const isRear = cause === 'rearAccident';
    engine.wrecks.push({
      id: rival.id,
      kind: rival.kind,
      color: rival.color,
      width: rival.width,
      length: rival.length,
      x: rival.x,
      y: isKill ? 0.14 : 0.06,
      vy: isKill ? 0.16 : isRear ? 0.11 : 0.05,
      z: rival.z,
      vx: dir * (isKill ? 0.17 : isRear ? 0.13 : 0.085),
      speed: Math.max(0.06, (rival.speed || 0.3) * (isKill ? 0.42 : 0.62)),
      yaw: 0,
      roll: 0,
      pitch: isRear ? -0.1 : 0,
      spinVel: dir * (isKill ? 0.14 : isRear ? 0.095 : 0.045),
      rollVel: dir * (isKill ? 0.065 : isRear ? 0.04 : 0.025),
      fireTimer: isRear || isKill ? 160 : 105,
      emitAccum: 0,
      cause,
    });
  }

  function step(deltaMs, input = {}) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    const c = engine.car;
    const spec = getEngineSpec();

    if (c.shieldTimer > 0) c.shieldTimer = Math.max(0, c.shieldTimer - dt);
    if (c.invulnTimer > 0) c.invulnTimer = Math.max(0, c.invulnTimer - dt);
    if (c.shiftKickTimer > 0) c.shiftKickTimer = Math.max(0, c.shiftKickTimer - dt);

    // Active engine fire burn + smoke particles when player suffers a backside accident
    if (c.fireTimer > 0) {
      c.fireTimer = Math.max(0, c.fireTimer - dt);
      c.onFire = c.fireTimer > 0;
      c.fireBurnAccum += dt;
      if (Math.floor(c.fireBurnAccum) % 3 === 0 && c.fireBurnAccum >= 1) {
        engine.events.push({ type: 'playerFireTick', x: c.x, y: c.y, z: c.z });
      }
      if (!engine.unlimitedMode && c.shieldTimer <= 0 && c.fireBurnAccum >= 28) {
        c.fireBurnAccum -= 28;
        if (applyHpDamage(2)) {
          engine.events.push({
            type: 'crash',
            accidentType: 'fire',
            dmg: 2,
            hp: 0,
            x: c.x,
            z: c.z,
            text: '🔥 ENGINE BURNED OUT! (0/100 HP)',
          });
          const events = engine.events;
          engine.events = [];
          return events;
        }
      }
    } else {
      c.onFire = false;
      c.fireBurnAccum = 0;
    }

    engine.lapTimeFrames += dt;

    // 1. Slipstream / Aero Drafting Check against rivals ahead
    let draftCandidate = null;
    for (const r of engine.rivals) {
      const gapZ = c.z - r.z; // positive when rival is ahead (-Z)
      if (gapZ > 3.2 && gapZ < 13.5 && Math.abs(r.x - c.x) < 1.3 && c.y < 0.6) {
        if (!draftCandidate || gapZ < c.z - draftCandidate.z) {
          draftCandidate = r;
        }
      }
    }
    if (draftCandidate) {
      c.drafting = true;
      c.draftTargetId = draftCandidate.id;
      c.draftCharge = Math.min(100, c.draftCharge + 1.45 * dt);
      c.nitro = Math.min(100, c.nitro + 0.14 * dt);
    } else {
      c.drafting = false;
      c.draftCharge = Math.max(0, c.draftCharge - 0.9 * dt);
    }

    // 2. Engine, Gearbox & Realistic Throttle / Nitro Launch / Aero Drag / Braking
    const wasBoosting = c.boosting;
    const prevGear = c.gear;
    const wantBoost = Boolean(input.boost) && c.nitro > 2;
    c.boosting = wantBoost;
    c.braking = Boolean(input.down);

    if (wantBoost) {
      c.nitro = Math.max(0, c.nitro - 0.52 * dt);
      if (!wasBoosting) {
        c.speed = Math.min(spec.maxSpeed * 1.42, c.speed + 0.055);
        engine.events.push({ type: 'nitroIgnite', x: c.x, z: c.z });
      } else if (Math.random() < 0.22) {
        engine.events.push({ type: 'boostTick', x: c.x, z: c.z });
      }
    } else {
      c.nitro = Math.min(100, c.nitro + 0.07 * dt);
    }

    const draftMult = c.drafting ? 1.12 : 1.0;
    const fireCap = c.onFire && !wantBoost ? 0.9 : 1.0;
    const topSpd = spec.maxSpeed * (wantBoost ? 1.42 : 1.0) * draftMult * fireCap;
    const prevSpeed = c.speed;

    if (input.up || wantBoost) {
      // High-gear torque curve: accelerates crisper off the line than near top speed
      const headroom = Math.max(0.28, 1 - c.speed / Math.max(0.5, topSpd * 1.1));
      c.speed = Math.min(topSpd, c.speed + spec.accel * (wantBoost ? 2.25 : 1.05 * headroom) * dt);
    } else if (input.down) {
      c.speed = Math.max(0.14, c.speed - 0.028 * dt);
    } else {
      // Aerodynamic + rolling coast deceleration toward mild idle roll
      const cruise = spec.maxSpeed * 0.52;
      c.speed += (cruise - c.speed) * Math.min(1, 0.018 * dt);
    }

    const { gear, rpm } = computeGearAndRpm(c.speed, spec.maxSpeed);
    c.gear = gear;
    c.rpm = rpm;
    if (gear > prevGear && (input.up || wantBoost)) {
      c.shiftKickTimer = 7;
      engine.events.push({ type: 'gearShift', gear, x: c.x, z: c.z });
    }

    // Longitudinal weight transfer pitch (nose dive on brake, deep rear squat on nitro & upshift kick)
    const accelDelta = (c.speed - prevSpeed) / Math.max(0.1, dt);
    const shiftPulse = c.shiftKickTimer > 0 ? -0.028 * (c.shiftKickTimer / 7) : 0;
    const targetPitch = c.vy !== 0
      ? -c.vy * 0.65
      : c.braking
        ? 0.074
        : wantBoost
          ? -0.078 + shiftPulse
          : Math.max(-0.045, Math.min(0.045, -accelDelta * 2.0)) + shiftPulse;
    c.pitch += (targetPitch - c.pitch) * Math.min(1, 0.24 * dt);
    c.suspensionOffset =
      Math.sin(engine.roadScroll * (wantBoost ? 5.2 : 3.4)) * (wantBoost ? 0.018 : 0.007) * c.speed;

    // 3. Speed-Responsive Steering, Drifting & Wall Guardrail Physics
    let steerDir = 0;
    if (input.left) steerDir -= 1;
    if (input.right) steerDir += 1;

    const wasDrifting = c.drifting;
    c.drifting = Boolean(input.drift) && Math.abs(steerDir) > 0 && c.y <= 0.05;
    if (c.drifting) {
      c.driftHoldFrames += dt;
      // Lateral tire scrub gently bleeds excessive speed while charging nitro
      c.speed = Math.max(0.28, c.speed - 0.0022 * dt);
      c.nitro = Math.min(100, c.nitro + 0.35 * dt);
      engine.driftScoreFrames += dt;
      while (engine.driftScoreFrames >= 12) {
        engine.driftScoreFrames -= 12;
        engine.score += 5;
        engine.events.push({ type: 'driftTick' });
      }
    } else {
      // Clean Drift Exit slingshot burst!
      if (wasDrifting && c.driftHoldFrames >= 24 && !c.braking) {
        c.speed = Math.min(topSpd * 1.1, c.speed + 0.07);
        engine.score += 15;
        engine.events.push({ type: 'info', text: '🔥 DRIFT EXIT +15!' });
      }
      c.driftHoldFrames = 0;
    }

    // Weighted, progressive steering sensitivity (smooth lane swaps without snapping edge-to-edge)
    const speedGrip = 0.82 + Math.min(0.28, c.speed * 0.24);
    const steerRate = (c.drifting ? 0.032 : 0.023) * speedGrip * dt;
    const latDamp = steerDir === 0 ? 0.30 : (c.drifting ? 0.15 : 0.21);
    c.vx += steerDir * steerRate - c.vx * latDamp * dt;
    c.x += c.vx * dt;

    // Guardrail contact physics (bounce + speed scrub + scrape damage on hard wall slams)
    const maxRoadX = RACING_ROAD_HALF_W - 0.8;
    if (c.x < -maxRoadX || c.x > maxRoadX) {
      const hitWallX = c.x < -maxRoadX ? -maxRoadX : maxRoadX;
      const impactVel = Math.abs(c.vx);
      c.x = hitWallX;
      c.vx = (hitWallX < 0 ? 1 : -1) * Math.max(0.03, impactVel * 0.38);
      if (impactVel > 0.045 && c.invulnTimer <= 0) {
        c.speed = Math.max(0.24, c.speed * 0.88);
        c.invulnTimer = 18;
        const scrapeDmg = engine.unlimitedMode ? 0 : 5;
        engine.events.push({
          type: 'scrape',
          dmg: scrapeDmg,
          x: hitWallX < 0 ? -RACING_ROAD_HALF_W + 0.1 : RACING_ROAD_HALF_W - 0.1,
          z: c.z,
          text: scrapeDmg > 0 ? `🧱 BARRIER SCRAPE (-${scrapeDmg} HP)` : undefined,
        });
        if (scrapeDmg > 0 && applyHpDamage(scrapeDmg)) {
          const events = engine.events;
          engine.events = [];
          return events;
        }
      }
    }

    const targetSteerAngle = -steerDir * 0.28;
    c.steerAngle += (targetSteerAngle - c.steerAngle) * Math.min(1, 0.24 * dt);
    const targetYaw = -steerDir * (c.drifting ? 0.34 : 0.11) - c.vx * 0.38;
    c.yaw += (targetYaw - c.yaw) * Math.min(1, 0.2 * dt);
    c.roll += (steerDir * (c.drifting ? 0.095 : 0.055) - c.roll) * Math.min(1, 0.22 * dt);
    c.wheelSpin += c.speed * 0.85 * dt;

    // 4. Vertical Jump Ramp Gravity
    const wasAir = c.y > 0.02;
    c.vy -= GRAVITY * dt;
    c.y = Math.max(0, c.y + c.vy * dt);
    if (c.y <= 0) {
      c.vy = 0;
      if (wasAir) engine.events.push({ type: 'land' });
    }

    // 5. Distance, Sectors, Lap Progression & Clean Streak
    engine.roadScroll += c.speed * dt;
    engine.curvePhase += c.speed * 0.015 * dt;
    const prevDist = Math.floor(engine.distance);
    engine.distance += c.speed * 1.6 * dt;
    if (Math.floor(engine.distance) > prevDist) {
      engine.score += 2;
    }

    const newLap = Math.floor(engine.distance / RACING_LAP_DISTANCE) + 1;
    const lapDist = engine.distance % RACING_LAP_DISTANCE;
    engine.sector = Math.min(3, Math.floor((lapDist / RACING_LAP_DISTANCE) * 3) + 1);
    if (newLap > engine.lap) {
      const lapSec = Number((engine.lapTimeFrames / 60).toFixed(2));
      if (engine.bestLapSec === null || lapSec < engine.bestLapSec) {
        engine.bestLapSec = lapSec;
      }
      const bonus = engine.lapClean ? 100 : 40;
      engine.score += bonus;
      engine.events.push({
        type: 'lap',
        text: `🏁 LAP ${engine.lap} (${lapSec}s) +${bonus}!`,
      });
      engine.lap = newLap;
      engine.lapTimeFrames = 0;
      engine.lapClean = true;
    }

    if (engine.distance >= engine.nextBossDist) {
      engine.nextBossDist += 600;
      spawnRival(true);
    }

    // 6. Spawns
    engine.spawnRivalTimer -= dt;
    if (engine.spawnRivalTimer <= 0) {
      spawnRival(false);
      engine.spawnRivalTimer = Math.max(18, 42 - engine.distance * 0.008);
    }

    engine.spawnPickupTimer -= dt;
    if (engine.spawnPickupTimer <= 0) {
      spawnPickup();
      engine.spawnPickupTimer = 50 + Math.random() * 45;
    }

    engine.spawnRampTimer -= dt;
    if (engine.spawnRampTimer <= 0) {
      spawnRamp();
      engine.spawnRampTimer = 110 + Math.random() * 80;
    }

    // 7. Ramps Launch Check
    for (let i = engine.ramps.length - 1; i >= 0; i--) {
      const rp = engine.ramps[i];
      rp.z += c.speed * dt;
      if (
        !rp.jumped &&
        Math.abs(rp.x - c.x) < rp.width * 0.6 &&
        Math.abs(rp.z - c.z) < rp.length * 0.5 &&
        c.y < 0.35
      ) {
        rp.jumped = true;
        c.vy = 0.29;
        engine.score += 35;
        engine.events.push({ type: 'rampJump', text: '🦅 RAMP BOOST +35!' });
      }
      if (rp.z > RACING_DESPAWN_Z) engine.ramps.splice(i, 1);
    }

    // 8. Pickups Collect Check
    for (let i = engine.pickups.length - 1; i >= 0; i--) {
      const pk = engine.pickups[i];
      pk.z += c.speed * dt;
      pk.rot += 0.07 * dt;

      if (Math.hypot(pk.x - c.x, pk.z - c.z) < 1.35 && c.y < 1.4) {
        let msg = '';
        if (pk.type === 'nitro') {
          c.nitro = Math.min(100, c.nitro + 42);
          msg = '⚡ +42% NITRO!';
        } else if (pk.type === 'shield') {
          c.shieldTimer = 420;
          c.fireTimer = 0;
          c.onFire = false;
          msg = '🛡️ TITANIUM SHIELD!';
        } else if (pk.type === 'turbo') {
          if (c.engineTierIdx < ENGINE_TIERS.length - 1) {
            c.engineTierIdx += 1;
            const nextSpec = getEngineSpec();
            msg = `🔧 UPGRADED: ${nextSpec.name.toUpperCase()}!`;
          } else {
            c.nitro = 100;
            engine.score += 60;
            msg = '🔥 MAX TURBO +60!';
          }
        } else if (pk.type === 'repair') {
          const putOut = c.onFire;
          c.fireTimer = 0;
          c.onFire = false;
          c.fireBurnAccum = 0;
          c.hp = Math.min(c.maxHp, c.hp + 30);
          syncHullFromHp(c);
          msg = putOut ? `🧯 FIRE EXTINGUISHED +30 HP (${c.hp}/100)!` : `🔧 +30 HP REPAIRED (${c.hp}/100)!`;
        } else {
          engine.score += 30;
          msg = '🪙 +30 RACE BONUS!';
        }
        engine.events.push({ type: 'pickup', pickupType: pk.type, x: pk.x, z: pk.z, text: msg });
        engine.pickups.splice(i, 1);
        continue;
      }

      if (pk.z > RACING_DESPAWN_Z) engine.pickups.splice(i, 1);
    }

    // 9. Ethical Traffic AI (Spacing, Braking Lights, Turn Signals), Overtakes & Physical Collisions
    for (let i = engine.rivals.length - 1; i >= 0; i--) {
      const r = engine.rivals[i];
      const baseSpd = r.baseSpeed || r.speed;

      // Traffic anti-overlap check against cars directly ahead in the same lane
      r.braking = false;
      for (let j = 0; j < engine.rivals.length; j++) {
        if (i === j) continue;
        const ahead = engine.rivals[j];
        const dzAhead = r.z - ahead.z; // positive when 'ahead' is in front (-Z)
        if (dzAhead > 0 && dzAhead < 9.5 && Math.abs(ahead.x - r.x) < 1.55) {
          r.braking = true;
          r.speed = Math.max(0.18, Math.min(r.speed, ahead.speed * 0.94));
        }
      }
      if (!r.braking && r.speed < baseSpd) {
        r.speed += (baseSpd - r.speed) * Math.min(1, 0.04 * dt);
      }

      const relZ = c.speed - r.speed;
      r.z += relZ * dt;

      // Signaled lane changes (never blind teleport into player lane without blinker warning!)
      if (r.kind === 'blocker' || r.kind === 'sprinter') {
        if ((r.indicatorTimer || 0) > 0) {
          r.indicatorTimer -= dt;
          if (r.indicatorTimer <= 0) {
            r.indicator = 0;
          }
        } else {
          r.laneCooldown = (r.laneCooldown ?? 99) - dt;
          if (r.laneCooldown <= 0 && r.z < -12 && r.z > -52) {
            r.laneCooldown = 140 + Math.random() * 80;
            const adjacent = LANE_CENTERS.filter((lx) => Math.abs(lx - r.x) > 1.5 && Math.abs(lx - r.x) < 3.2);
            if (adjacent.length > 0) {
              const candidateX = adjacent[Math.floor(Math.random() * adjacent.length)];
              const targetClear = !engine.rivals.some(
                (other) => other.id !== r.id && Math.abs(other.x - candidateX) < 1.5 && Math.abs(other.z - r.z) < 8
              );
              if (targetClear) {
                r.indicator = candidateX > r.x ? 1 : -1;
                r.indicatorTimer = 46; // flash blinker 0.75s before & during merge
                r.targetX = candidateX;
              }
            }
          }
        }
        if ((r.indicatorTimer || 0) < 28) {
          r.x += ((r.targetX ?? r.x) - r.x) * Math.min(1, 0.065 * dt);
        }
      }

      // Slipstream Slingshot & Clean Near-Miss Overtake Rewards
      if (!r.draftPassed && c.draftTargetId === r.id && r.z > c.z && Math.abs(r.x - c.x) >= 1.25) {
        r.draftPassed = true;
        c.nitro = Math.min(100, c.nitro + 8);
        engine.slipstreamOvertakes += 1;
        engine.overtakes += 1;
        engine.cleanStreak += 1;
        engine.score += 35;
        engine.events.push({ type: 'nearMiss', text: '💨 SLIPSTREAM PASS +35!' });
      } else if (
        !r.nearMissed &&
        r.z > c.z &&
        Math.abs(r.z - c.z) < 2.4 &&
        Math.abs(r.x - c.x) < 2.25 &&
        Math.abs(r.x - c.x) > 1.05
      ) {
        r.nearMissed = true;
        engine.overtakes += 1;
        engine.nearMisses += 1;
        engine.cleanStreak += 1;
        c.nitro = Math.min(100, c.nitro + 5);
        engine.score += 25;
        engine.events.push({ type: 'nearMiss', text: `⚡ NEAR MISS (${engine.cleanStreak}x) +25!` });
      }

      // Collision Check (Airborne ramp jumps fly OVER rivals; Left/Right Side Brush vs Rear-End Accident Prohibited!)
      const collideX = Math.abs(r.x - c.x) < r.width * 0.52 + 0.55;
      const collideZ = Math.abs(r.z - c.z) < r.length * 0.45 + 1.05;
      if (collideX && collideZ && c.y < 0.85) {
        const isBoss = r.kind === 'boss';
        const pushAwayDir = c.x >= r.x ? -1 : 1;

        if (c.shieldTimer > 0) {
          const pts = isBoss ? 250 : 40;
          engine.score += pts;
          engine.overtakes += 1;
          spawnWreck(r, 'kill', pushAwayDir);
          engine.events.push({
            type: 'smash',
            x: r.x,
            z: r.z,
            color: '#f97316',
            text: `🛡️ SHIELD KILL! 🔥 +${pts}`,
          });
          engine.rivals.splice(i, 1);
          continue;
        }

        if (c.invulnTimer <= 0) {
          // Backside / Rear-End Collision ("ACCIDENT"): nose overlaps back of rival directly ahead
          const isRearEnd =
            r.z < c.z &&
            c.z - r.z > r.length * 0.22 &&
            Math.abs(r.x - c.x) < r.width * 0.48 + 0.28;

          engine.cleanStreak = 0;
          engine.lapClean = false;

          if (isRearEnd) {
            // PROHIBITED BACKSIDE ACCIDENT: heavy crash, BOTH cars catch fire!
            c.speed = Math.max(0.18, c.speed * 0.34);
            c.vx = (c.x >= r.x ? 1 : -1) * 0.085;
            c.vy = 0.095;
            c.pitch = -0.14;
            c.invulnTimer = 30;
            c.onFire = true;
            c.fireTimer = 240;
            c.fireBurnAccum = 0;

            spawnWreck(r, 'rearAccident', pushAwayDir);
            engine.rivals.splice(i, 1);

            const dmg = engine.unlimitedMode ? 0 : isBoss ? 65 : r.kind === 'blocker' ? 55 : 48;
            const lethal = dmg > 0 ? applyHpDamage(dmg) : false;
            engine.events.push({
              type: 'crash',
              accidentType: 'rearEnd',
              onFire: true,
              dmg,
              hp: c.hp,
              x: c.x,
              z: c.z,
              text: engine.unlimitedMode
                ? '🔥 REAR ACCIDENT! ENGINE ON FIRE!'
                : lethal
                  ? '💀 REAR-END CRASH TOTALED!'
                  : `🔥 REAR ACCIDENT -${dmg} HP (CAR ON FIRE!)`,
            });
            if (lethal) break;
          } else {
            // LEFT / RIGHT SIDE HIT: lighter scrape damage, opponent car wrecks on fire, player stays safe from engine fire
            c.speed = Math.max(0.26, c.speed * 0.78);
            c.vx = (c.x >= r.x ? 1 : -1) * 0.1;
            c.invulnTimer = 22;

            spawnWreck(r, 'sideHit', pushAwayDir);
            engine.rivals.splice(i, 1);

            const dmg = engine.unlimitedMode ? 0 : isBoss ? 22 : r.kind === 'blocker' ? 18 : 14;
            const lethal = dmg > 0 ? applyHpDamage(dmg) : false;
            engine.events.push({
              type: 'crash',
              accidentType: 'side',
              onFire: false,
              dmg,
              hp: c.hp,
              x: c.x,
              z: c.z,
              text: engine.unlimitedMode
                ? '💥 SIDE HIT! (-SPD)'
                : lethal
                  ? '💀 CHASSIS TOTALED! (0/100 HP)'
                  : `💥 SIDE HIT -${dmg} HP (${c.hp}/100)`,
            });
            if (lethal) break;
          }
          continue;
        }
      }

      if (r.z > RACING_DESPAWN_Z) {
        engine.overtakes += 1;
        engine.score += r.kind === 'boss' ? 250 : 10;
        engine.rivals.splice(i, 1);
      }
    }

    // 10. Active Burning Rival Wrecks (spin off & burn with trails instead of vanishing!)
    for (let i = engine.wrecks.length - 1; i >= 0; i--) {
      const w = engine.wrecks[i];
      w.z += (c.speed - w.speed) * dt;
      w.x += w.vx * dt;
      w.y = Math.max(0, w.y + w.vy * dt);
      w.vy -= GRAVITY * dt;
      if (w.y <= 0 && w.vy < 0) w.vy = 0;
      w.yaw += w.spinVel * dt;
      w.roll += w.rollVel * dt;
      w.speed = Math.max(0.05, w.speed - 0.008 * dt);
      w.fireTimer -= dt;
      w.emitAccum += dt;

      const railLim = RACING_ROAD_HALF_W - 0.85;
      if (w.x < -railLim || w.x > railLim) {
        w.x = Math.max(-railLim, Math.min(railLim, w.x));
        w.vx *= -0.55;
      }

      if (w.emitAccum >= 2.5) {
        w.emitAccum = 0;
        engine.events.push({ type: 'wreckFireTick', x: w.x, y: w.y + 0.45, z: w.z });
      }

      if (w.z > RACING_DESPAWN_Z + 4 || w.fireTimer <= 0) {
        engine.wrecks.splice(i, 1);
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  function getRadarSnapshot() {
    const cz = engine.car.z;
    const rivals = [];
    for (let i = 0; i < engine.rivals.length; i++) {
      const r = engine.rivals[i];
      const dz = r.z - cz; // negative = ahead
      if (dz >= -70 && dz <= 8) {
        rivals.push({
          id: r.id,
          x: Number(r.x.toFixed(2)),
          dz: Number(dz.toFixed(1)),
          kind: r.kind,
          indicator: r.indicator || 0,
        });
      }
    }
    const pickups = [];
    for (let i = 0; i < engine.pickups.length; i++) {
      const pk = engine.pickups[i];
      const dz = pk.z - cz;
      if (dz >= -70 && dz <= 6) {
        pickups.push({
          id: pk.id,
          x: Number(pk.x.toFixed(2)),
          dz: Number(dz.toFixed(1)),
          type: pk.type,
        });
      }
    }
    return { rivals: rivals.slice(0, 8), pickups: pickups.slice(0, 4) };
  }

  return {
    engine,
    step,
    toggleUnlimitedMode,
    getEngineSpec,
    getRadarSnapshot,
  };
}
