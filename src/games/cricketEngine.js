export const CRICKET_PITCH_HALF_L = 10.06;
export const CRICKET_CREASE_Z = 8.84;
export const CRICKET_STUMPS_Z = 10.06;
export const CRICKET_BATTER_Z = 8.95;
export const CRICKET_BOWLER_Z = -9.6;
export const CRICKET_BOUNDARY_R = 34;
export const CRICKET_WIDE_HALF_X = 0.96;

const GRAVITY = 0.011;
const FLIGHT_GRAVITY = 0.0012;
const RUNNER_SPEED = 0.21;
const FIELDER_CHASE_SPEED = 0.185;
const THROW_SPEED = 0.56;

export const SHOT_STYLES = {
  push: { id: 'push', num: '1', label: 'Push', desc: 'Easy soft shot for safe singles & blocks' },
  stroke: { id: 'stroke', num: '2', label: 'Stroke', desc: 'Proper cover drive & grounded swipe shots' },
  loft: { id: 'loft', num: '3', label: 'Loft', desc: 'Lofted aerial shot high in the wind!' },
};

export const DELIVERY_TYPES = {
  outswinger: {
    id: 'outswinger',
    label: 'Outswinger',
    color: '#0284c7',
    speed: 0.28,
    swingX: 0.00026,
    spinX: 0.004,
    highBounce: false,
  },
  inswinger: {
    id: 'inswinger',
    label: 'Inswinger',
    color: '#db2777',
    speed: 0.29,
    swingX: -0.00028,
    spinX: -0.0045,
    highBounce: false,
  },
  yorker: {
    id: 'yorker',
    label: 'Fast Yorker',
    color: '#dc2626',
    speed: 0.34,
    swingX: 0.0001,
    spinX: 0,
    highBounce: false,
  },
  bouncer: {
    id: 'bouncer',
    label: 'Bouncer',
    color: '#d97706',
    speed: 0.31,
    swingX: 0,
    spinX: 0,
    highBounce: true,
  },
  googly: {
    id: 'googly',
    label: 'Spin Googly',
    color: '#7c3aed',
    speed: 0.25,
    swingX: 0,
    spinX: 0.011,
    highBounce: false,
  },
};

export const FIELDER_SPOTS = [
  [-12.0, 21.5], // Fine Leg
  [-21.0, 6.5],  // Deep Square Leg
  [-19.0, -11.5], // Deep Mid-Wicket
  [-8.0, -24.0], // Long On
  [8.5, -24.0],  // Long Off
  [19.0, -11.5], // Deep Extra Cover
  [20.5, 6.0],   // Deep Backward Point
  [13.0, 21.0],  // Third Man
];

