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
  ASTEROID_HALF_D,
  ASTEROID_HALF_W,
  createAsteroidEngine,
} from '../../games/asteroidEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting } from './Scene3DBase.jsx';

const MAX_ASTEROIDS = 40;
const MAX_PARTICLES = 60;

function AsteroidFloor() {
  const floorTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 254, 254);
    ctx.fillStyle = 'rgba(124, 58, 237, 0.08)';
    ctx.beginPath();
    ctx.arc(128, 128, 6, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 7);
    return tex;
  }, []);

  useEffect(() => () => floorTex.dispose(), [floorTex]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} receiveShadow>
        <planeGeometry args={[ASTEROID_HALF_W * 2 + 1.8, ASTEROID_HALF_D * 2 + 1.8]} />
        <meshStandardMaterial map={floorTex} roughness={0.6} metalness={0.05} />
      </mesh>
      {/* Crisp white-slate perimeter frame */}
      {[
        [0, -ASTEROID_HALF_D - 0.8, ASTEROID_HALF_W * 2 + 1.9, 0.34],
        [0, ASTEROID_HALF_D + 0.8, ASTEROID_HALF_W * 2 + 1.9, 0.34],
      ].map(([x, z, w, d], idx) => (
        <mesh key={`tb-${idx}`} position={[x, 0.05, z]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.45, d]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
        </mesh>
      ))}
      {[
        [-ASTEROID_HALF_W - 0.8, 0, 0.34, ASTEROID_HALF_D * 2 + 1.6],
        [ASTEROID_HALF_W + 0.8, 0, 0.34, ASTEROID_HALF_D * 2 + 1.6],
      ].map(([x, z, w, d], idx) => (
        <mesh key={`lr-${idx}`} position={[x, 0.05, z]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.45, d]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function AsteroidWorldScene({
  engineRef,
  keysRef,
  localKeysRef,
  running,
  paused,
  cameraMode,
  onSyncHud,
  onGameEvent,
}) {
  const { camera } = useThree();
  const astroRef = useRef(null);
  const trailInstRef = useRef(null);
  const asteroidRefs = useRef([]);
  const asteroidMats = useRef([]);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const prevSnap = useRef({ score: -1, lives: -1, speed: -1 });

  const emitBurst = useCallback((x, y, z, color, count = 16) => {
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
        vy: 0.04 + Math.random() * 0.14,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.03 + Math.random() * 0.02,
        size: 0.12 + Math.random() * 0.14,
        color,
      });
    }
  }, []);

  useFrame((state, delta) => {
    const sim = engineRef.current;
    if (!sim) return;
    const { engine } = sim;
    const t = state.clock.elapsedTime;

    if (running && !paused && !engine.dead) {
      const kG = keysRef?.current || {};
      const kL = localKeysRef.current || {};
      const isDown = (k) => Boolean(kG[k] || kL[k]);

      const events = sim.step(delta * 1000, {
        left: isDown('ArrowLeft') || isDown('a') || isDown('A'),
        right: isDown('ArrowRight') || isDown('d') || isDown('D'),
        up: isDown('ArrowUp') || isDown('w') || isDown('W'),
        down: isDown('ArrowDown') || isDown('s') || isDown('S'),
      });

      for (const ev of events) {
        if (ev.type === 'hit') {
          SFX.hit();
          emitBurst(ev.x, ev.y, ev.z, ev.color || '#ef4444', 18);
        } else if (ev.type === 'score' && ev.score % 5 === 0) {
          SFX.point();
        }
        onGameEvent(ev);
      }

      const spdDisplay = Number(engine.speedFactor.toFixed(1));
      if (
        prevSnap.current.score !== engine.score ||
        prevSnap.current.lives !== engine.lives ||
        prevSnap.current.speed !== spdDisplay
      ) {
        prevSnap.current = { score: engine.score, lives: engine.lives, speed: spdDisplay };
        onSyncHud({ ...prevSnap.current });
      }
    }

    // Update 3D Astronaut
    const p = engine.player;
    if (astroRef.current) {
      astroRef.current.position.set(p.x, p.y + Math.sin(t * 5) * 0.08, p.z);
      astroRef.current.rotation.z = -p.vx * 2.1;
      astroRef.current.rotation.x = p.vz * 1.4;
      const blink = p.invulnTimer > 0 && Math.floor(t * 20) % 2 === 0;
      astroRef.current.visible = !engine.dead && !blink;
    }

    // Update Jet Trail
    if (trailInstRef.current) {
      for (let i = 0; i < p.trail.length; i++) {
        const pt = p.trail[i];
        const ratio = 1 - i / p.trail.length;
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.scale.setScalar(0.24 * ratio);
        dummy.updateMatrix();
        trailInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      trailInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update Asteroids
    for (let i = 0; i < MAX_ASTEROIDS; i++) {
      const m = asteroidRefs.current[i];
      if (!m) continue;
      const a = engine.asteroids[i];
      if (!a) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(a.x, a.y, a.z);
      m.rotation.set(a.rotX, a.rotY, 0);
      m.scale.setScalar(a.radius);
      const mat = asteroidMats.current[i];
      if (mat) {
        mat.color.set(a.color);
        mat.emissive.set(a.accent);
      }
    }

    // Update Burst Particles
    if (particleInstRef.current) {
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

    if (cameraMode === 'chase') {
      camTarget.set(p.x * 0.35, 11.8, 12.8);
      lookTarget.set(p.x * 0.2, 0.2, -0.5);
    } else {
      camTarget.set(0, 19.5, 3.2);
      lookTarget.set(0, 0, 0);
    }
    camera.position.lerp(camTarget, Math.min(1, delta * 5.2));
    camera.lookAt(lookTarget);
  });

  return (
    <>
      <WhiteStudioLighting fogNear={20} fogFar={48} shadowExtent={16} />
      <AsteroidFloor />

      {/* 3D Astronaut Hero */}
      <group ref={astroRef} position={[0, 0.52, 2.4]}>
        {/* Suit Torso */}
        <mesh castShadow>
          <capsuleGeometry args={[0.28, 0.36, 6, 12]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.28} metalness={0.12} />
        </mesh>
        {/* Helmet & Visor */}
        <mesh position={[0, 0.38, 0]} castShadow>
          <sphereGeometry args={[0.26, 14, 14]} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.38, 0.14]} scale={[1.05, 0.72, 0.75]}>
          <sphereGeometry args={[0.21, 12, 12]} />
          <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={0.35} roughness={0.12} />
        </mesh>
        {/* Jetpack */}
        <mesh position={[0, 0.04, -0.26]} castShadow>
          <boxGeometry args={[0.38, 0.44, 0.2]} />
          <meshStandardMaterial color="#7c3aed" roughness={0.3} metalness={0.3} />
        </mesh>
        {/* Cyan Jet Flames */}
        {[-0.1, 0.1].map((jx) => (
          <mesh key={jx} position={[jx, -0.24, -0.28]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.08, 0.26, 8]} />
            <meshBasicMaterial color="#06b6d4" />
          </mesh>
        ))}
      </group>

      {/* Astronaut Jetpack Trail */}
      <instancedMesh ref={trailInstRef} args={[null, null, 12]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.45} />
      </instancedMesh>

      {/* Asteroid Pool */}
      {Array.from({ length: MAX_ASTEROIDS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            asteroidRefs.current[i] = el;
          }}
          visible={false}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              asteroidMats.current[i] = el;
            }}
            color="#64748b"
            emissive="#334155"
            emissiveIntensity={0.14}
            roughness={0.55}
            metalness={0.18}
          />
        </mesh>
      ))}

      {/* Particles */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function AsteroidDodge3D({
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
}) {
  const engineRef = useRef(null);
  const localKeysRef = useRef({});
  const endedRef = useRef(false);
  const [cameraMode, setCameraMode] = useState('chase');
  const [hud, setHud] = useState({ score: 0, lives: 3, speed: 2.0 });

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const sim = createAsteroidEngine(level);
    engineRef.current = sim;
    setHud({ score: 0, lives: 3, speed: 2.0 });
    onScoreChange?.(0);
    onLivesUpdate?.(3);
  }, [active, launchToken, level, onScoreChange, onLivesUpdate]);

  useEffect(() => {
    if (!active) return;
    const onDown = (e) => {
      localKeysRef.current[e.key] = true;
    };
    const onUp = (e) => {
      localKeysRef.current[e.key] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      localKeysRef.current = {};
    };
  }, [active]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      onLivesUpdate?.(snap.lives);
    },
    [onScoreChange, onLivesUpdate]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'score') {
        onAddCombo?.();
      } else if (ev.type === 'hit') {
        onResetCombo?.();
        onShake?.();
        onFloatText?.(ev.text, false);
      } else if (ev.type === 'milestone') {
        onFloatText?.(ev.text, true);
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'asteroid');
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame]
  );

  if (!active || !engineRef.current) return null;

  return (
    <div
      className="arena-3d-stage"
      onPointerDown={(e) => {
        if (!running || paused || e.target.closest('button')) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / (rect.width || 1) - 0.5) * 2;
        const nz = ((e.clientY - rect.top) / (rect.height || 1) - 0.5) * 2;
        engineRef.current?.movePlayerToward?.(nx * ASTEROID_HALF_W, nz * ASTEROID_HALF_D, 0.35);
      }}
      onPointerMove={(e) => {
        if (!running || paused) return;
        if (e.pointerType !== 'touch' && e.buttons !== 1) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / (rect.width || 1) - 0.5) * 2;
        const nz = ((e.clientY - rect.top) / (rect.height || 1) - 0.5) * 2;
        engineRef.current?.movePlayerToward?.(nx * ASTEROID_HALF_W, nz * ASTEROID_HALF_D, 0.35);
      }}
    >
      <div className="arena-3d-hud-top">
        <div className="arena-white-pill">
          <span>☄️ Speed {hud.speed}x</span>
          <span className="pill-divider">•</span>
          <span>⏱ {hud.score}s</span>
        </div>
        <button
          type="button"
          className={`arena-white-pill arena-white-btn${cameraMode === 'chase' ? ' active' : ''}`}
          onClick={() => setCameraMode((prev) => (prev === 'chase' ? 'overhead' : 'chase'))}
        >
          🎥 {cameraMode === 'chase' ? '3D Look-Up' : 'Top View'}
        </button>
      </div>

      <Scene3DErrorBoundary icon="☄️" title="3D Asteroid Dodge">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 11.8, 12.8], fov: 45, near: 0.5, far: 90 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <AsteroidWorldScene
            engineRef={engineRef}
            keysRef={keysRef}
            localKeysRef={localKeysRef}
            running={running}
            paused={paused}
            cameraMode={cameraMode}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>

      <div className="arena-3d-hint">
        WASD / Arrows (or drag) to dodge falling 3D meteors
      </div>
    </div>
  );
}
