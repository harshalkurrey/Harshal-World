import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  SPACE_ARENA_HALF_W,
  SPACE_PLAYER_MAX_Z,
  SPACE_PLAYER_MIN_Z,
  createSpaceEngine,
} from '../../games/spaceEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting } from './Scene3DBase.jsx';

const MAX_ENEMIES = 10;
const MAX_BULLETS = 44;
const MAX_EBULLETS = 32;
const MAX_POWERUPS = 8;
const MAX_PARTICLES = 72;

const POWERUP_COLORS = {
  TRIPLE: '#8b5cf6',
  BIG: '#f59e0b',
  BOMB: '#ef4444',
  LIFE: '#ec4899',
};

function SpaceArenaDecor() {
  const floorTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(124, 58, 237, 0.10)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 12);
    return tex;
  }, []);

  useEffect(() => () => floorTex.dispose(), [floorTex]);

  return (
    <group>
      {/* Crisp white studio horizon floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, -1]} receiveShadow>
        <planeGeometry args={[17.5, 25]} />
        <meshStandardMaterial map={floorTex} roughness={0.55} metalness={0.04} />
      </mesh>

      {/* Architectural side boundary rails */}
      {[-SPACE_ARENA_HALF_W - 0.65, SPACE_ARENA_HALF_W + 0.65].map((x, idx) => (
        <group key={x} position={[x, 0.05, -1.2]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.38, 0.52, 23.5]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[idx === 0 ? 0.18 : -0.18, 0.28, 0]}>
            <boxGeometry args={[0.08, 0.1, 23.4]} />
            <meshStandardMaterial
              color="#7c3aed"
              emissive="#7c3aed"
              emissiveIntensity={0.28}
              roughness={0.25}
            />
          </mesh>
        </group>
      ))}

      {/* Subtle defensive zone line */}
      <mesh position={[0, -0.34, SPACE_PLAYER_MIN_Z - 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[SPACE_ARENA_HALF_W * 2, 0.09]} />
        <meshBasicMaterial color="#06b6d4" transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, -0.34, SPACE_PLAYER_MAX_Z + 0.65]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[SPACE_ARENA_HALF_W * 2, 0.12]} />
        <meshBasicMaterial color="#7c3aed" transparent opacity={0.25} />
      </mesh>
    </group>
  );
}

