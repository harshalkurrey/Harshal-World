import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  DINO_GROUND_Y,
  DINO_X,
  createDinoEngine,
} from '../../games/dinoEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting } from './Scene3DBase.jsx';

const MAX_OBSTACLES = 12;
const MAX_PARTICLES = 48;

function DinoRunwayTrack({ engineRef }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 256, 10);
    ctx.fillStyle = '#7c3aed';
    ctx.fillRect(20, 48, 86, 8);
    ctx.fillRect(148, 48, 86, 8);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(16, 1);
    return t;
  }, []);

  useEffect(() => () => tex.dispose(), [tex]);

  useFrame(() => {
    const sim = engineRef.current;
    if (!sim) return;
    tex.offset.x = (sim.engine.trackOffset / 2) % 1;
  });

  return (
    <group position={[0, DINO_GROUND_Y - 0.5, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[30, 1.0, 5.2]} />
        <meshStandardMaterial map={tex} roughness={0.6} />
      </mesh>
      {/* Crisp emerald side rail */}
      <mesh position={[0, 0.52, -2.5]}>
        <boxGeometry args={[30, 0.08, 0.14]} />
        <meshStandardMaterial color="#10b981" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.52, 2.5]}>
        <boxGeometry args={[30, 0.08, 0.14]} />
        <meshStandardMaterial color="#7c3aed" roughness={0.3} />
      </mesh>
    </group>
  );
}

