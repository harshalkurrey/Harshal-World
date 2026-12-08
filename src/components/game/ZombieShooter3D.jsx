import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ARENA_CRATES,
  ZOMBIE_HALF_D,
  ZOMBIE_HALF_W,
  createZombieEngine,
  loadZombieUnlockedLevel,
  saveZombieUnlockedLevel,
} from '../../games/zombieEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting, responsiveFov } from './Scene3DBase.jsx';
import ZombieHUD from './ZombieHUD.jsx';

const MAX_ZOMBIES = 22;
const MAX_DYING = 14;
const MAX_BULLETS = 48;
const MAX_ENEMY_PROJ = 24;
const MAX_LOOT = 18;
const MAX_EXPLOSIONS = 6;
const MAX_PARTICLES = 84;

const LOOT_COLORS = {
  medikit: '#db2777',
  ammo: '#d97706',
  scope: '#0284c7',
  gun: '#6d28d9',
};

function ZombieArenaCourtyard() {
  const floorTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 18);
    return tex;
  }, []);

  useEffect(() => () => floorTex.dispose(), [floorTex]);

  return (
    <group>
      {/* Crisp Light Studio Ground with Dark Architectural Grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[ZOMBIE_HALF_W * 2 + 2, ZOMBIE_HALF_D * 2 + 2]} />
        <meshStandardMaterial map={floorTex} roughness={0.68} />
      </mesh>

      {/* Dark Graphite/Obsidian Perimeter Barriers contrasting sharply with white sky */}
      {[
        [0, -ZOMBIE_HALF_D - 0.5, ZOMBIE_HALF_W * 2 + 1.6, 0.55],
        [0, ZOMBIE_HALF_D + 0.5, ZOMBIE_HALF_W * 2 + 1.6, 0.55],
      ].map(([x, z, w, d], i) => (
        <group key={`tb-${i}`} position={[x, 0.75, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, 1.5, d]} />
            <meshStandardMaterial color="#0f172a" roughness={0.42} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[w, 0.08, d + 0.04]} />
            <meshStandardMaterial color="#7c3aed" emissive="#7c3aed" emissiveIntensity={0.3} />
          </mesh>
        </group>
      ))}
      {[
        [-ZOMBIE_HALF_W - 0.5, 0, 0.55, ZOMBIE_HALF_D * 2 + 1.0],
        [ZOMBIE_HALF_W + 0.5, 0, 0.55, ZOMBIE_HALF_D * 2 + 1.0],
      ].map(([x, z, w, d], i) => (
        <group key={`lr-${i}`} position={[x, 0.75, z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[w, 1.5, d]} />
            <meshStandardMaterial color="#0f172a" roughness={0.42} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[w + 0.04, 0.08, d]} />
            <meshStandardMaterial color="#0891b2" emissive="#0891b2" emissiveIntensity={0.28} />
          </mesh>
        </group>
      ))}

      {/* Dark Slate Jumpable Tactical Cover Crates */}
      {ARENA_CRATES.map((c, idx) => (
        <group key={idx} position={[c.x, c.h / 2, c.z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[c.w, c.h, c.d]} />
            <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.18} />
          </mesh>
          <mesh position={[0, c.h / 2 + 0.02, 0]}>
            <boxGeometry args={[c.w * 0.94, 0.04, c.d * 0.94]} />
            <meshStandardMaterial color="#334155" roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ZombieWorldScene({
  engineRef,
  keysRef,
  localKeysRef,
  pointerFireRef,
  pov,
  running,
  paused,
  onSyncHud,
  onSyncRadar,
  onGameEvent,
}) {
  const { camera } = useThree();

  const heroGroupRef = useRef(null);
  const legLRef = useRef(null);
  const legRRef = useRef(null);
  const tpsGunGroupRef = useRef(null);
  const tpsRifleBarrelRef = useRef(null);
  const tpsGunMatRef = useRef(null);
  const tpsMuzzleRef = useRef(null);

  const fpsRigRef = useRef(null);
  const fpsRifleBarrelRef = useRef(null);
  const fpsGunMatRef = useRef(null);
  const fpsMuzzleRef = useRef(null);

  const zombieRefs = useRef([]);
  const zombieBodyMats = useRef([]);
  const zombieHeadMats = useRef([]);
  const zombieHpBars = useRef([]);
  const katanaRefs = useRef([]);
  const bowRefs = useRef([]);
  const bomberRefs = useRef([]);
  const crownRefs = useRef([]);

  const dyingRefs = useRef([]);
  const dyingBodyMats = useRef([]);
  const dyingHeadMats = useRef([]);

  const bulletRefs = useRef([]);
  const bulletMats = useRef([]);
  const enemyProjRefs = useRef([]);
  const lootRefs = useRef([]);
  const lootMats = useRef([]);
  const explosionRefs = useRef([]);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);

  const prevSnapRef = useRef('');
  const radarTickRef = useRef(0);

  const emitBurst = useCallback((x, y, z, color, count = 12) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.05 + Math.random() * 0.2;
      pool.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 0.05 + Math.random() * 0.16,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.035 + Math.random() * 0.02,
        size: 0.11 + Math.random() * 0.12,
        color,
      });
    }
  }, []);

  useFrame((state, delta) => {
    const sim = engineRef.current;
    if (!sim) return;
    const { engine } = sim;
    const t = state.clock.elapsedTime;

    if (running && !paused && !engine.dead && !engine.levelClear) {
      const kG = keysRef?.current || {};
      const kL = localKeysRef.current || {};
      const isDown = (k) => Boolean(kG[k] || kL[k]);

      const events = sim.step(delta * 1000, {
        forward: Boolean(isDown('w') || isDown('W') || isDown('ArrowUp')),
        backward: Boolean(isDown('s') || isDown('S') || isDown('ArrowDown')),
        left: Boolean(isDown('a') || isDown('A') || isDown('ArrowLeft')),
        right: Boolean(isDown('d') || isDown('D') || isDown('ArrowRight')),
        turnLeft: Boolean(isDown('q') || isDown('Q')),
        turnRight: Boolean(isDown('e') || isDown('E')),
        jump: Boolean(isDown(' ') || isDown('Space')),
        fire: Boolean(pointerFireRef.current || isDown('FireTouch')),
      });

      for (const ev of events) {
        if (ev.type === 'shoot') {
          SFX.gunShot(ev.weapon);
        } else if (ev.type === 'emptyClick') {
          SFX.emptyClick();
        } else if (ev.type === 'weaponSwitch') {
          SFX.weaponSwitch();
        } else if (ev.type === 'reload') {
          SFX.reload();
        } else if (ev.type === 'scopeToggle') {
          SFX.scopeToggle(ev.scoped);
        } else if (ev.type === 'zHit') {
          SFX.zombieHit(ev.headshot);
          emitBurst(ev.x, ev.y, ev.z, ev.headshot ? '#f59e0b' : '#ef4444', ev.headshot ? 10 : 6);
        } else if (ev.type === 'kill') {
          SFX.zombieDie();
          emitBurst(ev.x, 1.0, ev.z, ev.color || '#14532d', 18);
        } else if (ev.type === 'enemyFire') {
          SFX.enemyFire(ev.role);
        } else if (ev.type === 'explosion') {
          SFX.explosion();
          emitBurst(ev.x, 0.9, ev.z, '#ef4444', 26);
        } else if (ev.type === 'loot') {
          SFX.lootPickup(ev.lootType);
          emitBurst(ev.x, 0.8, ev.z, LOOT_COLORS[ev.lootType] || '#6d28d9', 15);
        } else if (ev.type === 'heal') {
          SFX.lootPickup('medikit');
        } else if (ev.type === 'levelClear' || ev.type === 'bossSpawn') {
          SFX.levelUp();
        } else if (ev.type === 'playerHit') {
          SFX.playerHurt();
        } else if (ev.type === 'jump') {
          SFX.jump();
        } else if (ev.type === 'land') {
          SFX.land();
          emitBurst(ev.x, 0.1, ev.z, '#94a3b8', 6);
        }
        onGameEvent(ev);
      }

      const w = sim.getActiveWeapon();
      const bossZ = engine.zombies.find((z) => z.role === 'boss');
      const snap = {
        level: engine.currentLevel,
        tierLabel: engine.levelConfig.tierLabel,
        tierColor: engine.levelConfig.tierColor,
        score: engine.score,
        hp: engine.player.hp,
        waveRemaining:
          engine.levelConfig.totalZombies - engine.spawnedInLevel + engine.zombies.length,
        activeSlot: engine.player.activeSlot,
        primaryName: engine.player.weapons[0].shortName,
        primaryAmmo: engine.player.weapons[0].ammoInMag,
        primaryReserve: engine.player.weapons[0].reserveAmmo,
        secondaryName: engine.player.weapons[1].shortName,
        secondaryAmmo: engine.player.weapons[1].ammoInMag,
        activeAmmo: w.ammoInMag,
        activeReserve: w.reserveAmmo,
        medikits: engine.player.medikits,
        hasScope: engine.player.hasScope,
        scopeZoom: engine.player.scopeZoom,
        scoped: engine.player.scoped,
        reloading: engine.player.reloadTimer > 0,
        levelClear: engine.levelClear,
        bossHp: bossZ ? bossZ.hp : 0,
        bossMaxHp: bossZ ? bossZ.maxHp : 0,
      };
      const key = JSON.stringify(snap);
      if (key !== prevSnapRef.current) {
        prevSnapRef.current = key;
        onSyncHud(snap);
      }

      radarTickRef.current += delta;
      if (radarTickRef.current >= 0.08) {
        radarTickRef.current = 0;
        const p = engine.player;
        const cy = Math.cos(p.yaw);
        const sy = Math.sin(p.yaw);
        const dots = engine.zombies.map((z) => {
          const dx = z.x - p.x;
          const dz = z.z - p.z;
          const rx = Math.max(-1, Math.min(1, (dx * cy - dz * sy) / 18));
          const rz = Math.max(-1, Math.min(1, (dx * sy + dz * cy) / 18));
          return { rx, rz, isBoss: z.role === 'boss' };
        });
        onSyncRadar(dots);
      }
    }

    const p = engine.player;
    const activeWep = sim.getActiveWeapon();
    const isPrimary = p.activeSlot === 0;
    const isFirstPov = pov === 'first';
    const reloadTilt = p.reloadTimer > 0 ? -Math.sin((p.reloadTimer / 32) * Math.PI) * 0.68 : 0;

    // Update 3rd-person Hero Soldier (Dark Charcoal-Cobalt Armor + Recoil + Muzzle Flash)
    if (heroGroupRef.current) {
      heroGroupRef.current.visible = !isFirstPov && !engine.dead;
      heroGroupRef.current.position.set(p.x, p.y, p.z);
      heroGroupRef.current.rotation.y = p.yaw;
      if (legLRef.current && legRRef.current) {
        legLRef.current.rotation.x = p.grounded ? Math.sin(p.walkPhase) * 0.56 : 0.35;
        legRRef.current.rotation.x = p.grounded ? -Math.sin(p.walkPhase) * 0.56 : -0.35;
      }
      if (tpsGunGroupRef.current) {
        tpsGunGroupRef.current.position.z = -0.32 + p.recoil * 0.14;
        tpsGunGroupRef.current.rotation.x = p.recoil * 0.18 + reloadTilt;
      }
      if (tpsRifleBarrelRef.current) tpsRifleBarrelRef.current.visible = isPrimary;
      if (tpsGunMatRef.current) tpsGunMatRef.current.color.set(activeWep.color);
      if (tpsMuzzleRef.current) {
        tpsMuzzleRef.current.visible = p.muzzleFlash > 0.1;
        tpsMuzzleRef.current.scale.setScalar(0.6 + p.muzzleFlash * 0.9);
        tpsMuzzleRef.current.rotation.z = t * 40;
      }
    }

    // Update Camera (1st Person Eye POV vs 3rd Person Behind POV + Scope & Micro-Recoil)
    const cosP = Math.cos(p.pitch);
    const dirX = -Math.sin(p.yaw) * cosP;
    const dirY = Math.sin(p.pitch) + p.recoil * 0.018;
    const dirZ = -Math.cos(p.yaw) * cosP;

    const desiredFov = responsiveFov(
      p.scoped ? 58 / Math.max(1.6, p.scopeZoom) : 58,
      state.size
    );
    if (Math.abs(camera.fov - desiredFov) > 0.1) {
      camera.fov += (desiredFov - camera.fov) * Math.min(1, delta * 14);
      camera.updateProjectionMatrix();
    }

    if (isFirstPov) {
      camTarget.set(p.x, p.y + 1.48, p.z);
      lookTarget.set(p.x + dirX * 14, p.y + 1.48 + dirY * 14, p.z + dirZ * 14);
      camera.position.copy(camTarget);
      camera.lookAt(lookTarget);

      if (fpsRigRef.current) {
        fpsRigRef.current.visible = !p.scoped && !engine.dead;
        fpsRigRef.current.position.copy(camera.position);
        fpsRigRef.current.quaternion.copy(camera.quaternion);
        if (fpsRifleBarrelRef.current) fpsRifleBarrelRef.current.visible = isPrimary;
        if (fpsGunMatRef.current) fpsGunMatRef.current.color.set(activeWep.color);
        const bobX = Math.cos(p.walkPhase * 0.5) * 0.015;
        const bobY = Math.abs(Math.sin(p.walkPhase)) * 0.02;
        const inner = fpsRigRef.current.children[0];
        if (inner) {
          inner.position.set(0.32 + bobX, -0.26 - bobY, -0.56 + p.recoil * 0.11);
          inner.rotation.x = p.recoil * 0.18 + reloadTilt;
        }
        if (fpsMuzzleRef.current) {
          fpsMuzzleRef.current.visible = p.muzzleFlash > 0.1;
          fpsMuzzleRef.current.scale.setScalar(0.55 + p.muzzleFlash * 0.85);
          fpsMuzzleRef.current.rotation.z = t * 44;
        }
      }
    } else {
      const backDist = p.scoped ? 3.2 : 5.6;
      const backH = p.scoped ? 2.1 : 3.05;
      camTarget.set(
        p.x + Math.sin(p.yaw) * backDist,
        p.y + backH,
        p.z + Math.cos(p.yaw) * backDist
      );
      lookTarget.set(p.x + dirX * 10, p.y + 1.42 + dirY * 9, p.z + dirZ * 10);
      camera.position.lerp(camTarget, Math.min(1, delta * 11));
      camera.lookAt(lookTarget);
      if (fpsRigRef.current) fpsRigRef.current.visible = false;
    }

    // Update Active Zombies (with bullet impact stagger tilt!)
    for (let i = 0; i < MAX_ZOMBIES; i++) {
      const grp = zombieRefs.current[i];
      if (!grp) continue;
      const z = engine.zombies[i];
      if (!z) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      grp.position.set(z.x, z.y + Math.abs(Math.sin(z.shamblePhase)) * 0.07, z.z);
      grp.rotation.y = z.yaw;
      grp.rotation.x = -(z.hitStagger || 0) * 0.34;
      grp.rotation.z = Math.sin(z.shamblePhase) * 0.08;
      grp.scale.setScalar(z.scale);

      const bMat = zombieBodyMats.current[i];
      const hMat = zombieHeadMats.current[i];
      if (bMat && hMat) {
        if (z.hitFlash > 0) {
          bMat.color.set('#ef4444');
          hMat.color.set('#fecaca');
          bMat.emissive.set('#dc2626');
          bMat.emissiveIntensity = 0.65;
        } else {
          bMat.color.set(z.bodyColor);
          hMat.color.set(z.color);
          bMat.emissive.set(z.role === 'bomber' ? '#ef4444' : '#090d16');
          bMat.emissiveIntensity = z.role === 'bomber' ? z.fuseGlow * 0.6 : 0.14;
        }
      }

      if (katanaRefs.current[i]) {
        katanaRefs.current[i].visible = z.role === 'katana' || z.role === 'boss';
        katanaRefs.current[i].rotation.x = -0.3 - z.slashAnim * 1.45;
      }
      if (bowRefs.current[i]) bowRefs.current[i].visible = z.role === 'archer';
      if (bomberRefs.current[i]) bomberRefs.current[i].visible = z.role === 'bomber';
      if (crownRefs.current[i]) crownRefs.current[i].visible = z.role === 'boss';

      const hpMesh = zombieHpBars.current[i];
      if (hpMesh) {
        hpMesh.scale.x = Math.max(0.05, z.hp / z.maxHp);
      }
    }

    // Update Collapsing Dead Zombies Animation
    for (let i = 0; i < MAX_DYING; i++) {
      const dGrp = dyingRefs.current[i];
      if (!dGrp) continue;
      const dz = engine.dyingZombies[i];
      if (!dz) {
        dGrp.visible = false;
        continue;
      }
      dGrp.visible = true;
      const pProg = dz.progress;
      dGrp.position.set(dz.x, Math.max(0, 0.08 * (1 - pProg)), dz.z);
      dGrp.rotation.y = dz.yaw + pProg * 0.6;
      dGrp.rotation.x = -pProg * (Math.PI * 0.48);
      dGrp.scale.setScalar(dz.scale * Math.max(0.15, 1 - pProg * 0.35));
      if (dyingBodyMats.current[i]) dyingBodyMats.current[i].color.set(dz.bodyColor);
      if (dyingHeadMats.current[i]) dyingHeadMats.current[i].color.set(dz.color);
    }

    // Update Bullets
    for (let i = 0; i < MAX_BULLETS; i++) {
      const m = bulletRefs.current[i];
      if (!m) continue;
      const b = engine.bullets[i];
      if (!b) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(b.x, b.y, b.z);
      if (bulletMats.current[i]) bulletMats.current[i].color.set(b.color);
    }

    // Update Enemy Projectiles
    for (let i = 0; i < MAX_ENEMY_PROJ; i++) {
      const m = enemyProjRefs.current[i];
      if (!m) continue;
      const ep = engine.enemyProjectiles[i];
      if (!ep) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(ep.x, ep.y, ep.z);
      m.rotation.y = t * 8;
    }

    // Update Loot Drops
    for (let i = 0; i < MAX_LOOT; i++) {
      const lm = lootRefs.current[i];
      if (!lm) continue;
      const ld = engine.lootDrops[i];
      if (!ld) {
        lm.visible = false;
        continue;
      }
      lm.visible = true;
      lm.position.set(ld.x, 0.58 + Math.sin(ld.bob) * 0.15, ld.z);
      lm.rotation.y = t * 2.4;
      if (lootMats.current[i]) {
        const lc = LOOT_COLORS[ld.type] || '#6d28d9';
        lootMats.current[i].color.set(lc);
        lootMats.current[i].emissive.set(lc);
      }
    }

    // Update Explosions
    for (let i = 0; i < MAX_EXPLOSIONS; i++) {
      const em = explosionRefs.current[i];
      if (!em) continue;
      const ex = engine.explosions[i];
      if (!ex) {
        em.visible = false;
        continue;
      }
      em.visible = true;
      const prog = ex.age / ex.maxAge;
      em.position.set(ex.x, 0.8, ex.z);
      em.scale.setScalar(0.6 + prog * ex.radius);
      em.material.opacity = Math.max(0.05, 0.68 * (1 - prog));
    }

    // Particle Sparks
    if (particleInstRef.current) {
      const pool = particlesRef.current;
      const sf = Math.min(delta * 60, 2.5);
      for (let i = pool.length - 1; i >= 0; i--) {
        const pt = pool[i];
        pt.x += pt.vx * sf;
        pt.y += pt.vy * sf;
        pt.z += pt.vz * sf;
        pt.vy -= 0.005 * sf;
        pt.life -= pt.decay * sf;
        if (pt.life <= 0) pool.splice(i, 1);
      }
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = pool[i];
        if (!pt) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          particleInstRef.current.setMatrixAt(i, dummy.matrix);
          continue;
        }
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.scale.setScalar(pt.size * pt.life);
        dummy.updateMatrix();
        particleInstRef.current.setMatrixAt(i, dummy.matrix);
        tmpColor.set(pt.color);
        particleInstRef.current.setColorAt(i, tmpColor);
      }
      particleInstRef.current.instanceMatrix.needsUpdate = true;
      if (particleInstRef.current.instanceColor) {
        particleInstRef.current.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <WhiteStudioLighting fogNear={30} fogFar={80} shadowExtent={22} />
      <ZombieArenaCourtyard />

      {/* 3rd-Person Dark Tactical Male Hero Soldier */}
      <group ref={heroGroupRef} position={[0, 0, 3.5]}>
        <mesh ref={legLRef} position={[-0.14, 0.36, 0]} castShadow>
          <boxGeometry args={[0.18, 0.7, 0.2]} />
          <meshStandardMaterial color="#090d16" roughness={0.5} />
        </mesh>
        <mesh ref={legRRef} position={[0.14, 0.36, 0]} castShadow>
          <boxGeometry args={[0.18, 0.7, 0.2]} />
          <meshStandardMaterial color="#090d16" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[0.52, 0.68, 0.32]} />
          <meshStandardMaterial color="#1e1b4b" roughness={0.35} metalness={0.25} />
        </mesh>
        <mesh position={[0, 1.04, 0.22]} castShadow>
          <boxGeometry args={[0.38, 0.48, 0.16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.54, 0]} castShadow>
          <sphereGeometry args={[0.24, 14, 14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.56, -0.17]} scale={[1.05, 0.65, 0.6]}>
          <sphereGeometry args={[0.17, 10, 10]} />
          <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={0.45} />
        </mesh>
        <group ref={tpsGunGroupRef} position={[0.26, 1.08, -0.32]}>
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.16, 0.44]} />
            <meshStandardMaterial ref={tpsGunMatRef} color="#0f172a" roughness={0.28} metalness={0.55} />
          </mesh>
          <mesh ref={tpsRifleBarrelRef} position={[0, 0.04, -0.32]} castShadow>
            <boxGeometry args={[0.07, 0.08, 0.44]} />
            <meshStandardMaterial color="#090d16" roughness={0.25} metalness={0.75} />
          </mesh>
          {/* 3rd-Person Muzzle Flash */}
          <mesh ref={tpsMuzzleRef} position={[0, 0.04, -0.58]} visible={false}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
        </group>
      </group>

      {/* 1st-Person (Eye POV) Dark Metallic Held Gun Viewmodel + Muzzle Flash */}
      <group ref={fpsRigRef} visible={false}>
        <group position={[0.32, -0.26, -0.56]}>
          <mesh>
            <boxGeometry args={[0.11, 0.14, 0.42]} />
            <meshStandardMaterial ref={fpsGunMatRef} color="#1e293b" roughness={0.25} metalness={0.55} />
          </mesh>
          <mesh ref={fpsRifleBarrelRef} position={[0, 0.03, -0.32]}>
            <boxGeometry args={[0.06, 0.07, 0.44]} />
            <meshStandardMaterial color="#090d16" roughness={0.25} metalness={0.78} />
          </mesh>
          <mesh ref={fpsMuzzleRef} position={[0, 0.03, -0.58]} visible={false}>
            <octahedronGeometry args={[0.15, 0]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
        </group>
      </group>

      {/* Dark High-Contrast Zombies Pool */}
      {Array.from({ length: MAX_ZOMBIES }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            zombieRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh position={[0, 0.82, 0]} castShadow>
            <boxGeometry args={[0.56, 0.76, 0.36]} />
            <meshStandardMaterial
              ref={(el) => {
                zombieBodyMats.current[i] = el;
              }}
              color="#166534"
              roughness={0.45}
            />
          </mesh>
          <mesh position={[-0.14, 0.25, 0]} castShadow>
            <boxGeometry args={[0.18, 0.48, 0.2]} />
            <meshStandardMaterial color="#090d16" roughness={0.6} />
          </mesh>
          <mesh position={[0.14, 0.25, 0]} castShadow>
            <boxGeometry args={[0.18, 0.48, 0.2]} />
            <meshStandardMaterial color="#090d16" roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.44, 0]} castShadow>
            <boxGeometry args={[0.42, 0.42, 0.42]} />
            <meshStandardMaterial
              ref={(el) => {
                zombieHeadMats.current[i] = el;
              }}
              color="#14532d"
              roughness={0.45}
            />
          </mesh>
          {[-0.1, 0.1].map((ex) => (
            <mesh key={ex} position={[ex, 1.48, 0.22]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshBasicMaterial color="#ff1e42" />
            </mesh>
          ))}

          {/* Role: Katana Blade */}
          <group
            ref={(el) => {
              katanaRefs.current[i] = el;
            }}
            position={[0.36, 0.95, 0.35]}
            visible={false}
          >
            <mesh position={[0, 0.42, 0]} castShadow>
              <boxGeometry args={[0.06, 0.98, 0.09]} />
              <meshStandardMaterial color="#0f172a" emissive="#475569" emissiveIntensity={0.25} metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[0.16, 0.08, 0.16]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
          </group>

          {/* Role: Archer Bow */}
          <mesh
            ref={(el) => {
              bowRefs.current[i] = el;
            }}
            position={[-0.32, 0.98, 0.42]}
            rotation={[0, Math.PI / 2, 0]}
            visible={false}
            castShadow
          >
            <torusGeometry args={[0.42, 0.06, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.4} />
          </mesh>

          {/* Role: Bomber Barrel */}
          <mesh
            ref={(el) => {
              bomberRefs.current[i] = el;
            }}
            position={[0, 0.85, 0.36]}
            visible={false}
            castShadow
          >
            <cylinderGeometry args={[0.28, 0.28, 0.56, 12]} />
            <meshStandardMaterial color="#b91c1c" emissive="#ef4444" emissiveIntensity={0.65} />
          </mesh>

          {/* Role: Boss Crown */}
          <mesh
            ref={(el) => {
              crownRefs.current[i] = el;
            }}
            position={[0, 1.78, 0]}
            visible={false}
          >
            <coneGeometry args={[0.28, 0.35, 5]} />
            <meshStandardMaterial color="#d97706" emissive="#f59e0b" emissiveIntensity={0.4} metalness={0.5} />
          </mesh>

          {/* Overhead HP Bar */}
          <mesh
            ref={(el) => {
              zombieHpBars.current[i] = el;
            }}
            position={[0, 1.98, 0]}
          >
            <boxGeometry args={[0.85, 0.12, 0.1]} />
            <meshBasicMaterial color="#dc2626" />
          </mesh>
        </group>
      ))}

      {/* Collapsing Dead Zombies Pool (Death Animation) */}
      {Array.from({ length: MAX_DYING }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            dyingRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh position={[0, 0.82, 0]}>
            <boxGeometry args={[0.56, 0.76, 0.36]} />
            <meshStandardMaterial
              ref={(el) => {
                dyingBodyMats.current[i] = el;
              }}
              color="#166534"
            />
          </mesh>
          <mesh position={[0, 1.44, 0]}>
            <boxGeometry args={[0.42, 0.42, 0.42]} />
            <meshStandardMaterial
              ref={(el) => {
                dyingHeadMats.current[i] = el;
              }}
              color="#14532d"
            />
          </mesh>
        </group>
      ))}

      {/* Player Bullets */}
      {Array.from({ length: MAX_BULLETS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            bulletRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial
            ref={(el) => {
              bulletMats.current[i] = el;
            }}
            color="#d97706"
            emissive="#f59e0b"
            emissiveIntensity={0.65}
          />
        </mesh>
      ))}

      {/* Zombie Arrows / Boss Orbs */}
      {Array.from({ length: MAX_ENEMY_PROJ }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            enemyProjRefs.current[i] = el;
          }}
          visible={false}
        >
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial color="#b91c1c" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>
      ))}

      {/* Loot Drops Pool */}
      {Array.from({ length: MAX_LOOT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            lootRefs.current[i] = el;
          }}
          visible={false}
          castShadow
        >
          <octahedronGeometry args={[0.44, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              lootMats.current[i] = el;
            }}
            color="#6d28d9"
            emissive="#6d28d9"
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}

      {/* Bomber Explosions */}
      {Array.from({ length: MAX_EXPLOSIONS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            explosionRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[1, 16, 16]} />
          <meshBasicMaterial color="#dc2626" transparent opacity={0.6} wireframe />
        </mesh>
      ))}

      {/* Particle Sparks */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function ZombieShooter3D({
  active,
  launchToken,
  paused,
  running,
  level,
  keysRef,
  onScoreChange,
  onLivesTextUpdate,
  onAddCombo,
  onResetCombo,
  onFloatText,
  onShake,
  onEndGame,
}) {
  const stageRef = useRef(null);
  const engineRef = useRef(null);
  const localKeysRef = useRef({});
  const pointerFireRef = useRef(false);
  const draggingLookRef = useRef(false);
  const touchLookRef = useRef(null);
  const damageTimeoutRef = useRef(null);
  const endedRef = useRef(false);

  const [pov, setPov] = useState('third');
  const [unlockedLevel, setUnlockedLevel] = useState(() => loadZombieUnlockedLevel());
  const [levelMenuOpen, setLevelMenuOpen] = useState(true);
  const [damageFlashActive, setDamageFlashActive] = useState(false);
  const [radarDots, setRadarDots] = useState([]);
  const [tutorialStepIdx, setTutorialStepIdx] = useState(0);
  const [tutorialDone, setTutorialDone] = useState(false);
  const tutStepRef = useRef(0);

  const [hud, setHud] = useState({
    level: 1,
    tierLabel: 'EASY',
    tierColor: '#10b981',
    score: 0,
    hp: 100,
    waveRemaining: 5,
    activeSlot: 0,
    primaryName: 'RIFLE',
    primaryAmmo: 30,
    primaryReserve: 120,
    secondaryName: 'PISTOL',
    secondaryAmmo: 12,
    activeAmmo: 30,
    activeReserve: 120,
    medikits: 1,
    hasScope: false,
    scopeZoom: 1.0,
    scoped: false,
    reloading: false,
    levelClear: false,
    bossHp: 0,
    bossMaxHp: 0,
  });

  // Reset engine & open 1..100 Mission Screen right at launch
  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const savedUnlocked = loadZombieUnlockedLevel();
    setUnlockedLevel(savedUnlocked);
    setLevelMenuOpen(true);
    const sim = createZombieEngine(level, savedUnlocked);
    engineRef.current = sim;
    onScoreChange?.(0);
    onLivesTextUpdate?.(`❤️ 100 HP • Lvl ${savedUnlocked}`);
  }, [active, launchToken, level, onScoreChange, onLivesTextUpdate]);

  useEffect(() => {
    return () => {
      if (document.pointerLockElement) document.exitPointerLock?.();
      if (damageTimeoutRef.current) clearTimeout(damageTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if ((paused || levelMenuOpen) && document.pointerLockElement === stageRef.current) {
      document.exitPointerLock?.();
      pointerFireRef.current = false;
    }
  }, [paused, levelMenuOpen]);

  const advanceTutorial = useCallback((nextIdx) => {
    if (nextIdx <= tutStepRef.current && nextIdx !== 0) return;
    tutStepRef.current = nextIdx;
    if (nextIdx >= 7) {
      setTutorialDone(true);
      if (document.pointerLockElement) document.exitPointerLock?.();
      pointerFireRef.current = false;
      SFX.levelUp();
      onFloatText?.('🎓 TUTORIAL COMPLETE!', true);
      return;
    }
    setTutorialStepIdx(nextIdx);
    SFX.point();
    if (nextIdx === 4) {
      engineRef.current?.spawnTutorialTarget?.('practice');
    } else if (nextIdx === 5) {
      engineRef.current?.spawnTutorialTarget?.('loot');
    } else if (nextIdx === 6) {
      engineRef.current?.spawnTutorialTarget?.('bomber');
    }
  }, [onFloatText]);

  const handleStartTutorial = useCallback(() => {
    const sim = engineRef.current;
    if (!sim) return;
    sim.startLevel(0, { preserveLoadout: false });
    tutStepRef.current = 0;
    setTutorialStepIdx(0);
    setTutorialDone(false);
    setLevelMenuOpen(false);
    SFX.select();
    stageRef.current?.requestPointerLock?.();
  }, []);

  const handleSelectLevel = useCallback((lvlNum) => {
    const sim = engineRef.current;
    if (!sim) return;
    const clamped = Math.max(1, Math.min(unlockedLevel, lvlNum));
    sim.startLevel(clamped, { preserveLoadout: false });
    setTutorialDone(false);
    setLevelMenuOpen(false);
    SFX.select();
    stageRef.current?.requestPointerLock?.();
  }, [unlockedLevel]);

  const handleNextLevel = useCallback((nextLvl) => {
    const sim = engineRef.current;
    if (!sim) return;
    const saved = saveZombieUnlockedLevel(nextLvl);
    setUnlockedLevel(saved);
    sim.startLevel(nextLvl, { preserveLoadout: true });
    setLevelMenuOpen(false);
    SFX.levelUp();
    stageRef.current?.requestPointerLock?.();
  }, []);

  // Full Keyboard Controls (WASD/Arrows Move, Space Jump, 1/2/Tab Guns, R Reload, H Heal, F Scope, V POV, L Levels, Enter Deploy)
  useEffect(() => {
    if (!active) return;
    const onDown = (e) => {
      localKeysRef.current[e.key] = true;

      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setLevelMenuOpen((v) => !v);
        return;
      }

      if (e.key === 'Enter') {
        if (levelMenuOpen) {
          e.preventDefault();
          if (unlockedLevel === 1 && !tutorialDone && hud.level !== 1) {
            handleStartTutorial();
          } else {
            handleSelectLevel(unlockedLevel);
          }
          return;
        }
        if (hud.level === 0 && tutorialDone) {
          e.preventDefault();
          handleSelectLevel(1);
          return;
        }
        if (engineRef.current?.engine?.levelClear && hud.level < 100) {
          e.preventDefault();
          handleNextLevel(hud.level + 1);
          return;
        }
      }

      if (!running || paused || levelMenuOpen) return;

      if (e.key === '1') {
        engineRef.current?.switchWeapon?.(0);
      } else if (e.key === '2') {
        engineRef.current?.switchWeapon?.(1);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const curr = engineRef.current?.engine?.player?.activeSlot ?? 0;
        engineRef.current?.switchWeapon?.(curr === 0 ? 1 : 0);
      } else if (e.key === 'r' || e.key === 'R') {
        engineRef.current?.reloadWeapon?.();
      } else if (e.key === 'h' || e.key === 'H') {
        engineRef.current?.useMedikit?.();
      } else if (e.key === 'f' || e.key === 'F') {
        engineRef.current?.toggleScope?.();
      } else if (e.key === 'v' || e.key === 'V') {
        setPov((prev) => (prev === 'third' ? 'first' : 'third'));
        SFX.select();
        if (engineRef.current?.engine?.currentLevel === 0 && tutStepRef.current === 2) {
          advanceTutorial(3);
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        localKeysRef.current.Space = true;
      }
    };
    const onUp = (e) => {
      localKeysRef.current[e.key] = false;
      if (e.key === ' ') localKeysRef.current.Space = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      localKeysRef.current = {};
      pointerFireRef.current = false;
    };
  }, [active, running, paused, levelMenuOpen, unlockedLevel, hud.level, tutorialDone, handleStartTutorial, handleSelectLevel, handleNextLevel, advanceTutorial]);

  const handleTogglePov = useCallback(() => {
    setPov((prev) => (prev === 'third' ? 'first' : 'third'));
    SFX.select();
    if (engineRef.current?.engine?.currentLevel === 0 && tutStepRef.current === 2) {
      advanceTutorial(3);
    }
  }, [advanceTutorial]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      onLivesTextUpdate?.(snap.level === 0 ? `🎓 Tutorial` : `❤️ ${snap.hp} HP • Lvl ${snap.level}`);

      if (snap.level === 0 && tutStepRef.current === 0 && engineRef.current) {
        const p = engineRef.current.engine.player;
        if (Math.hypot(p.x - 0, p.z - 3.5) >= 1.6 || Math.abs(p.yaw) >= 0.32) {
          advanceTutorial(1);
        }
      }
    },
    [onScoreChange, onLivesTextUpdate, advanceTutorial]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      const isTut = engineRef.current?.engine?.currentLevel === 0;
      if (ev.type === 'jump' && isTut && tutStepRef.current === 1) {
        advanceTutorial(2);
      } else if (ev.type === 'weaponSwitch' && isTut && tutStepRef.current === 3) {
        advanceTutorial(4);
      } else if (ev.type === 'kill') {
        onAddCombo?.();
        if (isTut && tutStepRef.current === 4) advanceTutorial(5);
        else if (isTut && tutStepRef.current === 6) advanceTutorial(7);
      } else if (ev.type === 'explosion' && isTut && tutStepRef.current === 6) {
        advanceTutorial(7);
      } else if (ev.type === 'scopeToggle' && isTut && tutStepRef.current === 5) {
        advanceTutorial(6);
      } else if (ev.type === 'loot' && isTut && tutStepRef.current === 5 && ev.lootType === 'scope') {
        onFloatText?.('🔭 Right-Click or press F to toggle Scope!', true);
      } else if (ev.type === 'zHit' && ev.headshot) {
        onFloatText?.('🎯 HEADSHOT!', false);
      } else if (ev.type === 'playerHit') {
        onResetCombo?.();
        onShake?.();
        onFloatText?.(ev.text, false);
        setDamageFlashActive(true);
        if (damageTimeoutRef.current) clearTimeout(damageTimeoutRef.current);
        damageTimeoutRef.current = setTimeout(() => setDamageFlashActive(false), 260);
      } else if (
        ev.type === 'loot' ||
        ev.type === 'heal' ||
        ev.type === 'weaponSwitch' ||
        ev.type === 'levelStart' ||
        ev.type === 'bossSpawn' ||
        ev.type === 'info'
      ) {
        onFloatText?.(ev.text, ev.type === 'bossSpawn' || ev.type === 'levelStart');
      } else if (ev.type === 'levelClear') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        pointerFireRef.current = false;
        const saved = saveZombieUnlockedLevel(ev.nextLevel);
        setUnlockedLevel(saved);
        onFloatText?.(ev.text, true);
        if (ev.level >= 100 && !endedRef.current) {
          endedRef.current = true;
          onEndGame?.(ev.score, 'zombie', { isHighOverride: true });
        }
      } else if (ev.type === 'gameover' && !endedRef.current) {
        if (document.pointerLockElement) document.exitPointerLock?.();
        endedRef.current = true;
        onEndGame?.(ev.score, 'zombie');
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame, advanceTutorial]
  );

  if (!active || !engineRef.current) return null;

  const isCombatActive = running && !paused && !levelMenuOpen;

  return (
    <div
      ref={stageRef}
      className="arena-3d-stage"
      onContextMenu={(e) => {
        e.preventDefault();
        if (isCombatActive) engineRef.current?.toggleScope?.();
      }}
      onWheel={(e) => {
        if (!isCombatActive) return;
        const curr = engineRef.current?.engine?.player?.activeSlot ?? 0;
        engineRef.current?.switchWeapon?.(curr === 0 ? 1 : 0);
      }}
      onMouseDown={(e) => {
        if (!isCombatActive) return;
        if (e.target.closest('button')) return;
        if (e.button === 1) {
          e.preventDefault();
          const curr = engineRef.current?.engine?.player?.activeSlot ?? 0;
          engineRef.current?.switchWeapon?.(curr === 0 ? 1 : 0);
          return;
        }
        if (e.button === 0) {
          if (document.pointerLockElement !== stageRef.current) {
            stageRef.current?.requestPointerLock?.();
          }
          pointerFireRef.current = true;
          draggingLookRef.current = true;
        }
      }}
      onMouseMove={(e) => {
        if (!isCombatActive) return;
        if (document.pointerLockElement === stageRef.current) {
          engineRef.current?.rotateAim?.(-e.movementX * 0.0028, -e.movementY * 0.0022);
        } else if (draggingLookRef.current && Math.abs(e.movementX) + Math.abs(e.movementY) > 0) {
          engineRef.current?.rotateAim?.(-e.movementX * 0.0036, -e.movementY * 0.0024);
        }
      }}
      onMouseUp={() => {
        pointerFireRef.current = false;
        draggingLookRef.current = false;
      }}
      onMouseLeave={() => {
        pointerFireRef.current = false;
        draggingLookRef.current = false;
      }}
      onTouchStart={(e) => {
        if (!isCombatActive || e.target.closest('button, .mobile-controls')) return;
        const touch = e.changedTouches?.[0];
        if (!touch) return;
        touchLookRef.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      }}
      onTouchMove={(e) => {
        if (!isCombatActive || !touchLookRef.current) return;
        const touch = Array.from(e.changedTouches || []).find(
          (t) => t.identifier === touchLookRef.current.id
        );
        if (!touch) return;
        const dx = touch.clientX - touchLookRef.current.x;
        const dy = touch.clientY - touchLookRef.current.y;
        touchLookRef.current.x = touch.clientX;
        touchLookRef.current.y = touch.clientY;
        engineRef.current?.rotateAim?.(-dx * 0.0052, -dy * 0.004);
      }}
      onTouchEnd={() => {
        touchLookRef.current = null;
      }}
      onTouchCancel={() => {
        touchLookRef.current = null;
      }}
    >
      <ZombieHUD
        hud={hud}
        unlockedLevel={unlockedLevel}
        levelMenuOpen={levelMenuOpen}
        pov={pov}
        damageFlashActive={damageFlashActive}
        radarDots={radarDots}
        tutorialStepIdx={tutorialStepIdx}
        tutorialDone={tutorialDone}
        onSetLevelMenuOpen={setLevelMenuOpen}
        onTogglePov={handleTogglePov}
        onSelectLevel={handleSelectLevel}
        onStartTutorial={handleStartTutorial}
        onNextLevel={handleNextLevel}
      />

      <Scene3DErrorBoundary icon="🧟" title="3D Zombie Shooter (100 Levels)">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 3.05, 9.1], fov: 58, near: 0.15, far: 110 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <ZombieWorldScene
            engineRef={engineRef}
            keysRef={keysRef}
            localKeysRef={localKeysRef}
            pointerFireRef={pointerFireRef}
            pov={pov}
            running={isCombatActive}
            paused={paused}
            onSyncHud={handleSyncHud}
            onSyncRadar={setRadarDots}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>
    </div>
  );
}