function SpaceWorldScene({
  engineRef,
  keysRef,
  localKeysRef,
  pointerFireRef,
  running,
  paused,
  cameraMode,
  onSyncHud,
  onGameEvent,
}) {
  const { camera } = useThree();

  const shipRef = useRef(null);
  const flameLRef = useRef(null);
  const flameRRef = useRef(null);
  const iceShellRef = useRef(null);
  const starsInstRef = useRef(null);
  const particlesInstRef = useRef(null);

  const enemyRefs = useRef([]);
  const enemyBodyMats = useRef([]);
  const enemyWingMats = useRef([]);
  const enemyHpBars = useRef([]);
  const bulletRefs = useRef([]);
  const bulletMats = useRef([]);
  const ebulletRefs = useRef([]);
  const ebulletMats = useRef([]);
  const powerupRefs = useRef([]);
  const powerupMats = useRef([]);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const hudSnapRef = useRef({
    score: -1,
    xp: -1,
    lives: -1,
    bombs: -1,
    tier: -1,
    tripleSec: -1,
    bigSec: -1,
    frozenSec: -1,
  });

  const emitBurst = useCallback((x, y, z, color, count = 12, spread = 0.18) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * spread;
      pool.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 0.03 + Math.random() * 0.11,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.032 + Math.random() * 0.025,
        size: 0.11 + Math.random() * 0.12,
        color,
      });
    }
  }, []);

  useEffect(() => {
    particlesRef.current = [];
  }, [engineRef.current]);

  useFrame((state, delta) => {
    const sim = engineRef.current;
    if (!sim) return;
    const { engine } = sim;
    const t = state.clock.elapsedTime;

    if (running && !paused && !engine.dead) {
      const kGlobal = keysRef?.current || {};
      const kLocal = localKeysRef.current || {};
      const isPressed = (name) => Boolean(kGlobal[name] || kLocal[name]);

      const bombPressed = isPressed('b') || isPressed('B');
      if (bombPressed) {
        if (kGlobal.b) kGlobal.b = false;
        if (kGlobal.B) kGlobal.B = false;
        if (kLocal.b) kLocal.b = false;
        if (kLocal.B) kLocal.B = false;
      }

      const events = sim.step(delta * 1000, {
        left: isPressed('ArrowLeft') || isPressed('a') || isPressed('A'),
        right: isPressed('ArrowRight') || isPressed('d') || isPressed('D'),
        up: isPressed('ArrowUp') || isPressed('w') || isPressed('W'),
        down: isPressed('ArrowDown') || isPressed('s') || isPressed('S'),
        fire: isPressed(' ') || isPressed('Space') || pointerFireRef.current,
        bomb: bombPressed,
      });

      for (const ev of events) {
        if (ev.type === 'enemyKilled') {
          SFX.hit();
          emitBurst(ev.x, ev.y, ev.z, ev.color, 14, 0.22);
        } else if (ev.type === 'enemyDamaged') {
          emitBurst(ev.x, ev.y, ev.z, '#ffffff', 5, 0.12);
        } else if (ev.type === 'shoot') {
          SFX.shoot();
        } else if (ev.type === 'bomb') {
          for (const pos of ev.clearedPositions) {
            emitBurst(pos.x, pos.y, pos.z, pos.color, 12, 0.26);
          }
          SFX.levelUp();
        } else if (ev.type === 'powerup') {
          SFX.powerup();
          emitBurst(ev.x || 0, ev.y || 0.5, ev.z || 0, '#8b5cf6', 14, 0.2);
        } else if (ev.type === 'playerHit') {
          SFX.hit();
          emitBurst(ev.x, ev.y, ev.z, ev.cause === 'ice' ? '#06b6d4' : '#ef4444', 18, 0.22);
        } else if (ev.type === 'milestone') {
          SFX.levelUp();
        }
        onGameEvent(ev);
      }

      const tripleSec = Math.ceil(engine.player.tripleTimer / 60);
      const bigSec = Math.ceil(engine.player.bigTimer / 60);
      const frozenSec = Math.ceil(engine.player.frozenTimer / 60);
      const prev = hudSnapRef.current;
      if (
        prev.score !== engine.score ||
        prev.xp !== engine.xp ||
        prev.lives !== engine.lives ||
        prev.bombs !== engine.bombs ||
        prev.tier !== engine.tier ||
        prev.tripleSec !== tripleSec ||
        prev.bigSec !== bigSec ||
        prev.frozenSec !== frozenSec
      ) {
        hudSnapRef.current = {
          score: engine.score,
          xp: engine.xp,
          lives: engine.lives,
          bombs: engine.bombs,
          tier: engine.tier,
          tripleSec,
          bigSec,
          frozenSec,
        };
        onSyncHud({ ...hudSnapRef.current });
      }
    }

    // Update Player 3D Starfighter
    if (shipRef.current) {
      const p = engine.player;
      shipRef.current.position.set(p.x, p.y + Math.sin(t * 5) * 0.04, p.z);
      shipRef.current.rotation.z = p.bank;
      shipRef.current.rotation.x = 0.06;
      const flashHide = p.invulnTimer > 0 && Math.floor(t * 22) % 2 === 0;
      shipRef.current.visible = !engine.dead && !flashHide;
    }

    if (flameLRef.current && flameRRef.current) {
      const pulse = 0.85 + Math.sin(t * 28) * 0.25;
      flameLRef.current.scale.set(1, pulse, 1);
      flameRRef.current.scale.set(1, pulse, 1);
    }

    if (iceShellRef.current) {
      iceShellRef.current.visible = engine.player.frozenTimer > 0;
      iceShellRef.current.rotation.y = t * 1.6;
    }

    // Update speed streaks (instanced stars)
    if (starsInstRef.current) {
      const stars = engine.stars;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.scale, s.scale, s.scale * 4.5);
        dummy.updateMatrix();
        starsInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      starsInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update Enemy Pool
    for (let i = 0; i < MAX_ENEMIES; i++) {
      const grp = enemyRefs.current[i];
      if (!grp) continue;
      const e = engine.enemies[i];
      if (!e) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      grp.position.set(e.x, e.y + Math.sin(t * 4 + e.phase) * 0.05, e.z);
      grp.rotation.z = Math.sin(t * 3 + e.phase) * 0.14;
      const s = e.type === 'blue' ? 1.25 : 0.94;
      grp.scale.setScalar(s);

      const mat = enemyBodyMats.current[i];
      const wingMat = enemyWingMats.current[i];
      if (mat && wingMat) {
        if (e.hitFlash > 0) {
          mat.color.set('#ffffff');
          mat.emissive.set('#ef4444');
          mat.emissiveIntensity = 0.55;
        } else {
          mat.color.set(e.color);
          mat.emissive.set(e.accent);
          mat.emissiveIntensity = 0.18;
        }
        wingMat.color.set(e.accent);
      }

      const hpMesh = enemyHpBars.current[i];
      if (hpMesh) {
        if (e.maxHp > 1) {
          hpMesh.visible = true;
          hpMesh.scale.x = Math.max(0.05, e.hp / e.maxHp);
        } else {
          hpMesh.visible = false;
        }
      }
    }

    // Update Player Bullets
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
      const scale = b.big ? 1.75 : 1;
      m.scale.set(scale, scale, scale * 1.4);
      const mat = bulletMats.current[i];
      if (mat) {
        mat.color.set(b.big ? '#f59e0b' : '#7c3aed');
        mat.emissive.set(b.big ? '#d97706' : '#06b6d4');
      }
    }

    // Update Enemy Bullets
    for (let i = 0; i < MAX_EBULLETS; i++) {
      const m = ebulletRefs.current[i];
      if (!m) continue;
      const eb = engine.enemyBullets[i];
      if (!eb) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(eb.x, eb.y, eb.z);
      m.rotation.y = t * 5;
      const mat = ebulletMats.current[i];
      if (mat) {
        const isIce = eb.kind === 'ice';
        mat.color.set(isIce ? '#06b6d4' : '#ef4444');
        mat.emissive.set(isIce ? '#0891b2' : '#dc2626');
      }
    }

    // Update Powerups
    for (let i = 0; i < MAX_POWERUPS; i++) {
      const m = powerupRefs.current[i];
      if (!m) continue;
      const pu = engine.powerups[i];
      if (!pu) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(pu.x, pu.y + Math.sin(t * 4.5 + i) * 0.1, pu.z);
      m.rotation.set(t * 1.4, pu.rot, 0);
      const mat = powerupMats.current[i];
      if (mat) {
        const c = POWERUP_COLORS[pu.type] || '#8b5cf6';
        mat.color.set(c);
        mat.emissive.set(c);
      }
    }

    // Update 3D Particle Bursts
    if (particlesInstRef.current) {
      const pool = particlesRef.current;
      const stepFactor = Math.min(delta * 60, 2.5);
      for (let i = pool.length - 1; i >= 0; i--) {
        const pt = pool[i];
        pt.x += pt.vx * stepFactor;
        pt.y += pt.vy * stepFactor;
        pt.z += pt.vz * stepFactor;
        pt.vy -= 0.004 * stepFactor;
        pt.life -= pt.decay * stepFactor;
        if (pt.life <= 0) pool.splice(i, 1);
      }

      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = pool[i];
        if (!pt) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          particlesInstRef.current.setMatrixAt(i, dummy.matrix);
          continue;
        }
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.rotation.set(pt.life * 4, pt.life * 3, 0);
        dummy.scale.setScalar(pt.size * pt.life);
        dummy.updateMatrix();
        particlesInstRef.current.setMatrixAt(i, dummy.matrix);
        tmpColor.set(pt.color);
        particlesInstRef.current.setColorAt(i, tmpColor);
      }
      particlesInstRef.current.instanceMatrix.needsUpdate = true;
      if (particlesInstRef.current.instanceColor) {
        particlesInstRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Smooth camera tracking
    const px = engine.player.x;
    if (cameraMode === 'chase') {
      camTarget.set(px * 0.34, 11.4, 14.2);
      lookTarget.set(px * 0.22, 0.2, -1.8);
    } else {
      camTarget.set(0, 22.2, 4.4);
      lookTarget.set(0, 0, -1.2);
    }
    camera.position.lerp(camTarget, Math.min(1, delta * 5.5));
    camera.lookAt(lookTarget);
  });

  return (
    <>
      <WhiteStudioLighting fogNear={22} fogFar={54} shadowExtent={18} />
      <SpaceArenaDecor />

      {/* Speed Streaks */}
      <instancedMesh ref={starsInstRef} args={[null, null, engineRef.current?.engine?.stars?.length || 42]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#cbd5e1" emissive="#8b5cf6" emissiveIntensity={0.22} roughness={0.4} />
      </instancedMesh>

      {/* Player Starfighter */}
      <group ref={shipRef} position={[0, 0.45, 5.8]}>
        {/* Main fuselage */}
        <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.42, 1.55, 6]} />
          <meshStandardMaterial color="#7c3aed" roughness={0.28} metalness={0.35} />
        </mesh>
        {/* Cockpit visor */}
        <mesh position={[0, 0.22, -0.05]} castShadow>
          <boxGeometry args={[0.3, 0.24, 0.52]} />
          <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={0.32} roughness={0.15} />
        </mesh>
        {/* Swept delta wings */}
        <mesh position={[0, -0.04, 0.22]} castShadow>
          <boxGeometry args={[1.65, 0.1, 0.54]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.32} metalness={0.4} />
        </mesh>
        {/* Wingtip cannons */}
        {[-0.78, 0.78].map((wx) => (
          <mesh key={wx} position={[wx, 0.04, 0.05]} castShadow rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.72, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.6} />
          </mesh>
        ))}
        {/* Dual thruster flames */}
        <mesh ref={flameLRef} position={[-0.22, -0.02, 0.85]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.13, 0.48, 8]} />
          <meshBasicMaterial color="#06b6d4" />
        </mesh>
        <mesh ref={flameRRef} position={[0.22, -0.02, 0.85]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.13, 0.48, 8]} />
          <meshBasicMaterial color="#06b6d4" />
        </mesh>
        {/* Cryo Frozen Shield Shell */}
        <mesh ref={iceShellRef} visible={false}>
          <icosahedronGeometry args={[1.05, 1]} />
          <meshStandardMaterial color="#67e8f9" transparent opacity={0.42} wireframe />
        </mesh>
      </group>

      {/* Enemy Ship Pool */}
      {Array.from({ length: MAX_ENEMIES }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            enemyRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh castShadow rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.45, 1.15, 6]} />
            <meshStandardMaterial
              ref={(el) => {
                enemyBodyMats.current[i] = el;
              }}
              color="#eab308"
              roughness={0.3}
              metalness={0.28}
            />
          </mesh>
          <mesh position={[0, 0.02, -0.15]} castShadow>
            <boxGeometry args={[1.38, 0.1, 0.38]} />
            <meshStandardMaterial
              ref={(el) => {
                enemyWingMats.current[i] = el;
              }}
              color="#ca8a04"
              roughness={0.35}
              metalness={0.35}
            />
          </mesh>
          {/* Floating HP bar for heavy enemies */}
          <mesh
            ref={(el) => {
              enemyHpBars.current[i] = el;
            }}
            position={[0, 0.72, 0]}
            visible={false}
          >
            <boxGeometry args={[1.05, 0.12, 0.12]} />
            <meshBasicMaterial color="#10b981" />
          </mesh>
        </group>
      ))}

      {/* Player Bullets Pool */}
      {Array.from({ length: MAX_BULLETS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            bulletRefs.current[i] = el;
          }}
          visible={false}
        >
          <capsuleGeometry args={[0.11, 0.36, 4, 8]} />
          <meshStandardMaterial
            ref={(el) => {
              bulletMats.current[i] = el;
            }}
            color="#7c3aed"
            emissive="#06b6d4"
            emissiveIntensity={0.45}
            roughness={0.2}
          />
        </mesh>
      ))}

      {/* Enemy Bullets Pool */}
      {Array.from({ length: MAX_EBULLETS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            ebulletRefs.current[i] = el;
          }}
          visible={false}
        >
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              ebulletMats.current[i] = el;
            }}
            color="#ef4444"
            emissive="#dc2626"
            emissiveIntensity={0.45}
            roughness={0.22}
          />
        </mesh>
      ))}

      {/* Powerups Pool */}
      {Array.from({ length: MAX_POWERUPS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            powerupRefs.current[i] = el;
          }}
          visible={false}
          castShadow
        >
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              powerupMats.current[i] = el;
            }}
            color="#8b5cf6"
            emissive="#8b5cf6"
            emissiveIntensity={0.35}
            roughness={0.18}
          />
        </mesh>
      ))}

      {/* Burst Particles */}
      <instancedMesh ref={particlesInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

const SpaceShooter3D = forwardRef(function SpaceShooter3D(
  {
    active,
    launchToken,
    paused,
    running,
    level,
    keysRef,
    onScoreChange,
    onLivesUpdate,
    onAddCombo,
    onResetCombo,
    onFloatText,
    onShake,
    onEndGame,
  },
  ref
) {
  const engineRef = useRef(null);
  const localKeysRef = useRef({});
  const pointerFireRef = useRef(false);
  const endedRef = useRef(false);
  const [cameraMode, setCameraMode] = useState('chase');
  const [hudState, setHudState] = useState({
    score: 0,
    xp: 0,
    lives: 3,
    bombs: 1,
    tier: 1,
    tripleSec: 0,
    bigSec: 0,
    frozenSec: 0,
  });

  // Reset engine on game launch
  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const sim = createSpaceEngine(level);
    engineRef.current = sim;
    setHudState({
      score: 0,
      xp: 0,
      lives: sim.engine.lives,
      bombs: sim.engine.bombs,
      tier: 1,
      tripleSec: 0,
      bigSec: 0,
      frozenSec: 0,
    });
    onScoreChange?.(0);
    onLivesUpdate?.(sim.engine.lives, 0);
  }, [active, launchToken, level, onScoreChange, onLivesUpdate]);

  // Keyboard listener for Space Shooter (desktop + B bomb)
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      localKeysRef.current[e.key] = true;
      if (e.key === ' ') localKeysRef.current.Space = true;
    };
    const onKeyUp = (e) => {
      localKeysRef.current[e.key] = false;
      if (e.key === ' ') localKeysRef.current.Space = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      localKeysRef.current = {};
      pointerFireRef.current = false;
    };
  }, [active]);

  useImperativeHandle(
    ref,
    () => ({
      setSliderPct(pct) {
        engineRef.current?.setPlayerSliderPct?.(pct);
      },
      triggerBomb() {
        engineRef.current?.triggerBomb?.('manual');
      },
    }),
    []
  );

  const handleSyncHud = useCallback(
    (snap) => {
      setHudState(snap);
      onScoreChange?.(snap.score);
      onLivesUpdate?.(snap.lives, snap.xp);
    },
    [onScoreChange, onLivesUpdate]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'enemyKilled') {
        onAddCombo?.();
        if (ev.pts >= 50) {
          onFloatText?.('+50 ⭐ CRUISER!', false);
        }
      } else if (ev.type === 'enemyEscaped') {
        onResetCombo?.();
      } else if (ev.type === 'powerup' || ev.type === 'bomb' || ev.type === 'milestone' || ev.type === 'tierUp') {
        onFloatText?.(ev.text, ev.type === 'bomb' || ev.type === 'milestone');
        if (ev.type === 'bomb') onShake?.();
      } else if (ev.type === 'playerHit') {
        onResetCombo?.();
        onShake?.();
        onFloatText?.(ev.text, false);
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'space');
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame]
  );

  if (!active || !engineRef.current) return null;

  return (
    <div
      className="arena-3d-stage"
      onPointerDown={(e) => {
        if (!running || paused) return;
        if (e.target.closest('button')) return;
        pointerFireRef.current = true;
        const rect = e.currentTarget.getBoundingClientRect();
        const pct = (e.clientX - rect.left) / (rect.width || 1);
        engineRef.current?.setPlayerSliderPct?.(pct);
      }}
      onPointerMove={(e) => {
        if (!running || paused || !pointerFireRef.current) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const pct = (e.clientX - rect.left) / (rect.width || 1);
        engineRef.current?.setPlayerSliderPct?.(pct);
      }}
      onPointerUp={() => {
        pointerFireRef.current = false;
      }}
      onPointerCancel={() => {
        pointerFireRef.current = false;
      }}
    >
      <div className="arena-3d-hud-top">
        <div className="arena-white-pill">
          <span>🚀 Wave {hudState.tier}</span>
          <span className="pill-divider">•</span>
          <span>⭐ {hudState.xp} XP</span>
          <span className="pill-divider">•</span>
          <span>💣 {hudState.bombs}</span>
        </div>
        <button
          type="button"
          className={`arena-white-pill arena-white-btn${cameraMode === 'chase' ? ' active' : ''}`}
          onClick={() => setCameraMode((prev) => (prev === 'chase' ? 'overhead' : 'chase'))}
        >
          🎥 {cameraMode === 'chase' ? '3D Chase Cam' : 'Top Tactical'}
        </button>
      </div>

      <div className="arena-3d-powerups">
        {hudState.tripleSec > 0 && (
          <div className="arena-power-chip mult">🔱 Triple {hudState.tripleSec}s</div>
        )}
        {hudState.bigSec > 0 && (
          <div className="arena-power-chip" style={{ color: '#d97706', border: '1px solid rgba(245,158,11,0.45)' }}>
            💥 Mega {hudState.bigSec}s
          </div>
        )}
        {hudState.frozenSec > 0 && (
          <div className="arena-power-chip slow">❄️ Frozen {hudState.frozenSec}s</div>
        )}
      </div>

      <Scene3DErrorBoundary icon="🚀" title="3D Space Shooter">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 11.4, 14.2], fov: 44, near: 0.5, far: 100 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <SpaceWorldScene
            engineRef={engineRef}
            keysRef={keysRef}
            localKeysRef={localKeysRef}
            pointerFireRef={pointerFireRef}
            running={running}
            paused={paused}
            cameraMode={cameraMode}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>

      <div className="arena-3d-hint">
        WASD / Arrows move • Space or Click/Drag to shoot • B for Nova Bomb
      </div>
    </div>
  );
});

export default SpaceShooter3D;
