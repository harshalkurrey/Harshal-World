import React, { Component, forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { createSnakeEngine, SNAKE_GRID_COLS, SNAKE_GRID_ROWS } from '../../games/snakeEngine.js';
import { SFX } from '../../utils/audio.js';

const CAMERA_MODES = [
  { id: 'lookup', label: '3D Look-Up' },
  { id: 'chase', label: 'Chase 3D' },
  { id: 'top', label: 'Isometric' },
];

const MAX_SNAKE_SEGMENTS = SNAKE_GRID_COLS * SNAKE_GRID_ROWS;
const MAX_PARTICLES = 90;
const MAX_RIPPLES = 10;

const DIR_YAW = {
  RIGHT: Math.PI / 2,
  LEFT: -Math.PI / 2,
  UP: Math.PI,
  DOWN: 0,
};

function gridToWorld(gx, gz, cols = SNAKE_GRID_COLS, rows = SNAKE_GRID_ROWS) {
  return [gx - cols / 2 + 0.5, 0, gz - rows / 2 + 0.5];
}

function shortestAngleLerp(current, target, factor) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

class Scene3DErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: '#ffffff',
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: '0.75rem',
            fontFamily: 'var(--font-display)',
          }}
        >
          <div style={{ fontSize: '2rem' }}>🐍</div>
          <div>3D WebGL Renderer Unavailable</div>
        </div>
      );
    }
    return this.props.children;
  }
}

function WhiteStudioBackdrop({ shieldActive, boostActive }) {
  const ring1Ref = useRef();
  const ring2Ref = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.08;
      ring1Ref.current.rotation.x = Math.PI / 2 + Math.sin(t * 0.3) * 0.06;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.06;
      ring2Ref.current.rotation.y = Math.cos(t * 0.25) * 0.08;
    }
  });

  const ringColor = shieldActive ? '#0ea5e9' : boostActive ? '#f59e0b' : '#10b981';

  return (
    <group>
      <mesh ref={ring1Ref} position={[0, -1.2, -2]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[14.8, 0.04, 12, 96]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.18} />
      </mesh>
      <mesh ref={ring2Ref} position={[0, 1.5, -5]} rotation={[Math.PI / 2.3, 0.12, 0]}>
        <torusGeometry args={[18.5, 0.035, 12, 96]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.14} />
      </mesh>
    </group>
  );
}

