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
  RACING_LAP_DISTANCE,
  RACING_ROAD_HALF_W,
  createRacingEngine,
} from '../../games/racingEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting, responsiveFov } from './Scene3DBase.jsx';

const MAX_RIVALS = 14;
const MAX_WRECKS = 6;
const MAX_PICKUPS = 8;
const MAX_RAMPS = 3;
const MAX_GATES = 10;
const MAX_STANDS = 6;
const MAX_PARTICLES = 128;

const PICKUP_COLORS = {
  nitro: '#06b6d4',
  shield: '#38bdf8',
  turbo: '#db2777',
  repair: '#10b981',
  coin: '#fbbf24',
};

function createCircuitAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // High-grip motorsport dark asphalt
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(15, 23, 42, 0.35)' : i % 2 === 0 ? 'rgba(148, 163, 184, 0.08)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Subtle dark rubber racing tire grooves in each of 4 lanes
  ctx.fillStyle = 'rgba(2, 6, 23, 0.25)';
  for (const lx of [78, 198, 314, 434]) {
    ctx.fillRect(lx - 18, 0, 10, 512);
    ctx.fillRect(lx + 8, 0, 10, 512);
  }

  // Red & White Formula Rumble Curbs on Both Edges
  for (let y = 0; y < 512; y += 64) {
    const red = (y / 64) % 2 === 0;
    ctx.fillStyle = red ? '#dc2626' : '#f8fafc';
    ctx.fillRect(0, y, 22, 64);
    ctx.fillRect(490, y, 22, 64);
  }

  // Solid outer boundary lines & crisp dashed 4-lane dividers
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(24, 0, 5, 512);
  ctx.fillRect(483, 0, 5, 512);

  for (let y = 20; y < 512; y += 112) {
    ctx.fillRect(136, y, 6, 60);
    ctx.fillRect(253, y, 6, 60);
    ctx.fillRect(370, y, 6, 60);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 15);
  tex.anisotropy = 4;
  return tex;
}

function createBoostRampTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 18, 256);
  ctx.fillRect(238, 0, 18, 256);

  for (let i = 0; i < 4; i++) {
    const cy = 44 + i * 56;
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(128, cy - 22);
    ctx.lineTo(192, cy + 16);
    ctx.lineTo(168, cy + 16);
    ctx.lineTo(128, cy - 8);
    ctx.lineTo(88, cy + 16);
    ctx.lineTo(64, cy + 16);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function RacingAsphaltTrack({ engineRef }) {
  const trackTex = useMemo(() => createCircuitAsphaltTexture(), []);
  useEffect(() => () => trackTex.dispose(), [trackTex]);

  useFrame(() => {
    const sim = engineRef.current;
    if (!sim) return;
    trackTex.offset.y = -(sim.engine.roadScroll * 0.14) % 1;
  });

  return (
    <group>
      {/* Crisp White Studio Surrounding Circuit Floor + Grass Aprons */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.07, -42]} receiveShadow>
        <planeGeometry args={[95, 145]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.85} />
      </mesh>
      {[-RACING_ROAD_HALF_W - 2.6, RACING_ROAD_HALF_W + 2.6].map((sx) => (
        <mesh key={sx} rotation={[-Math.PI / 2, 0, 0]} position={[sx, -0.03, -42]} receiveShadow>
          <planeGeometry args={[4.4, 138]} />
          <meshStandardMaterial color="#dcfce7" roughness={0.9} />
        </mesh>
      ))}

      {/* Dark Charcoal Motorsport Tarmac with Red/White Rumble Curbs */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -42]} receiveShadow>
        <planeGeometry args={[RACING_ROAD_HALF_W * 2, 134]} />
        <meshStandardMaterial map={trackTex} roughness={0.62} />
      </mesh>

      {/* Dual-Tier Steel Armco Crash Guardrails + Glow Rails */}
      {[-RACING_ROAD_HALF_W - 0.35, RACING_ROAD_HALF_W + 0.35].map((cx, i) => (
        <group key={cx} position={[cx, 0.32, -42]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.64, 134]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[i === 0 ? 0.21 : -0.21, 0.16, 0]}>
            <boxGeometry args={[0.07, 0.1, 134]} />
            <meshStandardMaterial
              color={i === 0 ? '#7c3aed' : '#06b6d4'}
              emissive={i === 0 ? '#7c3aed' : '#06b6d4'}
              emissiveIntensity={0.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function RacingWheelRig({ wheelRef }) {
  return (
    <group ref={wheelRef}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.26, 0.26, 0.23, 18]} />
        <meshStandardMaterial color="#090d16" roughness={0.72} />
      </mesh>
      {/* Metallic 5-Spoke Alloy Rim */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.16, 0.16, 0.235, 14]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.22} />
      </mesh>
      {[0, Math.PI * 0.4, Math.PI * 0.8].map((ang, idx) => (
        <mesh key={idx} rotation={[ang, 0, 0]}>
          <boxGeometry args={[0.242, 0.3, 0.036]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} />
        </mesh>
      ))}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.055, 0.055, 0.248, 10]} />
        <meshStandardMaterial color="#dc2626" roughness={0.3} />
      </mesh>
    </group>
  );
}

function RacingPickupMesh({ type }) {
  const color = PICKUP_COLORS[type] || '#06b6d4';
  if (type === 'nitro') {
    return (
      <group rotation={[0.25, 0, 0.2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.72, 12]} />
          <meshStandardMaterial color="#06b6d4" emissive="#0284c7" emissiveIntensity={0.38} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.09, 0.14, 0.16, 10]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.6} />
        </mesh>
      </group>
    );
  }
  if (type === 'turbo') {
    return (
      <group>
        <mesh castShadow>
          <torusGeometry args={[0.28, 0.11, 10, 18]} />
          <meshStandardMaterial color="#db2777" emissive="#be185d" emissiveIntensity={0.4} metalness={0.5} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.15, 0.15, 0.22, 12]} />
          <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
    );
  }
  if (type === 'repair') {
    return (
      <group>
        <mesh castShadow>
          <boxGeometry args={[0.56, 0.56, 0.56]} />
          <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.29]}>
          <boxGeometry args={[0.34, 0.12, 0.04]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0, 0.29]}>
          <boxGeometry args={[0.12, 0.34, 0.04]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    );
  }
  if (type === 'coin') {
    return (
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.36, 0.36, 0.1, 18]} />
        <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.35} metalness={0.8} roughness={0.2} />
      </mesh>
    );
  }
  return (
    <mesh castShadow>
      <octahedronGeometry args={[0.45, 1]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.42} wireframe />
    </mesh>
  );
}