function DinoWorldScene({
  engineRef,
  localKeysRef,
  running,
  paused,
  onSyncHud,
  onGameEvent,
}) {
  const dinoGroupRef = useRef(null);
  const legLRef = useRef(null);
  const legRRef = useRef(null);
  const mountainRefs = useRef([]);
  const cactusRefs = useRef([]);
  const pteroRefs = useRef([]);
  const pteroWingLRefs = useRef([]);
  const pteroWingRRefs = useRef([]);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const prevSnap = useRef({ score: -1, speed: -1, jumps: -1 });

  const emitBurst = useCallback((x, y, color, count = 10) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * 0.14;
      pool.push({
        x,
        y,
        z: (Math.random() - 0.5) * 0.5,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 0.05,
        vz: (Math.random() - 0.5) * 0.08,
        life: 1.0,
        decay: 0.035 + Math.random() * 0.02,
        size: 0.09 + Math.random() * 0.1,
        color,
      });
    }
  }, []);

  useFrame((_, delta) => {
    const sim = engineRef.current;
    if (!sim) return;
    const { engine } = sim;

    if (running && !paused && !engine.dead) {
      const kL = localKeysRef.current || {};
      const duck = Boolean(kL.ArrowDown || kL.s || kL.S);
      const events = sim.step(delta * 1000, { duck });

      for (const ev of events) {
        if (ev.type === 'jump') {
          SFX.flap();
          emitBurst(engine.dino.x, engine.dino.y + 0.1, ev.double ? '#06b6d4' : '#10b981', 7);
        } else if (ev.type === 'milestone') {
          SFX.levelUp();
          emitBurst(engine.dino.x, engine.dino.y + 0.8, '#f59e0b', 14);
        } else if (ev.type === 'die') {
          SFX.die();
          emitBurst(ev.x, ev.y, '#ef4444', 20);
        }
        onGameEvent(ev);
      }

      const spd = Number((engine.gameSpeed / 5).toFixed(1));
      if (
        prevSnap.current.score !== engine.score ||
        prevSnap.current.speed !== spd ||
        prevSnap.current.jumps !== 2 - engine.dino.jumpsUsed
      ) {
        prevSnap.current = {
          score: engine.score,
          speed: spd,
          jumps: 2 - engine.dino.jumpsUsed,
        };
        onSyncHud({ ...prevSnap.current });
      }
    }

    // Update 3D Cyber Dino
    const d = engine.dino;
    if (dinoGroupRef.current) {
      dinoGroupRef.current.position.set(DINO_X, d.y + 0.62, 0);
      if (engine.dying) {
        dinoGroupRef.current.rotation.z = d.deathSpin;
        dinoGroupRef.current.scale.set(1, 1, 1);
      } else if (d.ducking) {
        dinoGroupRef.current.rotation.z = -0.35;
        dinoGroupRef.current.scale.set(1.12, 0.68, 1);
        dinoGroupRef.current.position.y = d.y + 0.42;
      } else {
        dinoGroupRef.current.rotation.z = Math.max(-0.22, Math.min(0.28, d.vy * 0.9));
        dinoGroupRef.current.scale.set(1, 1, 1);
      }
    }

    if (legLRef.current && legRRef.current) {
      const air = d.y > DINO_GROUND_Y + 0.08;
      legLRef.current.rotation.z = air ? 0.35 : Math.sin(d.runPhase) * 0.55;
      legRRef.current.rotation.z = air ? -0.35 : -Math.sin(d.runPhase) * 0.55;
    }

    // Mountains parallax
    for (let i = 0; i < engine.mountains.length; i++) {
      const mRef = mountainRefs.current[i];
      const m = engine.mountains[i];
      if (!mRef || !m) continue;
      mRef.position.set(m.x, DINO_GROUND_Y + 0.85, m.z);
      mRef.scale.setScalar(m.scale);
    }

    // Obstacles
    for (let i = 0; i < MAX_OBSTACLES; i++) {
      const cGrp = cactusRefs.current[i];
      const pGrp = pteroRefs.current[i];
      const o = engine.obstacles[i];
      if (!o) {
        if (cGrp) cGrp.visible = false;
        if (pGrp) pGrp.visible = false;
        continue;
      }

      if (o.kind === 'cactus') {
        if (pGrp) pGrp.visible = false;
        if (cGrp) {
          cGrp.visible = true;
          cGrp.position.set(o.x, DINO_GROUND_Y + 0.58, 0);
          cGrp.scale.set(0.85 + (o.variant - 1) * 0.25, 0.9 + (o.variant - 1) * 0.14, 1);
        }
      } else {
        if (cGrp) cGrp.visible = false;
        if (pGrp) {
          pGrp.visible = true;
          pGrp.position.set(o.x, o.y, 0);
          const wl = pteroWingLRefs.current[i];
          const wr = pteroWingRRefs.current[i];
          if (wl && wr) {
            const ang = Math.sin(o.wingPhase) * 0.65;
            wl.rotation.x = ang;
            wr.rotation.x = -ang;
          }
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

  return (
    <>
      <WhiteStudioLighting fogNear={22} fogFar={54} shadowExtent={18} />
      <DinoRunwayTrack engineRef={engineRef} />

      {/* Pastel Studio Low-Poly Mountains */}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            mountainRefs.current[i] = el;
          }}
        >
          <coneGeometry args={[1.6, 2.4, 4]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#ede9fe' : '#e0f2fe'} roughness={0.85} />
        </mesh>
      ))}

      {/* Sculpted 3D Cyber-Emerald T-Rex */}
      <group ref={dinoGroupRef} position={[DINO_X, DINO_GROUND_Y + 0.62, 0]}>
        {/* Torso */}
        <mesh castShadow>
          <boxGeometry args={[0.58, 0.72, 0.44]} />
          <meshStandardMaterial color="#10b981" roughness={0.28} metalness={0.12} />
        </mesh>
        {/* Head & Snout */}
        <mesh position={[0.26, 0.48, 0]} castShadow>
          <boxGeometry args={[0.56, 0.38, 0.42]} />
          <meshStandardMaterial color="#059669" roughness={0.28} metalness={0.14} />
        </mesh>
        {/* Eye */}
        <mesh position={[0.42, 0.56, 0.21]}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.44, 0.56, 0.23]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshBasicMaterial color="#0f172a" />
        </mesh>
        {/* Dorsal Spikes */}
        {[-0.08, 0.08].map((sy, idx) => (
          <mesh key={idx} position={[-0.18, sy + 0.2, 0]} rotation={[0, 0, 0.7]}>
            <coneGeometry args={[0.08, 0.2, 4]} />
            <meshStandardMaterial color="#7c3aed" roughness={0.3} />
          </mesh>
        ))}
        {/* Tail */}
        <mesh position={[-0.44, -0.1, 0]} rotation={[0, 0, Math.PI / 2.4]} castShadow>
          <coneGeometry args={[0.16, 0.56, 5]} />
          <meshStandardMaterial color="#10b981" roughness={0.3} />
        </mesh>
        {/* Running Legs */}
        <mesh ref={legLRef} position={[0.06, -0.46, 0.14]} castShadow>
          <boxGeometry args={[0.16, 0.36, 0.14]} />
          <meshStandardMaterial color="#047857" roughness={0.35} />
        </mesh>
        <mesh ref={legRRef} position={[-0.06, -0.46, -0.14]} castShadow>
          <boxGeometry args={[0.16, 0.36, 0.14]} />
          <meshStandardMaterial color="#047857" roughness={0.35} />
        </mesh>
      </group>

      {/* Cactus & Pterodactyl Pools */}
      {Array.from({ length: MAX_OBSTACLES }).map((_, i) => (
        <React.Fragment key={i}>
          <group
            ref={(el) => {
              cactusRefs.current[i] = el;
            }}
            visible={false}
          >
            {/* Central column */}
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.18, 0.22, 1.15, 8]} />
              <meshStandardMaterial color="#7c3aed" roughness={0.35} />
            </mesh>
            {/* Side arms */}
            <mesh position={[0, 0.08, 0.26]} rotation={[Math.PI / 4, 0, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.12, 0.45, 8]} />
              <meshStandardMaterial color="#9333ea" roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.04, -0.26]} rotation={[-Math.PI / 4, 0, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.12, 0.45, 8]} />
              <meshStandardMaterial color="#9333ea" roughness={0.35} />
            </mesh>
          </group>

          <group
            ref={(el) => {
              pteroRefs.current[i] = el;
            }}
            visible={false}
          >
            <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.22, 0.88, 6]} />
              <meshStandardMaterial color="#0891b2" roughness={0.3} />
            </mesh>
            <mesh
              ref={(el) => {
                pteroWingLRefs.current[i] = el;
              }}
              position={[0.05, 0.06, 0.42]}
              castShadow
            >
              <boxGeometry args={[0.26, 0.06, 0.65]} />
              <meshStandardMaterial color="#06b6d4" roughness={0.3} />
            </mesh>
            <mesh
              ref={(el) => {
                pteroWingRRefs.current[i] = el;
              }}
              position={[0.05, 0.06, -0.42]}
              castShadow
            >
              <boxGeometry args={[0.26, 0.06, 0.65]} />
              <meshStandardMaterial color="#06b6d4" roughness={0.3} />
            </mesh>
          </group>
        </React.Fragment>
      ))}

      {/* Particles */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function DinoJump3D({
  active,
  launchToken,
  paused,
  running,
  level,
  prevBestScore = 0,
  onScoreChange,
  onLivesTextUpdate,
  onAddCombo,
  onResetCombo,
  onFloatText,
  onShake,
  onEndGame,
}) {
  const engineRef = useRef(null);
  const localKeysRef = useRef({});
  const endedRef = useRef(false);
  const [hud, setHud] = useState({ score: 0, speed: 1.0, jumps: 2 });

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const sim = createDinoEngine(level);
    engineRef.current = sim;
    setHud({ score: 0, speed: 1.0, jumps: 2 });
    onScoreChange?.(0);
    onLivesTextUpdate?.('🦖 2x JUMP READY');
  }, [active, launchToken, level, onScoreChange, onLivesTextUpdate]);

  useEffect(() => {
    if (!active) return;
    const onDown = (e) => {
      localKeysRef.current[e.key] = true;
      if (!running || paused) return;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        engineRef.current?.jump?.();
      }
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
  }, [active, running, paused]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      onLivesTextUpdate?.(`🦖 ${snap.jumps > 0 ? `${snap.jumps}x JUMP` : 'AIRBORNE'}`);
    },
    [onScoreChange, onLivesTextUpdate]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'milestone') {
        onAddCombo?.();
        onFloatText?.(ev.text, true);
      } else if (ev.type === 'die') {
        onResetCombo?.();
        onShake?.();
        onFloatText?.('💥 CRASH!', false);
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'dino', {
          xpOverride: Math.floor(ev.score / 10),
          isHighOverride: ev.score > 0 && ev.score > prevBestScore,
          highScoreOverride: Math.max(ev.score, prevBestScore),
          silentDieSfx: true,
        });
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame, prevBestScore]
  );

  if (!active || !engineRef.current) return null;

  return (
    <div
      className="arena-3d-stage"
      onPointerDown={(e) => {
        if (!running || paused) return;
        if (e.target.closest('button')) return;
        engineRef.current?.jump?.();
      }}
    >
      <div className="arena-3d-hud-top">
        <div className="arena-white-pill">
          <span>🦖 Speed {hud.speed}x</span>
          <span className="pill-divider">•</span>
          <span>🏃 Distance {hud.score}m</span>
        </div>
      </div>

      <Scene3DErrorBoundary icon="🦖" title="3D Dino Jump">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0.8, 1.4, 12.2], fov: 42, near: 0.5, far: 90 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <DinoWorldScene
            engineRef={engineRef}
            localKeysRef={localKeysRef}
            running={running}
            paused={paused}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>

      <div className="arena-3d-hint">
        Space / Up / W or Click to Jump (Double Jump!) • Down / S to Duck & Drop
      </div>
    </div>
  );
}