function BoardDeck({ shieldActive, borderFlashRef }) {
  const tilesRef = useRef();
  const frameMatRef = useRef();
  const cols = SNAKE_GRID_COLS;
  const rows = SNAKE_GRID_ROWS;

  useEffect(() => {
    const mesh = tilesRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const lightColor = new THREE.Color('#ffffff');
    const altColor = new THREE.Color('#eef2f7');
    let idx = 0;
    for (let x = 0; x < cols; x++) {
      for (let z = 0; z < rows; z++) {
        const [wx, , wz] = gridToWorld(x, z, cols, rows);
        dummy.position.set(wx, -0.06, wz);
        dummy.scale.set(0.95, 1, 0.95);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, (x + z) % 2 === 0 ? lightColor : altColor);
        idx++;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cols, rows]);

  useFrame((_, delta) => {
    if (borderFlashRef.current > 0) {
      borderFlashRef.current = Math.max(0, borderFlashRef.current - delta * 2.5);
    }
    if (frameMatRef.current) {
      const targetColor =
        borderFlashRef.current > 0 ? '#ef4444' : shieldActive ? '#0ea5e9' : '#10b981';
      frameMatRef.current.color.lerp(new THREE.Color(targetColor), delta * 8);
      frameMatRef.current.emissive.lerp(new THREE.Color(targetColor), delta * 8);
      frameMatRef.current.emissiveIntensity = shieldActive ? 0.45 : 0.22 + borderFlashRef.current * 0.6;
    }
  });

  const halfW = cols / 2;
  const halfH = rows / 2;

  return (
    <group>
      {/* Crisp white slab base */}
      <RoundedBox args={[cols + 1.1, 0.7, rows + 1.1]} radius={0.28} smoothness={4} position={[0, -0.45, 0]} receiveShadow>
        <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.05} />
      </RoundedBox>

      {/* Soft recessed shadow rim */}
      <mesh position={[0, -0.84, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cols + 3.2, rows + 3.2]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.55} />
      </mesh>

      {/* Instanced 18x18 porcelain tiles */}
      <instancedMesh ref={tilesRef} args={[null, null, cols * rows]} receiveShadow>
        <boxGeometry args={[1, 0.12, 1]} />
        <meshStandardMaterial roughness={0.28} metalness={0.04} />
      </instancedMesh>

      {/* Sleek raised perimeter glow frame */}
      {[
        { pos: [0, 0.14, -halfH - 0.22], args: [cols + 0.6, 0.26, 0.24] },
        { pos: [0, 0.14, halfH + 0.22], args: [cols + 0.6, 0.26, 0.24] },
        { pos: [-halfW - 0.22, 0.14, 0], args: [0.24, 0.26, rows + 0.2] },
        { pos: [halfW + 0.22, 0.14, 0], args: [0.24, 0.26, rows + 0.2] },
      ].map((rail, i) => (
        <mesh key={i} position={rail.pos} castShadow receiveShadow>
          <boxGeometry args={rail.args} />
          <meshStandardMaterial
            ref={i === 0 ? frameMatRef : undefined}
            color={shieldActive ? '#0ea5e9' : '#10b981'}
            emissive={shieldActive ? '#0ea5e9' : '#10b981'}
            emissiveIntensity={0.22}
            roughness={0.22}
            metalness={0.25}
          />
        </mesh>
      ))}
    </group>
  );
}

function ObstaclePillar({ gx, gz, cols, rows }) {
  const groupRef = useRef();
  const [ox, , oz] = useMemo(() => gridToWorld(gx, gz, cols, rows), [gx, gz, cols, rows]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, 0.65, Math.min(1, delta * 9));
    }
  });

  return (
    <group ref={groupRef} position={[ox, -0.5, oz]}>
      <RoundedBox args={[0.84, 1.3, 0.84]} radius={0.12} smoothness={3} castShadow receiveShadow>
        <meshStandardMaterial color="#e2e8f0" roughness={0.25} metalness={0.15} />
      </RoundedBox>
      <mesh position={[0, 0.48, 0]}>
        <boxGeometry args={[0.88, 0.16, 0.88]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.4} roughness={0.25} />
      </mesh>
    </group>
  );
}