export function createCricketEngine(difficultyProfile = 'beginner') {
  const speedScale = difficultyProfile === 'pro' ? 1.14 : difficultyProfile === 'intermediate' ? 1.06 : 1.0;

  const engine = {
    difficultyProfile,
    speedScale,
    mode: 'bat', // 'bat' | 'bowl'
    unlimitedMode: true,
    shotStyle: 'stroke', // 'push' | 'stroke' | 'loft'
    advanceEnabled: false, // false = play standing in crease, true = charge forward out of crease on swing
    score: 0,
    runs: 0,
    legalBalls: 0,
    ballsFaced: 0,
    wicketsTaken: 0,
    wicketsLost: 0,
    sixes: 0,
    fours: 0,
    extras: { wides: 0, noBalls: 0, byes: 0 },
    recentBalls: [],
    streak: 0,
    powerBatBalls: 0,
    freeHit: false,
    umpireSignal: 'none', // 'none' | 'out' | 'six' | 'four' | 'wide' | 'noball'
    umpireTimer: 0,
    selectedDelivery: 'outswinger',
    lastShotText: 'READY AT CREASE',
    shotTimingText: 'READY',
    lastBounce: null,
    phase: 'idle', // 'idle' | 'runup' | 'flight' | 'hit_flight' | 'returning' | 'celebrate'
    phaseTimer: 36,
    dead: false,
    batter: {
      x: 0.16,
      z: CRICKET_BATTER_Z,
      advanceOffset: 0,
      swingTimer: 0,
      swingStyle: 'stroke',
      loftShot: false,
      shotDir: 0,
      aimAngleRad: 0,
      aimLocked: false,
      shotAngleRad: 0,
      torsoTwist: 0,
      hasSwungThisBall: false,
    },
    wagonHistory: [],
    aiBatter: {
      x: 0.14,
      z: -CRICKET_BATTER_Z,
      swingTimer: 0,
    },
    bowler: {
      x: -0.45,
      z: CRICKET_BOWLER_Z - 2.6,
      runupProgress: 0,
      armAngle: 0,
      followThrough: 0,
      overstep: false,
      express: false,
    },
    bowlTarget: {
      x: 0,
      z: -6.4,
    },
    keeper: {
      x: 0,
      z: CRICKET_STUMPS_Z + 1.65,
    },
    fielders: FIELDER_SPOTS.map(([fx, fz], idx) => ({
      id: idx,
      homeX: fx,
      homeZ: fz,
      x: fx,
      z: fz,
      runPhase: 0,
      throwTimer: 0,
      hasBall: false,
    })),
    runners: {
      canRun: false,
      isRunning: false,
      reversing: false,
      wantExtraRun: false,
      progress: 0,
      runsThisBall: 0,
      strikerAtFarEnd: false,
      strikerX: 0.52,
      strikerZ: CRICKET_CREASE_Z,
      partnerX: -0.64,
      partnerZ: -CRICKET_CREASE_Z,
      stridePhase: 0,
      batSlide: 0,
    },
    fieldingState: {
      activeFielderIdx: -1,
      throwTargetZ: CRICKET_STUMPS_Z,
      ballSettled: false,
    },
    ball: {
      x: -0.45,
      y: 1.85,
      z: CRICKET_BOWLER_Z,
      vx: 0,
      vy: 0,
      vz: 0,
      bounced: false,
      bounceX: 0,
      speedKmh: 122,
      targetBounceVy: 0.14,
      hitByBat: false,
      hitPads: false,
      crossBoundary: false,
      isNoBallDelivery: false,
      wideChecked: false,
      stumpsPassed: false,
      delivery: DELIVERY_TYPES.outswinger,
      trail: [],
    },
    stumpsBroken: false,
    stumpEnd: 1,
    stumpScatter: [
      { x: -0.2, y: 0.39, z: CRICKET_STUMPS_Z, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0 },
      { x: 0, y: 0.39, z: CRICKET_STUMPS_Z, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0 },
      { x: 0.2, y: 0.39, z: CRICKET_STUMPS_Z, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0 },
    ],
    bailScatter: [
      { x: -0.1, y: 0.8, z: CRICKET_STUMPS_Z, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0 },
      { x: 0.1, y: 0.8, z: CRICKET_STUMPS_Z, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0 },
    ],
    events: [],
  };

  function pushRecentBall(token) {
    engine.recentBalls.push(token);
    if (engine.recentBalls.length > 8) engine.recentBalls.shift();
  }

  function resetFielders() {
    for (const f of engine.fielders) {
      f.x = f.homeX;
      f.z = f.homeZ;
      f.runPhase = 0;
      f.throwTimer = 0;
      f.hasBall = false;
    }
    engine.fieldingState = {
      activeFielderIdx: -1,
      throwTargetZ: CRICKET_STUMPS_Z,
      ballSettled: false,
    };
  }

  function resetRunners() {
    engine.runners = {
      canRun: false,
      isRunning: false,
      reversing: false,
      wantExtraRun: false,
      progress: 0,
      runsThisBall: 0,
      strikerAtFarEnd: false,
      strikerX: 0.52,
      strikerZ: CRICKET_CREASE_Z,
      partnerX: -0.64,
      partnerZ: -CRICKET_CREASE_Z,
      stridePhase: 0,
      batSlide: 0,
    };
    engine.batter.hasSwungThisBall = false;
    engine.batter.advanceOffset = 0;
    engine.batter.z = CRICKET_BATTER_Z;
  }

  function resetStumps(endSign = engine.mode === 'bat' ? 1 : -1) {
    engine.stumpsBroken = false;
    engine.stumpEnd = endSign;
    const zStump = endSign * CRICKET_STUMPS_Z;
    engine.stumpScatter = [-0.2, 0, 0.2].map((x) => ({
      x,
      y: 0.39,
      z: zStump,
      rx: 0,
      rz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));
    engine.bailScatter = [-0.1, 0.1].map((x) => ({
      x,
      y: 0.8,
      z: zStump,
      rx: 0,
      rz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));
  }

  function scatterStumps(zDir = 1, endSign = engine.mode === 'bat' ? 1 : -1) {
    engine.stumpsBroken = true;
    engine.stumpEnd = endSign;
    const zStump = endSign * CRICKET_STUMPS_Z;
    engine.stumpScatter = [-0.2, 0, 0.2].map((x, idx) => ({
      x,
      y: 0.39,
      z: zStump,
      rx: 0,
      rz: 0,
      vx: (idx - 1) * 0.08 + (Math.random() - 0.5) * 0.05,
      vy: 0.14 + Math.random() * 0.07,
      vz: zDir * (0.14 + Math.random() * 0.08),
    }));
    engine.bailScatter = [-0.1, 0.1].map((x, idx) => ({
      x,
      y: 0.8,
      z: zStump,
      rx: 0,
      rz: 0,
      vx: (idx === 0 ? -1 : 1) * (0.09 + Math.random() * 0.05),
      vy: 0.24 + Math.random() * 0.08,
      vz: zDir * (0.1 + Math.random() * 0.06),
    }));
  }

  function setUmpireSignal(signal, duration = 68) {
    engine.umpireSignal = signal;
    engine.umpireTimer = duration;
  }

  function completeLegalDelivery() {
    engine.legalBalls += 1;
    if (engine.freeHit) {
      engine.freeHit = false;
    }
    if (engine.legalBalls > 0 && engine.legalBalls % 6 === 0) {
      engine.events.push({
        type: 'overComplete',
        overs: Math.floor(engine.legalBalls / 6),
        text: `📣 OVER ${Math.floor(engine.legalBalls / 6)} COMPLETE!`,
      });
    }
  }

  function setMode(nextMode) {
    if (nextMode !== 'bat' && nextMode !== 'bowl') return;
    engine.mode = nextMode;
    engine.phase = 'idle';
    engine.phaseTimer = 28;
    engine.freeHit = false;
    resetStumps(nextMode === 'bat' ? 1 : -1);
    resetRunners();
    resetFielders();
    engine.lastShotText = nextMode === 'bat' ? '🏏 BATTING MODE' : '🥎 SWING BOWLING';
    engine.events.push({ type: 'info', text: engine.lastShotText });
  }

  function setDeliveryType(typeId) {
    if (DELIVERY_TYPES[typeId]) {
      engine.selectedDelivery = typeId;
    }
  }

  function setShotStyle(styleId) {
    if (SHOT_STYLES[styleId]) {
      engine.shotStyle = styleId;
      engine.events.push({
        type: 'info',
        text: `${SHOT_STYLES[styleId].label.toUpperCase()} SHOT SELECTED`,
      });
    }
  }

  function toggleAdvance(forceVal) {
    engine.advanceEnabled = typeof forceVal === 'boolean' ? forceVal : !engine.advanceEnabled;
    engine.events.push({
      type: 'info',
      text: engine.advanceEnabled
        ? '🏃 ADVANCE: ON (Move Forward Out of Crease)'
        : '🧍 ADVANCE: OFF (Stand Steady in Crease)',
    });
    return engine.advanceEnabled;
  }

  function toggleUnlimitedMode() {
    engine.unlimitedMode = !engine.unlimitedMode;
    engine.events.push({
      type: 'info',
      text: engine.unlimitedMode ? '♾️ Unlimited Free Play ON' : '🏏 10-Wicket Match Mode ON',
    });
    return engine.unlimitedMode;
  }

  function recordRunsAndScore(batRuns, label, isBoundary = false, isSix = false, countLegal = true) {
    const mult = engine.powerBatBalls > 0 ? 2 : 1;
    const total = batRuns * mult;
    if (engine.powerBatBalls > 0 && batRuns > 0) engine.powerBatBalls -= 1;

    engine.runs += total;
    engine.score += total * 12;
    engine.streak = batRuns >= 4 ? engine.streak + 1 : 0;
    if (isSix) engine.sixes += 1;
    else if (isBoundary) engine.fours += 1;

    if (engine.streak > 0 && engine.streak % 3 === 0) {
      engine.powerBatBalls = 3;
      engine.events.push({ type: 'powerup', text: '🔥 POWER BAT (2x SCORE • 3 BALLS)!' });
    }

    if (engine.ball.isNoBallDelivery) {
      pushRecentBall(`${batRuns}Nb`);
    } else {
      pushRecentBall(String(batRuns));
    }

    if (countLegal && !engine.ball.isNoBallDelivery) {
      completeLegalDelivery();
    }

    engine.lastShotText = `${label} (+${total})`;
    engine.events.push({
      type: 'runs',
      runs: total,
      boundary: isBoundary,
      six: isSix,
      text: mult > 1 ? `🔥 2x ${label} (+${total}!)` : `${label} (+${total})`,
    });
  }

  function triggerExtra(kind, reasonText) {
    engine.runs += 1;
    engine.score += 12;
    if (kind === 'wide') {
      engine.extras.wides += 1;
      pushRecentBall('Wd');
      setUmpireSignal('wide');
      engine.lastShotText = `${reasonText} (+1)`;
      engine.events.push({ type: 'wide', text: `${reasonText} +1` });
    } else if (kind === 'noball') {
      engine.extras.noBalls += 1;
      engine.freeHit = true;
      pushRecentBall('Nb');
      setUmpireSignal('noball');
      engine.lastShotText = `${reasonText} (+1 • FREE HIT!)`;
      engine.events.push({ type: 'noball', text: `${reasonText} +1 • 🔥 FREE HIT!` });
    }
  }

  function handleDismissal(reasonLabel, endSign = 1) {
    engine.ballsFaced += 1;
    if (engine.mode === 'bat') {
      engine.wicketsLost += 1;
      engine.streak = 0;
      pushRecentBall('W');
      setUmpireSignal('out');
      engine.lastShotText = reasonLabel;
      completeLegalDelivery();
      engine.events.push({ type: 'wicketLost', x: 0, z: endSign * CRICKET_STUMPS_Z, text: reasonLabel });
      if (!engine.unlimitedMode && engine.wicketsLost >= 10) {
        engine.dead = true;
        engine.events.push({ type: 'gameover', score: engine.score });
      }
    } else {
      engine.wicketsTaken += 1;
      engine.score += 75;
      pushRecentBall('W');
      setUmpireSignal('out');
      engine.lastShotText = `${reasonLabel} (+75)`;
      completeLegalDelivery();
      engine.events.push({
        type: 'wicketTaken',
        x: 0,
        z: endSign * CRICKET_STUMPS_Z,
        text: `${reasonLabel} +75!`,
      });
    }
  }

  function launchDelivery(isPlayerBowling = false, opts = {}) {
    resetStumps(isPlayerBowling ? -1 : 1);
    resetRunners();
    resetFielders();

    const keys = Object.keys(DELIVERY_TYPES);
    const delKey = isPlayerBowling
      ? engine.selectedDelivery
      : keys[Math.floor(Math.random() * keys.length)];
    const del = DELIVERY_TYPES[delKey];

    const startX = isPlayerBowling ? 0.38 : -0.35 + Math.random() * 0.7;
    const expressBowl = Boolean(opts.express || engine.bowler.express);
    const isOverstep = Boolean(
      opts.forceNoBall ||
        (!opts.forceWide && isPlayerBowling && expressBowl && Math.random() < 0.16) ||
        (!opts.forceWide && !isPlayerBowling && Math.random() < 0.02)
    );
    const isBeamerTest = Boolean(opts.forceBeamer);

    const startZ = isPlayerBowling ? CRICKET_CREASE_Z - (isOverstep ? 0.22 : -0.25) : CRICKET_BOWLER_Z;
    const batterPlaneZ = isPlayerBowling ? -CRICKET_BATTER_Z : CRICKET_BATTER_Z;
    const spd = del.speed * engine.speedScale * (expressBowl ? 1.1 : 1.0);
    const dirFactor = isPlayerBowling ? -1 : 1;
    const swingSign = isPlayerBowling ? -1 : 1;

    // 1. Choose pitch length z & arrival crease coordinate (fair, compensated for swing & spin!)
    let pitchZ;
    let targetPassX;
    if (opts.forceWide) {
      pitchZ = 5.4;
      targetPassX = 1.24;
    } else if (isPlayerBowling) {
      pitchZ = engine.bowlTarget.z;
      targetPassX = engine.bowlTarget.x;
    } else {
      const occasionalWide = Math.random() < 0.03; // Fair rare 3% natural wide
      targetPassX = occasionalWide
        ? (Math.random() < 0.5 ? -1.14 : 1.12)
        : -0.38 + Math.random() * 0.76;
      pitchZ =
        del.id === 'yorker'
          ? 8.2
          : del.id === 'bouncer'
            ? 1.5
            : 4.5 + Math.random() * 2.2;
    }

    const totalFrames = Math.max(16, Math.abs(batterPlaneZ - startZ) / spd);
    const framesToBounce = Math.max(8, Math.min(totalFrames - 3, Math.abs(pitchZ - startZ) / spd));
    const framesAfterBounce = Math.max(3, totalFrames - framesToBounce);

    // Analytic lateral compensation so swing + spin curves TOWARD targetPassX cleanly!
    const swingDisplacement =
      swingSign * del.swingX * (0.5 * framesToBounce * framesToBounce + framesToBounce * framesAfterBounce);
    const spinDisplacement = swingSign * del.spinX * framesAfterBounce;
    const vx = (targetPassX - startX - swingDisplacement - spinDisplacement) / totalFrames;

    // Exact realistic bounce height solver (never unfair 3m overhead bounce!)
    let targetPassY;
    if (isBeamerTest) {
      targetPassY = 1.62;
    } else if (del.id === 'yorker') {
      targetPassY = 0.2 + Math.random() * 0.14;
    } else if (del.id === 'bouncer') {
      targetPassY = 1.18 + Math.random() * 0.24; // chest-to-shoulder hook/pull height!
    } else {
      targetPassY = 0.52 + Math.random() * 0.36; // waist/stump fair hitting slot!
    }

    const releaseY = 1.92;
    const initialVy = isBeamerTest
      ? (targetPassY - releaseY + 0.5 * FLIGHT_GRAVITY * totalFrames * totalFrames) / totalFrames
      : (0.14 - releaseY + 0.5 * FLIGHT_GRAVITY * framesToBounce * framesToBounce) / framesToBounce;
    const exactBounceVy =
      (targetPassY - 0.13 + 0.5 * FLIGHT_GRAVITY * framesAfterBounce * framesAfterBounce) / framesAfterBounce;

    engine.bowler.overstep = isOverstep;
    engine.bowler.followThrough = 1.0;
    engine.ball = {
      x: startX,
      y: releaseY,
      z: startZ,
      vx,
      vy: initialVy,
      vz: dirFactor * spd,
      bounced: false,
      bounceX: targetPassX,
      speedKmh: Math.round(spd * 390),
      targetBounceVy: Math.max(0.03, Math.min(0.24, exactBounceVy)),
      hitByBat: false,
      hitPads: false,
      crossBoundary: false,
      isNoBallDelivery: isOverstep || isBeamerTest,
      wideChecked: false,
      stumpsPassed: false,
      delivery: del,
      trail: [],
    };

    engine.bowler.runupProgress = 0;
    engine.phase = 'flight';

    if (isOverstep) {
      triggerExtra('noball', '⚠️ OVERSTEP NO BALL!');
    } else {
      engine.events.push({ type: 'ballRelease', delivery: del.label });
    }
  }

  function setAimAngle(angleRad, lock = true) {
    if (!Number.isFinite(angleRad)) return;
    let wrapped = ((angleRad + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    engine.batter.aimAngleRad = wrapped;
    engine.batter.aimLocked = Boolean(lock);
  }

  function classify360ShotName(style, angleRad, isAdvance) {
    const absA = Math.abs(angleRad);
    const isOff = angleRad >= 0;
    const prefix = isAdvance ? 'STEP-OUT ' : style === 'loft' ? 'LOFTED ' : style === 'push' ? 'SOFT ' : '';
    if (absA >= 2.72) return `${prefix}DILSCOOP / RAMP!`;
    if (absA >= 2.0) return isOff ? `${prefix}THIRD MAN CUT` : `${prefix}FINE LEG GLANCE`;
    if (absA >= 1.15) return isOff ? `${prefix}SQUARE CUT` : `${prefix}PULL SHOT`;
    if (absA >= 0.36) return isOff ? `${prefix}COVER DRIVE` : `${prefix}MID-WICKET DRIVE`;
    return style === 'push' ? `${prefix}STRAIGHT BLOCK` : `${prefix}STRAIGHT DRIVE`;
  }

  function swingBat(styleOverride = null, aimShift = 0, advanceOverride = null, explicitAngleRad = null) {
    if (engine.mode !== 'bat' || engine.dead) return false;
    if (engine.batter.swingTimer > 0) return false;

    const chosenStyle = SHOT_STYLES[styleOverride] ? styleOverride : engine.shotStyle;
    const isPush = chosenStyle === 'push';
    const isLoft = chosenStyle === 'loft';
    const isAdvance = typeof advanceOverride === 'boolean' ? advanceOverride : engine.advanceEnabled;

    const b = engine.ball;
    const hitCenterZ = isAdvance ? CRICKET_BATTER_Z - 1.55 : engine.batter.z;
    const rawDz = engine.phase === 'flight' ? b.z - hitCenterZ : 0;

    let chosenAngleRad;
    if (typeof explicitAngleRad === 'number' && Number.isFinite(explicitAngleRad)) {
      chosenAngleRad = explicitAngleRad;
    } else if (Math.abs(aimShift) > 0.01) {
      // Map wide horizontal manual input across off/leg arcs (-120° .. +120°)
      chosenAngleRad = aimShift * 1.15;
    } else if (engine.batter.aimLocked) {
      chosenAngleRad = engine.batter.aimAngleRad;
    } else if (engine.phase === 'flight') {
      // Natural timing + ball line opens full 360° ground range effortlessly:
      // Late swings glide past slips to Third Man / Fine Leg; early pulls hook square!
      const lineSide = b.x >= engine.batter.x - 0.04 ? 1 : -1;
      if (rawDz > 0.32) chosenAngleRad = lineSide * (1.75 + Math.random() * 0.7);
      else if (rawDz < -0.35) chosenAngleRad = -Math.abs(0.75 + Math.random() * 0.65);
      else chosenAngleRad = (b.x - engine.batter.x) * 1.35 + (Math.random() - 0.5) * 0.45;
    } else {
      chosenAngleRad = 0;
    }

    // Wrap cleanly to [-PI, +PI]
    chosenAngleRad = ((chosenAngleRad + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

    engine.batter.swingTimer = 1.0;
    engine.batter.swingStyle = chosenStyle;
    engine.batter.loftShot = isLoft;
    engine.batter.shotAngleRad = chosenAngleRad;
    engine.batter.shotDir = Math.max(-1, Math.min(1, Math.sin(chosenAngleRad)));
    engine.batter.torsoTwist = Math.sin(chosenAngleRad) * 0.72 + (isPush ? 0.18 : 0.95);
    engine.batter.hasSwungThisBall = true;

    // Advance ON: batsman physically charges forward out of the crease down the pitch!
    if (isAdvance) {
      engine.batter.advanceOffset = 1.85;
      engine.batter.z = CRICKET_BATTER_Z - 1.85;
    }

    engine.events.push({ type: 'swing', style: chosenStyle, advance: isAdvance, angleRad: chosenAngleRad });

    if (engine.phase === 'flight' && !b.hitByBat) {
      const dz = b.z - hitCenterZ;
      const dx = Math.abs(b.x - engine.batter.x);
      const reachZBack = isAdvance ? -2.45 : -2.15;

      if (dz >= reachZBack && dz <= 1.55 && dx <= 1.65 && b.y <= 2.35) {
        b.hitByBat = true;
        engine.ballsFaced += 1;

        const timingScore = 1 - Math.min(1, Math.abs(dz + 0.15) / 1.45);
        engine.shotTimingText =
          timingScore >= 0.78
            ? '⚡ SWEET SPOT'
            : timingScore >= 0.52
              ? '✅ GOOD TIMING'
              : dz < -0.15
                ? '⏱️ EARLY SWING'
                : '⏱️ LATE SWING';
        const launchAngle = chosenAngleRad + (Math.random() - 0.5) * 0.12;
        const advanceMult = isAdvance ? 1.18 : 1.0;
        const isBehindStumpsScoop = Math.abs(launchAngle) > 2.55;
        const shotName = classify360ShotName(chosenStyle, launchAngle, isAdvance);

        if (isPush) {
          // 1) PUSH: easy gentle soft shot 360° around crease for safe singles/2s & glides
          const pushPower = (0.38 + timingScore * 0.24) * advanceMult;
          b.vx = Math.sin(launchAngle) * pushPower;
          b.vz = -Math.cos(launchAngle) * pushPower * 1.08;
          b.vy = isBehindStumpsScoop ? 0.14 : 0.02 + timingScore * 0.025;
          b.bounced = !isBehindStumpsScoop;
          engine.lastShotText = shotName;
        } else if (isLoft) {
          // 3) LOFT: high airborne 360° shot soaring in the wind over infielders for Sixes!
          const power = 1.44 * advanceMult * (0.64 + timingScore * 0.62);
          b.vx = Math.sin(launchAngle) * 0.75 * power;
          b.vz = -Math.cos(launchAngle) * 0.78 * power;
          b.vy = 0.34 + timingScore * 0.16 + (isAdvance ? 0.03 : 0);
          b.bounced = false;
          engine.lastShotText = shotName;
        } else {
          // 2) STROKE: crisp grounded 360° drive/cut/pull/glance blazing to any fence!
          const power = 1.18 * advanceMult * (0.64 + timingScore * 0.62);
          b.vx = Math.sin(launchAngle) * 0.75 * power;
          b.vz = -Math.cos(launchAngle) * 0.78 * power;
          b.vy = isBehindStumpsScoop ? 0.22 + timingScore * 0.06 : 0.02 + timingScore * 0.03;
          b.bounced = !isBehindStumpsScoop;
          engine.lastShotText = shotName;
        }

        engine.wagonHistory.push({
          angle: launchAngle,
          style: chosenStyle,
          power: Math.min(1, timingScore * 0.65 + (isLoft ? 0.4 : 0.25)),
        });
        if (engine.wagonHistory.length > 14) engine.wagonHistory.shift();

        resetRunners();
        if (isAdvance) {
          engine.batter.advanceOffset = 1.65;
          engine.batter.z = CRICKET_BATTER_Z - 1.65;
        }
        engine.batter.hasSwungThisBall = true;
        engine.fieldingState.ballSettled = false;
        engine.phase = 'hit_flight';
        engine.runners.canRun = true;

        engine.events.push({
          type: 'batHit',
          power: isPush ? 0.5 : isLoft ? 1.45 : 1.12,
          style: chosenStyle,
          loft: isLoft,
          angleRad: launchAngle,
          x: b.x,
          y: b.y,
          z: b.z,
          timing: timingScore,
        });
        return true;
      }
    }
    return true;
  }

  function requestRun() {
    if (engine.mode !== 'bat' || engine.dead) return false;
    if (engine.phase !== 'hit_flight' && engine.phase !== 'returning') return false;
    if (!engine.runners.canRun || engine.ball.crossBoundary) return false;
    if (engine.fieldingState.ballSettled && !engine.runners.isRunning) return false;

    if (engine.runners.isRunning) {
      if (engine.runners.reversing) {
        engine.runners.reversing = false;
      } else {
        engine.runners.wantExtraRun = true;
      }
      return true;
    }

    engine.runners.isRunning = true;
    engine.runners.reversing = false;
    engine.runners.wantExtraRun = false;
    engine.events.push({ type: 'runStart', text: '🏃 SPRINTING!' });
    return true;
  }

  function cancelRun() {
    if (!engine.runners.isRunning) return false;
    engine.runners.reversing = true;
    engine.runners.wantExtraRun = false;
    engine.events.push({ type: 'info', text: '🛑 TURNING BACK!' });
    return true;
  }

  function settleGroundHit() {
    const r = engine.runners;
    if (r.runsThisBall > 0) {
      const n = r.runsThisBall;
      recordRunsAndScore(n, `🏃 ${n} RUN${n > 1 ? 'S' : ''}`, false, false, true);
    } else if (engine.ball.isNoBallDelivery) {
      engine.lastShotText = '⚠️ NO BALL + DOT';
    } else {
      pushRecentBall('•');
      completeLegalDelivery();
      engine.lastShotText = '• DOT BALL';
    }
    engine.phase = 'celebrate';
    engine.phaseTimer = 34;
  }

  function updateRunnersPhysics(dt) {
    const r = engine.runners;
    if (!r.isRunning) {
      r.batSlide = Math.max(0, r.batSlide - 0.1 * dt);
      return;
    }

    const dirSign = r.reversing ? -1 : 1;
    const stepDelta = (RUNNER_SPEED * dt) / (CRICKET_CREASE_Z * 2);
    r.progress += dirSign * stepDelta;
    r.stridePhase += 0.38 * dt;
    r.batSlide = r.progress > 0.78 || (r.reversing && r.progress < 0.22) ? 1 : 0;

    if (r.progress >= 1.0) {
      r.progress = 0;
      r.runsThisBall += 1;
      r.strikerAtFarEnd = !r.strikerAtFarEnd;
      engine.events.push({ type: 'runCompleted', total: r.runsThisBall });
      if (r.wantExtraRun && !engine.fieldingState.ballSettled) {
        r.wantExtraRun = false;
        r.isRunning = true;
      } else {
        r.isRunning = false;
        r.wantExtraRun = false;
        if (engine.phase === 'hit_flight' && engine.fieldingState.ballSettled) {
          settleGroundHit();
        }
      }
    } else if (r.progress <= 0) {
      r.progress = 0;
      r.isRunning = false;
      r.reversing = false;
      r.wantExtraRun = false;
      if (engine.phase === 'hit_flight' && engine.fieldingState.ballSettled) {
        settleGroundHit();
      }
    }

    const pEff = r.strikerAtFarEnd ? 1 - r.progress : r.progress;
    r.strikerZ = CRICKET_CREASE_Z - pEff * (CRICKET_CREASE_Z * 2);
    r.partnerZ = -CRICKET_CREASE_Z + pEff * (CRICKET_CREASE_Z * 2);
  }

  function step(deltaMs, input = {}) {
    if (engine.dead) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;

    if (engine.umpireTimer > 0) {
      engine.umpireTimer = Math.max(0, engine.umpireTimer - dt);
      if (engine.umpireTimer <= 0) engine.umpireSignal = 'none';
    }
    if (engine.bowler.followThrough > 0) {
      engine.bowler.followThrough = Math.max(0, engine.bowler.followThrough - 0.04 * dt);
    }

    if (engine.mode === 'bat') {
      const bat = engine.batter;
      if (bat.swingTimer > 0) {
        bat.swingTimer = Math.max(0, bat.swingTimer - 0.088 * dt);
      } else {
        bat.torsoTwist *= Math.pow(0.84, dt);
        if (bat.advanceOffset > 0 && engine.phase !== 'hit_flight') {
          bat.advanceOffset = Math.max(0, bat.advanceOffset - 0.1 * dt);
          bat.z = CRICKET_BATTER_Z - bat.advanceOffset;
        }
      }

      let mx = 0;
      let mz = 0;
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) mz -= 1;
      if (input.down) mz += 1;

      if (engine.phase === 'idle' || engine.phase === 'runup' || engine.phase === 'flight') {
        bat.x = Math.max(-1.45, Math.min(1.45, bat.x + mx * 0.062 * dt));
        if (mx !== 0 || mz !== 0) {
          // Live WASD / Arrow 360° ground shot direction preview as you move or hold keys!
          bat.aimAngleRad = Math.atan2(mx, -mz);
        }
        if (engine.advanceEnabled && bat.advanceOffset <= 0.05) {
          bat.z = Math.max(7.45, Math.min(9.45, bat.z + mz * 0.055 * dt));
        } else if (!engine.advanceEnabled && bat.swingTimer <= 0) {
          bat.z += (CRICKET_BATTER_Z - bat.z) * Math.min(1, 0.18 * dt);
        }
      }

      if (engine.phase === 'hit_flight' || engine.phase === 'returning') {
        if (input.run) requestRun();
        if (input.cancelRun) cancelRun();
      } else if (input.action) {
        const advArg = typeof input.advance === 'boolean' ? input.advance : engine.advanceEnabled;
        const explicitAng =
          typeof input.aimAngle === 'number'
            ? input.aimAngle
            : mx !== 0 || mz !== 0
              ? Math.atan2(mx, -mz)
              : null;
        swingBat(input.style || null, mx * 0.9, advArg, explicitAng);
      }
    } else {
      let tx = 0;
      let tz = 0;
      if (input.left) tx -= 1;
      if (input.right) tx += 1;
      if (input.up) tz -= 1;
      if (input.down) tz += 1;
      engine.bowlTarget.x = Math.max(-1.35, Math.min(1.35, engine.bowlTarget.x + tx * 0.055 * dt));
      engine.bowlTarget.z = Math.max(-9.5, Math.min(-0.8, engine.bowlTarget.z + tz * 0.085 * dt));
      engine.bowler.express = Boolean(input.loft);
      if (input.action && engine.phase === 'idle') {
        engine.phase = 'runup';
        engine.bowler.runupProgress = 0;
      }
    }

    // Scattered Stumps & Bails Physics
    if (engine.stumpsBroken) {
      for (const s of engine.stumpScatter) {
        s.vy -= GRAVITY * dt;
        s.x += s.vx * dt;
        s.y = Math.max(0.08, s.y + s.vy * dt);
        s.z += s.vz * dt;
        if (s.y <= 0.08) {
          s.vy = 0;
          s.vx *= 0.85;
          s.vz *= 0.85;
          s.rx = Math.PI / 2;
        } else {
          s.rx += 0.14 * dt;
          s.rz += 0.09 * dt;
        }
      }
      for (const bl of engine.bailScatter) {
        bl.vy -= GRAVITY * dt;
        bl.x += bl.vx * dt;
        bl.y = Math.max(0.05, bl.y + bl.vy * dt);
        bl.z += bl.vz * dt;
        if (bl.y <= 0.05) {
          bl.vy = 0;
          bl.vx *= 0.84;
          bl.vz *= 0.84;
        } else {
          bl.rx += 0.25 * dt;
          bl.rz += 0.22 * dt;
        }
      }
    }

    if (engine.phase === 'idle') {
      if (engine.mode === 'bat') {
        engine.phaseTimer -= dt;
        if (engine.phaseTimer <= 0) {
          engine.phase = 'runup';
          engine.bowler.runupProgress = 0;
        }
      }
    } else if (engine.phase === 'runup') {
      engine.bowler.runupProgress += 0.036 * dt;
      engine.bowler.armAngle = engine.bowler.runupProgress * Math.PI * 2;
      if (engine.bowler.runupProgress >= 1) {
        launchDelivery(engine.mode === 'bowl', { express: engine.bowler.express });
      }
    } else if (engine.phase === 'flight') {
      const b = engine.ball;
      b.trail.unshift({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 14) b.trail.pop();

      const swingSign = engine.mode === 'bat' ? 1 : -1;
      if (!b.bounced) b.vx += b.delivery.swingX * swingSign * dt;
      b.vy -= FLIGHT_GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      engine.keeper.x += (Math.max(-1.3, Math.min(1.3, b.x)) - engine.keeper.x) * Math.min(1, 0.24 * dt);
      engine.keeper.z = engine.mode === 'bat' ? CRICKET_STUMPS_Z + 1.65 : -CRICKET_STUMPS_Z - 1.65;

      if (b.y <= 0.13) {
        b.y = 0.13;
        if (!b.bounced) {
          b.bounced = true;
          b.bounceX = b.x;
          b.vy = b.targetBounceVy || 0.14;
          b.vx += b.delivery.spinX * swingSign;
          engine.lastBounce = { x: b.x, z: b.z, color: b.delivery.color, age: 1.0 };
          engine.events.push({ type: 'pitchBounce', x: b.x, z: b.z });
        } else {
          b.vy = Math.abs(b.vy) * 0.45;
        }
      }

      // AI Batter response in Bowling Mode
      if (engine.mode === 'bowl' && b.z < -8.0 && b.z > -9.85 && !b.hitByBat) {
        const isBallWide = Math.abs(b.x) > CRICKET_WIDE_HALF_X || b.y > 1.9;
        if (!isBallWide && Math.abs(b.x - engine.aiBatter.x) < 1.0 && b.y < 1.48) {
          const hitProb = b.delivery.id === 'yorker' ? 0.03 : 0.055;
          if (Math.random() < hitProb) {
            b.hitByBat = true;
            const loft = Math.random() < 0.35;
            b.vz = loft ? 0.68 : 0.56;
            b.vx = (Math.random() - 0.5) * 0.65;
            b.vy = loft ? 0.32 : 0.09;
            b.bounced = false;
            engine.aiBatter.swingTimer = 1.0;
            engine.phase = 'hit_flight';
            engine.events.push({ type: 'batHit', power: loft ? 1.3 : 0.95, x: b.x, y: b.y, z: b.z });
          }
        }
      }

      // Crease Check for Beamer / Wide / LBW
      const batterCreaseZ = engine.mode === 'bat' ? CRICKET_BATTER_Z : -CRICKET_BATTER_Z;
      const atBatterPlane = engine.mode === 'bat' ? b.z >= batterCreaseZ : b.z <= batterCreaseZ;

      if (atBatterPlane && !b.hitByBat && !b.wideChecked) {
        b.wideChecked = true;
        if (!b.bounced && b.y > 1.45 && !b.isNoBallDelivery) {
          b.isNoBallDelivery = true;
          triggerExtra('noball', '⚠️ BEAMER NO BALL!');
          engine.phase = 'celebrate';
          engine.phaseTimer = 46;
        } else if (
          !engine.batter.hasSwungThisBall &&
          (Math.abs(b.x) > CRICKET_WIDE_HALF_X || b.y > 2.05) &&
          !b.isNoBallDelivery
        ) {
          triggerExtra('wide', '🙌 WIDE BALL!');
          engine.phase = 'celebrate';
          engine.phaseTimer = 44;
        } else if (
          engine.mode === 'bat' &&
          !engine.freeHit &&
          !b.isNoBallDelivery &&
          Math.abs(b.x - engine.batter.x) < 0.22 &&
          Math.abs(b.x) <= 0.24 &&
          b.y <= 0.78 &&
          b.y >= 0.14
        ) {
          b.hitPads = true;
          handleDismissal('☝️ OUT! LBW!', 1);
          engine.phase = 'celebrate';
          engine.phaseTimer = 54;
        }
      }

      // Stumps & Keeper Catch Check
      if (engine.phase === 'flight') {
        const endSign = engine.mode === 'bat' ? 1 : -1;
        const checkStumpZ = endSign * CRICKET_STUMPS_Z;
        const pastStumps = endSign === 1 ? b.z >= checkStumpZ : b.z <= checkStumpZ;

        if (pastStumps && !b.stumpsPassed) {
          b.stumpsPassed = true;
          const hitWicket = Math.abs(b.x) <= 0.28 && b.y <= 0.86;
          if (hitWicket) {
            scatterStumps(endSign, endSign);
            if (engine.freeHit || b.isNoBallDelivery) {
              pushRecentBall(b.isNoBallDelivery ? 'Nb' : '•');
              if (!b.isNoBallDelivery) completeLegalDelivery();
              engine.lastShotText = '🔥 FREE HIT — BOWLED SAFE!';
              engine.events.push({ type: 'info', text: '🔥 FREE HIT! CANNOT BE BOWLED!' });
            } else {
              handleDismissal(
                engine.mode === 'bat' ? '💥 CLEAN BOWLED!' : '🔥 CLEAN BOWLED!',
                endSign
              );
            }
            engine.phase = 'celebrate';
            engine.phaseTimer = 46;
          } else if (
            engine.mode === 'bat' &&
            engine.batter.advanceOffset > 0.8 &&
            engine.batter.hasSwungThisBall &&
            !engine.freeHit &&
            !b.isNoBallDelivery &&
            Math.abs(b.x) <= 0.96
          ) {
            // Stumped when charging out of crease on an advance swing & missing!
            scatterStumps(1, 1);
            handleDismissal('🧤 OUT! STUMPED!', 1);
            engine.phase = 'celebrate';
            engine.phaseTimer = 46;
          }
        }

        // Carry legal miss smoothly all the way into Keeper Crocodile's gloves behind stumps
        const pastKeeper = endSign === 1 ? b.z >= CRICKET_STUMPS_Z + 1.45 : b.z <= -(CRICKET_STUMPS_Z + 1.45);
        if (engine.phase === 'flight' && pastKeeper) {
          b.vx = 0;
          b.vy = 0;
          b.vz = 0;
          b.x = engine.keeper.x;
          b.z = engine.keeper.z - endSign * 0.28;
          b.y = 0.68;
          if (engine.mode === 'bat') engine.ballsFaced += 1;
          if (!b.isNoBallDelivery) {
            pushRecentBall('•');
            completeLegalDelivery();
            engine.lastShotText = '🧤 KEEPER CATCHES CLEANLY';
          }
          engine.phase = 'celebrate';
          engine.phaseTimer = 42;
        }
      }
    } else if (engine.phase === 'hit_flight') {
      const b = engine.ball;
      b.trail.unshift({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 16) b.trail.pop();

      const wasAirborne = !b.bounced;
      b.vy -= GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      if (b.y <= 0.13) {
        b.y = 0.13;
        if (Math.abs(b.vy) > 0.045) {
          b.vy = Math.abs(b.vy) * 0.38;
          b.vx *= 0.96;
          b.vz *= 0.96;
        } else {
          b.vy = 0;
          b.vx *= 0.982;
          b.vz *= 0.982;
        }
        b.bounced = true;
      } else if (b.bounced && b.y <= 0.2) {
        b.vx *= 0.982;
        b.vz *= 0.982;
      }

      updateRunnersPhysics(dt);

      let nearestIdx = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < engine.fielders.length; i++) {
        const f = engine.fielders[i];
        const d = Math.hypot(f.x - b.x, f.z - b.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestIdx = i;
        }
      }
      engine.fieldingState.activeFielderIdx = nearestIdx;
      const chaser = engine.fielders[nearestIdx];
      const ballStopped = b.bounced && Math.hypot(b.vx, b.vz) < 0.08;
      if (chaser && nearestDist > 0.2) {
        const chaseMult = ballStopped ? 1.55 : 1.05;
        chaser.x += ((b.x - chaser.x) / nearestDist) * FIELDER_CHASE_SPEED * chaseMult * dt;
        chaser.z += ((b.z - chaser.z) / nearestDist) * FIELDER_CHASE_SPEED * chaseMult * dt;
        chaser.runPhase += 0.36 * dt;
      }

      // Catch Out Check ONLY if actually airborne (!b.bounced)
      if (wasAirborne && !b.bounced && b.y <= 2.25 && nearestDist < 1.8) {
        if (engine.freeHit || b.isNoBallDelivery) {
          b.bounced = true;
          b.vy = 0.04;
          b.vx *= 0.25;
          b.vz *= 0.25;
          engine.events.push({ type: 'info', text: '🔥 CAUGHT ON FREE HIT — NOT OUT!' });
        } else {
          chaser.hasBall = true;
          handleDismissal('🙌 CAUGHT OUT!', engine.mode === 'bat' ? 1 : -1);
          engine.phase = 'celebrate';
          engine.phaseTimer = 56;
          const evs = engine.events;
          engine.events = [];
          return evs;
        }
      }

      const distCenter = Math.hypot(b.x, b.z);
      if (!b.crossBoundary && distCenter >= CRICKET_BOUNDARY_R) {
        b.crossBoundary = true;
        engine.runners.isRunning = false;
        if (engine.mode === 'bat') {
          if (!b.bounced) {
            setUmpireSignal('six');
            recordRunsAndScore(Math.max(6, engine.runners.runsThisBall), '💥 MASSIVE SIX!', true, true, true);
          } else {
            setUmpireSignal('four');
            recordRunsAndScore(Math.max(4, engine.runners.runsThisBall), '⚡ CRACKING FOUR!', true, false, true);
          }
        } else {
          engine.lastShotText = '🤖 AI HIT BOUNDARY';
          completeLegalDelivery();
        }
        engine.phase = 'celebrate';
        engine.phaseTimer = 56;
      } else if (b.bounced && (nearestDist < 1.35 || (b.y <= 0.16 && Math.hypot(b.vx, b.vz) < 0.045 && nearestDist < 4.5))) {
        chaser.hasBall = true;
        chaser.throwTimer = 1.0;
        b.x = chaser.x;
        b.z = chaser.z;
        b.y = 0.95;
        engine.fieldingState.ballSettled = true;

        // ALWAYS return throw directly toward Bowler Stumps (-CRICKET_STUMPS_Z) or Keeper Stumps (+CRICKET_STUMPS_Z)
        const r = engine.runners;
        const activeRunTarget = r.strikerAtFarEnd ? -CRICKET_STUMPS_Z : CRICKET_STUMPS_Z;
        const closerEndStumps = b.z < 0 ? -CRICKET_STUMPS_Z : CRICKET_STUMPS_Z;
        const tz = r.isRunning || (r.progress > 0.04 && r.progress < 0.96) ? activeRunTarget : closerEndStumps;

        engine.fieldingState.throwTargetZ = tz;
        const distThrow = Math.max(1.2, Math.hypot(-b.x, tz - b.z));
        const framesToStumps = Math.max(4, distThrow / THROW_SPEED);
        b.vx = (-b.x / distThrow) * THROW_SPEED;
        b.vz = ((tz - b.z) / distThrow) * THROW_SPEED;
        b.vy = (0.72 - b.y + 0.5 * 0.004 * framesToStumps * framesToStumps) / framesToStumps;
        engine.phase = 'returning';
        engine.events.push({
          type: 'throw',
          text: tz < 0 ? '🎯 THROW TO BOWLER STUMPS!' : '🎯 THROW TO KEEPER STUMPS!',
        });
      }
    } else if (engine.phase === 'returning') {
      const b = engine.ball;
      b.trail.unshift({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 12) b.trail.pop();

      b.vy -= 0.004 * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y = Math.max(0.28, b.y + b.vy * dt);

      for (const f of engine.fielders) {
        if (f.throwTimer > 0) f.throwTimer = Math.max(0, f.throwTimer - 0.1 * dt);
      }

      updateRunnersPhysics(dt);

      const tz = engine.fieldingState.throwTargetZ;
      const reachedStumps = Math.hypot(b.x, b.z - tz) < 0.95;
      const r = engine.runners;

      if (reachedStumps) {
        b.x = 0;
        b.z = tz;
        b.y = 0.72;
        b.vx = 0;
        b.vy = 0;
        b.vz = 0;
        const endSign = Math.sign(tz) || 1;
        if (engine.mode === 'bat' && r.isRunning && r.progress > 0.06 && r.progress < 0.94) {
          scatterStumps(Math.sign(b.vz) || endSign, endSign);
          if (r.runsThisBall > 0) {
            recordRunsAndScore(r.runsThisBall, `🏃 ${r.runsThisBall} +`, false, false, false);
          }
          handleDismissal('🏃 OUT! RUN OUT!', endSign);
        } else if (engine.mode === 'bat') {
          settleGroundHit();
        } else {
          completeLegalDelivery();
          engine.lastShotText = '🧤 CLEAN RETURN TO STUMPS';
        }
        engine.phase = 'celebrate';
        engine.phaseTimer = 44;
      }
    } else if (engine.phase === 'celebrate') {
      if (engine.aiBatter.swingTimer > 0) {
        engine.aiBatter.swingTimer = Math.max(0, engine.aiBatter.swingTimer - 0.08 * dt);
      }
      engine.phaseTimer -= dt;
      if (engine.phaseTimer <= 0) {
        engine.phase = 'idle';
        engine.phaseTimer = 26;
        resetStumps(engine.mode === 'bat' ? 1 : -1);
        resetRunners();
        resetFielders();
      }
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  return {
    engine,
    step,
    setMode,
    setDeliveryType,
    setShotStyle,
    toggleAdvance,
    toggleUnlimitedMode,
    swingBat,
    setAimAngle,
    launchDelivery,
    requestRun,
    cancelRun,
  };
}
