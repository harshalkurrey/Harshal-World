export const ZOMBIE_HALF_W = 18;
export const ZOMBIE_HALF_D = 18;
export const ZOMBIE_MAX_LEVEL = 100;
export const ZOMBIE_UNLOCK_KEY = 'hw_zombie_unlocked_level';

export function loadZombieUnlockedLevel() {
  try {
    if (typeof localStorage === 'undefined') return 1;
    const raw = parseInt(localStorage.getItem(ZOMBIE_UNLOCK_KEY) || '1', 10);
    if (Number.isNaN(raw)) return 1;
    return Math.max(1, Math.min(ZOMBIE_MAX_LEVEL, raw));
  } catch {
    return 1;
  }
}

export function saveZombieUnlockedLevel(levelNum) {
  try {
    if (typeof localStorage === 'undefined') return 1;
    const prev = loadZombieUnlockedLevel();
    const next = Math.max(prev, Math.max(1, Math.min(ZOMBIE_MAX_LEVEL, Math.floor(levelNum))));
    localStorage.setItem(ZOMBIE_UNLOCK_KEY, String(next));
    return next;
  } catch {
    return 1;
  }
}

const GRAVITY = 0.0135;
const JUMP_VY = 0.255;

export const ARENA_CRATES = [
  { x: -6.5, z: -6.5, w: 2.2, h: 0.9, d: 2.2 },
  { x: 6.5, z: -6.5, w: 2.2, h: 0.9, d: 2.2 },
  { x: -6.5, z: 6.5, w: 2.2, h: 0.9, d: 2.2 },
  { x: 6.5, z: 6.5, w: 2.2, h: 0.9, d: 2.2 },
  { x: 0, z: -10.5, w: 3.2, h: 1.05, d: 1.8 },
  { x: -10.5, z: 0, w: 1.8, h: 1.05, d: 3.2 },
  { x: 10.5, z: 0, w: 1.8, h: 1.05, d: 3.2 },
];

export const WEAPON_CATALOG = {
  rifle: {
    id: 'rifle',
    slotType: 'primary',
    tier: 1,
    name: 'M4 Assault Rifle',
    shortName: 'RIFLE',
    damage: 25,
    cooldown: 8,
    magSize: 30,
    startReserve: 120,
    spread: 0.018,
    pellets: 1,
    speed: 0.98,
    color: '#f59e0b',
    auto: true,
  },
  pistol: {
    id: 'pistol',
    slotType: 'secondary',
    tier: 1,
    name: 'Tactical Pistol',
    shortName: 'PISTOL',
    damage: 20,
    cooldown: 14,
    magSize: 12,
    startReserve: Infinity,
    spread: 0.01,
    pellets: 1,
    speed: 0.92,
    color: '#06b6d4',
    auto: true,
  },
  smg: {
    id: 'smg',
    slotType: 'primary',
    tier: 2,
    name: 'Vector Rapid SMG',
    shortName: 'SMG ⚡',
    damage: 23,
    cooldown: 5,
    magSize: 42,
    startReserve: 168,
    spread: 0.032,
    pellets: 1,
    speed: 1.02,
    color: '#8b5cf6',
    auto: true,
  },
  shotgun: {
    id: 'shotgun',
    slotType: 'primary',
    tier: 3,
    name: 'Striker 12G Shotgun',
    shortName: 'SHOTGUN 💥',
    damage: 19,
    cooldown: 24,
    magSize: 8,
    startReserve: 40,
    spread: 0.095,
    pellets: 5,
    speed: 0.88,
    color: '#ef4444',
    auto: false,
  },
  carbine: {
    id: 'carbine',
    slotType: 'primary',
    tier: 4,
    name: 'Apex Precision Carbine',
    shortName: 'CARBINE 🎯',
    damage: 52,
    cooldown: 10,
    magSize: 24,
    startReserve: 120,
    spread: 0.008,
    pellets: 1,
    speed: 1.18,
    color: '#10b981',
    auto: true,
  },
  plasma: {
    id: 'plasma',
    slotType: 'primary',
    tier: 5,
    name: 'Hyper Plasma Rifle',
    shortName: 'PLASMA 🔥',
    damage: 66,
    cooldown: 6,
    magSize: 50,
    startReserve: 200,
    spread: 0.012,
    pellets: 1,
    speed: 1.25,
    color: '#ec4899',
    auto: true,
  },
};

export const ZOMBIE_TIERS = {
  easy: { label: 'Easy', color: '#14532d', body: '#166534', scale: 1.0, hp: 42, speed: 0.052, damage: 8, pts: 15 },
  medium: { label: 'Medium', color: '#1e3a8a', body: '#1d4ed8', scale: 1.12, hp: 85, speed: 0.058, damage: 12, pts: 28 },
  hard: { label: 'Hard', color: '#7c2d12', body: '#9a3412', scale: 1.24, hp: 145, speed: 0.064, damage: 16, pts: 45 },
  expert: { label: 'Expert', color: '#3b0764', body: '#581c87', scale: 1.34, hp: 235, speed: 0.072, damage: 22, pts: 75 },
  boss: { label: 'BOSS', color: '#090d16', body: '#881337', scale: 2.05, hp: 520, speed: 0.054, damage: 28, pts: 250 },
};

