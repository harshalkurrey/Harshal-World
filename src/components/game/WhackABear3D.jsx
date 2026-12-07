import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HOLE_COORDS, createWhackEngine } from '../../games/whackEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting } from './Scene3DBase.jsx';

const MAX_PARTICLES = 56;

function WhackWorldScene({
  engineRef,
  running,
  paused,
  onSyncHud,
  onGameEvent,
  onWhackHole,
}) {
  const bearRefs = useRef([]);
  const rimMats = useRef([]);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const prevSnap = useRef({ score: -1, timeLeftSec: 60, misses: -1 });

  const emitBurst = useCallback((x, z, color, count = 12) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * 0.15;
      pool.push({
        x,
        y: 0.75,
        z,
        vx: Math.cos(angle) * spd,
        vy: 0.06 + Math.random() * 0.14,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.035 + Math.random() * 0.02,
        size: 0.12 + Math.random() * 0.1,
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
      const events = sim.step(delta * 1000);
      for (const ev of events) {
        onGameEvent(ev);
      }

      if (
        prevSnap.current.score !== engine.score ||
        prevSnap.current.timeLeftSec !== engine.timeLeftSec ||
        prevSnap.current.misses !== engine.misses
      ) {
        prevSnap.current = {
          score: engine.score,
          timeLeftSec: engine.timeLeftSec,
          misses: engine.misses,
        };
        onSyncHud({ ...prevSnap.current });
      }
    }

    // Update Bears & Hole Rims
    for (let i = 0; i < HOLE_COORDS.length; i++) {
      const h = engine.holes[i];
      const bear = bearRefs.current[i];
      if (bear && h) {
        bear.visible = h.height > 0.02;
        bear.position.y = -0.65 + h.height * 1.15;
        if (h.flashFrames > 0) {
          bear.scale.set(1.18, 0.72, 1.18);
          bear.rotation.y = Math.sin(t * 45) * 0.4;
        } else {
          bear.scale.setScalar(1);
          bear.rotation.y = Math.sin(t * 4 + i) * 0.14;
        }
      }
      const rMat = rimMats.current[i];
      if (rMat && h) {
        if (h.flashFrames > 0) {
          rMat.color.set('#10b981');
          rMat.emissive.set('#10b981');
          rMat.emissiveIntensity = 0.45;
        } else if (h.active) {
          rMat.color.set('#f59e0b');
          rMat.emissive.set('#f59e0b');
          rMat.emissiveIntensity = 0.35;
        } else {
          rMat.color.set('#cbd5e1');
          rMat.emissive.set('#94a3b8');
          rMat.emissiveIntensity = 0.05;
        }
      }
    }

    // Particles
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

  const handleTapHole = useCallback(
    (e, idx) => {
      e.stopPropagation();
      const res = onWhackHole(idx);
      const pos = HOLE_COORDS[idx];
      if (res?.hit) {
        emitBurst(pos.x, pos.z, '#f59e0b', 14);
      }
    },
    [onWhackHole, emitBurst]
  );

  return (
    <>
      <WhiteStudioLighting fogNear={22} fogFar={52} shadowExtent={14} />

      {/* Crisp 3x3 Architectural Board Podium */}
      <mesh position={[0, -0.42, 0]} receiveShadow castShadow>
        <boxGeometry args={[10.8, 0.72, 9.8]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[10.4, 0.08, 9.4]} />
        <meshStandardMaterial color="#ede9fe" roughness={0.6} />
      </mesh>

      {/* 9 Interactive 3D Burrows + Sculpted Bears */}
      {HOLE_COORDS.map((pos, idx) => (
        <group key={idx} position={[pos.x, 0, pos.z]}>
          {/* Dark Inner Burrow */}
          <mesh
            position={[0, 0.01, 0]}
            onPointerDown={(e) => handleTapHole(e, idx)}
          >
            <cylinderGeometry args={[0.96, 0.88, 0.14, 24]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>

          {/* Elevated Glossy Burrow Rim */}
          <mesh
            position={[0, 0.07, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerDown={(e) => handleTapHole(e, idx)}
            receiveShadow
          >
            <torusGeometry args={[0.98, 0.13, 12, 28]} />
            <meshStandardMaterial
              ref={(el) => {
                rimMats.current[idx] = el;
              }}
              color="#cbd5e1"
              roughness={0.35}
            />
          </mesh>

          {/* Sculpted 3D Bear */}
          <group
            ref={(el) => {
              bearRefs.current[idx] = el;
            }}
            visible={false}
            onPointerDown={(e) => handleTapHole(e, idx)}
          >
            {/* Torso */}
            <mesh position={[0, 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.52, 0.58, 0.65, 14]} />
              <meshStandardMaterial color="#92400e" roughness={0.45} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.72, 0]} castShadow>
              <sphereGeometry args={[0.52, 16, 16]} />
              <meshStandardMaterial color="#b45309" roughness={0.4} />
            </mesh>
            {/* Ears */}
            {[-0.38, 0.38].map((ex) => (
              <mesh key={ex} position={[ex, 1.12, -0.05]} castShadow>
                <sphereGeometry args={[0.17, 10, 10]} />
                <meshStandardMaterial color="#78350f" roughness={0.45} />
              </mesh>
            ))}
            {/* Snout */}
            <mesh position={[0, 0.64, 0.44]}>
              <sphereGeometry args={[0.21, 12, 12]} />
              <meshStandardMaterial color="#fde68a" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.69, 0.62]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            {/* Eyes */}
            {[-0.18, 0.18].map((ex) => (
              <mesh key={ex} position={[ex, 0.84, 0.43]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshBasicMaterial color="#0f172a" />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Particles */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function WhackABear3D({
  active,
  launchToken,
  paused,
  running,
  level,
  onScoreChange,
  onLivesTextUpdate,
  onAddCombo,
  onResetCombo,
  onFloatText,
  onEndGame,
}) {
  const engineRef = useRef(null);
  const endedRef = useRef(false);
  const [hud, setHud] = useState({ score: 0, timeLeftSec: 60, misses: 0 });

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const sim = createWhackEngine(level);
    engineRef.current = sim;
    setHud({ score: 0, timeLeftSec: 60, misses: 0 });
    onScoreChange?.(0);
    onLivesTextUpdate?.('⏱ 60s');
  }, [active, launchToken, level, onScoreChange, onLivesTextUpdate]);

  const handleWhackHole = useCallback(
    (idx) => {
      if (!running || paused || !engineRef.current) return { hit: false };
      const sim = engineRef.current;
      const hole = sim.engine.holes[idx];
      if (!hole) return { hit: false };
      if (hole.active && !hole.whacked) {
        const comboMultiplier = Math.max(1, Number(onAddCombo?.()) || 1);
        const res = sim.whackHole(idx, comboMultiplier);
        SFX.whack();
        onFloatText?.(comboMultiplier > 1 ? `+${comboMultiplier} 🔥 COMBO!` : '+1 BONK!', comboMultiplier >= 3);
        return res;
      } else {
        const res = sim.whackHole(idx, 1);
        onResetCombo?.();
        return res;
      }
    },
    [running, paused, onAddCombo, onResetCombo, onFloatText]
  );

  // Number keys 1-9 support for keyboard whackers!
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (!running || paused) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 9) {
        handleWhackHole(num - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, running, paused, handleWhackHole]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      onLivesTextUpdate?.(`⏱ ${snap.timeLeftSec}s`);
    },
    [onScoreChange, onLivesTextUpdate]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'timeoutMiss') {
        onResetCombo?.();
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'whack');
      }
    },
    [onResetCombo, onEndGame]
  );

  if (!active || !engineRef.current) return null;

  return (
    <div className="arena-3d-stage">
      <div className="arena-3d-hud-top">
        <div className="arena-white-pill">
          <span>🐻 Time: <strong>{hud.timeLeftSec}s</strong></span>
          <span className="pill-divider">•</span>
          <span>Misses: {hud.misses}</span>
        </div>
      </div>

      <Scene3DErrorBoundary icon="🐻" title="3D Whack-A-Bear">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 10.6, 9.8], fov: 42, near: 0.5, far: 80 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <WhackWorldScene
            engineRef={engineRef}
            running={running}
            paused={paused}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
            onWhackHole={handleWhackHole}
          />
        </Canvas>
      </Scene3DErrorBoundary>

      <div className="arena-3d-hint">
        Click/Tap the popping 3D bears fast (or keys 1–9) before the 60s timer ends!
      </div>
    </div>
  );
}
