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
  FLAPPY_BIRD_X,
  FLAPPY_FLOOR_Y,
  FLAPPY_TOP_Y,
  createFlappyEngine,
} from '../../games/flappyEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting } from './Scene3DBase.jsx';

const MAX_PIPES = 14;
const MAX_POWERUPS = 4;
const MAX_PARTICLES = 54;

const POWER_COLORS = {
  heart: '#ec4899',
  shield: '#06b6d4',
  electric: '#eab308',
};

function FlappyFloorRunway({ engineRef }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, 0, 128, 28);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(128, 0, 128, 28);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 128);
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
    tex.offset.x = (sim.engine.scrollOffset / 2) % 1;
  });

  return (
    <group position={[0, FLAPPY_FLOOR_Y - 0.5, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[28, 1.0, 5.5]} />
        <meshStandardMaterial map={tex} roughness={0.55} />
      </mesh>
    </group>
  );
}

function FlappyWorldScene({
  engineRef,
  running,
  paused,
  onSyncHud,
  onGameEvent,
}) {
  const birdRef = useRef(null);
  const wingLRef = useRef(null);
  const wingRRef = useRef(null);
  const shieldRef = useRef(null);

  const cloudRefs = useRef([]);
  const topPipeRefs = useRef([]);
  const botPipeRefs = useRef([]);
  const powerupRefs = useRef([]);
  const powerupMats = useRef([]);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const prevSnap = useRef({ score: -1, lives: -1, shieldSec: -1, waiting: true });

  const emitBurst = useCallback((x, y, color, count = 14) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.04 + Math.random() * 0.16;
      pool.push({
        x,
        y,
        z: (Math.random() - 0.5) * 0.8,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 0.04,
        vz: (Math.random() - 0.5) * 0.08,
        life: 1.0,
        decay: 0.032 + Math.random() * 0.02,
        size: 0.1 + Math.random() * 0.11,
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
        if (ev.type === 'flap') {
          SFX.flap();
          emitBurst(engine.bird.x - 0.25, engine.bird.y - 0.15, '#fde68a', 5);
        } else if (ev.type === 'score') {
          SFX.point();
        } else if (ev.type === 'hit') {
          SFX.hit();
          emitBurst(ev.x, ev.y, '#ef4444', 18);
        } else if (ev.type === 'shieldSave') {
          SFX.powerup();
          emitBurst(ev.x, ev.y, '#06b6d4', 16);
        } else if (ev.type === 'powerup') {
          SFX.powerup();
          emitBurst(ev.x, ev.y, POWER_COLORS[ev.powerupType] || '#8b5cf6', 14);
        } else if (ev.type === 'electric') {
          SFX.levelUp();
          for (const zp of ev.zappedPositions || []) {
            emitBurst(zp.x, zp.y, '#eab308', 10);
          }
        }
        onGameEvent(ev);
      }

      const shieldSec = Math.ceil(engine.bird.shieldTimer / 60);
      if (
        prevSnap.current.score !== engine.score ||
        prevSnap.current.lives !== engine.lives ||
        prevSnap.current.shieldSec !== shieldSec ||
        prevSnap.current.waiting !== engine.waitingForStart
      ) {
        prevSnap.current = {
          score: engine.score,
          lives: engine.lives,
          shieldSec,
          waiting: engine.waitingForStart,
        };
        onSyncHud({ ...prevSnap.current });
      }
    }

    // Update Bird
    const b = engine.bird;
    if (birdRef.current) {
      birdRef.current.position.set(FLAPPY_BIRD_X, b.y, 0);
      birdRef.current.rotation.z = b.tilt;
      const blink = b.invulnTimer > 0 && Math.floor(t * 20) % 2 === 0;
      birdRef.current.visible = !engine.dead && !blink;
    }

    if (wingLRef.current && wingRRef.current) {
      const wingAngle = b.flapAnim > 0 ? Math.sin(t * 36) * 0.75 : Math.sin(t * 8) * 0.22;
      wingLRef.current.rotation.x = wingAngle;
      wingRRef.current.rotation.x = -wingAngle;
    }

    if (shieldRef.current) {
      shieldRef.current.visible = b.shieldTimer > 0;
      shieldRef.current.rotation.y = t * 1.8;
    }

    // Clouds
    for (let i = 0; i < engine.clouds.length; i++) {
      const cm = cloudRefs.current[i];
      const cl = engine.clouds[i];
      if (!cm || !cl) continue;
      cm.position.set(cl.x, cl.y, cl.z);
      cm.scale.setScalar(cl.scale);
    }

    // Pipes
    for (let i = 0; i < MAX_PIPES; i++) {
      const topGrp = topPipeRefs.current[i];
      const botGrp = botPipeRefs.current[i];
      if (!topGrp || !botGrp) continue;
      const p = engine.pipes[i];
      if (!p) {
        topGrp.visible = false;
        botGrp.visible = false;
        continue;
      }

      const gapTop = p.gapY + p.gapH / 2;
      const gapBot = p.gapY - p.gapH / 2;
      const topHeight = Math.max(0.4, FLAPPY_TOP_Y + 3.5 - gapTop);
      const botHeight = Math.max(0.4, gapBot - FLAPPY_FLOOR_Y);

      topGrp.visible = true;
      topGrp.position.set(p.x, gapTop + topHeight / 2, 0);
      topGrp.scale.set(1, topHeight, 1);

      botGrp.visible = true;
      botGrp.position.set(p.x, gapBot - botHeight / 2, 0);
      botGrp.scale.set(1, botHeight, 1);
    }

    // Powerups
    for (let i = 0; i < MAX_POWERUPS; i++) {
      const m = powerupRefs.current[i];
      if (!m) continue;
      const pu = engine.powerups[i];
      if (!pu) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(pu.x, pu.y + Math.sin(t * 5 + i) * 0.12, 0);
      m.rotation.set(t * 1.2, pu.rot, 0);
      const mat = powerupMats.current[i];
      if (mat) {
        const c = POWER_COLORS[pu.type] || '#8b5cf6';
        mat.color.set(c);
        mat.emissive.set(c);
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
      <WhiteStudioLighting fogNear={24} fogFar={55} shadowExtent={18} />
      <FlappyFloorRunway engineRef={engineRef} />

      {/* Crisp White 3D Clouds */}
      {Array.from({ length: 12 }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            cloudRefs.current[i] = el;
          }}
        >
          <mesh>
            <sphereGeometry args={[0.7, 10, 10]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
          </mesh>
          <mesh position={[0.55, -0.1, 0]}>
            <sphereGeometry args={[0.52, 10, 10]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.9} />
          </mesh>
          <mesh position={[-0.5, -0.12, 0]}>
            <sphereGeometry args={[0.48, 10, 10]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Sculpted 3D Golden Bird */}
      <group ref={birdRef} position={[FLAPPY_BIRD_X, 0.4, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.36, 16, 16]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.25} metalness={0.12} />
        </mesh>
        {/* Chest accent */}
        <mesh position={[0.08, -0.1, 0]} scale={[0.9, 0.75, 0.88]}>
          <sphereGeometry args={[0.3, 12, 12]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.4} />
        </mesh>
        {/* Eyes */}
        {[-0.14, 0.14].map((ez) => (
          <group key={ez} position={[0.25, 0.14, ez]}>
            <mesh>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial color="#ffffff" roughness={0.2} />
            </mesh>
            <mesh position={[0.06, 0, 0]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
          </group>
        ))}
        {/* Beak */}
        <mesh position={[0.42, 0.02, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.12, 0.34, 6]} />
          <meshStandardMaterial color="#ea580c" roughness={0.35} />
        </mesh>
        {/* Animated Wings */}
        <mesh ref={wingLRef} position={[-0.04, 0.06, 0.34]} castShadow>
          <boxGeometry args={[0.32, 0.1, 0.38]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.3} />
        </mesh>
        <mesh ref={wingRRef} position={[-0.04, 0.06, -0.34]} castShadow>
          <boxGeometry args={[0.32, 0.1, 0.38]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.3} />
        </mesh>
        {/* Shield Bubble */}
        <mesh ref={shieldRef} visible={false}>
          <icosahedronGeometry args={[0.66, 1]} />
          <meshStandardMaterial color="#06b6d4" transparent opacity={0.38} wireframe />
        </mesh>
      </group>

      {/* Top & Bottom 3D Emerald Pipe Pools */}
      {Array.from({ length: MAX_PIPES }).map((_, i) => (
        <React.Fragment key={i}>
          <group
            ref={(el) => {
              topPipeRefs.current[i] = el;
            }}
            visible={false}
          >
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.66, 0.66, 1, 16]} />
              <meshStandardMaterial color="#10b981" roughness={0.32} metalness={0.14} />
            </mesh>
            <mesh position={[0, -0.46, 0]} castShadow>
              <cylinderGeometry args={[0.76, 0.76, 0.12, 16]} />
              <meshStandardMaterial color="#059669" roughness={0.28} metalness={0.18} />
            </mesh>
          </group>
          <group
            ref={(el) => {
              botPipeRefs.current[i] = el;
            }}
            visible={false}
          >
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.66, 0.66, 1, 16]} />
              <meshStandardMaterial color="#10b981" roughness={0.32} metalness={0.14} />
            </mesh>
            <mesh position={[0, 0.46, 0]} castShadow>
              <cylinderGeometry args={[0.76, 0.76, 0.12, 16]} />
              <meshStandardMaterial color="#059669" roughness={0.28} metalness={0.18} />
            </mesh>
          </group>
        </React.Fragment>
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
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial
            ref={(el) => {
              powerupMats.current[i] = el;
            }}
            color="#ec4899"
            emissive="#ec4899"
            emissiveIntensity={0.32}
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

export default function FlappyBird3D({
  active,
  launchToken,
  paused,
  running,
  level,
  onScoreChange,
  onLivesUpdate,
  onAddCombo,
  onResetCombo,
  onFloatText,
  onShake,
  onEndGame,
}) {
  const engineRef = useRef(null);
  const endedRef = useRef(false);
  const [hud, setHud] = useState({ score: 0, lives: 3, shieldSec: 0, waiting: true });

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const sim = createFlappyEngine(level);
    engineRef.current = sim;
    setHud({ score: 0, lives: 3, shieldSec: 0, waiting: true });
    onScoreChange?.(0);
    onLivesUpdate?.(3);
  }, [active, launchToken, level, onScoreChange, onLivesUpdate]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (!running || paused) return;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        engineRef.current?.flap?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, running, paused]);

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
      } else if (ev.type === 'powerup' || ev.type === 'electric' || ev.type === 'shieldSave') {
        onFloatText?.(ev.text, ev.type === 'electric');
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'flappy');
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
        engineRef.current?.flap?.();
      }}
    >
      <div className="arena-3d-hud-top">
        <div className="arena-white-pill">
          <span>🐦 Pipes Passed: <strong>{hud.score}</strong></span>
        </div>
        {hud.waiting && running && (
          <div className="arena-white-pill" style={{ borderColor: 'rgba(245, 158, 11, 0.5)', color: '#d97706' }}>
            ✨ Tap / Click / Space to Flap!
          </div>
        )}
      </div>

      <div className="arena-3d-powerups">
        {hud.shieldSec > 0 && (
          <div className="arena-power-chip shield">🛡️ Shield {hud.shieldSec}s</div>
        )}
      </div>

      <Scene3DErrorBoundary icon="🐦" title="3D Flappy Bird">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [1.0, 0.8, 13.6], fov: 44, near: 0.5, far: 90 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <FlappyWorldScene
            engineRef={engineRef}
            running={running}
            paused={paused}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>

      <div className="arena-3d-hint">
        Space / Up / W or Click anywhere to flap through the 3D pipes
      </div>
    </div>
  );
}