export function getZombieLevelConfig(lvlInput = 1) {
  const numeric = Number.isFinite(Number(lvlInput)) ? Number(lvlInput) : 1;
  const level = Math.max(0, Math.min(ZOMBIE_MAX_LEVEL, Math.floor(numeric)));

  if (level === 0) {
    return {
      level: 0,
      tierLabel: 'TUTORIAL',
      tierColor: '#0284c7',
      hasBoss: false,
      totalZombies: 999,
      maxAlive: 6,
      spawnInterval: 999999,
      hpMult: 0.75,
      speedMult: 0.65,
      allowedTiers: ['easy'],
      allowedRoles: ['walker'],
    };
  }

  let tierLabel = 'EASY';
  let tierColor = '#10b981';
  if (level >= 86) {
    tierLabel = 'NIGHTMARE';
    tierColor = '#e11d48';
  } else if (level >= 61) {
    tierLabel = 'EXPERT';
    tierColor = '#9333ea';
  } else if (level >= 36) {
    tierLabel = 'HARD';
    tierColor = '#f59e0b';
  } else if (level >= 16) {
    tierLabel = 'MEDIUM';
    tierColor = '#0ea5e9';
  }

  const hasBoss = level % 5 === 0 || level === 100;
  const totalZombies = 5 + Math.floor(level * 0.42);
  const maxAlive = Math.min(18, 4 + Math.floor(level / 5));
  const spawnInterval = Math.max(18, 70 - level * 0.5);
  const hpMult = 1 + (level - 1) * 0.065;
  const speedMult = 1 + Math.min(0.85, (level - 1) * 0.008);

  const allowedTiers = ['easy'];
  if (level >= 10) allowedTiers.push('medium');
  if (level >= 28) allowedTiers.push('hard');
  if (level >= 52) allowedTiers.push('expert');

  const allowedRoles = ['walker', 'katana'];
  if (level >= 2) allowedRoles.push('archer');
  if (level >= 4) allowedRoles.push('bomber');

  return {
    level,
    tierLabel,
    tierColor,
    hasBoss,
    totalZombies,
    maxAlive,
    spawnInterval,
    hpMult,
    speedMult,
    allowedTiers,
    allowedRoles,
  };
}

function makeWeaponInstance(catalogId) {
  const spec = WEAPON_CATALOG[catalogId] || WEAPON_CATALOG.rifle;
  return {
    ...spec,
    ammoInMag: spec.magSize,
    reserveAmmo: spec.startReserve,
  };
}