function RacingWorldScene({
  engineRef,
  localKeysRef,
  pointerBoostRef,
  pov,
  running,
  paused,
  onSyncHud,
  onGameEvent,
}) {
  const { camera } = useThree();
  const rampTex = useMemo(() => createBoostRampTexture(), []);
  useEffect(() => () => rampTex.dispose(), [rampTex]);

  const carRef = useRef(null);
  const carTrimMatRef = useRef(null);
  const playerFireRef = useRef(null);
  const shieldMeshRef = useRef(null);
  const draftStreakRef = useRef(null);
  const flameLRef = useRef(null);
  const flameRRef = useRef(null);
  const brakeLMatRef = useRef(null);
  const brakeRMatRef = useRef(null);
  const knuckleLRef = useRef(null);
  const knuckleRRef = useRef(null);
  const wheelRefs = useRef([]);
  const cockpitRigRef = useRef(null);
  const wheelSteerRef = useRef(null);

  const gateRefs = useRef([]);
  const standRefs = useRef([]);
  const rivalRefs = useRef([]);
  const rivalMats = useRef([]);
  const rivalBrakeMats = useRef([]);
  const rivalBlinkLMats = useRef([]);
  const rivalBlinkRMats = useRef([]);
  const rivalWingRefs = useRef([]);
  const wreckRefs = useRef([]);
  const wreckMats = useRef([]);
  const wreckFireRefs = useRef([]);
  const pickupRefs = useRef([]);
  const [pickupKinds, setPickupKinds] = useState(Array(MAX_PICKUPS).fill('nitro'));
  const prevPickupSigRef = useRef('');
  const rampRefs = useRef([]);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const prevSnapRef = useRef('');
  const lastHudSyncRef = useRef(0);
  const lastDiscreteRef = useRef('');

  const emitBurst = useCallback((x, y, z, color, count = 12) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.06 + Math.random() * 0.22;
      pool.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 0.05 + Math.random() * 0.16,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.036 + Math.random() * 0.02,
        size: 0.12 + Math.random() * 0.12,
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
      const kL = localKeysRef.current || {};
      const events = sim.step(delta * 1000, {
        left: Boolean(kL.ArrowLeft || kL.a || kL.A),
        right: Boolean(kL.ArrowRight || kL.d || kL.D),
        up: Boolean(kL.ArrowUp || kL.w || kL.W),
        down: Boolean(kL.ArrowDown || kL.s || kL.S),
        drift: Boolean(kL[' '] || kL.Space),
        boost: Boolean(kL.Shift || kL.ShiftLeft || kL.ShiftRight || pointerBoostRef.current),
      });

      for (const ev of events) {
        if (ev.type === 'nitroIgnite') {
          SFX.nitroBoost();
          emitBurst(engine.car.x - 0.3, 0.25, engine.car.z + 1.6, '#38bdf8', 7);
          emitBurst(engine.car.x + 0.3, 0.25, engine.car.z + 1.6, '#ec4899', 7);
        } else if (ev.type === 'boostTick') {
          SFX.nitroBoost();
          emitBurst(engine.car.x - 0.28, 0.24, engine.car.z + 1.65, '#38bdf8', 2);
          emitBurst(engine.car.x + 0.28, 0.24, engine.car.z + 1.65, '#ec4899', 2);
        } else if (ev.type === 'gearShift') {
          emitBurst(engine.car.x - 0.28, 0.24, engine.car.z + 1.65, '#f59e0b', 4);
        } else if (ev.type === 'playerFireTick') {
          emitBurst(ev.x, ev.y + 0.56, ev.z - 0.72, '#f97316', 2);
          emitBurst(ev.x + (Math.random() - 0.5) * 0.35, ev.y + 0.68, ev.z - 0.45, '#334155', 2);
        } else if (ev.type === 'wreckFireTick') {
          emitBurst(ev.x, ev.y + 0.35, ev.z, '#f97316', 3);
          emitBurst(ev.x, ev.y + 0.52, ev.z, '#334155', 2);
        } else if (ev.type === 'driftTick') {
          SFX.tireScreech();
          emitBurst(engine.car.x - 0.5, 0.1, engine.car.z + 1.0, '#cbd5e1', 1);
          emitBurst(engine.car.x + 0.5, 0.1, engine.car.z + 1.0, '#cbd5e1', 1);
        } else if (ev.type === 'scrape') {
          SFX.carCrash();
          emitBurst(ev.x, 0.35, ev.z, '#f97316', 10);
        } else if (ev.type === 'nearMiss') SFX.overtakePing();
        else if (ev.type === 'rampJump') {
          SFX.jump();
          emitBurst(engine.car.x, 0.2, engine.car.z, '#f59e0b', 12);
        } else if (ev.type === 'pickup') {
          SFX.lootPickup(ev.pickupType === 'turbo' ? 'gun' : 'ammo');
          emitBurst(ev.x, 0.5, ev.z, PICKUP_COLORS[ev.pickupType] || '#8b5cf6', 14);
        } else if (ev.type === 'smash') {
          SFX.carCrash();
          emitBurst(ev.x, 0.65, ev.z, '#f97316', 18);
          emitBurst(ev.x, 0.75, ev.z, '#334155', 8);
        } else if (ev.type === 'crash') {
          SFX.carCrash();
          if (ev.accidentType === 'rearEnd') {
            emitBurst(ev.x, 0.65, ev.z - 0.6, '#f97316', 24);
            emitBurst(ev.x, 0.85, ev.z - 0.4, '#334155', 12);
          } else {
            emitBurst(ev.x, 0.55, ev.z, '#ef4444', 14);
          }
        } else if (ev.type === 'boss' || ev.type === 'lap') {
          SFX.levelUp();
        }
        onGameEvent(ev);
      }

      const spec = sim.getEngineSpec();
      const discreteKey = [
        engine.unlimitedMode,
        Math.round(engine.car.hp),
        engine.car.hull,
        engine.car.gear,
        engine.lap,
        engine.sector,
        engine.overtakes,
        engine.cleanStreak,
        engine.car.drifting,
        engine.car.boosting,
        engine.car.drafting,
        engine.car.onFire,
        spec.name,
        engine.dead,
      ].join('|');

      if (discreteKey !== lastDiscreteRef.current || t - lastHudSyncRef.current >= 0.048) {
        lastDiscreteRef.current = discreteKey;
        lastHudSyncRef.current = t;
        const snap = {
          unlimitedMode: engine.unlimitedMode,
          score: engine.score,
          speedKmh: Math.round(engine.car.speed * 265),
          gear: engine.car.gear,
          rpm: engine.car.rpm,
          distance: Math.floor(engine.distance),
          lap: engine.lap,
          sector: engine.sector,
          cleanStreak: engine.cleanStreak,
          bestLapSec: engine.bestLapSec,
          overtakes: engine.overtakes,
          nitro: Math.round(engine.car.nitro),
          hp: Math.round(engine.car.hp),
          maxHp: engine.car.maxHp,
          hull: engine.car.hull,
          shieldSec: Math.ceil(engine.car.shieldTimer / 60),
          engineName: spec.name,
          engineColor: spec.color,
          drifting: engine.car.drifting,
          boosting: engine.car.boosting,
          drafting: engine.car.drafting,
          onFire: engine.car.onFire,
          draftCharge: Math.round(engine.car.draftCharge),
          carX: Number(engine.car.x.toFixed(2)),
          radar: sim.getRadarSnapshot(),
        };
        const key = JSON.stringify(snap);
        if (key !== prevSnapRef.current) {
          prevSnapRef.current = key;
          onSyncHud(snap);
        }
      }

      const pkSig = Array.from({ length: MAX_PICKUPS }, (_, idx) => engine.pickups[idx]?.type || '').join('|');
      if (pkSig !== prevPickupSigRef.current) {
        prevPickupSigRef.current = pkSig;
        setPickupKinds(Array.from({ length: MAX_PICKUPS }, (_, idx) => engine.pickups[idx]?.type || 'nitro'));
      }
    }

    const c = engine.car;
    const spec = sim.getEngineSpec();
    const isCockpit = pov === 'cockpit';

    if (carRef.current) {
      const blink = c.invulnTimer > 0 && Math.floor(t * 20) % 2 === 0;
      carRef.current.visible = !isCockpit && !engine.dead && !blink;
      carRef.current.position.set(c.x, c.y + 0.34 + (c.suspensionOffset || 0), c.z);
      carRef.current.rotation.set(c.pitch, c.yaw, c.roll);
    }
    if (carTrimMatRef.current) carTrimMatRef.current.color.set(spec.color);

    if (playerFireRef.current) {
      playerFireRef.current.visible = Boolean(c.onFire) && !engine.dead;
      if (c.onFire) {
        const flicker = 0.85 + Math.sin(t * 29) * 0.3;
        playerFireRef.current.scale.set(0.95 + Math.cos(t * 23) * 0.14, flicker, 1);
      }
    }

    // Front Wheel Steering Pivot & Rolling Tire Rotation
    if (knuckleLRef.current) knuckleLRef.current.rotation.y = c.steerAngle;
    if (knuckleRRef.current) knuckleRRef.current.rotation.y = c.steerAngle;
    for (let wi = 0; wi < 4; wi++) {
      if (wheelRefs.current[wi]) {
        wheelRefs.current[wi].rotation.x = -c.wheelSpin;
      }
    }

    if (shieldMeshRef.current) {
      shieldMeshRef.current.visible = c.shieldTimer > 0;
      shieldMeshRef.current.rotation.y = t * 2.2;
    }
    if (draftStreakRef.current) {
      draftStreakRef.current.visible = c.drafting && !engine.dead;
      draftStreakRef.current.position.z = ((t * 14) % 1.4) - 0.7;
    }
    if (flameLRef.current && flameRRef.current) {
      const boostScale = c.boosting ? 1.85 + Math.sin(t * 42) * 0.45 : 0.4;
      flameLRef.current.visible = c.boosting;
      flameRRef.current.visible = c.boosting;
      flameLRef.current.scale.set(1.15, boostScale, 1.15);
      flameRRef.current.scale.set(1.15, boostScale, 1.15);
    }
    if (brakeLMatRef.current && brakeRMatRef.current) {
      const brkCol = c.braking ? '#ff1e42' : '#7f1d1d';
      brakeLMatRef.current.emissive.set(brkCol);
      brakeRMatRef.current.emissive.set(brkCol);
      brakeLMatRef.current.emissiveIntensity = c.braking ? 2.2 : 0.75;
      brakeRMatRef.current.emissiveIntensity = c.braking ? 2.2 : 0.75;
    }

    // Overhead Racing Telemetry Gantries & Roadside Stands
    for (let i = 0; i < MAX_GATES; i++) {
      const g = gateRefs.current[i];
      if (!g) continue;
      const gz = -((i * 12 - (engine.roadScroll * 1.4)) % 120);
      g.position.z = gz > 12 ? gz - 120 : gz;
    }
    for (let i = 0; i < MAX_STANDS; i++) {
      const st = standRefs.current[i];
      if (!st) continue;
      const side = i % 2 === 0 ? -9.5 : 9.5;
      const sz = -((Math.floor(i / 2) * 38 - (engine.roadScroll * 1.25)) % 114);
      st.position.set(side, 0, sz > 14 ? sz - 114 : sz);
    }

    // Rivals Pool (with live brake lamps, turn indicator blinkers & GT wing!)
    const flashOn = Math.floor(t * 9) % 2 === 0;
    for (let i = 0; i < MAX_RIVALS; i++) {
      const rg = rivalRefs.current[i];
      if (!rg) continue;
      const r = engine.rivals[i];
      if (!r) {
        rg.visible = false;
        continue;
      }
      rg.visible = true;
      rg.position.set(r.x, 0.36, r.z);
      rg.scale.set(r.width / 1.35, r.kind === 'blocker' ? 1.24 : 1.0, r.length / 2.9);
      const mergeTilt = (r.targetX !== undefined ? (r.x - r.targetX) * 0.08 : 0);
      rg.rotation.y = mergeTilt;

      if (rivalMats.current[i]) rivalMats.current[i].color.set(r.color);
      if (rivalWingRefs.current[i]) {
        rivalWingRefs.current[i].visible = r.kind === 'sprinter' || r.kind === 'boss';
      }
      for (const bi of [i * 2, i * 2 + 1]) {
        const bm = rivalBrakeMats.current[bi];
        if (bm) {
          bm.emissive.set(r.braking ? '#ff1e42' : '#7f1d1d');
          bm.emissiveIntensity = r.braking ? 2.4 : 0.7;
        }
      }
      if (rivalBlinkLMats.current[i]) {
        const blinkL = r.indicator === -1 && (r.indicatorTimer || 0) > 0 && flashOn;
        rivalBlinkLMats.current[i].emissive.set(blinkL ? '#fbbf24' : '#451a03');
        rivalBlinkLMats.current[i].emissiveIntensity = blinkL ? 2.6 : 0.2;
      }
      if (rivalBlinkRMats.current[i]) {
        const blinkR = r.indicator === 1 && (r.indicatorTimer || 0) > 0 && flashOn;
        rivalBlinkRMats.current[i].emissive.set(blinkR ? '#fbbf24' : '#451a03');
        rivalBlinkRMats.current[i].emissiveIntensity = blinkR ? 2.6 : 0.2;
      }
    }

    // Burning Wrecked Traffic Cars Pool (spinning off ablaze after collision or kill)
    for (let i = 0; i < MAX_WRECKS; i++) {
      const wg = wreckRefs.current[i];
      if (!wg) continue;
      const w = (engine.wrecks || [])[i];
      if (!w) {
        wg.visible = false;
        continue;
      }
      wg.visible = true;
      wg.position.set(w.x, w.y + 0.36, w.z);
      wg.rotation.set(w.pitch, w.yaw, w.roll);
      wg.scale.set(w.width / 1.35, w.kind === 'blocker' ? 1.24 : 1.0, w.length / 2.9);
      if (wreckMats.current[i]) {
        wreckMats.current[i].color.set(w.color || '#334155').multiplyScalar(0.55);
      }
      if (wreckFireRefs.current[i]) {
        const wf = 0.8 + Math.sin(t * 32 + i) * 0.35;
        wreckFireRefs.current[i].scale.set(1, wf, 1);
      }
    }

    // Pickups Pool
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pm = pickupRefs.current[i];
      if (!pm) continue;
      const pk = engine.pickups[i];
      if (!pk) {
        pm.visible = false;
        continue;
      }
      pm.visible = true;
      pm.position.set(pk.x, 0.65 + Math.sin(t * 4.5 + i) * 0.14, pk.z);
      pm.rotation.set(0, pk.rot, 0);
    }

    // Ramps Pool
    for (let i = 0; i < MAX_RAMPS; i++) {
      const rm = rampRefs.current[i];
      if (!rm) continue;
      const rp = engine.ramps[i];
      if (!rp) {
        rm.visible = false;
        continue;
      }
      rm.visible = true;
      rm.position.set(rp.x, 0.25, rp.z);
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

    // Camera POV + Dynamic Speed / Nitro / Accident Punch FOV Warp (responsive to screen aspect!)
    const baseTargetFov = c.boosting ? 74 : c.drafting ? 62 : 54 + Math.min(7, (c.speed - 0.42) * 9);
    const targetFov = responsiveFov(baseTargetFov, state.size);
    if (Math.abs(camera.fov - targetFov) > 0.2) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, delta * 9);
      camera.updateProjectionMatrix();
    }

    const camVibX = c.boosting ? Math.sin(t * 48) * 0.022 : c.onFire ? Math.sin(t * 38) * 0.03 : 0;
    const camVibY = c.boosting ? Math.cos(t * 54) * 0.014 : 0;

    if (isCockpit) {
      camTarget.set(c.x + camVibX * 0.5, c.y + 1.02 + (c.suspensionOffset || 0) + camVibY, c.z - 0.15);
      lookTarget.set(c.x - c.yaw * 10, c.y + 0.85, c.z - 22);
      camera.position.copy(camTarget);
      camera.lookAt(lookTarget);

      if (cockpitRigRef.current) {
        cockpitRigRef.current.visible = !engine.dead;
        cockpitRigRef.current.position.copy(camera.position);
        cockpitRigRef.current.quaternion.copy(camera.quaternion);
        if (wheelSteerRef.current) {
          wheelSteerRef.current.rotation.z = c.steerAngle * 2.1;
        }
      }
    } else {
      const chasePushZ = c.boosting ? 0.35 : 0;
      const chaseDropY = c.boosting ? -0.14 : 0;
      camTarget.set(c.x * 0.74 + camVibX, c.y + 3.1 + chaseDropY + camVibY, c.z + 5.75 + chasePushZ);
      lookTarget.set(c.x * 0.62, c.y + 0.62, -14);
      camera.position.lerp(camTarget, Math.min(1, delta * 11));
      camera.lookAt(lookTarget);
      if (cockpitRigRef.current) cockpitRigRef.current.visible = false;
    }
  });

  return (
    <>
      <WhiteStudioLighting fogNear={36} fogFar={108} shadowExtent={28} />
      <RacingAsphaltTrack engineRef={engineRef} />

      {/* Scrolling Highway Timing Gantry Arches */}
      {Array.from({ length: MAX_GATES }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            gateRefs.current[i] = el;
          }}
          position={[0, 0, -i * 12]}
        >
          {[-RACING_ROAD_HALF_W - 0.85, RACING_ROAD_HALF_W + 0.85].map((gx) => (
            <mesh key={gx} position={[gx, 2.35, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.2, 4.7, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.4} />
            </mesh>
          ))}
          {i % 3 === 0 && (
            <group position={[0, 4.55, 0]}>
              <mesh castShadow>
                <boxGeometry args={[RACING_ROAD_HALF_W * 2 + 2.0, 0.42, 0.36]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0, 0, 0.2]}>
                <planeGeometry args={[5.4, 0.24]} />
                <meshBasicMaterial color={i === 0 ? '#22c55e' : '#38bdf8'} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Trackside Spectator Grandstands */}
      {Array.from({ length: MAX_STANDS }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            standRefs.current[i] = el;
          }}
        >
          <mesh position={[0, 1.3, 0]} castShadow>
            <boxGeometry args={[3.4, 2.6, 12]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
          </mesh>
          <mesh position={[0, 2.9, 0]} castShadow>
            <boxGeometry args={[3.9, 0.26, 12.6]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#0284c7' : '#dc2626'} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Sculpted GT Supercar with Steering Front Wheels, Spinning Alloy Rims & Aero Trim */}
      <group ref={carRef} position={[0, 0.34, 2]}>
        {/* Lower Carbon Front Splitter & Ground-Effect Chassis Floor */}
        <mesh position={[0, -0.14, -0.05]} castShadow>
          <boxGeometry args={[1.46, 0.1, 3.02]} />
          <meshStandardMaterial color="#090d16" roughness={0.45} />
        </mesh>
        {/* Main Sculpted GT Body + Sloped Hood */}
        <mesh position={[0, 0.04, 0.05]} castShadow>
          <boxGeometry args={[1.38, 0.34, 2.75]} />
          <meshStandardMaterial color="#0f172a" roughness={0.22} metalness={0.55} />
        </mesh>
        <mesh position={[0, 0.01, -1.28]} rotation={[0.16, 0, 0]} castShadow>
          <boxGeometry args={[1.3, 0.22, 0.48]} />
          <meshStandardMaterial color="#0f172a" roughness={0.22} metalness={0.55} />
        </mesh>
        {/* Dynamic Glossy Glass Canopy & Fastback Engine Bay */}
        <mesh position={[0, 0.32, 0.08]} rotation={[-0.08, 0, 0]} castShadow>
          <boxGeometry args={[1.06, 0.3, 1.38]} />
          <meshStandardMaterial color="#1e293b" roughness={0.14} metalness={0.75} />
        </mesh>
        {/* Twin Side Wing Mirrors */}
        {[-0.7, 0.7].map((mx) => (
          <mesh key={mx} position={[mx, 0.22, -0.35]}>
            <boxGeometry args={[0.14, 0.07, 0.1]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        ))}
        {/* Tier-Reactive Racing Center Stripe & Dual-Pylon GT Carbon Wing */}
        <mesh position={[0, 0.23, -0.58]}>
          <boxGeometry args={[0.38, 0.05, 1.32]} />
          <meshStandardMaterial ref={carTrimMatRef} color="#7c3aed" emissive="#7c3aed" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[0, 0.44, 1.25]} castShadow>
          <boxGeometry args={[1.46, 0.07, 0.32]} />
          <meshStandardMaterial color="#090d16" metalness={0.4} roughness={0.35} />
        </mesh>
        {[-0.44, 0.44].map((sx) => (
          <mesh key={sx} position={[sx, 0.29, 1.24]}>
            <boxGeometry args={[0.06, 0.28, 0.18]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        ))}
        {/* LED Headlights (-Z) */}
        {[-0.46, 0.46].map((hx) => (
          <mesh key={hx} position={[hx, 0.05, -1.51]}>
            <boxGeometry args={[0.26, 0.08, 0.04]} />
            <meshBasicMaterial color="#e0f2fe" />
          </mesh>
        ))}
        {/* Tail Brake Lights (+Z) */}
        {[-0.46, 0.46].map((tx, idx) => (
          <mesh key={tx} position={[tx, 0.09, 1.43]}>
            <boxGeometry args={[0.3, 0.11, 0.04]} />
            <meshStandardMaterial
              ref={(el) => {
                if (idx === 0) brakeLMatRef.current = el;
                else brakeRMatRef.current = el;
              }}
              color="#dc2626"
              emissive="#7f1d1d"
              emissiveIntensity={0.8}
            />
          </mesh>
        ))}
        {/* Dual Nitro Exhaust Cones */}
        <mesh ref={flameLRef} position={[-0.3, -0.04, 1.62]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <coneGeometry args={[0.14, 0.68, 8]} />
          <meshBasicMaterial color="#06b6d4" />
        </mesh>
        <mesh ref={flameRRef} position={[0.3, -0.04, 1.62]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
          <coneGeometry args={[0.14, 0.68, 8]} />
          <meshBasicMaterial color="#7c3aed" />
        </mesh>

        {/* 4 Independent Spinning Alloy Wheels (Front Knuckles Steer Left/Right!) */}
        <group ref={knuckleLRef} position={[-0.72, -0.1, -0.88]}>
          <RacingWheelRig
            wheelRef={(el) => {
              wheelRefs.current[0] = el;
            }}
          />
        </group>
        <group ref={knuckleRRef} position={[0.72, -0.1, -0.88]}>
          <RacingWheelRig
            wheelRef={(el) => {
              wheelRefs.current[1] = el;
            }}
          />
        </group>
        <group position={[-0.73, -0.1, 0.88]}>
          <RacingWheelRig
            wheelRef={(el) => {
              wheelRefs.current[2] = el;
            }}
          />
        </group>
        <group position={[0.73, -0.1, 0.88]}>
          <RacingWheelRig
            wheelRef={(el) => {
              wheelRefs.current[3] = el;
            }}
          />
        </group>

        {/* Slipstream Drafting Aero Wind Streaks */}
        <group ref={draftStreakRef} visible={false}>
          {[-0.68, 0.68].map((wx) => (
            <mesh key={wx} position={[wx, 0.3, -0.4]}>
              <boxGeometry args={[0.04, 0.04, 2.2]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} />
            </mesh>
          ))}
        </group>

        {/* Engine Hood Fire Flames (triggered by Rear-End Accidents) */}
        <group ref={playerFireRef} position={[0, 0.26, -0.78]} visible={false}>
          <mesh position={[0, 0.3, 0]}>
            <coneGeometry args={[0.38, 0.75, 7]} />
            <meshBasicMaterial color="#f97316" />
          </mesh>
          <mesh position={[-0.18, 0.24, 0.08]} rotation={[0.12, 0, 0.18]}>
            <coneGeometry args={[0.22, 0.56, 7]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
          <mesh position={[0.16, 0.26, -0.05]} rotation={[-0.1, 0, -0.15]}>
            <coneGeometry args={[0.2, 0.58, 7]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        </group>

        {/* Shield Bubble */}
        <mesh ref={shieldMeshRef} visible={false}>
          <icosahedronGeometry args={[1.68, 1]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.35} wireframe />
        </mesh>
      </group>

      {/* Authentic GT Driver Cockpit Steering Wheel & Shift-LED Pod */}
      <group ref={cockpitRigRef} visible={false}>
        <group position={[0, -0.34, -0.52]}>
          <group ref={wheelSteerRef}>
            <mesh>
              <torusGeometry args={[0.19, 0.028, 10, 24]} />
              <meshStandardMaterial color="#090d16" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.19, 0]}>
              <boxGeometry args={[0.04, 0.06, 0.062]} />
              <meshBasicMaterial color="#facc15" />
            </mesh>
            <mesh>
              <boxGeometry args={[0.32, 0.045, 0.03]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} />
            </mesh>
          </group>
          <mesh position={[0, -0.08, -0.32]}>
            <boxGeometry args={[0.96, 0.09, 0.48]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
      </group>

      {/* Traffic Rivals Pool (Headlights, Reactive Brake Lights & Blinking Amber Turn Signals!) */}
      {Array.from({ length: MAX_RIVALS }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            rivalRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh castShadow>
            <boxGeometry args={[1.35, 0.44, 2.9]} />
            <meshStandardMaterial
              ref={(el) => {
                rivalMats.current[i] = el;
              }}
              color="#334155"
              roughness={0.3}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 0.34, 0.06]} castShadow>
            <boxGeometry args={[1.05, 0.28, 1.35]} />
            <meshStandardMaterial color="#0f172a" roughness={0.18} metalness={0.65} />
          </mesh>
          {/* GT Wing (visible for Sport/Boss traffic) */}
          <mesh
            ref={(el) => {
              rivalWingRefs.current[i] = el;
            }}
            position={[0, 0.36, 1.24]}
            visible={false}
          >
            <boxGeometry args={[1.34, 0.07, 0.28]} />
            <meshStandardMaterial color="#090d16" />
          </mesh>
          {/* Rear Brake Lights & Blinking Amber Turn Signals (+Z facing player) */}
          {[-0.42, 0.42].map((lx, bIdx) => (
            <mesh key={lx} position={[lx, 0.08, 1.46]}>
              <boxGeometry args={[0.26, 0.1, 0.04]} />
              <meshStandardMaterial
                ref={(el) => {
                  rivalBrakeMats.current[i * 2 + bIdx] = el;
                }}
                color="#dc2626"
                emissive="#7f1d1d"
                emissiveIntensity={0.8}
              />
            </mesh>
          ))}
          <mesh position={[-0.6, 0.08, 1.46]}>
            <boxGeometry args={[0.12, 0.1, 0.05]} />
            <meshStandardMaterial
              ref={(el) => {
                rivalBlinkLMats.current[i] = el;
              }}
              color="#f59e0b"
              emissive="#451a03"
            />
          </mesh>
          <mesh position={[0.6, 0.08, 1.46]}>
            <boxGeometry args={[0.12, 0.1, 0.05]} />
            <meshStandardMaterial
              ref={(el) => {
                rivalBlinkRMats.current[i] = el;
              }}
              color="#f59e0b"
              emissive="#451a03"
            />
          </mesh>
          {/* Front White Headlights */}
          {[-0.44, 0.44].map((fx) => (
            <mesh key={fx} position={[fx, 0.04, -1.46]}>
              <boxGeometry args={[0.22, 0.08, 0.04]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          ))}
          {/* 4 Wheels */}
          {[
            [-0.68, -0.14, -0.88],
            [0.68, -0.14, -0.88],
            [-0.68, -0.14, 0.88],
            [0.68, -0.14, 0.88],
          ].map(([wx, wy, wz], wi) => (
            <mesh key={wi} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.25, 0.25, 0.2, 12]} />
              <meshStandardMaterial color="#090d16" roughness={0.75} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Burning Spinning Wrecked Rivals Pool */}
      {Array.from({ length: MAX_WRECKS }).map((_, i) => (
        <group
          key={`wreck-${i}`}
          ref={(el) => {
            wreckRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh castShadow>
            <boxGeometry args={[1.35, 0.44, 2.9]} />
            <meshStandardMaterial
              ref={(el) => {
                wreckMats.current[i] = el;
              }}
              color="#1e293b"
              roughness={0.65}
            />
          </mesh>
          <mesh position={[0, 0.34, 0.06]}>
            <boxGeometry args={[1.05, 0.28, 1.35]} />
            <meshStandardMaterial color="#090d16" roughness={0.7} />
          </mesh>
          <group
            ref={(el) => {
              wreckFireRefs.current[i] = el;
            }}
            position={[0, 0.4, 0]}
          >
            <mesh position={[0, 0.32, -0.25]}>
              <coneGeometry args={[0.42, 0.85, 7]} />
              <meshBasicMaterial color="#f97316" />
            </mesh>
            <mesh position={[0.18, 0.26, 0.2]} rotation={[0.15, 0, -0.15]}>
              <coneGeometry args={[0.28, 0.65, 7]} />
              <meshBasicMaterial color="#ef4444" />
            </mesh>
            <mesh position={[-0.14, 0.28, 0.05]} rotation={[-0.1, 0, 0.14]}>
              <coneGeometry args={[0.24, 0.62, 7]} />
              <meshBasicMaterial color="#fde047" />
            </mesh>
          </group>
        </group>
      ))}

      {/* Distinct Sculpted 3D Pickups Pool */}
      {Array.from({ length: MAX_PICKUPS }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            pickupRefs.current[i] = el;
          }}
          visible={false}
        >
          <RacingPickupMesh type={pickupKinds[i]} />
        </group>
      ))}

      {/* Striped Chevron Launch Ramps */}
      {Array.from({ length: MAX_RAMPS }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            rampRefs.current[i] = el;
          }}
          rotation={[-0.2, 0, 0]}
          visible={false}
          castShadow
        >
          <boxGeometry args={[2.3, 0.24, 4.4]} />
          <meshStandardMaterial map={rampTex} roughness={0.4} />
        </mesh>
      ))}

      {/* Particle Sparks & Drift Smoke */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function Racing3DGame({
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
  onShake,
  onEndGame,
}) {
  const engineRef = useRef(null);
  const localKeysRef = useRef({});
  const pointerBoostRef = useRef(false);
  const endedRef = useRef(false);
  const hitTimerRef = useRef(null);

  const [pov, setPov] = useState('chase');
  const [hitFlash, setHitFlash] = useState(false);
  const [gantryPhase, setGantryPhase] = useState(0); // 1..5 red, 6 go, 0 hidden
  const [padActive, setPadActive] = useState({ left: false, right: false, drift: false, boost: false });
  const [hud, setHud] = useState({
    unlimitedMode: false,
    score: 0,
    speedKmh: 110,
    gear: 2,
    rpm: 3800,
    distance: 0,
    lap: 1,
    sector: 1,
    cleanStreak: 0,
    bestLapSec: null,
    overtakes: 0,
    nitro: 70,
    hp: 100,
    maxHp: 100,
    hull: 5,
    shieldSec: 0,
    engineName: 'Stock EV',
    engineColor: '#0f172a',
    drifting: false,
    boosting: false,
    drafting: false,
    onFire: false,
    draftCharge: 0,
    carX: 0,
    radar: { rivals: [], pickups: [] },
  });

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    setHitFlash(false);
    const sim = createRacingEngine(level);
    engineRef.current = sim;
    onScoreChange?.(0);
    onLivesTextUpdate?.('🛡️ 100/100 HP');

    // Non-blocking F1 Starting Lights visual gantry
    setGantryPhase(2);
    const t1 = setTimeout(() => setGantryPhase(4), 380);
    const t2 = setTimeout(() => setGantryPhase(5), 760);
    const t3 = setTimeout(() => setGantryPhase(6), 1140);
    const t4 = setTimeout(() => setGantryPhase(0), 2100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      if (hitTimerRef.current) clearTimeout(hitTimerRef.current);
    };
  }, [active, launchToken, level, onScoreChange, onLivesTextUpdate]);

  useEffect(() => {
    if (!active) return;
    const onDown = (e) => {
      localKeysRef.current[e.key] = true;
      if (!running || paused) return;
      if (e.key === 'v' || e.key === 'V') {
        setPov((p) => (p === 'chase' ? 'cockpit' : 'chase'));
        SFX.select();
      } else if (e.key === 'u' || e.key === 'U') {
        engineRef.current?.toggleUnlimitedMode?.();
        SFX.click();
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
      pointerBoostRef.current = false;
    };
  }, [active, running, paused]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      onLivesTextUpdate?.(
        snap.unlimitedMode ? `♾️ Lap ${snap.lap} (${snap.distance}m)` : `🛡️ ${snap.hp}/${snap.maxHp} HP`
      );
    },
    [onScoreChange, onLivesTextUpdate]
  );

  const triggerHitFlash = useCallback(() => {
    setHitFlash(true);
    if (hitTimerRef.current) clearTimeout(hitTimerRef.current);
    hitTimerRef.current = setTimeout(() => setHitFlash(false), 260);
  }, []);

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'nearMiss' || ev.type === 'rampJump' || ev.type === 'smash') {
        onAddCombo?.();
        onFloatText?.(ev.text, ev.type === 'smash');
      } else if (ev.type === 'pickup' || ev.type === 'boss' || ev.type === 'info' || ev.type === 'lap') {
        onFloatText?.(ev.text, ev.type === 'boss' || ev.type === 'lap');
      } else if (ev.type === 'crash') {
        triggerHitFlash();
        onResetCombo?.();
        onShake?.();
        onFloatText?.(ev.text, false);
      } else if (ev.type === 'scrape') {
        if (ev.dmg > 0) triggerHitFlash();
        onShake?.();
        if (ev.text) onFloatText?.(ev.text, false);
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'racing');
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame, triggerHitFlash]
  );

  const setControlHold = useCallback((ctrl, pressed) => {
    if (ctrl === 'left') localKeysRef.current.ArrowLeft = pressed;
    else if (ctrl === 'right') localKeysRef.current.ArrowRight = pressed;
    else if (ctrl === 'drift') localKeysRef.current.Space = pressed;
    else if (ctrl === 'boost') pointerBoostRef.current = pressed;
    setPadActive((prev) => (prev[ctrl] === pressed ? prev : { ...prev, [ctrl]: pressed }));
  }, []);

  if (!active || !engineRef.current) return null;

  const rpmRatio = Math.max(0, Math.min(1, (hud.rpm - 1400) / 7500));
  const tachSweep = 160;
  const tachCirc = 214;
  const arcOffset = Math.round(tachSweep * (1 - rpmRatio));
  const lapPct = Math.round(((hud.distance % RACING_LAP_DISTANCE) / RACING_LAP_DISTANCE) * 100);
  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((hud.hp / hud.maxHp) * 100))) : 100;
  const hpBarColor = hpPct <= 30 ? '#ef4444' : hpPct <= 60 ? '#f59e0b' : '#10b981';
  const aheadThreat = (hud.radar?.rivals || []).some(
    (r) => r.dz < 0 && r.dz > -26 && Math.abs(r.x - hud.carX) < 2.2
  );

  return (
    <div
      className="arena-3d-stage"
      onPointerDown={(e) => {
        if (!running || paused) return;
        if (e.target.closest('button')) return;
        pointerBoostRef.current = true;
      }}
      onPointerUp={() => {
        pointerBoostRef.current = false;
      }}
      onPointerLeave={() => {
        pointerBoostRef.current = false;
      }}
    >
      {/* Dynamic Boost Aura & Impact/Critical HP Vignettes */}
      <div
        className="race-speed-vignette"
        style={{ opacity: hud.boosting || hud.drafting ? 0.85 : 0 }}
      />
      <div
        className="race-damage-vignette"
        style={{
          opacity: hitFlash ? 0.92 : !hud.unlimitedMode && hud.hp <= 30 ? 0.42 : 0,
        }}
      />

      {/* F1 Starting Lights Gantry */}
      {gantryPhase > 0 && (
        <div className="race-start-gantry">
          <div className="race-gantry-lights">
            {[1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className={`race-gantry-bulb ${
                  gantryPhase === 6 ? 'go' : idx <= gantryPhase ? 'red' : ''
                }`}
              />
            ))}
          </div>
          <span className="race-gantry-label">
            {gantryPhase === 6 ? 'GREEN FLAG — RACE ON!' : 'LIGHTS UP — PREPARE LAUNCH'}
          </span>
        </div>
      )}

      {/* Top Left Race Control Tower & Armor HP */}
      <div className="race-hud-top-left">
        <div className="race-timing-tower">
          <div className="race-timing-row">
            <span className="race-lap-badge">LAP {hud.lap} · S{hud.sector}</span>
            <span>🛣️ {hud.distance}m</span>
            <span style={{ color: '#38bdf8' }}>🏎️ {hud.overtakes} Pass</span>
            {hud.cleanStreak >= 2 && (
              <span className="race-streak-pill">🔥 ×{hud.cleanStreak}</span>
            )}
            {hud.bestLapSec && (
              <span style={{ color: '#22c55e', fontSize: '0.7rem' }}>BEST {hud.bestLapSec}s</span>
            )}
          </div>
          <div className="race-lap-progress">
            <div className="race-lap-progress-fill" style={{ width: `${lapPct}%` }} />
          </div>
        </div>

        <div className={`race-hull-strip ${hitFlash ? 'hit' : ''}`}>
          <div className="race-hull-head">
            <span>{hud.unlimitedMode ? '♾️ FREE PRACTICE' : '🛡️ VEHICLE HP'}</span>
            {hud.shieldSec > 0 ? (
              <span style={{ color: '#0284c7' }}>🛡️ SHIELD {hud.shieldSec}s</span>
            ) : !hud.unlimitedMode ? (
              <span className="race-hp-val" style={{ color: hpBarColor }}>
                {hud.hp}/{hud.maxHp} HP
              </span>
            ) : (
              <span style={{ color: '#64748b', fontSize: '0.68rem' }}>NO DAMAGE</span>
            )}
          </div>
          {!hud.unlimitedMode && (
            <>
              <div className="race-hp-bar-track">
                <div
                  className="race-hp-bar-fill"
                  style={{ width: `${hpPct}%`, background: hpBarColor }}
                />
              </div>
              <div className="race-hull-segs">
                {[0, 1, 2, 3, 4].map((seg) => (
                  <div
                    key={seg}
                    className={`race-hull-seg${
                      seg < hud.hull ? (hud.hull <= 1 ? ' crit' : hud.hull <= 2 ? ' warn' : ' ok') : ''
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="race-controls-top">
          <button
            type="button"
            className="arena-white-pill arena-white-btn"
            style={{ background: pov === 'cockpit' ? '#4c1d95' : '#0f172a', color: '#ffffff', borderColor: '#334155' }}
            onClick={() => {
              setPov((p) => (p === 'chase' ? 'cockpit' : 'chase'));
              SFX.select();
            }}
          >
            {pov === 'cockpit' ? '👁️ Cockpit [V]' : '🎥 Chase [V]'}
          </button>

          <button
            type="button"
            className="arena-white-pill arena-white-btn"
            onClick={() => {
              engineRef.current?.toggleUnlimitedMode?.();
              SFX.click();
            }}
          >
            {hud.unlimitedMode ? '♾️ Practice [U]' : '🏁 Race HP [U]'}
          </button>
        </div>
      </div>

      {/* Top Center Telemetry Banner (Engine Fire / Nitro / Slipstream / Drift) */}
      {(hud.onFire || hud.boosting || hud.drafting || hud.drifting) && (
        <div
          className={`race-telemetry-banner ${
            hud.onFire ? 'fire' : hud.boosting ? 'boost' : hud.drafting ? 'draft' : 'drift'
          }`}
        >
          {hud.onFire
            ? '🔥 ENGINE ON FIRE! GRAB 🔧 WRENCH OR 🛡️ SHIELD!'
            : hud.boosting
              ? '⚡ NITRO OVERDRIVE ENGAGED'
              : hud.drafting
                ? `💨 SLIPSTREAM DRAFTING (${hud.draftCharge}%) — SWING OUT TO PASS!`
                : '🔥 POWER DRIFTING (+NITRO)'}
        </div>
      )}

      {/* Top Right Pit Finish & Live 4-Lane Traffic Radar */}
      <div className="race-hud-top-right">
        <button
          type="button"
          className="arena-white-pill arena-white-btn"
          style={{ pointerEvents: 'auto', color: '#dc2626', borderColor: 'rgba(220,38,38,0.45)' }}
          onClick={() => {
            if (!endedRef.current) {
              endedRef.current = true;
              onEndGame?.(hud.score, 'racing');
            }
          }}
        >
          🏁 Finish & Bank
        </button>

        <div className="race-radar-card">
          <div className="race-radar-head">
            <span>📡 RADAR</span>
            <span style={{ color: aheadThreat ? '#f87171' : '#34d399' }}>
              {aheadThreat ? '⚠️ CAR AHEAD' : 'CLEAR'}
            </span>
          </div>
          <div className="race-radar-map">
            <span className="race-radar-lane" style={{ left: '25%' }} />
            <span className="race-radar-lane" style={{ left: '50%' }} />
            <span className="race-radar-lane" style={{ left: '75%' }} />

            {(hud.radar?.pickups || []).map((pk) => {
              const lx = Math.max(8, Math.min(92, ((pk.x + 5.8) / 11.6) * 100));
              const ty = Math.max(8, Math.min(92, ((pk.dz + 70) / 78) * 100));
              const col = pk.type === 'repair' ? '#10b981' : pk.type === 'shield' ? '#38bdf8' : '#fbbf24';
              return (
                <span
                  key={`pk-${pk.id}`}
                  className="race-radar-pickup"
                  style={{ left: `${lx}%`, top: `${ty}%`, background: col, color: col }}
                />
              );
            })}

            {(hud.radar?.rivals || []).map((r) => {
              const lx = Math.max(8, Math.min(92, ((r.x + 5.8) / 11.6) * 100));
              const ty = Math.max(8, Math.min(92, ((r.dz + 70) / 78) * 100));
              const col =
                r.kind === 'boss'
                  ? '#fbbf24'
                  : r.kind === 'blocker'
                    ? '#ef4444'
                    : r.kind === 'sprinter'
                      ? '#a78bfa'
                      : '#f97316';
              return (
                <span
                  key={`rv-${r.id}`}
                  className="race-radar-rival"
                  style={{
                    left: `${lx}%`,
                    top: `${ty}%`,
                    background: col,
                    boxShadow: r.indicator ? '0 0 0 2px #f59e0b' : 'none',
                  }}
                />
              );
            })}

            <span
              className="race-radar-player"
              style={{ left: `${Math.max(9, Math.min(91, ((hud.carX + 5.8) / 11.6) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Left Tactile Steering / Drift / Nitro Pad & Key Legend */}
      <div
        className="race-bottom-left"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="race-touch-pad">
          <button
            type="button"
            className={`race-pad-btn ${padActive.left ? 'active' : ''}`}
            onPointerDown={() => setControlHold('left', true)}
            onPointerUp={() => setControlHold('left', false)}
            onPointerLeave={() => setControlHold('left', false)}
            onPointerCancel={() => setControlHold('left', false)}
          >
            ◀ STEER
          </button>
          <button
            type="button"
            className={`race-pad-btn ${padActive.drift ? 'active' : ''}`}
            onPointerDown={() => setControlHold('drift', true)}
            onPointerUp={() => setControlHold('drift', false)}
            onPointerLeave={() => setControlHold('drift', false)}
            onPointerCancel={() => setControlHold('drift', false)}
          >
            DRIFT
          </button>
          <button
            type="button"
            className={`race-pad-btn nitro ${padActive.boost ? 'active' : ''}`}
            onPointerDown={() => setControlHold('boost', true)}
            onPointerUp={() => setControlHold('boost', false)}
            onPointerLeave={() => setControlHold('boost', false)}
            onPointerCancel={() => setControlHold('boost', false)}
          >
            ⚡ NITRO
          </button>
          <button
            type="button"
            className={`race-pad-btn ${padActive.right ? 'active' : ''}`}
            onPointerDown={() => setControlHold('right', true)}
            onPointerUp={() => setControlHold('right', false)}
            onPointerLeave={() => setControlHold('right', false)}
            onPointerCancel={() => setControlHold('right', false)}
          >
            STEER ▶
          </button>
        </div>

        <div className="race-keys-hint">
          <span>W/S Speed</span>
          <span>•</span>
          <span>A/D Lane</span>
          <span>•</span>
          <span>Space Drift</span>
          <span>•</span>
          <span>Shift Nitro</span>
        </div>
      </div>

      {/* Bottom Right F1 / GT Radial Tachometer, Gear & Speed Cluster */}
      <div className="race-cluster">
        <div className="race-tach-wrap">
          <svg viewBox="0 0 82 82" width="82" height="82">
            <circle
              cx="41"
              cy="41"
              r="34"
              fill="none"
              stroke="#1e293b"
              strokeWidth="7"
              strokeDasharray={`${tachSweep} ${tachCirc}`}
              strokeDashoffset="0"
              transform="rotate(135 41 41)"
              strokeLinecap="round"
            />
            <circle
              cx="41"
              cy="41"
              r="34"
              fill="none"
              stroke={rpmRatio > 0.85 ? '#ec4899' : '#38bdf8'}
              strokeWidth="7"
              strokeDasharray={`${tachSweep} ${tachCirc}`}
              strokeDashoffset={arcOffset}
              transform="rotate(135 41 41)"
              strokeLinecap="round"
            />
          </svg>
          <div className="race-tach-center">
            <span className="race-gear-val">{hud.gear}</span>
            <span className="race-rpm-lbl">GEAR</span>
          </div>
        </div>

        <div className="race-cluster-stats">
          <div className="race-shift-leds">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const lit = rpmRatio >= (idx + 1) * 0.145;
              const cls = lit ? (idx >= 4 ? 'red' : idx >= 2 ? 'amber' : 'green') : '';
              return <span key={idx} className={`race-shift-led ${cls}`} />;
            })}
          </div>
          <div className="race-speed-readout">
            <span className="race-speed-num">{hud.speedKmh}</span>
            <span className="race-speed-unit">KM/H</span>
          </div>
          <div className="race-nitro-wrap">
            <div className="race-nitro-head">
              <span>⚡ NITRO ERS</span>
              <span>{hud.nitro}%</span>
            </div>
            <div className="race-nitro-track">
              <div
                className="race-nitro-fill"
                style={{
                  width: `${hud.nitro}%`,
                  background: hud.boosting
                    ? 'linear-gradient(90deg, #ec4899, #f59e0b)'
                    : 'linear-gradient(90deg, #06b6d4, #38bdf8)',
                }}
              />
            </div>
          </div>
          <div className="race-tier-tag">🔧 {hud.engineName}</div>
        </div>
      </div>

      <Scene3DErrorBoundary icon="🏎️" title="3D Turbo Circuit Racing">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 3.1, 7.75], fov: 54, near: 0.2, far: 145 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <RacingWorldScene
            engineRef={engineRef}
            localKeysRef={localKeysRef}
            pointerBoostRef={pointerBoostRef}
            pov={pov}
            running={running}
            paused={paused}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>
    </div>
  );
}