function SnakeSceneContent({
  engineCtrlRef,
  launchToken,
  cameraMode,
  paused,
  running,
  onHudSnapshot,
  onEngineEvents,
}) {
  const { camera } = useThree();

  const headGroupRef = useRef();
  const tongueRef = useRef();
  const shieldBubbleRef = useRef();
  const bodyInstancedRef = useRef();
  const appleGroupRef = useRef();
  const bonusGroupRef = useRef();
  const powerUpGroupRef = useRef();
  const warningRef = useRef();
  const particlesInstancedRef = useRef();
  const ripplesRefs = useRef([]);

  const borderFlashRef = useRef(0);
  const headYawRef = useRef(DIR_YAW.RIGHT);
  const camTargetRef = useRef(new THREE.Vector3(0, 0.8, 0));
  const lastHudSyncRef = useRef(0);

  // Ephemeral 3D visual pools updated in useFrame
  const particlesPool = useMemo(
    () =>
      Array.from({ length: MAX_PARTICLES }, () => ({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        color: new THREE.Color('#10b981'),
      })),
    []
  );

  const ripplesPool = useMemo(
    () =>
      Array.from({ length: MAX_RIPPLES }, () => ({
        active: false,
        x: 0,
        z: 0,
        age: 0,
        color: '#10b981',
      })),
    []
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  // Re-initialize transient visuals when engine restarts
  useEffect(() => {
    headYawRef.current = DIR_YAW.RIGHT;
    borderFlashRef.current = 0;
    lastHudSyncRef.current = -1;
    particlesPool.forEach((p) => {
      p.active = false;
    });
    ripplesPool.forEach((r) => {
      r.active = false;
    });
  }, [launchToken, particlesPool, ripplesPool]);

  const spawnBurst = useCallback(
    (gx, gz, hexColor, count = 16) => {
      const [wx, , wz] = gridToWorld(gx, gz);
      let spawned = 0;
      for (const p of particlesPool) {
        if (!p.active) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 3.4;
          p.active = true;
          p.x = wx;
          p.y = 0.45;
          p.z = wz;
          p.vx = Math.cos(angle) * speed;
          p.vy = 2.6 + Math.random() * 3.2;
          p.vz = Math.sin(angle) * speed;
          p.life = 0.7 + Math.random() * 0.3;
          p.maxLife = p.life;
          p.color.set(hexColor);
          spawned++;
          if (spawned >= count) break;
        }
      }
      for (const r of ripplesPool) {
        if (!r.active) {
          r.active = true;
          r.x = wx;
          r.z = wz;
          r.age = 0;
          r.color = hexColor;
          break;
        }
      }
    },
    [particlesPool, ripplesPool]
  );

  useFrame((state, rawDelta) => {
    const ctrl = engineCtrlRef.current;
    if (!ctrl) return;

    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const eng = ctrl.engine;

    if (running && !paused && !eng.dead) {
      ctrl.stepFrame(delta * 1000);
      const events = ctrl.consumeEvents();
      if (events.length) {
        events.forEach((ev) => {
          if (ev.type === 'eatApple') spawnBurst(ev.x, ev.y, '#ef4444', 18);
          if (ev.type === 'eatBonus') spawnBurst(ev.x, ev.y, '#f59e0b', 24);
          if (ev.type === 'powerup') {
            const c = ev.puType === 'shield' ? '#0ea5e9' : ev.puType === 'multiplier' ? '#a855f7' : '#06b6d4';
            spawnBurst(ev.x, ev.y, c, 22);
          }
          if (ev.type === 'shieldSave') {
            borderFlashRef.current = 1;
            spawnBurst(ev.x, ev.y, '#0ea5e9', 26);
          }
          if (ev.type === 'die') {
            borderFlashRef.current = 1;
            spawnBurst(ev.x, ev.y, '#ef4444', 32);
          }
        });
        onEngineEvents(events, eng);
      }
    }

    // Interpolated snake head position
    const tp = eng.tickProgress;
    const currHead = eng.snake[0] || { x: 9, y: 10 };
    const prevHead = eng.prevSnake[0] || currHead;
    const hx = THREE.MathUtils.lerp(prevHead.x, currHead.x, tp);
    const hz = THREE.MathUtils.lerp(prevHead.y, currHead.y, tp);
    const [headWX, , headWZ] = gridToWorld(hx, hz, eng.cols, eng.rows);

    headYawRef.current = shortestAngleLerp(headYawRef.current, DIR_YAW[eng.direction] ?? 0, Math.min(1, delta * 18));

    if (headGroupRef.current) {
      const bounce = Math.sin(t * 9) * 0.03;
      headGroupRef.current.position.set(headWX, 0.44 + bounce, headWZ);
      headGroupRef.current.rotation.y = headYawRef.current;
    }

    if (tongueRef.current) {
      const flick = Math.max(0, Math.sin(t * 14));
      tongueRef.current.scale.z = 0.5 + flick * 0.8;
    }

    if (shieldBubbleRef.current) {
      shieldBubbleRef.current.visible = eng.shieldActive;
      if (eng.shieldActive) {
        shieldBubbleRef.current.rotation.y = t * 1.2;
        shieldBubbleRef.current.rotation.x = t * 0.7;
      }
    }

    // Instanced snake body segments
    const bodyMesh = bodyInstancedRef.current;
    if (bodyMesh) {
      const isMult = eng.elapsedMs < eng.multiplierUntil;
      const isSlow = eng.elapsedMs < eng.slowUntil;
      const count = Math.max(0, eng.snake.length - 1);
      bodyMesh.count = Math.min(count, MAX_SNAKE_SEGMENTS);

      for (let i = 1; i < eng.snake.length && i <= MAX_SNAKE_SEGMENTS; i++) {
        const curr = eng.snake[i];
        const prev = eng.prevSnake[i] || eng.prevSnake[eng.prevSnake.length - 1] || curr;
        // Guard against wrap jump when Shield warps across walls
        const dx = Math.abs(curr.x - prev.x);
        const dy = Math.abs(curr.y - prev.y);
        const sx = dx > 2 ? curr.x : THREE.MathUtils.lerp(prev.x, curr.x, tp);
        const sz = dy > 2 ? curr.y : THREE.MathUtils.lerp(prev.y, curr.y, tp);
        const [wx, , wz] = gridToWorld(sx, sz, eng.cols, eng.rows);

        const ratio = i / Math.max(1, eng.snake.length);
        const taper = THREE.MathUtils.lerp(0.84, 0.46, ratio);
        const waveY = 0.37 + Math.sin(t * 7 - i * 0.65) * 0.035;

        dummy.position.set(wx, waveY, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(taper, taper * 0.92, taper);
        dummy.updateMatrix();
        bodyMesh.setMatrixAt(i - 1, dummy.matrix);

        if (isMult) {
          tmpColor.set('#f59e0b').lerp(new THREE.Color('#ec4899'), ratio);
        } else if (isSlow) {
          tmpColor.set('#0ea5e9').lerp(new THREE.Color('#38bdf8'), ratio);
        } else {
          tmpColor.set('#10b981').lerp(new THREE.Color('#06b6d4'), ratio);
        }
        bodyMesh.setColorAt(i - 1, tmpColor);
      }
      bodyMesh.instanceMatrix.needsUpdate = true;
      if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
    }

    // Collectibles animations
    if (appleGroupRef.current && eng.apple) {
      const [ax, , az] = gridToWorld(eng.apple.x, eng.apple.y, eng.cols, eng.rows);
      appleGroupRef.current.position.set(ax, 0.5 + Math.sin(t * 3.4) * 0.08, az);
      appleGroupRef.current.rotation.y = t * 1.8;
    }

    if (bonusGroupRef.current) {
      bonusGroupRef.current.visible = Boolean(eng.bonusGem);
      if (eng.bonusGem) {
        const [bx, , bz] = gridToWorld(eng.bonusGem.x, eng.bonusGem.y, eng.cols, eng.rows);
        bonusGroupRef.current.position.set(bx, 0.62 + Math.sin(t * 4.5) * 0.12, bz);
        bonusGroupRef.current.rotation.y = t * 2.8;
        bonusGroupRef.current.rotation.x = Math.sin(t * 2) * 0.25;
      }
    }

    if (powerUpGroupRef.current) {
      powerUpGroupRef.current.visible = Boolean(eng.powerUp);
      if (eng.powerUp) {
        const [px, , pz] = gridToWorld(eng.powerUp.x, eng.powerUp.y, eng.cols, eng.rows);
        powerUpGroupRef.current.position.set(px, 0.64 + Math.sin(t * 3.8) * 0.1, pz);
        powerUpGroupRef.current.rotation.y = -t * 2.2;
      }
    }

    // Warning beacon pulse
    if (warningRef.current) {
      warningRef.current.visible = Boolean(eng.warningPillar);
      if (eng.warningPillar) {
        const [wx, , wz] = gridToWorld(eng.warningPillar.x, eng.warningPillar.y, eng.cols, eng.rows);
        const s = 0.85 + Math.sin(t * 14) * 0.18;
        warningRef.current.position.set(wx, 0.04, wz);
        warningRef.current.scale.set(s, 1, s);
      }
    }

    // Burst particles update
    const pMesh = particlesInstancedRef.current;
    if (pMesh) {
      let activeCount = 0;
      for (const p of particlesPool) {
        if (!p.active) continue;
        p.life -= delta;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy -= 9.5 * delta;
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.z += p.vz * delta;
        if (p.y < 0.08) {
          p.y = 0.08;
          p.vy *= -0.45;
        }
        const scale = Math.max(0.01, (p.life / p.maxLife) * 0.16);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(t * 4, t * 3, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        pMesh.setMatrixAt(activeCount, dummy.matrix);
        pMesh.setColorAt(activeCount, p.color);
        activeCount++;
      }
      pMesh.count = activeCount;
      pMesh.instanceMatrix.needsUpdate = true;
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
    }

    // Ground expanding ripples
    ripplesPool.forEach((r, idx) => {
      const mesh = ripplesRefs.current[idx];
      if (!mesh) return;
      if (!r.active) {
        mesh.visible = false;
        return;
      }
      r.age += delta;
      if (r.age >= 0.65) {
        r.active = false;
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const prog = r.age / 0.65;
      mesh.position.set(r.x, 0.03, r.z);
      mesh.scale.setScalar(0.5 + prog * 2.2);
      mesh.material.color.set(r.color);
      mesh.material.opacity = (1 - prog) * 0.65;
    });

    // Camera modes: Look-Up 3D (default), Chase 3D, Isometric Top
    const desiredPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    if (cameraMode === 'chase') {
      desiredPos.set(headWX * 0.65, 5.4, Math.max(7.6, headWZ + 8.8));
      desiredTarget.set(headWX * 0.5, 1.25, headWZ - 3.0);
    } else if (cameraMode === 'top') {
      desiredPos.set(headWX * 0.14, 16.5, 12.2);
      desiredTarget.set(0, 0, 0.4);
    } else {
      // 'lookup' — dramatic low look-up 3D arena horizon view
      desiredPos.set(headWX * 0.34, 7.2, 14.3);
      desiredTarget.set(headWX * 0.22, 1.15, headWZ * 0.16 - 1.5);
    }

    const desiredFov = eng.boostHeld ? 53 : cameraMode === 'top' ? 42 : 48;
    if (Math.abs(camera.fov - desiredFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, Math.min(1, delta * 6));
      camera.updateProjectionMatrix();
    }

    camera.position.lerp(desiredPos, Math.min(1, delta * 4.2));
    camTargetRef.current.lerp(desiredTarget, Math.min(1, delta * 5.0));
    camera.lookAt(camTargetRef.current);

    // Sync lightweight UI badge snapshot at ~10Hz
    if (t - lastHudSyncRef.current > 0.1) {
      lastHudSyncRef.current = t;
      onHudSnapshot({
        length: eng.snake.length,
        speedRatio: +(eng.profile.baseMs / ctrl.getCurrentStepMs()).toFixed(1),
        shield: eng.shieldActive,
        multiplierSec: Math.max(0, Math.ceil((eng.multiplierUntil - eng.elapsedMs) / 1000)),
        slowSec: Math.max(0, Math.ceil((eng.slowUntil - eng.elapsedMs) / 1000)),
        boosting: eng.boostHeld,
      });
    }
  });

  const engine = engineCtrlRef.current?.engine;
  const powerUpColor =
    engine?.powerUp?.type === 'shield'
      ? '#0ea5e9'
      : engine?.powerUp?.type === 'multiplier'
        ? '#a855f7'
        : '#06b6d4';

  return (
    <>
      <color attach="background" args={['#ffffff']} />
      <fog attach="fog" args={['#ffffff', 30, 62]} />

      {/* Crisp white-studio lighting */}
      <ambientLight intensity={0.95} />
      <hemisphereLight args={['#ffffff', '#cbd5e1', 0.85]} />
      <directionalLight
        position={[11, 20, 12]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={50}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
      />
      <directionalLight position={[-10, 10, -8]} intensity={0.45} color="#dbeafe" />

      <WhiteStudioBackdrop
        shieldActive={Boolean(engine?.shieldActive)}
        boostActive={Boolean(engine?.boostHeld)}
      />

      <BoardDeck shieldActive={Boolean(engine?.shieldActive)} borderFlashRef={borderFlashRef} />

      {/* 3D Sculpted Snake Head */}
      <group ref={headGroupRef} position={[0, 0.44, 0]}>
        <RoundedBox args={[0.9, 0.72, 0.96]} radius={0.22} smoothness={4} castShadow receiveShadow>
          <meshStandardMaterial color="#059669" roughness={0.18} metalness={0.18} />
        </RoundedBox>
        {/* Glowing crest */}
        <mesh position={[0, 0.36, -0.05]} castShadow>
          <boxGeometry args={[0.24, 0.12, 0.56]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.45} roughness={0.2} />
        </mesh>
        {/* Eyes */}
        {[-0.24, 0.24].map((ex, i) => (
          <group key={i} position={[ex, 0.16, 0.36]}>
            <mesh>
              <sphereGeometry args={[0.14, 16, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.1} />
            </mesh>
            <mesh position={[0, 0, 0.09]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.1} />
            </mesh>
          </group>
        ))}
        {/* Forked neon tongue */}
        <mesh ref={tongueRef} position={[0, -0.08, 0.56]}>
          <boxGeometry args={[0.1, 0.04, 0.28]} />
          <meshStandardMaterial color="#f43f5e" emissive="#f43f5e" emissiveIntensity={0.5} />
        </mesh>
        {/* Protective 3D Shield Aura */}
        <mesh ref={shieldBubbleRef} visible={false}>
          <icosahedronGeometry args={[0.85, 1]} />
          <meshBasicMaterial color="#0ea5e9" wireframe transparent opacity={0.45} />
        </mesh>
      </group>

      {/* Instanced Smooth Snake Body */}
      <instancedMesh ref={bodyInstancedRef} args={[null, null, MAX_SNAKE_SEGMENTS]} castShadow receiveShadow>
        <sphereGeometry args={[0.52, 20, 20]} />
        <meshStandardMaterial roughness={0.2} metalness={0.15} />
      </instancedMesh>

      {/* Standard Energy Apple */}
      <group ref={appleGroupRef} position={[4.5, 0.5, -1.5]}>
        <mesh castShadow>
          <sphereGeometry args={[0.38, 24, 24]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.25} roughness={0.18} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[0, 0, 0.2]}>
          <cylinderGeometry args={[0.04, 0.05, 0.22, 8]} />
          <meshStandardMaterial color="#92400e" roughness={0.5} />
        </mesh>
        <mesh position={[0.12, 0.44, 0]} rotation={[0.4, 0, -0.5]} scale={[1.4, 0.4, 0.7]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color="#22c55e" roughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
          <torusGeometry args={[0.46, 0.03, 10, 32]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.45} />
        </mesh>
      </group>

      {/* Golden Bonus Star Gem */}
      <group ref={bonusGroupRef} visible={false}>
        <mesh castShadow>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} roughness={0.15} metalness={0.6} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.6, 0.04, 12, 36]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.5} />
        </mesh>
      </group>

      {/* Power-up Crystal */}
      <group ref={powerUpGroupRef} visible={false}>
        <mesh castShadow>
          <octahedronGeometry args={[0.36, 0]} />
          <meshStandardMaterial
            color={powerUpColor}
            emissive={powerUpColor}
            emissiveIntensity={0.55}
            roughness={0.15}
            metalness={0.4}
          />
        </mesh>
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.05, 0.25, 1.4, 16, 1, true]} />
          <meshBasicMaterial color={powerUpColor} transparent opacity={0.18} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Telegraphed Hazard Beacon */}
      <mesh ref={warningRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.25, 0.46, 24]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      {/* Dynamic 3D Hazard Pillars */}
      {(engine?.obstacles || []).map((ob) => (
        <ObstaclePillar
          key={`${launchToken}-${ob.x}-${ob.y}`}
          gx={ob.x}
          gz={ob.y}
          cols={engine.cols}
          rows={engine.rows}
        />
      ))}

      {/* 3D Particle Bursts */}
      <instancedMesh ref={particlesInstancedRef} args={[null, null, MAX_PARTICLES]} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.2} metalness={0.1} />
      </instancedMesh>

      {/* Expanding Ground Ripples */}
      {ripplesPool.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            ripplesRefs.current[idx] = el;
          }}
          visible={false}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.35, 0.48, 28]} />
          <meshBasicMaterial transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );
}