export function createZombieEngine(difficultyProfile = 'beginner', initialLevel = 1) {
  const profileSpeedMult =
    difficultyProfile === 'pro' ? 1.12 : difficultyProfile === 'intermediate' ? 1.04 : 1.0;

  const initialLvlCfg = getZombieLevelConfig(initialLevel);

  const engine = {
    difficultyProfile,
    profileSpeedMult,
    currentLevel: initialLvlCfg.level,
    levelConfig: initialLvlCfg,
    score: 0,
    totalKills: 0,
    levelKills: 0,
    spawnedInLevel: 0,
    bossSpawnedInLevel: false,
    spawnTimer: 28,
    levelClear: false,
    dead: false,
    frames: 0,
    player: {
      x: 0,
      y: 0,
      z: 3.5,
      vy: 0,
      grounded: true,
      yaw: 0,
      pitch: 0,
      hp: 100,
      maxHp: 100,
      radius: 0.5,
      invulnTimer: 0,
      shootCooldown: 0,
      reloadTimer: 0,
      recoil: 0,
      muzzleFlash: 0,
      walkPhase: 0,
      activeSlot: 0, // 0 = Rifle/Primary, 1 = Pistol/Secondary
      weapons: [makeWeaponInstance('rifle'), makeWeaponInstance('pistol')],
      medikits: 1,
      hasScope: false,
      scopeZoom: 1.0,
      scoped: false,
    },
    bullets: [],
    enemyProjectiles: [],
    zombies: [],
    dyingZombies: [],
    lootDrops: [],
    explosions: [],
    nextId: 1,
    events: [],
  };

  function getActiveWeapon() {
    return engine.player.weapons[engine.player.activeSlot];
  }

  function startLevel(lvlNum, { preserveLoadout = true } = {}) {
    const cfg = getZombieLevelConfig(lvlNum);
    engine.currentLevel = cfg.level;
    engine.levelConfig = cfg;
    engine.levelKills = 0;
    engine.spawnedInLevel = 0;
    engine.bossSpawnedInLevel = false;
    engine.spawnTimer = 24;
    engine.levelClear = false;
    engine.zombies = [];
    engine.dyingZombies = [];
    engine.bullets = [];
    engine.enemyProjectiles = [];
    engine.lootDrops = [];
    engine.explosions = [];

    const p = engine.player;
    p.x = 0;
    p.y = 0;
    p.z = 3.5;
    p.vy = 0;
    p.yaw = 0;
    p.pitch = 0;
    p.grounded = true;
    p.invulnTimer = 45;
    p.reloadTimer = 0;
    p.muzzleFlash = 0;

    if (!preserveLoadout) {
      p.hp = 100;
      p.maxHp = 100;
      p.medikits = 1;
      p.hasScope = false;
      p.scopeZoom = 1.0;
      p.scoped = false;
      p.activeSlot = 0;
      p.weapons = [makeWeaponInstance('rifle'), makeWeaponInstance('pistol')];
      engine.score = 0;
      engine.totalKills = 0;
      engine.dead = false;
    } else {
      p.hp = Math.min(p.maxHp, p.hp + 20);
    }

    spawnInitialWave();

    engine.events.push({
      type: 'levelStart',
      level: cfg.level,
      tierLabel: cfg.tierLabel,
      text: `⚡ LEVEL ${cfg.level} (${cfg.tierLabel})`,
    });
  }

  function switchWeapon(slotIdx) {
    if (engine.dead) return false;
    if (slotIdx !== 0 && slotIdx !== 1) return false;
    if (engine.player.activeSlot === slotIdx) return false;
    engine.player.activeSlot = slotIdx;
    engine.player.reloadTimer = 0;
    const w = getActiveWeapon();
    engine.events.push({
      type: 'weaponSwitch',
      slot: slotIdx,
      weaponName: w.name,
      text: `🔫 ${w.shortName}`,
    });
    return true;
  }

  function reloadWeapon() {
    if (engine.dead) return false;
    const p = engine.player;
    const w = getActiveWeapon();
    if (p.reloadTimer > 0) return false;
    if (w.ammoInMag >= w.magSize) return false;
    if (w.reserveAmmo !== Infinity && w.reserveAmmo <= 0) return false;
    p.reloadTimer = 32;
    engine.events.push({ type: 'reload', weaponName: w.shortName });
    return true;
  }

  function jump() {
    if (engine.dead) return false;
    const p = engine.player;
    if (!p.grounded) return false;
    p.vy = JUMP_VY;
    p.grounded = false;
    engine.events.push({ type: 'jump' });
    return true;
  }

  function useMedikit() {
    const p = engine.player;
    if (engine.dead || p.medikits <= 0 || p.hp >= p.maxHp) return false;
    p.medikits -= 1;
    p.hp = Math.min(p.maxHp, p.hp + 45);
    engine.events.push({
      type: 'heal',
      hp: p.hp,
      text: '💊 +45 HP HEALED!',
    });
    return true;
  }

  function toggleScope(forceState) {
    const p = engine.player;
    if (!p.hasScope) {
      engine.events.push({
        type: 'info',
        text: '🔭 Kill zombies to loot a Scope first!',
      });
      return false;
    }
    p.scoped = forceState !== undefined ? Boolean(forceState) : !p.scoped;
    engine.events.push({ type: 'scopeToggle', scoped: p.scoped });
    return p.scoped;
  }

  function rotateAim(dYaw, dPitch = 0) {
    const p = engine.player;
    p.yaw += dYaw;
    p.pitch = Math.max(-0.55, Math.min(0.5, p.pitch + dPitch));
  }

  function aimTowardPoint(wx, wz, wy = 1.0) {
    const p = engine.player;
    const dx = wx - p.x;
    const dz = wz - p.z;
    const horiz = Math.hypot(dx, dz) || 1;
    p.yaw = Math.atan2(-dx, -dz);
    const dy = wy - (p.y + 1.35);
    p.pitch = Math.max(-0.5, Math.min(0.45, Math.atan2(dy, horiz)));
  }

  function fire() {
    if (engine.dead || engine.levelClear) return false;
    const p = engine.player;
    if (p.shootCooldown > 0 || p.reloadTimer > 0) return false;
    const w = getActiveWeapon();

    if (w.ammoInMag <= 0) {
      if (w.reserveAmmo === Infinity || w.reserveAmmo > 0) {
        reloadWeapon();
      } else {
        engine.events.push({ type: 'emptyClick' });
        switchWeapon(1);
        engine.events.push({ type: 'info', text: '⚠️ Primary Empty! Switched to Pistol' });
      }
      return false;
    }

    w.ammoInMag -= 1;
    p.shootCooldown = w.cooldown;
    p.recoil = 1.0;
    p.muzzleFlash = 1.0;

    // Aim vector from yaw & pitch (yaw=0 faces -Z)
    const cosP = Math.cos(p.pitch);
    const baseDx = -Math.sin(p.yaw) * cosP;
    const baseDy = Math.sin(p.pitch);
    const baseDz = -Math.cos(p.yaw) * cosP;

    const spreadScale = p.scoped ? w.spread * 0.25 : w.spread;

    for (let i = 0; i < w.pellets; i++) {
      const sx = baseDx + (Math.random() - 0.5) * spreadScale;
      const sy = baseDy + (Math.random() - 0.5) * spreadScale * 0.5;
      const sz = baseDz + (Math.random() - 0.5) * spreadScale;
      const len = Math.hypot(sx, sy, sz) || 1;
      engine.bullets.push({
        id: engine.nextId++,
        x: p.x + (sx / len) * 0.75,
        y: p.y + 1.32 + (sy / len) * 0.4,
        z: p.z + (sz / len) * 0.75,
        vx: (sx / len) * w.speed,
        vy: (sy / len) * w.speed,
        vz: (sz / len) * w.speed,
        damage: w.damage,
        color: w.color,
        radius: 0.16,
        life: 62,
      });
    }

    engine.events.push({ type: 'shoot', weapon: w.id });

    if (w.ammoInMag <= 0 && (w.reserveAmmo === Infinity || w.reserveAmmo > 0)) {
      reloadWeapon();
    }
    return true;
  }

  function pickTierForLevel(cfg) {
    const roll = Math.random();
    if (cfg.level >= 65 && roll < 0.35) return 'expert';
    if (cfg.level >= 36 && roll < 0.45) return cfg.allowedTiers.includes('hard') ? 'hard' : 'medium';
    if (cfg.level >= 16 && roll < 0.55) return 'medium';
    return cfg.allowedTiers[Math.floor(Math.random() * cfg.allowedTiers.length)];
  }

  function spawnZombie(forceBoss = false, customPos = null) {
    const cfg = engine.levelConfig;
    if (!forceBoss && engine.zombies.length >= cfg.maxAlive) return;
    if (engine.spawnedInLevel >= cfg.totalZombies) return;

    const tierKey = forceBoss ? 'boss' : pickTierForLevel(cfg);
    const tierSpec = ZOMBIE_TIERS[tierKey];
    const role = forceBoss
      ? 'boss'
      : cfg.allowedRoles[Math.floor(Math.random() * cfg.allowedRoles.length)];

    let x;
    let z;
    if (customPos) {
      x = customPos.x;
      z = customPos.z;
    } else {
      // Spawn mostly within visible forward/flank arcs relative to hero facing
      const p = engine.player;
      const forwardBias = Math.random() < 0.78;
      const offsetAng = forwardBias
        ? (Math.random() - 0.5) * (Math.PI * 1.15)
        : Math.PI + (Math.random() - 0.5) * 1.4;
      const spawnDir = p.yaw + offsetAng;
      const dist = 12.5 + Math.random() * 4.2;
      x = Math.max(-ZOMBIE_HALF_W + 0.8, Math.min(ZOMBIE_HALF_W - 0.8, p.x - Math.sin(spawnDir) * dist));
      z = Math.max(-ZOMBIE_HALF_D + 0.8, Math.min(ZOMBIE_HALF_D - 0.8, p.z - Math.cos(spawnDir) * dist));
    }

    const maxHp = Math.round(
      (tierSpec.hp + (forceBoss ? cfg.level * 28 : 0)) * (forceBoss ? 1 : cfg.hpMult)
    );
    const roleSpeedBonus =
      role === 'katana' ? 1.32 : role === 'bomber' ? 1.24 : role === 'archer' ? 0.9 : 1.0;

    engine.spawnedInLevel += 1;
    engine.zombies.push({
      id: engine.nextId++,
      tier: tierKey,
      tierLabel: tierSpec.label,
      role, // 'walker' | 'katana' | 'archer' | 'bomber' | 'boss'
      color: tierSpec.color,
      bodyColor: tierSpec.body,
      scale: tierSpec.scale,
      radius: 0.46 * tierSpec.scale,
      x,
      y: 0,
      z,
      yaw: 0,
      hp: maxHp,
      maxHp,
      pts: tierSpec.pts + cfg.level * 2,
      damage: tierSpec.damage,
      speed: tierSpec.speed * roleSpeedBonus * cfg.speedMult * engine.profileSpeedMult,
      attackCooldown: 40,
      slashAnim: 0,
      fuseGlow: 0,
      hitFlash: 0,
      hitStagger: 0,
      shamblePhase: Math.random() * Math.PI * 2,
      strafeSign: Math.random() < 0.5 ? -1 : 1,
    });

    if (forceBoss) {
      engine.events.push({
        type: 'bossSpawn',
        text: `👑 LEVEL ${cfg.level} BOSS APPROACHES!`,
      });
    }
  }

  function spawnInitialWave() {
    if (engine.currentLevel === 0) return;
    const frontSlots = [
      { x: 0, z: -7.5 },
      { x: -4.2, z: -9.5 },
      { x: 4.2, z: -9.5 },
    ];
    for (const pos of frontSlots) {
      if (engine.spawnedInLevel < engine.levelConfig.totalZombies) {
        spawnZombie(false, pos);
      }
    }
  }

  function spawnTutorialTarget(mode = 'practice') {
    const p = engine.player;
    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);
    const tx = Math.max(-ZOMBIE_HALF_W + 2, Math.min(ZOMBIE_HALF_W - 2, p.x + fwdX * 8.5));
    const tz = Math.max(-ZOMBIE_HALF_D + 2, Math.min(ZOMBIE_HALF_D - 2, p.z + fwdZ * 8.5));

    if (mode === 'loot') {
      engine.lootDrops.push(
        { id: engine.nextId++, type: 'medikit', x: p.x + fwdX * 3.0 - 1.2, z: p.z + fwdZ * 3.0, lifeFrames: 3600, bob: 0 },
        { id: engine.nextId++, type: 'scope', x: p.x + fwdX * 3.0, z: p.z + fwdZ * 3.0, lifeFrames: 3600, bob: 1 },
        { id: engine.nextId++, type: 'gun', gunId: 'smg', x: p.x + fwdX * 3.0 + 1.2, z: p.z + fwdZ * 3.0, lifeFrames: 3600, bob: 2 }
      );
      return;
    }

    const isBomber = mode === 'bomber';
    const spec = isBomber ? ZOMBIE_TIERS.medium : ZOMBIE_TIERS.easy;
    engine.zombies.push({
      id: engine.nextId++,
      tier: isBomber ? 'medium' : 'easy',
      tierLabel: isBomber ? 'Bomber Drill' : 'Target',
      role: isBomber ? 'bomber' : 'walker',
      color: spec.color,
      bodyColor: spec.body,
      scale: spec.scale,
      radius: 0.46 * spec.scale,
      x: tx,
      y: 0,
      z: tz,
      yaw: 0,
      hp: isBomber ? 40 : 42,
      maxHp: isBomber ? 40 : 42,
      pts: 15,
      damage: isBomber ? 4 : 2,
      speed: isBomber ? 0.024 : 0.015,
      attackCooldown: 120,
      slashAnim: 0,
      fuseGlow: 0,
      hitFlash: 0,
      hitStagger: 0,
      shamblePhase: 0,
      strafeSign: 1,
    });
  }

  function spawnLoot(x, z, tierKey) {
    const isBoss = tierKey === 'boss';
    const isElite = tierKey === 'expert' || tierKey === 'hard';
    if (!isBoss && !isElite && Math.random() > 0.65) return;

    const dropCount = isBoss ? 3 : 1;
    for (let i = 0; i < dropCount; i++) {
      let type = 'ammo';
      if (isBoss) {
        type = i === 0 ? 'gun' : i === 1 ? 'medikit' : 'scope';
      } else {
        const roll = Math.random();
        if (roll < 0.30) type = 'medikit';
        else if (roll < 0.58) type = 'ammo';
        else if (roll < 0.78) type = 'scope';
        else type = 'gun';
      }

      let gunId = null;
      if (type === 'gun') {
        const lvl = engine.currentLevel;
        if (lvl >= 35 && Math.random() < 0.35) gunId = 'plasma';
        else if (lvl >= 18 && Math.random() < 0.45) gunId = 'carbine';
        else if (lvl >= 6 && Math.random() < 0.55) gunId = 'shotgun';
        else gunId = 'smg';
      }

      engine.lootDrops.push({
        id: engine.nextId++,
        type,
        gunId,
        x: x + (Math.random() - 0.5) * 1.1,
        z: z + (Math.random() - 0.5) * 1.1,
        lifeFrames: 900,
        bob: Math.random() * Math.PI * 2,
      });
    }
  }

  function triggerBomberExplosion(bx, bz, radius = 3.5, baseDamage = 26) {
    engine.explosions.push({ x: bx, z: bz, radius, age: 0, maxAge: 24 });
    engine.events.push({ type: 'explosion', x: bx, z: bz, color: '#ef4444' });

    const p = engine.player;
    const distP = Math.hypot(p.x - bx, p.z - bz);
    if (distP < radius && p.y < 1.25 && p.invulnTimer <= 0) {
      const falloff = Math.max(0.45, 1 - distP / radius);
      const dmg = Math.round(baseDamage * falloff);
      p.hp = Math.max(0, p.hp - dmg);
      p.invulnTimer = 42;
      engine.events.push({ type: 'playerHit', x: p.x, z: p.z, dmg, text: `💣 BOOM -${dmg} HP!` });
      if (p.hp <= 0) {
        engine.dead = true;
        engine.events.push({ type: 'gameover', score: engine.score });
      }
    }

    // Chain blast hits nearby zombies!
    for (let i = engine.zombies.length - 1; i >= 0; i--) {
      const z = engine.zombies[i];
      if (Math.hypot(z.x - bx, z.z - bz) < radius) {
        z.hp -= 55;
        z.hitFlash = 10;
      }
    }
  }

  function damagePlayer(dmg, label = 'HIT!') {
    const p = engine.player;
    if (p.invulnTimer > 0 || engine.dead) return;
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 36;
    engine.events.push({
      type: 'playerHit',
      x: p.x,
      z: p.z,
      dmg,
      text: `${label} -${dmg} HP`,
    });
    if (p.hp <= 0) {
      engine.dead = true;
      engine.events.push({ type: 'gameover', score: engine.score });
    }
  }

  function getCrateFloorY(x, z, currY) {
    let supportY = 0;
    for (const c of ARENA_CRATES) {
      const hw = c.w / 2 + 0.35;
      const hd = c.d / 2 + 0.35;
      if (Math.abs(x - c.x) <= hw && Math.abs(z - c.z) <= hd && currY >= c.h - 0.35) {
        if (c.h > supportY) supportY = c.h;
      }
    }
    return supportY;
  }

  function resolveCrateHorizontal(x, z, y, radius) {
    let rx = x;
    let rz = z;
    for (const c of ARENA_CRATES) {
      if (y >= c.h - 0.15) continue; // Standing on top of crate
      const hw = c.w / 2 + radius;
      const hd = c.d / 2 + radius;
      const dx = rx - c.x;
      const dz = rz - c.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const penX = hw - Math.abs(dx);
        const penZ = hd - Math.abs(dz);
        if (penX < penZ) {
          rx += dx >= 0 ? penX : -penX;
        } else {
          rz += dz >= 0 ? penZ : -penZ;
        }
      }
    }
    return { x: rx, z: rz };
  }

  function step(deltaMs, input = {}) {
    if (engine.dead || engine.levelClear) return [];
    const dt = Math.min(deltaMs, 64) / 16.6667;
    engine.frames += dt;

    const p = engine.player;
    const wasAirborne = !p.grounded;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.shootCooldown > 0) p.shootCooldown = Math.max(0, p.shootCooldown - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - 0.14 * dt);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - 0.24 * dt);

    if (p.reloadTimer > 0) {
      p.reloadTimer = Math.max(0, p.reloadTimer - dt);
      if (p.reloadTimer === 0) {
        const w = getActiveWeapon();
        const need = w.magSize - w.ammoInMag;
        if (w.reserveAmmo === Infinity) {
          w.ammoInMag = w.magSize;
        } else {
          const load = Math.min(need, w.reserveAmmo);
          w.ammoInMag += load;
          w.reserveAmmo -= load;
        }
        engine.events.push({ type: 'reloaded', weaponName: w.shortName });
      }
    }

    // Optional keyboard look (Q/E)
    if (input.turnLeft) p.yaw += 0.048 * dt;
    if (input.turnRight) p.yaw -= 0.048 * dt;

    // Camera-relative movement (yaw=0 faces -Z, right is +X)
    let moveFwd = 0;
    let moveRight = 0;
    if (input.forward) moveFwd += 1;
    if (input.backward) moveFwd -= 1;
    if (input.right) moveRight += 1;
    if (input.left) moveRight -= 1;

    if (moveFwd !== 0 && moveRight !== 0) {
      const inv = 1 / Math.SQRT2;
      moveFwd *= inv;
      moveRight *= inv;
    }

    const runSpd = (p.scoped ? 0.095 : 0.145) * dt;
    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);

    let nextX = p.x + (fwdX * moveFwd + rightX * moveRight) * runSpd;
    let nextZ = p.z + (fwdZ * moveFwd + rightZ * moveRight) * runSpd;
    nextX = Math.max(-ZOMBIE_HALF_W + 0.6, Math.min(ZOMBIE_HALF_W - 0.6, nextX));
    nextZ = Math.max(-ZOMBIE_HALF_D + 0.6, Math.min(ZOMBIE_HALF_D - 0.6, nextZ));

    const resolved = resolveCrateHorizontal(nextX, nextZ, p.y, p.radius);
    p.x = resolved.x;
    p.z = resolved.z;

    if (moveFwd !== 0 || moveRight !== 0) {
      p.walkPhase += 0.26 * dt;
    }

    // Vertical Jump & Crate Landing Physics
    if (input.jump) jump();
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;
    const floorY = getCrateFloorY(p.x, p.z, p.y);
    if (p.y <= floorY) {
      p.y = floorY;
      p.vy = 0;
      p.grounded = true;
      if (wasAirborne) {
        engine.events.push({ type: 'land', x: p.x, y: p.y, z: p.z });
      }
    } else {
      p.grounded = false;
    }

    if (input.fire) fire();

    // Level Wave Spawning (skipped in Tutorial mode 0)
    const cfg = engine.levelConfig;
    if (cfg.level > 0) {
      engine.spawnTimer -= dt;
      if (engine.spawnTimer <= 0 && engine.spawnedInLevel < cfg.totalZombies) {
        const shouldBoss =
          cfg.hasBoss &&
          !engine.bossSpawnedInLevel &&
          engine.spawnedInLevel >= cfg.totalZombies - 1;
        if (shouldBoss) engine.bossSpawnedInLevel = true;
        spawnZombie(shouldBoss);
        engine.spawnTimer = cfg.spawnInterval;
      }
    }

    // Update Explosions
    for (let i = engine.explosions.length - 1; i >= 0; i--) {
      engine.explosions[i].age += dt;
      if (engine.explosions[i].age >= engine.explosions[i].maxAge) {
        engine.explosions.splice(i, 1);
      }
    }

    // Player Bullets
    for (let i = engine.bullets.length - 1; i >= 0; i--) {
      const b = engine.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.life -= dt;

      // Crate block check
      let hitCrate = false;
      for (const c of ARENA_CRATES) {
        if (
          Math.abs(b.x - c.x) < c.w / 2 &&
          Math.abs(b.z - c.z) < c.d / 2 &&
          b.y <= c.h
        ) {
          hitCrate = true;
          break;
        }
      }

      if (
        hitCrate ||
        b.life <= 0 ||
        b.y < 0 ||
        Math.abs(b.x) > ZOMBIE_HALF_W + 2 ||
        Math.abs(b.z) > ZOMBIE_HALF_D + 2
      ) {
        engine.bullets.splice(i, 1);
      }
    }

    // Enemy Arrows / Boss Projectiles
    for (let i = engine.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = engine.enemyProjectiles[i];
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.z += ep.vz * dt;
      ep.life -= dt;

      // Hit crate
      let blocked = false;
      for (const c of ARENA_CRATES) {
        if (Math.abs(ep.x - c.x) < c.w / 2 && Math.abs(ep.z - c.z) < c.d / 2 && ep.y <= c.h) {
          blocked = true;
          break;
        }
      }
      if (blocked || ep.life <= 0 || ep.y < 0) {
        engine.enemyProjectiles.splice(i, 1);
        continue;
      }

      // Hit Player (checking 3D height so jumping over low arrows works!)
      const pBodyY = p.y + 0.9;
      if (
        Math.hypot(ep.x - p.x, ep.z - p.z) < p.radius + 0.24 &&
        Math.abs(ep.y - pBodyY) < 0.92
      ) {
        engine.enemyProjectiles.splice(i, 1);
        damagePlayer(ep.damage, '🏹 ARROW HIT!');
      }
    }

    // Dying Zombie Collapse Animations
    for (let i = engine.dyingZombies.length - 1; i >= 0; i--) {
      const dz = engine.dyingZombies[i];
      dz.progress += 0.055 * dt;
      if (dz.progress >= 1) {
        engine.dyingZombies.splice(i, 1);
      }
    }

    // Update Zombies & Collisions
    for (let i = engine.zombies.length - 1; i >= 0; i--) {
      const z = engine.zombies[i];
      z.shamblePhase += 0.16 * dt;
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.hitStagger > 0) z.hitStagger = Math.max(0, z.hitStagger - 0.12 * dt);
      if (z.attackCooldown > 0) z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      if (z.slashAnim > 0) z.slashAnim = Math.max(0, z.slashAnim - 0.1 * dt);
      if (z.role === 'bomber') z.fuseGlow = 0.5 + Math.sin(engine.frames * 0.25 + z.id) * 0.5;

      const toPx = p.x - z.x;
      const toPz = p.z - z.z;
      const dist = Math.hypot(toPx, toPz) || 1;
      z.yaw = Math.atan2(toPx, toPz);

      // Role AI movement + attack
      if (z.role === 'archer') {
        if (dist > 11.5) {
          z.x += (toPx / dist) * z.speed * dt;
          z.z += (toPz / dist) * z.speed * dt;
        } else if (dist < 6.5) {
          z.x -= (toPx / dist) * z.speed * 0.7 * dt;
          z.z -= (toPz / dist) * z.speed * 0.7 * dt;
        } else {
          z.x += (-toPz / dist) * z.strafeSign * z.speed * 0.65 * dt;
          z.z += (toPx / dist) * z.strafeSign * z.speed * 0.65 * dt;
        }

        if (z.attackCooldown <= 0 && dist < 24) {
          const arrowSpd = 0.29;
          const dy = p.y + 0.9 - 1.15;
          const totalDist = Math.hypot(toPx, dy, toPz) || 1;
          engine.enemyProjectiles.push({
            id: engine.nextId++,
            x: z.x,
            y: 1.15,
            z: z.z,
            vx: (toPx / totalDist) * arrowSpd,
            vy: (dy / totalDist) * arrowSpd,
            vz: (toPz / totalDist) * arrowSpd,
            damage: z.damage,
            color: '#f59e0b',
            life: 110,
          });
          z.attackCooldown = 95;
          engine.events.push({ type: 'enemyFire', role: 'archer' });
        }
      } else if (z.role === 'bomber') {
        z.x += (toPx / dist) * z.speed * dt;
        z.z += (toPz / dist) * z.speed * dt;
        if (dist < 1.95 && p.y < 1.35) {
          engine.zombies.splice(i, 1);
          engine.levelKills += 1;
          engine.totalKills += 1;
          triggerBomberExplosion(z.x, z.z, 3.6, Math.round(z.damage * 1.6));
          continue;
        }
      } else if (z.role === 'katana') {
        const dash = dist < 4.5 ? 1.35 : 1.0;
        if (dist > 1.35) {
          z.x += (toPx / dist) * z.speed * dash * dt;
          z.z += (toPz / dist) * z.speed * dash * dt;
        }
        if (dist < 2.25 && z.attackCooldown <= 0 && p.y < 1.5) {
          z.slashAnim = 1.0;
          z.attackCooldown = 48;
          engine.events.push({ type: 'enemyFire', role: 'katana' });
          damagePlayer(z.damage, '⚔️ KATANA SLASH!');
        }
      } else if (z.role === 'boss') {
        if (dist > 2.2) {
          z.x += (toPx / dist) * z.speed * dt;
          z.z += (toPz / dist) * z.speed * dt;
        }
        if (z.attackCooldown <= 0) {
          if (dist < 3.4 && p.y < 1.7) {
            z.slashAnim = 1.0;
            z.attackCooldown = 62;
            engine.events.push({ type: 'enemyFire', role: 'katana' });
            damagePlayer(z.damage, '👑 BOSS SMASH!');
          } else {
            // 3-arrow radial boss barrage
            for (const offsetAng of [-0.18, 0, 0.18]) {
              const baseAng = Math.atan2(toPx, toPz) + offsetAng;
              engine.enemyProjectiles.push({
                id: engine.nextId++,
                x: z.x,
                y: 1.85,
                z: z.z,
                vx: Math.sin(baseAng) * 0.28,
                vy: -0.02,
                vz: Math.cos(baseAng) * 0.28,
                damage: Math.round(z.damage * 0.65),
                color: '#e11d48',
                life: 115,
              });
            }
            z.attackCooldown = 85;
            engine.events.push({ type: 'enemyFire', role: 'boss' });
          }
        }
      } else {
        // walker
        if (dist > 1.05) {
          z.x += (toPx / dist) * z.speed * dt;
          z.z += (toPz / dist) * z.speed * dt;
        }
        if (dist < z.radius + p.radius + 0.35 && z.attackCooldown <= 0 && p.y < 1.3) {
          z.slashAnim = 1.0;
          z.attackCooldown = 52;
          engine.events.push({ type: 'enemyFire', role: 'walker' });
          damagePlayer(z.damage, '🧟 BITE!');
        }
      }

      z.x = Math.max(-ZOMBIE_HALF_W + 0.5, Math.min(ZOMBIE_HALF_W - 0.5, z.x));
      z.z = Math.max(-ZOMBIE_HALF_D + 0.5, Math.min(ZOMBIE_HALF_D - 0.5, z.z));

      // Bullet hits on this zombie (head/body vertical span)
      const zHeight = 1.78 * z.scale;
      for (let bi = engine.bullets.length - 1; bi >= 0; bi--) {
        const b = engine.bullets[bi];
        const hitR = z.radius + b.radius + 0.14;
        if (
          (b.x - z.x) ** 2 + (b.z - z.z) ** 2 <= hitR * hitR &&
          b.y >= 0 &&
          b.y <= zHeight + 0.3
        ) {
          engine.bullets.splice(bi, 1);
          const isHeadshot = b.y >= zHeight * 0.68;
          const dmg = isHeadshot ? Math.round(b.damage * 1.45) : b.damage;
          z.hp -= dmg;
          z.hitFlash = 8;
          z.hitStagger = 1.0;
          // Knock zombie slightly back along bullet velocity
          const bLen = Math.hypot(b.vx, b.vz) || 1;
          z.x += (b.vx / bLen) * 0.24;
          z.z += (b.vz / bLen) * 0.24;
          engine.events.push({
            type: 'zHit',
            x: z.x,
            y: b.y,
            z: z.z,
            headshot: isHeadshot,
            dmg,
          });
        }
      }

      if (z.hp <= 0) {
        engine.score += z.pts;
        engine.levelKills += 1;
        engine.totalKills += 1;
        engine.dyingZombies.push({
          id: z.id,
          x: z.x,
          y: z.y,
          z: z.z,
          yaw: z.yaw,
          scale: z.scale,
          color: z.color,
          bodyColor: z.bodyColor,
          progress: 0,
        });
        if (z.role === 'bomber') {
          triggerBomberExplosion(z.x, z.z, 3.3, 18);
        }
        spawnLoot(z.x, z.z, z.tier);
        engine.events.push({
          type: 'kill',
          x: z.x,
          z: z.z,
          pts: z.pts,
          role: z.role,
          tier: z.tier,
          color: z.color,
        });
        engine.zombies.splice(i, 1);
      }
    }

    // Loot Drops Pickup
    for (let i = engine.lootDrops.length - 1; i >= 0; i--) {
      const ld = engine.lootDrops[i];
      ld.bob += 0.08 * dt;
      ld.lifeFrames -= dt;
      if (ld.lifeFrames <= 0) {
        engine.lootDrops.splice(i, 1);
        continue;
      }

      if (Math.hypot(ld.x - p.x, ld.z - p.z) < 1.35) {
        let msg = '';
        if (ld.type === 'medikit') {
          if (p.hp <= 55) {
            p.hp = Math.min(p.maxHp, p.hp + 45);
            msg = '💊 MEDIKIT AUTO-HEAL +45 HP!';
          } else {
            p.medikits += 1;
            msg = `💊 +1 MEDIKIT (Total: ${p.medikits})`;
          }
        } else if (ld.type === 'ammo') {
          const primary = p.weapons[0];
          const add = Math.max(30, primary.magSize * 2);
          primary.reserveAmmo += add;
          msg = `🔋 +${add} AMMO (${primary.shortName})`;
        } else if (ld.type === 'scope') {
          if (!p.hasScope) {
            p.hasScope = true;
            p.scopeZoom = 2.0;
            msg = '🔭 SCOPE UNLOCKED! (F / Right-Click)';
          } else {
            p.scopeZoom = Math.min(3.2, Number((p.scopeZoom + 0.4).toFixed(1)));
            msg = `🔭 SCOPE UPGRADED (${p.scopeZoom}x)!`;
          }
        } else if (ld.type === 'gun') {
          const pickedSpec = WEAPON_CATALOG[ld.gunId] || WEAPON_CATALOG.smg;
          const currentPrimary = p.weapons[0];
          if (pickedSpec.tier >= currentPrimary.tier) {
            p.weapons[0] = makeWeaponInstance(pickedSpec.id);
            p.activeSlot = 0;
            msg = `🔫 LOOTED ${pickedSpec.name.toUpperCase()}!`;
          } else {
            currentPrimary.reserveAmmo += currentPrimary.magSize * 2;
            msg = `🔫 +${currentPrimary.magSize * 2} BONUS AMMO!`;
          }
        }
        engine.events.push({ type: 'loot', lootType: ld.type, x: ld.x, z: ld.z, text: msg });
        engine.lootDrops.splice(i, 1);
      }
    }

    // Level Clear Check (only Levels 1..100 auto-complete via kills)
    if (
      cfg.level > 0 &&
      !engine.dead &&
      engine.spawnedInLevel >= cfg.totalZombies &&
      engine.zombies.length === 0
    ) {
      engine.levelClear = true;
      const nextLevel = Math.min(ZOMBIE_MAX_LEVEL, engine.currentLevel + 1);
      const unlockedLevel = saveZombieUnlockedLevel(nextLevel);
      engine.events.push({
        type: 'levelClear',
        level: engine.currentLevel,
        nextLevel,
        unlockedLevel,
        score: engine.score,
        text: `🏆 LEVEL ${engine.currentLevel} CLEARED!`,
      });
    }

    const events = engine.events;
    engine.events = [];
    return events;
  }

  // Spawn opening visible front wave + announce initial level
  spawnInitialWave();
  engine.events.push({
    type: 'levelStart',
    level: initialLvlCfg.level,
    tierLabel: initialLvlCfg.tierLabel,
    text: `⚡ LEVEL ${initialLvlCfg.level} (${initialLvlCfg.tierLabel})`,
  });

  return {
    engine,
    step,
    startLevel,
    spawnTutorialTarget,
    fire,
    jump,
    switchWeapon,
    reloadWeapon,
    useMedikit,
    toggleScope,
    rotateAim,
    aimTowardPoint,
    getActiveWeapon,
  };
}