const Snake3DGame = forwardRef(function Snake3DGame(
  {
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
  },
  ref
) {
  const containerRef = useRef(null);
  const engineCtrlRef = useRef(null);
  const touchStartRef = useRef(null);

  const [cameraModeIdx, setCameraModeIdx] = useState(0);
  const [hudSnap, setHudSnap] = useState({
    length: 3,
    speedRatio: 1,
    shield: false,
    multiplierSec: 0,
    slowSec: 0,
    boosting: false,
  });

  // Reset engine cleanly whenever Snake launches / restarts
  useEffect(() => {
    if (!active || !launchToken) {
      engineCtrlRef.current = null;
      return;
    }
    const ctrl = createSnakeEngine(level);
    engineCtrlRef.current = ctrl;
    onScoreChange(0);
    onResetCombo();
    onLivesUpdate('🐍 Shield: Ready? Eat 🔮');
    setHudSnap({
      length: ctrl.engine.snake.length,
      speedRatio: 1,
      shield: false,
      multiplierSec: 0,
      slowSec: 0,
      boosting: false,
    });
  }, [active, launchToken, level, onScoreChange, onResetCombo, onLivesUpdate]);

  useEffect(() => {
    onLivesUpdate(hudSnap.shield ? '🛡️ SHIELD READY' : `🐍 LEN ${hudSnap.length}`);
  }, [hudSnap.shield, hudSnap.length, onLivesUpdate]);

  useImperativeHandle(
    ref,
    () => ({
      setDirection: (dir) => engineCtrlRef.current?.setDirection(dir),
      setBoost: (held) => engineCtrlRef.current?.setBoost(held),
    }),
    []
  );

  // Keyboard controls: Arrows, WASD, Space Boost, C Camera Toggle
  useEffect(() => {
    if (!active) return undefined;
    const keyMap = {
      ArrowUp: 'UP',
      w: 'UP',
      W: 'UP',
      ArrowDown: 'DOWN',
      s: 'DOWN',
      S: 'DOWN',
      ArrowLeft: 'LEFT',
      a: 'LEFT',
      A: 'LEFT',
      ArrowRight: 'RIGHT',
      d: 'RIGHT',
      D: 'RIGHT',
    };

    const onKeyDown = (e) => {
      if (!running || paused) return;
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setCameraModeIdx((i) => (i + 1) % CAMERA_MODES.length);
        SFX.click();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        engineCtrlRef.current?.setBoost(true);
        return;
      }
      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        engineCtrlRef.current?.setDirection(dir);
      }
    };

    const onKeyUp = (e) => {
      if (e.key === ' ') {
        engineCtrlRef.current?.setBoost(false);
      }
    };

    const onBlur = () => engineCtrlRef.current?.setBoost(false);

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [active, running, paused]);

  const handleEngineEvents = useCallback(
    (events, eng) => {
      events.forEach((ev) => {
        if (ev.type === 'eatApple') {
          onScoreChange(eng.score);
          const combo = onAddCombo();
          SFX.point();
          onFloatText(`+${ev.pts}${combo > 1 ? ` (${combo}x)` : ''}`);
        } else if (ev.type === 'eatBonus') {
          onScoreChange(eng.score);
          onAddCombo();
          onAddCombo();
          SFX.powerup();
          onFloatText(`🌟 +${ev.pts} BONUS!`, true);
        } else if (ev.type === 'powerup') {
          SFX.powerup();
          const label =
            ev.puType === 'shield'
              ? '🛡️ SHIELD!'
              : ev.puType === 'multiplier'
                ? '⚡ 2X SCORE!'
                : '❄️ CHILL TIME!';
          onFloatText(label, true);
        } else if (ev.type === 'shieldSave') {
          SFX.hit();
          onShake();
          onFloatText('🛡️ SHIELD SAVED!', true);
        } else if (ev.type === 'pillarRise') {
          SFX.click();
        } else if (ev.type === 'die') {
          onShake();
          onEndGame(eng.score, 'snake');
        }
      });
    },
    [onScoreChange, onAddCombo, onFloatText, onShake, onEndGame]
  );

  const cameraMode = CAMERA_MODES[cameraModeIdx];

  return (
    <div
      ref={containerRef}
      className="snake-3d-stage"
      onTouchStart={(e) => {
        if (!running || paused || !e.touches.length) return;
        touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchMove={(e) => {
        if (!running || paused || !touchStartRef.current || !e.touches.length) return;
        const dx = e.touches[0].clientX - touchStartRef.current.x;
        const dy = e.touches[0].clientY - touchStartRef.current.y;
        if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
        e.preventDefault();
        if (Math.abs(dx) > Math.abs(dy)) {
          engineCtrlRef.current?.setDirection(dx > 0 ? 'RIGHT' : 'LEFT');
        } else {
          engineCtrlRef.current?.setDirection(dy > 0 ? 'DOWN' : 'UP');
        }
        touchStartRef.current = null;
      }}
    >
      <Scene3DErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 7.2, 14.3], fov: 48, near: 0.1, far: 120 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <SnakeSceneContent
            engineCtrlRef={engineCtrlRef}
            launchToken={launchToken}
            cameraMode={cameraMode.id}
            paused={paused}
            running={running}
            onHudSnapshot={setHudSnap}
            onEngineEvents={handleEngineEvents}
          />
        </Canvas>
      </Scene3DErrorBoundary>

      {/* Clean Light-Mode Floating 3D Arena Controls */}
      <div className="snake-3d-hud-top">
        <div className="snake-white-pill">
          <span>🐍 LEN: <strong>{hudSnap.length}</strong></span>
          <span className="pill-divider">|</span>
          <span>⚡ SPD: <strong>{hudSnap.speedRatio}x</strong></span>
        </div>

        <button
          type="button"
          className="snake-white-pill snake-white-btn"
          onClick={() => {
            setCameraModeIdx((i) => (i + 1) % CAMERA_MODES.length);
            SFX.click();
          }}
          title="Switch 3D Camera Angle (C)"
        >
          <span>🎥</span> {cameraMode.label}
        </button>

        <button
          type="button"
          className={`snake-white-pill snake-white-btn${hudSnap.boosting ? ' active' : ''}`}
          onMouseDown={() => engineCtrlRef.current?.setBoost(true)}
          onMouseUp={() => engineCtrlRef.current?.setBoost(false)}
          onMouseLeave={() => engineCtrlRef.current?.setBoost(false)}
          onTouchStart={(e) => {
            e.preventDefault();
            engineCtrlRef.current?.setBoost(true);
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            engineCtrlRef.current?.setBoost(false);
          }}
          onTouchCancel={() => engineCtrlRef.current?.setBoost(false)}
        >
          <span>🚀</span> {hudSnap.boosting ? 'BOOSTING' : 'BOOST'}
        </button>
      </div>

      <div className="snake-3d-powerups">
        {hudSnap.shield && <div className="snake-power-chip shield">🛡️ SHIELD ARMED</div>}
        {hudSnap.multiplierSec > 0 && <div className="snake-power-chip mult">⚡ 2X SCORE ({hudSnap.multiplierSec}s)</div>}
        {hudSnap.slowSec > 0 && <div className="snake-power-chip slow">❄️ CHILL ({hudSnap.slowSec}s)</div>}
      </div>

      <div className="snake-3d-hint">
        WASD / Arrows: Move • Hold Space: Boost • C: Camera View
      </div>
    </div>
  );
});

export default Snake3DGame;
