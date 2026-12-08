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
  CRICKET_BATTER_Z,
  CRICKET_BOUNDARY_R,
  CRICKET_BOWLER_Z,
  CRICKET_CREASE_Z,
  CRICKET_STUMPS_Z,
  DELIVERY_TYPES,
  FIELDER_SPOTS,
  SHOT_STYLES,
  createCricketEngine,
} from '../../games/cricketEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting } from './Scene3DBase.jsx';

const MAX_PARTICLES = 72;
const BOUNDARY_CUSHION_COUNT = 48;
const CROWD_SPECTATOR_COUNT = 220;

function createOutfieldTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Deep concentric stadium turf circles
  const bands = 12;
  for (let i = bands; i >= 1; i--) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
    ctx.beginPath();
    ctx.arc(cx, cy, (i / bands) * 256, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle criss-cross stadium mowing stripes for lush photoreal turf look
  ctx.save();
  ctx.globalAlpha = 0.085;
  for (let i = 0; i < 512; i += 24) {
    ctx.fillStyle = (i / 24) % 2 === 0 ? '#dcfce7' : '#052e16';
    ctx.fillRect(0, i, 512, 12);
    ctx.fillRect(i, 0, 12, 512);
  }
  // Subtle grass grain noise
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#bbf7d0' : '#064e3b';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createPerimeterLedTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 1024, 64);

  const panels = [
    { bg: '#090d16', accent: '#38bdf8', text: 'HARSHAL WORLD • CRICKET' },
    { bg: '#1e1b4b', accent: '#fbbf24', text: 'HW PREMIER CRICKET LIVE' },
    { bg: '#450a0a', accent: '#f8fafc', text: 'MAXIMUM 6 • CRACKING 4' },
    { bg: '#0f172a', accent: '#22c55e', text: 'CHAMPIONSHIP TEST ARENA' },
  ];
  for (let i = 0; i < 8; i++) {
    const p = panels[i % panels.length];
    const x = i * 128;
    ctx.fillStyle = p.bg;
    ctx.fillRect(x, 0, 128, 64);
    ctx.fillStyle = p.accent;
    ctx.fillRect(x, 0, 128, 5);
    ctx.fillRect(x, 59, 128, 5);
    ctx.font = 'bold 14px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, x + 64, 33);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function createPitchTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#dfd0b4';
  ctx.fillRect(0, 0, 256, 1024);

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 95, 65, 0.12)' : 'rgba(255, 250, 240, 0.14)';
    ctx.fillRect(Math.random() * 256, Math.random() * 1024, 3, 4);
  }

  ctx.fillStyle = 'rgba(110, 82, 52, 0.25)';
  ctx.beginPath();
  ctx.ellipse(90, 185, 26, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(166, 839, 26, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  const zToY = (z) => ((z + 11.4) / 22.8) * 1024;
  const xToPx = (x) => ((x + 1.6) / 3.2) * 256;

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;

  for (const sign of [-1, 1]) {
    const bowlY = zToY(sign * CRICKET_STUMPS_Z);
    const popY = zToY(sign * CRICKET_CREASE_Z);
    const backY = zToY(sign * (CRICKET_STUMPS_Z + 1.15));

    ctx.beginPath();
    ctx.moveTo(xToPx(-1.32), bowlY);
    ctx.lineTo(xToPx(1.32), bowlY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(xToPx(-1.58), popY);
    ctx.lineTo(xToPx(1.58), popY);
    ctx.stroke();

    for (const rx of [-1.32, 1.32]) {
      ctx.beginPath();
      ctx.moveTo(xToPx(rx), popY);
      ctx.lineTo(xToPx(rx), backY);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 2.5;
    for (const wx of [-0.96, 0.96]) {
      ctx.beginPath();
      ctx.moveTo(xToPx(wx), popY);
      ctx.lineTo(xToPx(wx), bowlY);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createScoreboardCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  return { canvas: c, ctx, tex };
}

function drawScoreboardCanvas(board, hud) {
  const { ctx, tex, canvas } = board;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARSHAL INTERNATIONAL CRICKET STADIUM', 256, 36);

  const wkts = hud.mode === 'bat' ? hud.wicketsLost : hud.wicketsTaken;
  const scoreMain =
    hud.mode === 'bat'
      ? `HW XI  ${hud.runs}-${wkts}  (${hud.oversText} OV)`
      : `BOWLING  ${hud.wicketsTaken} WKTS  (${hud.oversText} OV)`;

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "Space Grotesk", sans-serif';
  ctx.fillText(scoreMain, 256, 98);

  ctx.fillStyle = hud.freeHit ? '#f43f5e' : '#fbbf24';
  ctx.font = 'bold 26px "Space Grotesk", sans-serif';
  const statusLine = hud.freeHit ? '🔥 FREE HIT NEXT BALL!' : hud.lastShotText;
  ctx.fillText(statusLine.slice(0, 34), 256, 152);

  tex.needsUpdate = true;
}

const CRICKETER_SKINS = ['#e7b086', '#cf8d5e', '#f0c6a2', '#b9774d'];

function createCricketJerseyTexture(primaryHex, accentHex, numberStr = '18') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Breathable Pro Match Knit Mesh Base
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Athletic Underarm & Side Compression Panels (at u = 0.25 & u = 0.75)
  ctx.fillStyle = accentHex;
  ctx.fillRect(50, 0, 28, 256);
  ctx.fillRect(178, 0, 28, 256);

  // V-Neck Cricket Collar Trim at Front (u = 0.5 -> x = 128) & Back (u = 0/1)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(106, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(128, 52);
  ctx.closePath();
  ctx.fill();

  // Sponsor Chest Stripe & Squad Emblem on Front (x = 128)
  ctx.fillStyle = accentHex;
  ctx.fillRect(92, 92, 72, 20);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HW XI', 128, 102);

  // Bold Back Squad Number (split across u = 0 / u = 1 seam cleanly by drawing at center-back offset!)
  // Remember u = 0 -> x = 0 and x = 256 is +Z! Drawing at x = 0 & x = 256 centers the number cleanly on the back!
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.font = 'bold 54px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeText(numberStr, 0, 118);
  ctx.fillText(numberStr, 0, 118);
  ctx.strokeText(numberStr, 256, 118);
  ctx.fillText(numberStr, 256, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createCricketTrousersTexture(baseColor = '#f8fafc', stripeColor = '#dc2626') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.fillStyle = stripeColor;
  ctx.fillRect(60, 0, 8, 256);
  ctx.fillRect(188, 0, 8, 256);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(102, 8, 52, 28);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function buildCricketerTorsoGeo() {
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.18, 0.01),
      new THREE.Vector2(0.185, 0.14),
      new THREE.Vector2(0.228, 0.35),
      new THREE.Vector2(0.22, 0.47),
      new THREE.Vector2(0.11, 0.52),
      new THREE.Vector2(0.01, 0.525),
    ],
    18
  );
}

function buildMuscleThighGeo() {
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.072, -0.39),
      new THREE.Vector2(0.078, -0.26),
      new THREE.Vector2(0.094, -0.14),
      new THREE.Vector2(0.092, -0.02),
    ],
    14
  );
}

function buildMuscleCalfGeo() {
  return new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.052, -0.38),
      new THREE.Vector2(0.056, -0.28),
      new THREE.Vector2(0.074, -0.16),
      new THREE.Vector2(0.072, -0.02),
    ],
    14
  );
}

function CricketCleatMesh({ upperColor = '#f8fafc', stripeColor = '#dc2626', soleColor = '#0f172a' }) {
  return (
    <group>
      <mesh position={[0, -0.012, -0.032]} castShadow>
        <boxGeometry args={[0.125, 0.03, 0.25]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.42} />
      </mesh>
      <mesh position={[0, -0.032, -0.032]}>
        <boxGeometry args={[0.128, 0.016, 0.254]} />
        <meshStandardMaterial color={soleColor} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.002, -0.125]} scale={[1.0, 0.68, 1.1]} castShadow>
        <sphereGeometry args={[0.06, 12, 10]} />
        <meshStandardMaterial color={upperColor} roughness={0.36} />
      </mesh>
      <mesh position={[0, 0.024, 0.004]} castShadow>
        <boxGeometry args={[0.118, 0.062, 0.175]} />
        <meshStandardMaterial color={upperColor} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.056, 0.044]} castShadow>
        <cylinderGeometry args={[0.055, 0.06, 0.05, 12]} />
        <meshStandardMaterial color={stripeColor} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.048, -0.045]} rotation={[-0.4, 0, 0]}>
        <boxGeometry args={[0.076, 0.055, 0.024]} />
        <meshStandardMaterial color={upperColor} roughness={0.4} />
      </mesh>
      {[-0.065, -0.09, -0.112].map((lz, idx) => (
        <mesh key={idx} position={[0, 0.04 - idx * 0.009, lz]}>
          <boxGeometry args={[0.08, 0.01, 0.014]} />
          <meshStandardMaterial color={stripeColor} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function HumanHandMesh({ skin, gloved = false, accentColor = '#dc2626' }) {
  if (gloved) {
    return (
      <group>
        <mesh position={[0, 0.028, 0]}>
          <cylinderGeometry args={[0.052, 0.048, 0.045, 10]} />
          <meshStandardMaterial color={accentColor} roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.015, 0]} scale={[0.82, 1.0, 1.1]} castShadow>
          <boxGeometry args={[0.095, 0.085, 0.09]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.42} />
        </mesh>
        {[-0.028, -0.008, 0.012, 0.032].map((fz, i) => (
          <mesh key={i} position={[0, -0.064, fz]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.012, 0.068, 4, 6]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#f8fafc' : '#e2e8f0'} roughness={0.45} />
          </mesh>
        ))}
        <mesh position={[0, -0.022, -0.052]} rotation={[0.55, 0, 0]}>
          <capsuleGeometry args={[0.018, 0.042, 4, 6]} />
          <meshStandardMaterial color={accentColor} roughness={0.45} />
        </mesh>
      </group>
    );
  }
  return (
    <group>
      <mesh scale={[0.75, 1.0, 1.05]} castShadow>
        <boxGeometry args={[0.052, 0.072, 0.068]} />
        <meshStandardMaterial color={skin} roughness={0.56} />
      </mesh>
      <mesh position={[0, -0.046, -0.005]} scale={[0.7, 0.9, 1.0]}>
        <boxGeometry args={[0.046, 0.04, 0.064]} />
        <meshStandardMaterial color={skin} roughness={0.58} />
      </mesh>
      <mesh position={[0, -0.012, -0.042]} rotation={[0.5, 0, 0]}>
        <capsuleGeometry args={[0.013, 0.032, 4, 6]} />
        <meshStandardMaterial color={skin} roughness={0.56} />
      </mesh>
    </group>
  );
}

function CricketPlayerHead({ role = 'fielder', skinIdx = 0 }) {
  const skin = CRICKETER_SKINS[skinIdx % CRICKETER_SKINS.length];
  const isBatter = role === 'batter';
  const isKeeper = role === 'keeper';
  const hatColor = isBatter ? '#b91c1c' : isKeeper ? '#0f172a' : '#eab308';
  const visorColor = isBatter ? '#991b1b' : isKeeper ? '#1e293b' : '#ca8a04';
  const hasBeard = skinIdx % 2 === 0;

  return (
    <group>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.062, 0.076, 0.11, 12]} />
        <meshStandardMaterial color={skin} roughness={0.56} />
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow>
        <sphereGeometry args={[0.165, 18, 16]} />
        <meshStandardMaterial color={skin} roughness={0.52} />
      </mesh>
      <mesh position={[0, 0.102, -0.024]} scale={[0.85, 0.72, 0.88]}>
        <sphereGeometry args={[0.136, 14, 12]} />
        <meshStandardMaterial color={skin} roughness={0.52} />
      </mesh>
      {hasBeard && (
        <mesh position={[0, 0.095, -0.036]} scale={[0.88, 0.65, 0.9]}>
          <sphereGeometry args={[0.134, 12, 10, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.45, Math.PI * 0.48]} />
          <meshStandardMaterial color="#27170e" roughness={0.85} />
        </mesh>
      )}
      {[-0.158, 0.158].map((ex) => (
        <mesh key={ex} position={[ex, 0.165, 0.012]} scale={[0.4, 0.85, 0.55]}>
          <sphereGeometry args={[0.046, 10, 10]} />
          <meshStandardMaterial color={skin} roughness={0.58} />
        </mesh>
      ))}
      <mesh position={[0, 0.162, -0.164]} rotation={[0.28, 0, 0]}>
        <capsuleGeometry args={[0.017, 0.03, 4, 8]} />
        <meshStandardMaterial color={skin} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.144, -0.172]} scale={[1.25, 0.75, 0.85]}>
        <sphereGeometry args={[0.016, 8, 8]} />
        <meshStandardMaterial color={skin} roughness={0.5} />
      </mesh>
      {[-0.056, 0.056].map((ex) => (
        <group key={ex}>
          <mesh position={[ex, 0.218, -0.145]} rotation={[0, 0, ex < 0 ? 0.1 : -0.1]}>
            <boxGeometry args={[0.048, 0.012, 0.018]} />
            <meshStandardMaterial color="#1c1917" />
          </mesh>
          <mesh position={[ex, 0.19, -0.149]} scale={[1.12, 0.85, 0.5]}>
            <sphereGeometry args={[0.022, 10, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.18} />
          </mesh>
          <mesh position={[ex, 0.19, -0.158]}>
            <sphereGeometry args={[0.0125, 10, 10]} />
            <meshStandardMaterial color="#1c1917" roughness={0.12} />
          </mesh>
          <mesh position={[ex + 0.004, 0.195, -0.167]}>
            <sphereGeometry args={[0.004, 6, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.106, -0.147]} rotation={[0.14, 0, Math.PI]}>
        <torusGeometry args={[0.025, 0.0055, 6, 10, Math.PI]} />
        <meshStandardMaterial color="#9f433a" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.185, 0.015]}>
        <sphereGeometry args={[0.169, 12, 10, 0, Math.PI, 0.35, Math.PI * 0.55]} />
        <meshStandardMaterial color="#1c1917" roughness={0.82} />
      </mesh>

      {isBatter || isKeeper ? (
        <group>
          <mesh position={[0, 0.225, 0.005]} castShadow>
            <sphereGeometry args={[0.182, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={hatColor} roughness={0.28} metalness={0.35} />
          </mesh>
          {[-0.175, 0.175].map((hx) => (
            <mesh key={hx} position={[hx, 0.145, 0.02]} scale={[0.35, 0.85, 0.72]}>
              <cylinderGeometry args={[0.075, 0.065, 0.12, 10]} />
              <meshStandardMaterial color={hatColor} roughness={0.32} />
            </mesh>
          ))}
          <mesh position={[0, 0.14, 0.16]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.24, 0.12, 0.05]} />
            <meshStandardMaterial color="#0f172a" roughness={0.6} />
          </mesh>
          {isBatter && (
            <mesh position={[0, 0.34, 0.01]}>
              <boxGeometry args={[0.045, 0.06, 0.25]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.3} />
            </mesh>
          )}
          <mesh position={[0, 0.12, -0.01]} rotation={[Math.PI * 0.42, 0, 0]}>
            <torusGeometry args={[0.142, 0.009, 6, 16, Math.PI]} />
            <meshStandardMaterial color="#0f172a" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.215, -0.16]} rotation={[0.12, 0, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.155, 0.02, 16, 1, false, Math.PI * 0.55, Math.PI * 0.9]} />
            <meshStandardMaterial color={hatColor} roughness={0.35} />
          </mesh>
          {[0.068, 0.108, 0.148].map((gy) => (
            <mesh key={gy} position={[0, gy, -0.02]} rotation={[-Math.PI / 2, 0, Math.PI * 0.14]}>
              <torusGeometry args={[0.188, 0.007, 6, 18, Math.PI * 0.72]} />
              <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.22} />
            </mesh>
          ))}
          {[-0.048, 0.048].map((vx) => (
            <mesh key={vx} position={[vx, 0.12, -0.198]} rotation={[0.16, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.14, 6]} />
              <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.22} />
            </mesh>
          ))}
        </group>
      ) : (
        <group>
          <mesh position={[0, 0.225, 0.008]} castShadow>
            <sphereGeometry args={[0.175, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
            <meshStandardMaterial color={hatColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.215, -0.155]} rotation={[0.1, 0, 0]} castShadow>
            <cylinderGeometry args={[0.135, 0.145, 0.018, 14, 1, false, Math.PI * 0.54, Math.PI * 0.92]} />
            <meshStandardMaterial color={visorColor} roughness={0.45} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function EnglishWillowBat({ scale = 1 }) {
  return (
    <group scale={scale}>
      {/* Rubber-Gripped Cane Handle */}
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.026, 0.028, 0.28, 10]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.09, 10]} />
        <meshStandardMaterial color="#dc2626" roughness={0.5} />
      </mesh>
      {/* Tapered Willow Blade + Sweet-Spot Back Spine + Sticker */}
      <mesh position={[0, -0.27, 0]} castShadow>
        <boxGeometry args={[0.165, 0.58, 0.048]} />
        <meshStandardMaterial color="#edd3a1" roughness={0.42} />
      </mesh>
      <mesh position={[0, -0.26, 0.024]}>
        <boxGeometry args={[0.065, 0.5, 0.03]} />
        <meshStandardMaterial color="#e0be82" roughness={0.45} />
      </mesh>
      <mesh position={[0, -0.18, -0.026]}>
        <boxGeometry args={[0.12, 0.18, 0.008]} />
        <meshStandardMaterial color="#dc2626" roughness={0.35} />
      </mesh>
    </group>
  );
}

function BattingPadShin({ sideSign = -1 }) {
  return (
    <group>
      {/* Three-Ribbed White Contoured Batting Leg Pad */}
      <mesh position={[0, -0.18, -0.04]} castShadow>
        <capsuleGeometry args={[0.088, 0.26, 4, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {/* Protective Top Knee Roll */}
      <mesh position={[0, 0.01, -0.075]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.048, 0.11, 4, 8]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
      </mesh>
      {/* Crimson Strap Buckles */}
      {[-0.08, -0.24].map((sy) => (
        <mesh key={sy} position={[0, sy, 0.01]}>
          <cylinderGeometry args={[0.092, 0.086, 0.034, 10]} />
          <meshStandardMaterial color="#dc2626" roughness={0.45} />
        </mesh>
      ))}
      {/* Sculpted Athletic Spiked Cricket Shoe */}
      <group position={[0, -0.39, 0]}>
        <CricketCleatMesh upperColor="#f8fafc" stripeColor="#dc2626" />
      </group>
    </group>
  );
}

function CricketStadiumArchitecture({ hud, engineRef }) {
  const outfieldTex = useMemo(() => createOutfieldTexture(), []);
  const pitchTex = useMemo(() => createPitchTexture(), []);
  const perimeterLedTex = useMemo(() => createPerimeterLedTexture(), []);
  const cushionInstRef = useRef(null);
  const crowdInstRef = useRef(null);
  const crowdSeeds = useMemo(() => {
    const palette = ['#0284c7', '#dc2626', '#fbbf24', '#0f172a', '#7c3aed', '#10b981'];
    return Array.from({ length: CROWD_SPECTATOR_COUNT }, (_, i) => {
      const ang = (i / CROWD_SPECTATOR_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
      const tier = i % 3;
      const r = 39.2 + tier * 2.1 + (Math.random() - 0.5) * 0.6;
      const y = 2.0 + tier * 1.45;
      return {
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        y,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length],
      };
    });
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const inst = cushionInstRef.current;
    if (!inst) return;
    for (let i = 0; i < BOUNDARY_CUSHION_COUNT; i++) {
      const ang = (i / BOUNDARY_CUSHION_COUNT) * Math.PI * 2;
      const r = CRICKET_BOUNDARY_R;
      dummy.position.set(Math.cos(ang) * r, 0.2, Math.sin(ang) * r);
      dummy.rotation.set(0, -ang + Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      tmpColor.set(i % 2 === 0 ? '#0f172a' : i % 4 === 1 ? '#dc2626' : '#0284c7');
      inst.setColorAt(i, tmpColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [dummy, tmpColor]);

  useFrame((state) => {
    const inst = crowdInstRef.current;
    if (!inst) return;
    const t = state.clock.elapsedTime;
    const celebrating = engineRef.current?.engine?.phase === 'celebrate';
    for (let i = 0; i < CROWD_SPECTATOR_COUNT; i++) {
      const s = crowdSeeds[i];
      const bounce = celebrating
        ? Math.abs(Math.sin(t * 9 + s.phase)) * 0.42
        : Math.sin(t * 2.1 + s.phase) * 0.06;
      dummy.position.set(s.x, s.y + bounce, s.z);
      dummy.rotation.set(0, Math.atan2(-s.x, -s.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      tmpColor.set(s.color);
      inst.setColorAt(i, tmpColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  const scoreboard = useMemo(() => createScoreboardCanvas(), []);
  useEffect(() => {
    drawScoreboardCanvas(scoreboard, hud);
  }, [scoreboard, hud]);

  // Authentic ICC 30-yard oval fielding restriction ring (two semicircles around ends + parallel sidelines)
  const oval30Yd = useMemo(() => {
    const dashes = [];
    for (let i = 0; i < 16; i++) {
      const a = Math.PI + (i / 15) * Math.PI; // -Z semicircle centered at z = -8.84
      dashes.push({ x: Math.cos(a) * 16.5, z: -8.84 + Math.sin(a) * 16.5, rot: -a });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 15) * Math.PI; // +Z semicircle centered at z = +8.84
      dashes.push({ x: Math.cos(a) * 16.5, z: 8.84 + Math.sin(a) * 16.5, rot: -a });
    }
    return dashes;
  }, []);

  return (
    <group>
      {/* Warm Clay Perimeter Track Apron outside the Boundary Rope */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <circleGeometry args={[38.8, 64]} />
        <meshStandardMaterial color="#d6c8a5" roughness={0.88} />
      </mesh>

      {/* Lush Criss-Crossed Mowed Cricket Turf Outfield */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[35.0, 64]} />
        <meshStandardMaterial map={outfieldTex} roughness={0.82} />
      </mesh>

      {/* Solid Crisp White Boundary Rope Line */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[CRICKET_BOUNDARY_R - 0.12, CRICKET_BOUNDARY_R + 0.12, 72]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Authentic 30-Yard Oval Powerplay Fielding Circle */}
      {oval30Yd.map((d, i) => (
        <mesh key={i} position={[d.x, 0.012, d.z]} rotation={[-Math.PI / 2, 0, d.rot]}>
          <planeGeometry args={[0.16, 1.35]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      {[-16.5, 16.5].map((sx) => (
        <mesh key={sx} position={[sx, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.16, 17.68]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}

      {/* Central Multi-Pitch Square Table with 4 Neighboring Practice Turf Strips */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12.8, 22.8]} />
        <meshStandardMaterial color="#65a30d" roughness={0.85} />
      </mesh>
      {[-4.6, -2.5, 2.5, 4.6].map((px) => (
        <mesh key={px} position={[px, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.65, 22.0]} />
          <meshStandardMaterial color="#a3b18a" roughness={0.88} />
        </mesh>
      ))}

      {/* Active 22-Yard Championship Clay Pitch */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.2, 22.8]} />
        <meshStandardMaterial map={pitchTex} roughness={0.78} />
      </mesh>

      <instancedMesh ref={cushionInstRef} args={[null, null, BOUNDARY_CUSHION_COUNT]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 0.42, 0.55]} />
        <meshStandardMaterial roughness={0.4} />
      </instancedMesh>

      {/* Illuminated 360° Perimeter LED Advertising Ribbon */}
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[37.8, 37.8, 1.1, 64, 1, true]} />
        <meshBasicMaterial map={perimeterLedTex} side={THREE.DoubleSide} />
      </mesh>

      <mesh position={[0, 1.15, 0]} receiveShadow>
        <cylinderGeometry args={[39.4, 38.6, 2.2, 56, 1, true]} />
        <meshStandardMaterial color="#1e293b" side={THREE.DoubleSide} roughness={0.65} />
      </mesh>
      <mesh position={[0, 3.85, 0]} receiveShadow>
        <cylinderGeometry args={[46.8, 39.4, 3.4, 56, 1, true]} />
        <meshStandardMaterial color="#e2e8f0" side={THREE.DoubleSide} roughness={0.75} />
      </mesh>
      {/* Stadium Staircase Aisles up the Seating Bowl */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2 + 0.25;
        return (
          <mesh
            key={`aisle-${i}`}
            position={[Math.cos(a) * 42.8, 3.7, Math.sin(a) * 42.8]}
            rotation={[0, -a + Math.PI / 2, -0.4]}
          >
            <boxGeometry args={[0.9, 0.15, 7.2]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        );
      })}
      {/* Cantilevered Stadium Roof Overhang */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 5.8, 0]}>
        <ringGeometry args={[40.8, 47.6, 56]} />
        <meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} roughness={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 5.55, 0]}>
        <ringGeometry args={[41.2, 47.2, 56]} />
        <meshStandardMaterial color="#0f172a" side={THREE.DoubleSide} roughness={0.45} />
      </mesh>

      <instancedMesh ref={crowdInstRef} args={[null, null, CROWD_SPECTATOR_COUNT]}>
        <capsuleGeometry args={[0.24, 0.42, 4, 8]} />
        <meshStandardMaterial roughness={0.55} />
      </instancedMesh>

      <group position={[0, 2.2, -37.2]}>
        <mesh castShadow>
          <boxGeometry args={[12.8, 4.4, 0.35]} />
          <meshStandardMaterial color="#090d16" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0, -0.1]}>
          <boxGeometry args={[13.2, 4.7, 0.16]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      </group>

      <group position={[0, 6.8, -37.0]}>
        <mesh>
          <boxGeometry args={[14.2, 5.3, 0.5]} />
          <meshStandardMaterial color="#0f172a" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.28]}>
          <planeGeometry args={[13.6, 4.9]} />
          <meshBasicMaterial map={scoreboard.tex} />
        </mesh>
      </group>

      <mesh position={[0, 2.2, 37.2]}>
        <boxGeometry args={[12.5, 4.4, 0.35]} />
        <meshStandardMaterial color="#090d16" roughness={0.85} />
      </mesh>

      {[
        [-31, -31],
        [31, -31],
        [-31, 31],
        [31, 31],
      ].map(([lx, lz], i) => (
        <group key={i} position={[lx, 0, lz]} rotation={[0, Math.atan2(-lx, -lz), 0]}>
          <mesh position={[0, 9.5, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.72, 19, 10]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 19.2, 0]}>
            <boxGeometry args={[5.4, 2.6, 0.45]} />
            <meshStandardMaterial color="#0f172a" metalness={0.4} />
          </mesh>
          <mesh position={[0, 19.2, 0.26]}>
            <planeGeometry args={[4.8, 2.1]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef9c3" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CricketWorldScene({
  engineRef,
  localKeysRef,
  pointerSwingRef,
  pov,
  running,
  paused,
  hud,
  onSyncHud,
  onGameEvent,
}) {
  const { camera } = useThree();
  const torsoGeo = useMemo(() => buildCricketerTorsoGeo(), []);
  const thighGeo = useMemo(() => buildMuscleThighGeo(), []);
  const calfGeo = useMemo(() => buildMuscleCalfGeo(), []);
  const redJerseyTex = useMemo(() => createCricketJerseyTexture('#dc2626', '#fbbf24', '18'), []);
  const partnerJerseyTex = useMemo(() => createCricketJerseyTexture('#dc2626', '#fbbf24', '45'), []);
  const yellowJerseyTex = useMemo(() => createCricketJerseyTexture('#facc15', '#0f172a', '7'), []);
  const whiteTrouserTex = useMemo(() => createCricketTrousersTexture('#f8fafc', '#dc2626'), []);
  const navyTrouserTex = useMemo(() => createCricketTrousersTexture('#0f172a', '#facc15'), []);

  const batterRef = useRef(null);
  const batterTorsoRef = useRef(null);
  const batterHeadRef = useRef(null);
  const batterLegLRef = useRef(null);
  const batterShinLRef = useRef(null);
  const batterLegRRef = useRef(null);
  const batterShinRRef = useRef(null);
  const batterArmLRef = useRef(null);
  const batterForeArmLRef = useRef(null);
  const batPivotRef = useRef(null);
  const partnerRef = useRef(null);
  const partnerTorsoRef = useRef(null);
  const partnerLegLRef = useRef(null);
  const partnerShinLRef = useRef(null);
  const partnerLegRRef = useRef(null);
  const partnerShinRRef = useRef(null);
  const partnerArmRef = useRef(null);
  const fpsBatRef = useRef(null);
  const bowlerRef = useRef(null);
  const bowlerTorsoRef = useRef(null);
  const bowlerLegLRef = useRef(null);
  const bowlerShinLRef = useRef(null);
  const bowlerLegRRef = useRef(null);
  const bowlerShinRRef = useRef(null);
  const bowlerArmRef = useRef(null);
  const bowlerArmLRef = useRef(null);
  const keeperRef = useRef(null);
  const keeperTorsoRef = useRef(null);
  const keeperArmLRef = useRef(null);
  const keeperArmRRef = useRef(null);
  const umpireArmLRef = useRef(null);
  const umpireArmRRef = useRef(null);
  const fielderGroupRefs = useRef([]);
  const fielderLegLRefs = useRef([]);
  const fielderShinLRefs = useRef([]);
  const fielderLegRRefs = useRef([]);
  const fielderShinRRefs = useRef([]);
  const fielderArmLRefs = useRef([]);
  const fielderForeArmLRefs = useRef([]);
  const fielderArmRRefs = useRef([]);
  const fielderForeArmRRefs = useRef([]);
  const ballRef = useRef(null);
  const ballShadowRef = useRef(null);
  const ballMatRef = useRef(null);
  const bounceRingRef = useRef(null);
  const bounceRingMatRef = useRef(null);
  const targetMarkerRef = useRef(null);
  const stumpRefs = useRef([]);
  const farStumpRefs = useRef([]);
  const bailRefs = useRef([]);
  const farBailRefs = useRef([]);
  const trailInstRef = useRef(null);
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const prevSnapRef = useRef('');

  const emitBurst = useCallback((x, y, z, color, count = 14) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.05 + Math.random() * 0.22;
      pool.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 0.06 + Math.random() * 0.16,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.032 + Math.random() * 0.02,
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

    if (running && !paused && !engine.dead) {
      const kL = localKeysRef.current || {};
      const act = Boolean(pointerSwingRef.current || kL[' '] || kL.Space);
      if (pointerSwingRef.current) pointerSwingRef.current = false;

      const events = sim.step(delta * 1000, {
        left: Boolean(kL.ArrowLeft || kL.a || kL.A),
        right: Boolean(kL.ArrowRight || kL.d || kL.D),
        up: Boolean(kL.ArrowUp || kL.w || kL.W),
        down: Boolean(kL.ArrowDown || kL.s || kL.S),
        run: Boolean(kL.r || kL.R),
        cancelRun: Boolean(kL.t || kL.T),
        action: act,
      });

      for (const ev of events) {
        if (ev.type === 'ballRelease') SFX.ballWhoosh();
        else if (ev.type === 'pitchBounce') SFX.pitchBounce();
        else if (ev.type === 'swing') SFX.flap();
        else if (ev.type === 'batHit') {
          SFX.batHit(ev.power);
          emitBurst(ev.x, ev.y, ev.z, '#f59e0b', 16);
        } else if (ev.type === 'runs') {
          SFX.crowdCheer(ev.boundary);
        } else if (ev.type === 'runStart') {
          SFX.jump();
        } else if (ev.type === 'runCompleted') {
          SFX.runComplete(ev.total);
        } else if (ev.type === 'wide' || ev.type === 'noball') {
          SFX.umpireSignal(ev.type);
        } else if (ev.type === 'wicketLost' || ev.type === 'wicketTaken') {
          SFX.stumpCrash();
          SFX.crowdCheer(ev.type === 'wicketTaken');
          SFX.umpireSignal('out');
          emitBurst(ev.x, 0.5, ev.z, '#ef4444', 24);
        } else if (ev.type === 'powerup' || ev.type === 'overComplete') {
          SFX.powerup();
        }
        onGameEvent(ev);
      }

      const overs = Math.floor(engine.legalBalls / 6);
      const ballsRem = engine.legalBalls % 6;
      const runRate = engine.legalBalls > 0 ? ((engine.runs / engine.legalBalls) * 6).toFixed(1) : '0.0';

      const snap = {
        mode: engine.mode,
        unlimitedMode: engine.unlimitedMode,
        shotStyle: engine.shotStyle,
        advanceEnabled: engine.advanceEnabled,
        phase: engine.phase,
        score: engine.score,
        runs: engine.runs,
        legalBalls: engine.legalBalls,
        oversText: `${overs}.${ballsRem}`,
        runRate,
        wicketsLost: engine.wicketsLost,
        wicketsTaken: engine.wicketsTaken,
        ballsFaced: engine.ballsFaced,
        sixes: engine.sixes,
        fours: engine.fours,
        extras: { ...engine.extras },
        recentBalls: [...engine.recentBalls],
        freeHit: engine.freeHit,
        powerBatBalls: engine.powerBatBalls,
        selectedDelivery: engine.selectedDelivery,
        deliveryLabel: engine.ball.delivery.label,
        speedKmh: engine.ball.speedKmh || 122,
        lastShotText: engine.lastShotText,
        shotTimingText: engine.shotTimingText || 'READY',
        aimAngleRad: engine.batter.aimAngleRad || 0,
        aimLocked: Boolean(engine.batter.aimLocked),
        wagonHistory: engine.wagonHistory.slice(-10),
        canRun: engine.runners.canRun,
        isRunning: engine.runners.isRunning,
        reversing: engine.runners.reversing,
        runsThisBall: engine.runners.runsThisBall,
        runnerProgress: Math.round(engine.runners.progress * 100),
      };
      const key = JSON.stringify(snap);
      if (key !== prevSnapRef.current) {
        prevSnapRef.current = key;
        onSyncHud(snap);
      }
    }

    const bat = engine.batter;
    const runners = engine.runners;
    const isBatMode = engine.mode === 'bat';
    const isFieldPlay = engine.phase === 'hit_flight' || engine.phase === 'returning';
    const activeRunning = isFieldPlay && (runners.isRunning || runners.runsThisBall > 0 || runners.progress > 0);

    // 1. Detailed Articulated Striker Batter & Shot Style Animations
    if (batterRef.current) {
      const sx = activeRunning ? runners.strikerX : isBatMode ? bat.x : 0.14;
      const sz = activeRunning ? runners.strikerZ : isBatMode ? bat.z : -CRICKET_BATTER_Z;
      batterRef.current.visible = !(pov === 'eye' && isBatMode && !runners.isRunning);
      const bounceY = runners.isRunning ? Math.abs(Math.sin(runners.stridePhase)) * 0.14 : 0;
      batterRef.current.position.set(sx, bounceY, sz);
      batterRef.current.rotation.y = !isBatMode
        ? Math.PI
        : activeRunning && runners.isRunning
          ? runners.strikerAtFarEnd !== runners.reversing
            ? 0
            : Math.PI
          : 0;
    }

    const swingProg = isBatMode ? bat.swingTimer : engine.aiBatter.swingTimer;
    const swingSin = swingProg > 0 ? Math.sin(swingProg * Math.PI) : 0;
    const followCurve = swingProg > 0 ? Math.sin((1 - swingProg) * Math.PI * 0.88) : 0;

    if (batterTorsoRef.current) {
      if (runners.isRunning) {
        batterTorsoRef.current.rotation.set(0.24, Math.sin(runners.stridePhase) * 0.14, 0);
        if (batterHeadRef.current) batterHeadRef.current.rotation.set(-0.08, -Math.sin(runners.stridePhase) * 0.1, 0);
      } else if (bat.swingTimer > 0) {
        const pitchLean = bat.advanceOffset > 0.25 ? 0.34 : bat.swingStyle === 'push' ? 0.22 : 0.18;
        const twistYaw = bat.swingStyle === 'push' ? 0.42 - 0.18 * swingSin : 0.48 - bat.torsoTwist * followCurve * 0.85;
        batterTorsoRef.current.rotation.set(pitchLean * swingSin, twistYaw, 0);
        if (batterHeadRef.current) batterHeadRef.current.rotation.set(-pitchLean * 0.4, -twistYaw * 0.85, 0);
      } else {
        // Authentic Pro Side-On Batting Stance (shoulders angled ~0.48 rad, eyes locked squarely onto bowler!)
        const readyBob = engine.phase === 'runup' || engine.phase === 'flight' ? Math.sin(t * 7) * 0.032 : 0;
        batterTorsoRef.current.rotation.set(0.18 + readyBob, 0.48, 0);
        if (batterHeadRef.current) batterHeadRef.current.rotation.set(-0.08, -0.44, 0);
      }
    }

    if (batterLegLRef.current && batterLegRRef.current) {
      if (runners.isRunning) {
        const stride = Math.sin(runners.stridePhase) * 0.78;
        batterLegLRef.current.rotation.x = stride;
        batterLegRRef.current.rotation.x = -stride;
        if (batterShinLRef.current && batterShinRRef.current) {
          batterShinLRef.current.rotation.x = -Math.max(0, Math.cos(runners.stridePhase)) * 1.05;
          batterShinRRef.current.rotation.x = -Math.max(0, -Math.cos(runners.stridePhase)) * 1.05;
        }
      } else if (bat.advanceOffset > 0.25) {
        const advStride = Math.max(0.45, bat.advanceOffset * 0.42);
        batterLegLRef.current.rotation.x = advStride;
        batterLegRRef.current.rotation.x = -advStride * 0.65;
        if (batterShinLRef.current && batterShinRRef.current) {
          batterShinLRef.current.rotation.x = -0.35;
          batterShinRRef.current.rotation.x = -0.25;
        }
      } else if (bat.swingTimer > 0) {
        const lunge = bat.swingStyle === 'push' ? 0.34 : 0.56;
        batterLegLRef.current.rotation.x = lunge * swingSin;
        batterLegRRef.current.rotation.x = -lunge * 0.38 * swingSin;
        if (batterShinLRef.current && batterShinRRef.current) {
          batterShinLRef.current.rotation.x = -0.36 * swingSin;
          batterShinRRef.current.rotation.x = -0.14;
        }
      } else {
        batterLegLRef.current.rotation.x = 0.18;
        batterLegRRef.current.rotation.x = -0.14;
        if (batterShinLRef.current && batterShinRRef.current) {
          batterShinLRef.current.rotation.x = -0.22;
          batterShinRRef.current.rotation.x = -0.18;
        }
      }
    }

    if (batterArmLRef.current) {
      if (runners.isRunning) {
        batterArmLRef.current.rotation.set(-Math.sin(runners.stridePhase) * 0.65, 0, -0.14);
        if (batterForeArmLRef.current) batterForeArmLRef.current.rotation.set(0.85, 0, 0);
      } else if (bat.swingTimer > 0) {
        batterArmLRef.current.rotation.set(0.45 + 0.35 * swingSin, 0.35 * swingSin, 0.25);
        if (batterForeArmLRef.current) batterForeArmLRef.current.rotation.set(0.75, -0.3, 0);
      } else {
        batterArmLRef.current.rotation.set(0.42, 0.28, 0.22);
        if (batterForeArmLRef.current) batterForeArmLRef.current.rotation.set(0.85, -0.45, 0);
      }
    }

    if (batPivotRef.current) {
      if (runners.isRunning) {
        // Stretch willow bat forward horizontally when sliding into the crease
        const slideLift = runners.batSlide > 0 ? 1.15 : 0.35 + Math.sin(runners.stridePhase) * 0.35;
        batPivotRef.current.rotation.set(-slideLift, 0, 0);
      } else if (swingProg > 0) {
        const shotRad = bat.shotAngleRad || 0;
        const absShot = Math.abs(shotRad);
        const sgnShot = Math.sign(shotRad) || 1;
        if (bat.swingStyle === 'push') {
          batPivotRef.current.rotation.set(-0.38 - 0.52 * swingSin, shotRad * 0.35 * swingSin, 0.18 * sgnShot);
        } else if (absShot >= 2.1) {
          // 360 Behind-Wicket Paddle Scoop / Third Man Cut / Fine Leg Sweep
          batPivotRef.current.rotation.set(
            0.35 + 1.15 * followCurve,
            sgnShot * (1.75 + 0.55 * followCurve),
            -0.55 * followCurve
          );
        } else if (absShot >= 1.1) {
          // Horizontal Square Cut / Cross-Bat Pull Shot
          batPivotRef.current.rotation.set(
            -0.95 - (bat.loftShot ? 0.35 : 0) * followCurve,
            sgnShot * 1.65 * followCurve,
            1.1 * sgnShot * followCurve
          );
        } else {
          // Classical Vertical-Arc Cover / Straight / On-Drive
          const liftBoost = bat.swingStyle === 'loft' || bat.loftShot ? 0.52 : 0;
          batPivotRef.current.rotation.set(
            -0.55 - (1.45 + liftBoost) * followCurve,
            (1.15 + shotRad * 0.55) * followCurve,
            0.75 * followCurve + shotRad * 0.35
          );
        }
      } else {
        const backlift = engine.phase === 'runup' || engine.phase === 'flight' ? 0.48 + Math.sin(t * 6) * 0.05 : 0.2;
        batPivotRef.current.rotation.set(backlift, -0.28, -0.12);
      }
    }

    // 2. Human Non-Striker Partner Sprint & Crease Bat Slide
    if (partnerRef.current) {
      partnerRef.current.visible = isBatMode;
      const pBounce = runners.isRunning ? Math.abs(Math.sin(runners.stridePhase + 0.8)) * 0.12 : 0;
      partnerRef.current.position.set(runners.partnerX, pBounce, runners.partnerZ);
      partnerRef.current.rotation.y = runners.isRunning
        ? runners.strikerAtFarEnd !== runners.reversing
          ? 0
          : Math.PI
        : Math.PI;
      if (partnerTorsoRef.current) {
        partnerTorsoRef.current.rotation.set(
          runners.isRunning ? 0.22 : 0.06,
          runners.isRunning ? Math.sin(runners.stridePhase + 0.8) * 0.12 : 0,
          0
        );
      }
      if (partnerLegLRef.current && partnerLegRRef.current) {
        const pStride = runners.isRunning ? Math.sin(runners.stridePhase + 0.8) * 0.78 : 0.06;
        partnerLegLRef.current.rotation.x = pStride;
        partnerLegRRef.current.rotation.x = -pStride;
        if (partnerShinLRef.current && partnerShinRRef.current) {
          partnerShinLRef.current.rotation.x = runners.isRunning ? -Math.max(0, Math.cos(runners.stridePhase + 0.8)) * 1.0 : -0.08;
          partnerShinRRef.current.rotation.x = runners.isRunning ? -Math.max(0, -Math.cos(runners.stridePhase + 0.8)) * 1.0 : -0.08;
        }
      }
      if (partnerArmRef.current) {
        partnerArmRef.current.rotation.x = runners.isRunning ? -(runners.batSlide > 0 ? 1.15 : 0.4) : 0.2;
      }
    }

    // 3. Dedicated Human Wicketkeeper Crouched Athletically Behind Stumps
    if (keeperRef.current) {
      keeperRef.current.visible = true;
      const crouchBob = engine.phase === 'flight' ? Math.sin(t * 10) * 0.035 : 0;
      keeperRef.current.position.set(engine.keeper.x, crouchBob, engine.keeper.z);
      keeperRef.current.rotation.y = isBatMode ? 0 : Math.PI;
      if (keeperTorsoRef.current) {
        const riseUp = engine.phase === 'hit_flight' || engine.phase === 'returning' ? 0.14 : 0.52;
        keeperTorsoRef.current.rotation.x = riseUp;
      }
      if (keeperArmLRef.current && keeperArmRRef.current) {
        const readyReach = engine.phase === 'flight' ? 0.68 + Math.sin(t * 10) * 0.06 : 0.45;
        keeperArmLRef.current.rotation.set(readyReach, 0.25, -0.12);
        keeperArmRRef.current.rotation.set(readyReach, -0.25, 0.12);
      }
    }

    // 4. Human Fast/Spin Bowler Runup Stride, Delivery Whip & Follow-Through
    if (bowlerRef.current) {
      const rp = engine.bowler.runupProgress;
      const ft = engine.bowler.followThrough;
      const bPosZ = isBatMode
        ? CRICKET_BOWLER_Z - 4.4 + rp * 5.0 + ft * 1.1
        : CRICKET_CREASE_Z + 2.0 - rp * 2.0 - ft * 1.1;
      bowlerRef.current.visible = !(pov === 'eye' && !isBatMode);
      const strideHop = engine.phase === 'runup' ? Math.abs(Math.sin(rp * Math.PI * 6)) * 0.16 : 0;
      bowlerRef.current.position.set(isBatMode ? -0.45 : 0.38, strideHop, bPosZ);
      bowlerRef.current.rotation.y = isBatMode ? Math.PI : 0;

      if (bowlerTorsoRef.current) {
        bowlerTorsoRef.current.rotation.x = engine.phase === 'runup' ? 0.22 : ft > 0 ? 0.38 * ft : 0.05;
        bowlerTorsoRef.current.rotation.y = engine.phase === 'runup' ? Math.sin(rp * Math.PI * 2) * 0.28 : 0;
      }
      if (bowlerLegLRef.current && bowlerLegRRef.current) {
        const bStride = engine.phase === 'runup' ? Math.sin(rp * Math.PI * 6) * 0.78 : ft > 0 ? 0.48 * ft : 0.05;
        bowlerLegLRef.current.rotation.x = bStride;
        bowlerLegRRef.current.rotation.x = -bStride;
        if (bowlerShinLRef.current && bowlerShinRRef.current) {
          bowlerShinLRef.current.rotation.x = engine.phase === 'runup' ? -Math.max(0, Math.cos(rp * Math.PI * 6)) * 1.05 : -0.12;
          bowlerShinRRef.current.rotation.x = engine.phase === 'runup' ? -Math.max(0, -Math.cos(rp * Math.PI * 6)) * 1.05 : -0.12;
        }
      }
      if (bowlerArmRef.current) {
        bowlerArmRef.current.rotation.x = engine.phase === 'runup' ? -engine.bowler.armAngle : ft > 0 ? -0.9 * ft : 0.1;
      }
      if (bowlerArmLRef.current) {
        bowlerArmLRef.current.rotation.x = engine.phase === 'runup' ? Math.sin(rp * Math.PI * 6) * 0.65 : 0.1;
      }
    }

    // 5. 8 Athletic Human Fielders (Walking-in crouch -> Sprint -> Throw)
    for (let i = 0; i < engine.fielders.length; i++) {
      const fg = fielderGroupRefs.current[i];
      const f = engine.fielders[i];
      if (!fg || !f) continue;
      const bounceY = f.runPhase > 0 ? Math.abs(Math.sin(f.runPhase)) * 0.12 : engine.phase === 'runup' ? Math.abs(Math.sin(t * 5 + i)) * 0.03 : 0;
      fg.position.set(f.x, bounceY, f.z);
      fg.rotation.y = Math.atan2(-(engine.ball.x - f.x), -(engine.ball.z - f.z));
      const fStride = f.runPhase > 0 ? Math.sin(f.runPhase) * 0.72 : 0.06;
      if (fielderLegLRefs.current[i]) fielderLegLRefs.current[i].rotation.x = fStride;
      if (fielderLegRRefs.current[i]) fielderLegRRefs.current[i].rotation.x = -fStride;
      if (fielderShinLRefs.current[i]) {
        fielderShinLRefs.current[i].rotation.x = f.runPhase > 0 ? -Math.max(0, Math.cos(f.runPhase)) * 0.95 : -0.12;
      }
      if (fielderShinRRefs.current[i]) {
        fielderShinRRefs.current[i].rotation.x = f.runPhase > 0 ? -Math.max(0, -Math.cos(f.runPhase)) * 0.95 : -0.12;
      }
      if (fielderArmLRefs.current[i]) {
        fielderArmLRefs.current[i].rotation.x = f.runPhase > 0 ? fStride * 0.85 : 0.28;
      }
      if (fielderArmRRefs.current[i]) {
        fielderArmRRefs.current[i].rotation.x = f.throwTimer > 0 ? -Math.sin(f.throwTimer * Math.PI) * 2.2 : f.runPhase > 0 ? -fStride * 0.85 : 0.28;
      }
      if (fielderForeArmLRefs.current[i]) {
        fielderForeArmLRefs.current[i].rotation.x = f.runPhase > 0 ? 0.9 : 0.55;
      }
      if (fielderForeArmRRefs.current[i]) {
        fielderForeArmRRefs.current[i].rotation.x = f.throwTimer > 0 ? 0.4 : f.runPhase > 0 ? 0.9 : 0.55;
      }
    }

    // Animated ICC Umpire Signals
    if (umpireArmLRef.current && umpireArmRRef.current) {
      const sig = engine.umpireSignal;
      let targetLZ = 0.12;
      let targetRZ = -0.12;
      if (sig === 'wide') {
        targetLZ = Math.PI / 2;
        targetRZ = -Math.PI / 2;
      } else if (sig === 'noball') {
        targetLZ = 0.12;
        targetRZ = -Math.PI / 2;
      } else if (sig === 'six') {
        targetLZ = Math.PI - 0.12;
        targetRZ = -(Math.PI - 0.12);
      } else if (sig === 'out') {
        targetLZ = 0.12;
        targetRZ = -(Math.PI - 0.18);
      } else if (sig === 'four') {
        targetLZ = 0.12;
        targetRZ = -Math.PI * 0.45 + Math.sin(t * 14) * 0.38;
      }
      umpireArmLRef.current.rotation.z += (targetLZ - umpireArmLRef.current.rotation.z) * Math.min(1, delta * 14);
      umpireArmRRef.current.rotation.z += (targetRZ - umpireArmRRef.current.rotation.z) * Math.min(1, delta * 14);
    }

    // Spinning Stitched Leather Cricket Ball + Ground Drop Shadow & Trail
    const b = engine.ball;
    if (ballRef.current) {
      ballRef.current.position.set(b.x, b.y, b.z);
      const ballSpeed = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);
      ballRef.current.rotation.x += ballSpeed * 0.65;
      ballRef.current.rotation.y += (b.swingCurve || 0.04) * 14;
      if (ballMatRef.current) {
        ballMatRef.current.color.set(b.hitByBat ? '#dc2626' : b.delivery.color);
      }
    }
    if (ballShadowRef.current) {
      const shScale = Math.max(0.35, 1.05 - Math.max(0, b.y - 0.13) * 0.12);
      ballShadowRef.current.position.set(b.x, 0.025, b.z);
      ballShadowRef.current.scale.set(shScale, shScale, 1);
    }
    if (trailInstRef.current) {
      for (let i = 0; i < 14; i++) {
        const pt = b.trail[i];
        if (!pt) {
          dummy.position.set(0, -50, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          dummy.position.set(pt.x, pt.y, pt.z);
          dummy.scale.setScalar(0.11 * (1 - i / 14));
        }
        dummy.updateMatrix();
        trailInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      trailInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // Hawk-Eye Pitch Bounce Footprint Ring
    if (bounceRingRef.current && bounceRingMatRef.current) {
      const lb = engine.lastBounce;
      if (lb && lb.age > 0.02) {
        lb.age = Math.max(0, lb.age - delta * 0.25);
        bounceRingRef.current.visible = true;
        bounceRingRef.current.position.set(lb.x, 0.024, lb.z);
        bounceRingMatRef.current.color.set(lb.color || '#38bdf8');
        bounceRingMatRef.current.opacity = lb.age * 0.85;
      } else {
        bounceRingRef.current.visible = false;
      }
    }

    // Bowling Aim Reticle
    if (targetMarkerRef.current) {
      targetMarkerRef.current.visible = !isBatMode;
      targetMarkerRef.current.position.set(engine.bowlTarget.x, 0.04, engine.bowlTarget.z);
      targetMarkerRef.current.rotation.z = t * 2.2;
    }

    // Scattered Stumps + Bails
    for (let i = 0; i < 3; i++) {
      const m = stumpRefs.current[i];
      const fm = farStumpRefs.current[i];
      const sc = engine.stumpScatter[i];
      if (m && sc) {
        if (engine.stumpEnd === 1 && engine.stumpsBroken) {
          m.position.set(sc.x, sc.y, sc.z);
          m.rotation.set(sc.rx, 0, sc.rz);
        } else {
          m.position.set((i - 1) * 0.2, 0.39, CRICKET_STUMPS_Z);
          m.rotation.set(0, 0, 0);
        }
      }
      if (fm && sc) {
        if (engine.stumpEnd === -1 && engine.stumpsBroken) {
          fm.position.set(sc.x, sc.y, sc.z);
          fm.rotation.set(sc.rx, 0, sc.rz);
        } else {
          fm.position.set((i - 1) * 0.2, 0.39, -CRICKET_STUMPS_Z);
          fm.rotation.set(0, 0, 0);
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      const bm = bailRefs.current[i];
      const fbm = farBailRefs.current[i];
      const bl = engine.bailScatter[i];
      if (bm && bl) {
        if (engine.stumpEnd === 1 && engine.stumpsBroken) {
          bm.position.set(bl.x, bl.y, bl.z);
          bm.rotation.set(bl.rx, 0, bl.rz);
        } else {
          bm.position.set(i === 0 ? -0.1 : 0.1, 0.8, CRICKET_STUMPS_Z);
          bm.rotation.set(0, 0, Math.PI / 2);
        }
      }
      if (fbm && bl) {
        if (engine.stumpEnd === -1 && engine.stumpsBroken) {
          fbm.position.set(bl.x, bl.y, bl.z);
          fbm.rotation.set(bl.rx, 0, bl.rz);
        } else {
          fbm.position.set(i === 0 ? -0.1 : 0.1, 0.8, -CRICKET_STUMPS_Z);
          fbm.rotation.set(0, 0, Math.PI / 2);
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

    // Steady, Logical Broadcast Camera POV System (never snaps sky-high or flips 180 deg)
    if (isBatMode) {
      if (pov === 'eye' && !runners.isRunning) {
        camTarget.set(bat.x, 1.56, bat.z);
        lookTarget.set(
          Math.max(-6, Math.min(6, b.x * 0.35)),
          Math.max(0.45, Math.min(3.5, b.y * 0.55)),
          Math.min(-2.5, b.z * 0.6)
        );
      } else if (isFieldPlay) {
        camTarget.set(bat.x * 0.25 + 0.75, 5.2, 16.4);
        lookTarget.set(
          Math.max(-8, Math.min(8, b.x * 0.25)),
          0.95,
          Math.max(-14, Math.min(2, b.z * 0.32))
        );
      } else {
        camTarget.set(bat.x * 0.3 + 0.55, 3.7, 15.4);
        lookTarget.set(0, 1.0, -4.2);
      }
    } else {
      if (pov === 'eye') {
        camTarget.set(0.35, 1.85, 10.6);
        lookTarget.set(engine.bowlTarget.x, 0.4, -8.5);
      } else {
        camTarget.set(0.4, 4.5, 15.8);
        lookTarget.set(0, 0.9, -6.5);
      }
    }
    camera.position.lerp(camTarget, Math.min(1, delta * 9));
    camera.lookAt(lookTarget);

    // Expressive First-Person Eye-View Willow Bat Animation
    if (fpsBatRef.current) {
      fpsBatRef.current.visible = pov === 'eye' && isBatMode && !runners.isRunning;
      fpsBatRef.current.position.copy(camera.position);
      fpsBatRef.current.quaternion.copy(camera.quaternion);
      const blade = fpsBatRef.current.children[0];
      if (blade) {
        if (swingProg > 0) {
          if (bat.swingStyle === 'push') {
            blade.rotation.set(-0.25 - 0.5 * swingSin, 0.1, 0);
          } else {
            blade.rotation.set(-0.45 - 1.35 * followCurve, 0.95 * followCurve, 0.6 * followCurve);
          }
        } else {
          blade.rotation.set(0.25, -0.2, 0);
        }
      }
    }
  });

  return (
    <>
      <WhiteStudioLighting fogNear={72} fogFar={150} shadowExtent={38} />
      <CricketStadiumArchitecture hud={hud} engineRef={engineRef} />

      {/* 8 Articulated Yellow-Jersey Human Fielders */}
      {FIELDER_SPOTS.map(([fx, fz], idx) => {
        const skin = CRICKETER_SKINS[idx % CRICKETER_SKINS.length];
        return (
          <group
            key={idx}
            ref={(el) => {
              fielderGroupRefs.current[idx] = el;
            }}
            position={[fx, 0, fz]}
          >
            {/* Pelvis & Waist */}
            <mesh position={[0, 0.84, 0]} scale={[1.15, 0.8, 0.86]}>
              <sphereGeometry args={[0.18, 12, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.6} />
            </mesh>
            {/* Breathable Yellow Cricket Jersey Torso & Human Head */}
            <group position={[0, 0.86, 0]}>
              <mesh geometry={torsoGeo} scale={[1.12, 1.0, 0.82]} castShadow>
                <meshStandardMaterial map={yellowJerseyTex} roughness={0.5} />
              </mesh>
              <group position={[0, 0.53, 0]}>
                <CricketPlayerHead role="fielder" skinIdx={idx} />
              </group>
              {/* Left & Right Two-Joint Articulated Fielder Arms + Hands */}
              <group
                ref={(el) => {
                  fielderArmLRefs.current[idx] = el;
                }}
                position={[-0.27, 0.43, 0]}
              >
                <mesh>
                  <sphereGeometry args={[0.072, 10, 8]} />
                  <meshStandardMaterial color="#facc15" />
                </mesh>
                <mesh position={[0, -0.1, 0]}>
                  <cylinderGeometry args={[0.068, 0.056, 0.19, 10]} />
                  <meshStandardMaterial color="#facc15" />
                </mesh>
                <group
                  ref={(el) => {
                    fielderForeArmLRefs.current[idx] = el;
                  }}
                  position={[0, -0.2, 0]}
                >
                  <mesh position={[0, -0.1, 0]}>
                    <cylinderGeometry args={[0.052, 0.04, 0.2, 10]} />
                    <meshStandardMaterial color={skin} />
                  </mesh>
                  <group position={[0, -0.22, 0]}>
                    <HumanHandMesh skin={skin} />
                  </group>
                </group>
              </group>
              <group
                ref={(el) => {
                  fielderArmRRefs.current[idx] = el;
                }}
                position={[0.27, 0.43, 0]}
              >
                <mesh>
                  <sphereGeometry args={[0.072, 10, 8]} />
                  <meshStandardMaterial color="#facc15" />
                </mesh>
                <mesh position={[0, -0.1, 0]}>
                  <cylinderGeometry args={[0.068, 0.056, 0.19, 10]} />
                  <meshStandardMaterial color="#facc15" />
                </mesh>
                <group
                  ref={(el) => {
                    fielderForeArmRRefs.current[idx] = el;
                  }}
                  position={[0, -0.2, 0]}
                >
                  <mesh position={[0, -0.1, 0]}>
                    <cylinderGeometry args={[0.052, 0.04, 0.2, 10]} />
                    <meshStandardMaterial color={skin} />
                  </mesh>
                  <group position={[0, -0.22, 0]}>
                    <HumanHandMesh skin={skin} />
                  </group>
                </group>
              </group>
            </group>
            {/* Contoured Muscle Two-Joint Fielder Legs + Cricket Cleats */}
            <group
              ref={(el) => {
                fielderLegLRefs.current[idx] = el;
              }}
              position={[-0.12, 0.84, 0]}
            >
              <mesh geometry={thighGeo} castShadow>
                <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
              </mesh>
              <group
                ref={(el) => {
                  fielderShinLRefs.current[idx] = el;
                }}
                position={[0, -0.4, 0]}
              >
                <mesh geometry={calfGeo} castShadow>
                  <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
                </mesh>
                <group position={[0, -0.39, 0]}>
                  <CricketCleatMesh upperColor="#f8fafc" stripeColor="#facc15" />
                </group>
              </group>
            </group>
            <group
              ref={(el) => {
                fielderLegRRefs.current[idx] = el;
              }}
              position={[0.12, 0.84, 0]}
            >
              <mesh geometry={thighGeo} castShadow>
                <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
              </mesh>
              <group
                ref={(el) => {
                  fielderShinRRefs.current[idx] = el;
                }}
                position={[0, -0.4, 0]}
              >
                <mesh geometry={calfGeo} castShadow>
                  <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
                </mesh>
                <group position={[0, -0.39, 0]}>
                  <CricketCleatMesh upperColor="#f8fafc" stripeColor="#facc15" />
                </group>
              </group>
            </group>
          </group>
        );
      })}

      {/* ICC Match Umpire at Bowler End */}
      <group position={[0.72, 0, -11.45]}>
        {/* Dark Trousers & Leather Match Shoes */}
        {[-0.12, 0.12].map((ux) => (
          <group key={ux} position={[ux, 0.44, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.085, 0.07, 0.78, 10]} />
              <meshStandardMaterial color="#0f172a" roughness={0.6} />
            </mesh>
            <group position={[0, -0.39, 0]}>
              <CricketCleatMesh upperColor="#090d16" stripeColor="#334155" />
            </group>
          </group>
        ))}
        {/* Formal Match Shirt + Black Umpire Vest Coat + Broad White Sun Hat */}
        <group position={[0, 0.86, 0]}>
          <mesh geometry={torsoGeo} scale={[1.15, 1.0, 0.85]} castShadow>
            <meshStandardMaterial color="#ffffff" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.26, 0.01]} scale={[1.18, 0.96, 0.88]}>
            <cylinderGeometry args={[0.21, 0.2, 0.42, 12]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} />
          </mesh>
          <group position={[0, 0.53, 0]}>
            <mesh position={[0, 0.16, 0]} castShadow>
              <sphereGeometry args={[0.165, 14, 12]} />
              <meshStandardMaterial color={CRICKETER_SKINS[1]} roughness={0.56} />
            </mesh>
            {/* Shades */}
            <mesh position={[0, 0.18, -0.15]}>
              <boxGeometry args={[0.22, 0.045, 0.05]} />
              <meshStandardMaterial color="#090d16" />
            </mesh>
            {/* Classic Wide White Match Sun Hat */}
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.35, 0.35, 0.045, 18]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.32, 0]}>
              <cylinderGeometry args={[0.18, 0.2, 0.13, 14]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.5} />
            </mesh>
          </group>
          <group ref={umpireArmLRef} position={[-0.28, 0.43, 0]}>
            <mesh position={[0, -0.21, 0]}>
              <cylinderGeometry args={[0.06, 0.048, 0.42, 10]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <group position={[0, -0.44, 0]}>
              <HumanHandMesh skin={CRICKETER_SKINS[1]} />
            </group>
          </group>
          <group ref={umpireArmRRef} position={[0.28, 0.43, 0]}>
            <mesh position={[0, -0.21, 0]}>
              <cylinderGeometry args={[0.06, 0.048, 0.42, 10]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <group position={[0, -0.44, 0]}>
              <HumanHandMesh skin={CRICKETER_SKINS[1]} />
            </group>
          </group>
        </group>
      </group>

      {/* Dedicated Athletic Human Wicketkeeper Behind Stumps */}
      <group ref={keeperRef} position={[0, 0, CRICKET_STUMPS_Z + 1.65]}>
        {/* Crouched Keeper Pelvis + Hinged Squatting Legs with Keeper Pads */}
        <mesh position={[0, 0.54, 0.06]} scale={[1.18, 0.8, 0.88]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
        {[-0.16, 0.16].map((kx) => (
          <group key={kx} position={[kx, 0.54, 0.04]} rotation={[0.85, 0, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.075, 0.34, 10]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <group position={[0, -0.35, 0]} rotation={[-1.4, 0, 0]}>
              <mesh position={[0, -0.18, -0.02]} castShadow>
                <capsuleGeometry args={[0.088, 0.24, 4, 10]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.45} />
              </mesh>
              <group position={[0, -0.37, 0]}>
                <CricketCleatMesh upperColor="#f8fafc" stripeColor="#0284c7" />
              </group>
            </group>
          </group>
        ))}
        {/* Crouched Keeper Torso + Helmet + Cupped Catching Gloves */}
        <group ref={keeperTorsoRef} position={[0, 0.56, 0.06]}>
          <mesh geometry={torsoGeo} scale={[1.12, 1.0, 0.84]} castShadow>
            <meshStandardMaterial map={yellowJerseyTex} roughness={0.5} />
          </mesh>
          <group position={[0, 0.52, 0]} rotation={[-0.36, 0, 0]}>
            <CricketPlayerHead role="keeper" skinIdx={2} />
          </group>
          <group ref={keeperArmLRef} position={[-0.27, 0.42, 0]}>
            <mesh position={[0, -0.2, 0]}>
              <cylinderGeometry args={[0.062, 0.048, 0.38, 10]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <group position={[0, -0.41, -0.02]}>
              <HumanHandMesh skin={CRICKETER_SKINS[2]} gloved accentColor="#0284c7" />
            </group>
          </group>
          <group ref={keeperArmRRef} position={[0.27, 0.42, 0]}>
            <mesh position={[0, -0.2, 0]}>
              <cylinderGeometry args={[0.062, 0.048, 0.38, 10]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <group position={[0, -0.41, -0.02]}>
              <HumanHandMesh skin={CRICKETER_SKINS[2]} gloved accentColor="#0284c7" />
            </group>
          </group>
        </group>
      </group>

      {/* Both Ends: 3 Hardwood Ash Stumps + 2 Zing Bails */}
      {[-0.2, 0, 0.2].map((sx, idx) => (
        <React.Fragment key={idx}>
          <mesh
            ref={(el) => {
              stumpRefs.current[idx] = el;
            }}
            position={[sx, 0.39, CRICKET_STUMPS_Z]}
            castShadow
          >
            <cylinderGeometry args={[0.036, 0.04, 0.78, 10]} />
            <meshStandardMaterial color="#eab308" roughness={0.28} />
          </mesh>
          <mesh
            ref={(el) => {
              farStumpRefs.current[idx] = el;
            }}
            position={[sx, 0.39, -CRICKET_STUMPS_Z]}
            castShadow
          >
            <cylinderGeometry args={[0.036, 0.04, 0.78, 10]} />
            <meshStandardMaterial color="#eab308" roughness={0.28} />
          </mesh>
        </React.Fragment>
      ))}
      {[-0.1, 0.1].map((bx, idx) => (
        <React.Fragment key={`bail-${idx}`}>
          <mesh
            ref={(el) => {
              bailRefs.current[idx] = el;
            }}
            position={[bx, 0.8, CRICKET_STUMPS_Z]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.024, 0.024, 0.18, 6]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
          <mesh
            ref={(el) => {
              farBailRefs.current[idx] = el;
            }}
            position={[bx, 0.8, -CRICKET_STUMPS_Z]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.024, 0.024, 0.18, 6]} />
            <meshStandardMaterial color="#dc2626" />
          </mesh>
        </React.Fragment>
      ))}

      {/* Hawk-Eye Pitch Bounce Ring & Bowling Target Reticle */}
      <mesh ref={bounceRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.14, 0.25, 20]} />
        <meshBasicMaterial ref={bounceRingMatRef} color="#38bdf8" transparent opacity={0.8} />
      </mesh>
      <mesh ref={targetMarkerRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.22, 0.36, 20]} />
        <meshBasicMaterial color="#db2777" />
      </mesh>

      {/* Striker Red-Jersey Human Batter + Pro Helmet + Batting Pads & Gloves + English Willow Bat */}
      <group ref={batterRef} position={[0.16, 0, CRICKET_BATTER_Z]}>
        <mesh position={[0, 0.84, 0]} scale={[1.15, 0.8, 0.86]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
        <group ref={batterTorsoRef} position={[0, 0.86, 0]}>
          <mesh geometry={torsoGeo} scale={[1.14, 1.0, 0.84]} castShadow>
            <meshStandardMaterial map={redJerseyTex} roughness={0.5} />
          </mesh>
          <group ref={batterHeadRef} position={[0, 0.53, 0]}>
            <CricketPlayerHead role="batter" skinIdx={0} />
          </group>
          {/* Two-Joint Lead Arm + Articulated Padded Batting Glove reaching handle */}
          <group ref={batterArmLRef} position={[-0.275, 0.43, -0.02]}>
            <mesh>
              <sphereGeometry args={[0.075, 10, 8]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <mesh position={[0, -0.1, 0]} castShadow>
              <cylinderGeometry args={[0.068, 0.056, 0.2, 10]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <group ref={batterForeArmLRef} position={[0, -0.2, 0]}>
              <mesh position={[0, -0.1, 0]}>
                <cylinderGeometry args={[0.054, 0.044, 0.2, 10]} />
                <meshStandardMaterial color="#dc2626" />
              </mesh>
              <group position={[0, -0.21, 0]}>
                <HumanHandMesh skin={CRICKETER_SKINS[0]} gloved accentColor="#dc2626" />
              </group>
            </group>
          </group>
          {/* Top-Hand Right Sleeve + Padded Glove & Willow Cricket Bat */}
          <group ref={batPivotRef} position={[0.24, 0.22, -0.18]}>
            <mesh position={[0, 0.14, 0.1]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.065, 0.052, 0.34, 10]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <group position={[0, 0.08, 0]}>
              <HumanHandMesh skin={CRICKETER_SKINS[0]} gloved accentColor="#dc2626" />
            </group>
            <EnglishWillowBat />
          </group>
        </group>

        {/* Contoured Muscle Human Batter Thighs + Contoured Batting Pads & Cleats */}
        <group ref={batterLegLRef} position={[-0.13, 0.84, 0]}>
          <mesh geometry={thighGeo} castShadow>
            <meshStandardMaterial map={whiteTrouserTex} roughness={0.6} />
          </mesh>
          <group ref={batterShinLRef} position={[0, -0.4, 0]}>
            <BattingPadShin sideSign={-1} />
          </group>
        </group>
        <group ref={batterLegRRef} position={[0.13, 0.84, 0]}>
          <mesh geometry={thighGeo} castShadow>
            <meshStandardMaterial map={whiteTrouserTex} roughness={0.6} />
          </mesh>
          <group ref={batterShinRRef} position={[0, -0.4, 0]}>
            <BattingPadShin sideSign={1} />
          </group>
        </group>
      </group>

      {/* Non-Striker Partner Red-Jersey Human Batter with Batting Kit & Willow Bat */}
      <group ref={partnerRef} position={[-0.64, 0, -CRICKET_CREASE_Z]}>
        <mesh position={[0, 0.84, 0]} scale={[1.15, 0.8, 0.86]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
        <group ref={partnerTorsoRef} position={[0, 0.86, 0]}>
          <mesh geometry={torsoGeo} scale={[1.12, 1.0, 0.82]} castShadow>
            <meshStandardMaterial map={partnerJerseyTex} roughness={0.5} />
          </mesh>
          <group position={[0, 0.53, 0]}>
            <CricketPlayerHead role="batter" skinIdx={3} />
          </group>
          <group ref={partnerArmRef} position={[0.27, 0.42, -0.04]}>
            <mesh position={[0, -0.2, 0]}>
              <cylinderGeometry args={[0.064, 0.05, 0.38, 10]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <group position={[0, -0.39, 0]}>
              <HumanHandMesh skin={CRICKETER_SKINS[3]} gloved accentColor="#dc2626" />
            </group>
            <group position={[0, -0.44, -0.02]}>
              <EnglishWillowBat scale={0.95} />
            </group>
          </group>
        </group>
        <group ref={partnerLegLRef} position={[-0.12, 0.84, 0]}>
          <mesh geometry={thighGeo} castShadow>
            <meshStandardMaterial map={whiteTrouserTex} />
          </mesh>
          <group ref={partnerShinLRef} position={[0, -0.4, 0]}>
            <BattingPadShin sideSign={-1} />
          </group>
        </group>
        <group ref={partnerLegRRef} position={[0.12, 0.84, 0]}>
          <mesh geometry={thighGeo} castShadow>
            <meshStandardMaterial map={whiteTrouserTex} />
          </mesh>
          <group ref={partnerShinRRef} position={[0, -0.4, 0]}>
            <BattingPadShin sideSign={1} />
          </group>
        </group>
      </group>

      {/* FPS Eye-View English Willow Bat & Padded Batting Glove */}
      <group ref={fpsBatRef} visible={false}>
        <group position={[0.36, -0.24, -0.58]}>
          <group position={[0, 0.08, 0]}>
            <HumanHandMesh skin={CRICKETER_SKINS[0]} gloved accentColor="#dc2626" />
          </group>
          <EnglishWillowBat scale={0.95} />
        </group>
      </group>

      {/* Yellow-Jersey Human Pace/Spin Bowler with Runup Stride & Overarm Action */}
      <group ref={bowlerRef} position={[-0.45, 0, CRICKET_BOWLER_Z]}>
        <mesh position={[0, 0.84, 0]} scale={[1.15, 0.8, 0.86]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
        <group ref={bowlerTorsoRef} position={[0, 0.86, 0]}>
          <mesh geometry={torsoGeo} scale={[1.14, 1.0, 0.84]} castShadow>
            <meshStandardMaterial map={yellowJerseyTex} roughness={0.5} />
          </mesh>
          <group position={[0, 0.53, 0]}>
            <CricketPlayerHead role="bowler" skinIdx={2} />
          </group>
          <group ref={bowlerArmLRef} position={[-0.275, 0.43, 0]}>
            <mesh>
              <sphereGeometry args={[0.075, 10, 8]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0, -0.1, 0]}>
              <cylinderGeometry args={[0.068, 0.056, 0.2, 10]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0, -0.3, 0]}>
              <cylinderGeometry args={[0.054, 0.042, 0.22, 10]} />
              <meshStandardMaterial color={CRICKETER_SKINS[2]} />
            </mesh>
            <group position={[0, -0.43, 0]}>
              <HumanHandMesh skin={CRICKETER_SKINS[2]} />
            </group>
          </group>
          <group ref={bowlerArmRef} position={[0.275, 0.43, 0]}>
            <mesh>
              <sphereGeometry args={[0.075, 10, 8]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0, -0.1, 0]}>
              <cylinderGeometry args={[0.068, 0.056, 0.2, 10]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            <mesh position={[0, -0.3, 0]}>
              <cylinderGeometry args={[0.054, 0.042, 0.24, 10]} />
              <meshStandardMaterial color={CRICKETER_SKINS[2]} />
            </mesh>
            <group position={[0, -0.44, 0]}>
              <HumanHandMesh skin={CRICKETER_SKINS[2]} />
            </group>
          </group>
        </group>
        <group ref={bowlerLegLRef} position={[-0.12, 0.84, 0]}>
          <mesh geometry={thighGeo} castShadow>
            <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
          </mesh>
          <group ref={bowlerShinLRef} position={[0, -0.4, 0]}>
            <mesh geometry={calfGeo} castShadow>
              <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
            </mesh>
            <group position={[0, -0.39, 0]}>
              <CricketCleatMesh upperColor="#f8fafc" stripeColor="#facc15" />
            </group>
          </group>
        </group>
        <group ref={bowlerLegRRef} position={[0.12, 0.84, 0]}>
          <mesh geometry={thighGeo} castShadow>
            <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
          </mesh>
          <group ref={bowlerShinRRef} position={[0, -0.4, 0]}>
            <mesh geometry={calfGeo} castShadow>
              <meshStandardMaterial map={navyTrouserTex} roughness={0.62} />
            </mesh>
            <group position={[0, -0.39, 0]}>
              <CricketCleatMesh upperColor="#f8fafc" stripeColor="#facc15" />
            </group>
          </group>
        </group>
      </group>

      {/* Authentic Spinning Leather Cricket Ball + Ground Depth Shadow */}
      <group ref={ballRef} position={[0, 1.5, CRICKET_BOWLER_Z]}>
        <mesh castShadow>
          <sphereGeometry args={[0.13, 16, 16]} />
          <meshStandardMaterial ref={ballMatRef} color="#dc2626" roughness={0.22} metalness={0.08} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.13, 0.011, 6, 20]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.6} />
        </mesh>
      </group>
      <mesh ref={ballShadowRef} position={[0, 0.025, CRICKET_BOWLER_Z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.18, 14]} />
        <meshBasicMaterial color="#090d16" transparent opacity={0.35} />
      </mesh>
      <instancedMesh ref={trailInstRef} args={[null, null, 14]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.45} />
      </instancedMesh>

      {/* Burst Particles */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function Cricket3DGame({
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
  const pointerSwingRef = useRef(false);
  const endedRef = useRef(false);

  const [pov, setPov] = useState('behind');
  const [stinger, setStinger] = useState(null);
  const stingerTimerRef = useRef(null);
  const [hud, setHud] = useState({
    mode: 'bat',
    unlimitedMode: true,
    shotStyle: 'stroke',
    advanceEnabled: false,
    phase: 'idle',
    score: 0,
    runs: 0,
    legalBalls: 0,
    oversText: '0.0',
    runRate: '0.0',
    wicketsLost: 0,
    wicketsTaken: 0,
    ballsFaced: 0,
    sixes: 0,
    fours: 0,
    extras: { wides: 0, noBalls: 0, byes: 0 },
    recentBalls: [],
    freeHit: false,
    powerBatBalls: 0,
    selectedDelivery: 'outswinger',
    deliveryLabel: 'Outswinger',
    speedKmh: 122,
    lastShotText: 'READY AT CREASE',
    shotTimingText: 'READY',
    aimAngleRad: 0,
    aimLocked: false,
    wagonHistory: [],
    canRun: false,
    isRunning: false,
    reversing: false,
    runsThisBall: 0,
    runnerProgress: 0,
  });

  useEffect(() => {
    return () => {
      if (stingerTimerRef.current) clearTimeout(stingerTimerRef.current);
    };
  }, []);

  const triggerStinger = useCallback((text, tone = 'info') => {
    if (stingerTimerRef.current) clearTimeout(stingerTimerRef.current);
    setStinger({ key: Date.now(), text, tone });
    stingerTimerRef.current = setTimeout(() => setStinger(null), 1900);
  }, []);

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    const sim = createCricketEngine(level);
    engineRef.current = sim;
    onScoreChange?.(0);
    onLivesTextUpdate?.('♾️ UNLIMITED');
  }, [active, launchToken, level, onScoreChange, onLivesTextUpdate]);

  useEffect(() => {
    if (!active) return;
    const deliveryOrder = ['outswinger', 'inswinger', 'yorker', 'bouncer', 'googly'];
    const shotOrder = ['push', 'stroke', 'loft'];
    const onDown = (e) => {
      localKeysRef.current[e.key] = true;
      if (!running || paused) return;

      const isBat = engineRef.current?.engine?.mode === 'bat';

      if (e.key === 'v' || e.key === 'V') {
        setPov((p) => (p === 'behind' ? 'eye' : 'behind'));
        SFX.select();
      } else if (e.key === 'm' || e.key === 'M') {
        engineRef.current?.setMode?.(isBat ? 'bowl' : 'bat');
        SFX.select();
      } else if (e.key === 'u' || e.key === 'U') {
        engineRef.current?.toggleUnlimitedMode?.();
        SFX.click();
      } else if (e.key === 'f' || e.key === 'F' || e.key === 'q' || e.key === 'Q') {
        engineRef.current?.toggleAdvance?.();
        SFX.select();
      } else if (e.key === 'r' || e.key === 'R') {
        engineRef.current?.requestRun?.();
      } else if (e.key === 't' || e.key === 'T') {
        engineRef.current?.cancelRun?.();
      } else if (isBat && ['1', '2', '3'].includes(e.key)) {
        engineRef.current?.setShotStyle?.(shotOrder[Number(e.key) - 1]);
        SFX.click();
      } else if (!isBat && ['1', '2', '3', '4', '5'].includes(e.key)) {
        engineRef.current?.setDeliveryType?.(deliveryOrder[Number(e.key) - 1]);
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
    };
  }, [active, running, paused]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      if (snap.mode === 'bowl') {
        onLivesTextUpdate?.(`🥎 ${snap.wicketsTaken} Wkts (${snap.oversText})`);
      } else {
        onLivesTextUpdate?.(
          snap.unlimitedMode
            ? `🏏 ${snap.runs}-${snap.wicketsLost} (${snap.oversText})`
            : `🏏 ${snap.runs}-${snap.wicketsLost}/10 (${snap.oversText})`
        );
      }
    },
    [onScoreChange, onLivesTextUpdate]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'runs') {
        if (ev.boundary) {
          onAddCombo?.();
          triggerStinger(ev.text, ev.six ? 'six' : 'boundary');
        }
        onFloatText?.(ev.text, ev.six);
      } else if (ev.type === 'wide' || ev.type === 'noball' || ev.type === 'overComplete') {
        triggerStinger(ev.text, ev.type === 'noball' ? 'out' : 'info');
        onFloatText?.(ev.text, ev.type === 'overComplete');
      } else if (ev.type === 'wicketTaken') {
        onAddCombo?.();
        onShake?.();
        triggerStinger(ev.text, 'six');
        onFloatText?.(ev.text, true);
      } else if (ev.type === 'wicketLost') {
        onResetCombo?.();
        onShake?.();
        triggerStinger(ev.text, 'out');
        onFloatText?.(ev.text, false);
      } else if (ev.type === 'powerup' || ev.type === 'info' || ev.type === 'throw') {
        onFloatText?.(ev.text, ev.type === 'powerup');
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onEndGame?.(ev.score, 'cricket');
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame, triggerStinger]
  );

  if (!active || !engineRef.current) return null;

  const isFieldRunningWindow =
    hud.mode === 'bat' && (hud.phase === 'hit_flight' || hud.phase === 'returning') && hud.canRun;

  const ballDotClass = (tk) => {
    if (tk === 'W') return 'cric-ball-dot wicket';
    if (tk.includes('6')) return 'cric-ball-dot six';
    if (tk.includes('4')) return 'cric-ball-dot boundary';
    if (tk === 'Wd' || tk.includes('Nb')) return 'cric-ball-dot extra';
    return 'cric-ball-dot';
  };

  return (
    <div
      className="arena-3d-stage"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (!running || paused) return;
        if (e.target.closest('button') || e.target.closest('.cric-360-radar-box')) return;
        if (isFieldRunningWindow) {
          engineRef.current?.requestRun?.();
          return;
        }
        if (e.button === 0) pointerSwingRef.current = true;
      }}
    >
      {/* Top-Left Sleek Broadcast Utility Bar */}
      <div className="cric-tv-top-left">
        <span className="cric-tv-live-tag">
          <span className="cric-tv-live-dot" />
          HW SPORTS LIVE
        </span>
        <button
          type="button"
          className={`cric-tv-top-btn${hud.mode === 'bat' ? ' active' : ''}`}
          onClick={() => {
            engineRef.current?.setMode?.(hud.mode === 'bat' ? 'bowl' : 'bat');
            SFX.select();
          }}
        >
          {hud.mode === 'bat' ? '🏏 BATTING [M]' : '🥎 BOWLING [M]'}
        </button>
        <button
          type="button"
          className={`cric-tv-top-btn${pov === 'eye' ? ' active' : ''}`}
          onClick={() => {
            setPov((p) => (p === 'behind' ? 'eye' : 'behind'));
            SFX.select();
          }}
        >
          {pov === 'eye' ? '👁️ HELMET CAM [V]' : '🎥 TV CAM [V]'}
        </button>
        <button
          type="button"
          className="cric-tv-top-btn"
          onClick={() => {
            engineRef.current?.toggleUnlimitedMode?.();
            SFX.click();
          }}
        >
          {hud.unlimitedMode ? '♾️ FREE PLAY [U]' : '🏆 10-WKT [U]'}
        </button>
        <button
          type="button"
          className="cric-tv-top-btn danger"
          onClick={() => {
            if (!endedRef.current) {
              endedRef.current = true;
              onEndGame?.(hud.score, 'cricket');
            }
          }}
        >
          🏁 END INNINGS
        </button>
      </div>

      {/* Top-Right Speed Gun Radar & Active Match Alerts */}
      <div className="cric-tv-radar">
        <div className="cric-tv-speedgun">
          <div>
            <div className="cric-tv-speedlbl">SPEED GUN • {hud.deliveryLabel.toUpperCase()}</div>
            <div className="cric-tv-speedval">{hud.speedKmh} <span style={{ fontSize: '0.68rem', color: '#cbd5e1' }}>km/h</span></div>
          </div>
          {hud.mode === 'bat' && (
            <div style={{ borderLeft: '1px solid rgba(255,255,255,0.14)', paddingLeft: '10px' }}>
              <div className="cric-tv-speedlbl">TIMING</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fde047' }}>{hud.shotTimingText}</div>
            </div>
          )}
        </div>
        {hud.freeHit && <div className="arena-power-chip mult">🔥 FREE HIT! (No Bowled/LBW/Catch)</div>}
        {hud.powerBatBalls > 0 && (
          <div className="arena-power-chip mult">⚡ 2x POWER BAT ({hud.powerBatBalls} balls)</div>
        )}
      </div>

      {/* Dramatic Center-Top Broadcast Stinger */}
      {stinger && (
        <div key={stinger.key} className={`cric-tv-stinger ${stinger.tone}`}>
          {stinger.text}
        </div>
      )}

      {/* Bottom Broadcast Scorebug + Shot/Run Controls Dock */}
      <div className="cric-tv-bottom-bar">
        {/* Left Classic TV Scorebug */}
        <div className="cric-tv-scorebug">
          <div className="cric-tv-team-tab">
            <div>
              <div className="cric-tv-team-code">{hud.mode === 'bat' ? 'HW XI' : 'HW BOWL'}</div>
              <div className="cric-tv-main-runs">
                {hud.mode === 'bat' ? `${hud.runs}-${hud.wicketsLost}` : `${hud.wicketsTaken} WKT`}
              </div>
            </div>
            <span className="cric-tv-overs-pill">{hud.oversText} OV</span>
          </div>

          <div className="cric-tv-meta-block">
            <div className="cric-tv-meta-top">
              <span>CRR <strong>{hud.runRate}</strong></span>
              <span>4s/6s <strong>{hud.fours}/{hud.sixes}</strong></span>
              <span>EXT <strong>{hud.extras.wides + hud.extras.noBalls}</strong> (W{hud.extras.wides} N{hud.extras.noBalls})</span>
            </div>
            <div className="cric-tv-over-balls">
              <span style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 800, marginRight: '3px' }}>LAST:</span>
              {hud.recentBalls.length === 0 ? (
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>{hud.lastShotText}</span>
              ) : (
                hud.recentBalls.map((tk, idx) => (
                  <span key={idx} className={ballDotClass(tk)}>
                    {tk}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Center-Right Interactive 360° Ground Shot Aim & Live Wagon Wheel Radar */}
        {hud.mode === 'bat' && (
          <div className="cric-360-radar-box">
            <svg
              viewBox="0 0 76 76"
              width="66"
              height="66"
              className="cric-360-svg"
              onPointerDown={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                const dx = e.clientX - (rect.left + rect.width / 2);
                const dy = e.clientY - (rect.top + rect.height / 2);
                if (Math.hypot(dx, dy) > 3) {
                  engineRef.current?.setAimAngle?.(Math.atan2(dx, -dy), true);
                  SFX.select();
                }
              }}
            >
              <circle cx="38" cy="38" r="35" fill="#064e3b" stroke="#f8fafc" strokeWidth="2" />
              <ellipse cx="38" cy="38" rx="18" ry="22" fill="none" stroke="rgba(255,255,255,0.45)" strokeDasharray="3 2" strokeWidth="1" />
              <rect x="35.5" y="25" width="5" height="26" rx="1" fill="#dfd0b4" />
              {/* Wagon-Wheel History Shot Lines */}
              {hud.wagonHistory.map((w, idx) => {
                const dist = 12 + (w.power || 0.5) * 20;
                const wx = 38 + Math.sin(w.angle) * dist;
                const wy = 38 - Math.cos(w.angle) * dist;
                const col = w.style === 'loft' ? '#f472b6' : w.style === 'push' ? '#38bdf8' : '#facc15';
                return (
                  <line
                    key={idx}
                    x1="38"
                    y1="44"
                    x2={wx}
                    y2={wy}
                    stroke={col}
                    strokeWidth="1.8"
                    strokeOpacity="0.85"
                  />
                );
              })}
              {/* Active 360° Ground Aim Vector Arrow */}
              <line
                x1="38"
                y1="42"
                x2={38 + Math.sin(hud.aimAngleRad) * 28}
                y2={42 - Math.cos(hud.aimAngleRad) * 28}
                stroke="#fde047"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx={38 + Math.sin(hud.aimAngleRad) * 28} cy={42 - Math.cos(hud.aimAngleRad) * 28} r="3.2" fill="#fde047" />
              <circle cx="38" cy="42" r="2.5" fill="#dc2626" />
            </svg>
            <div className="cric-360-meta">
              <div className="cric-360-title">360° GROUND AIM</div>
              <div className="cric-360-angle">
                {(() => {
                  const a = Math.abs(hud.aimAngleRad || 0);
                  const off = (hud.aimAngleRad || 0) >= 0;
                  if (a >= 2.7) return 'Scoop / Keeper';
                  if (a >= 2.0) return off ? 'Third Man Cut' : 'Fine Leg Sweep';
                  if (a >= 1.15) return off ? 'Point / Cut' : 'Square Pull';
                  if (a >= 0.36) return off ? 'Cover Drive' : 'Mid-Wicket';
                  return 'Straight V';
                })()}
              </div>
              {hud.aimLocked && (
                <button
                  type="button"
                  className="cric-360-reset"
                  onClick={() => {
                    engineRef.current?.setAimAngle?.(0, false);
                    SFX.click();
                  }}
                >
                  ↺ Auto Timing
                </button>
              )}
            </div>
          </div>
        )}

        {/* Right Controls Dock: Running / Shot Switcher [1][2][3] + Loft / Delivery Switcher */}
        <div className="cric-tv-controls-dock">
          {isFieldRunningWindow ? (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '120px' }}>
                <div style={{ fontSize: '0.64rem', color: '#94a3b8', fontWeight: 800 }}>
                  PITCH SPRINT • {hud.runsThisBall} RUN{hud.runsThisBall === 1 ? '' : 'S'}
                </div>
                <div style={{ height: '6px', background: '#1e293b', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${hud.runnerProgress}%`,
                      height: '100%',
                      background: hud.reversing ? '#ef4444' : '#22c55e',
                      transition: 'width 0.08s linear',
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                className="cric-tv-run-btn"
                onClick={() => engineRef.current?.requestRun?.()}
              >
                {hud.isRunning ? `🏃 SPRINTING (${hud.runsThisBall + 1}...) [+RUN]` : '🏃 RUN! [R / Click]'}
              </button>
              {hud.isRunning && !hud.reversing && (
                <button
                  type="button"
                  className="cric-tv-cancel-btn"
                  onClick={() => engineRef.current?.cancelRun?.()}
                >
                  🛑 TURN BACK [T]
                </button>
              )}
            </>
          ) : hud.mode === 'bat' ? (
            <>
              <div className="cric-tv-seg">
                {Object.values(SHOT_STYLES).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    title={st.desc}
                    className={`cric-tv-seg-btn${hud.shotStyle === st.id ? ' active' : ''}`}
                    onClick={() => {
                      engineRef.current?.setShotStyle?.(st.id);
                      SFX.click();
                    }}
                  >
                    {st.num}. {st.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                title="Toggle Advance: ON charges forward out of crease; OFF plays standing in crease"
                className={`cric-tv-loft-btn${hud.advanceEnabled ? ' on' : ''}`}
                onClick={() => {
                  engineRef.current?.toggleAdvance?.();
                  SFX.select();
                }}
              >
                {hud.advanceEnabled ? '🏃 ADVANCE ON [F]' : '🧍 ADVANCE OFF [F]'}
              </button>
              <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700, paddingRight: '4px' }}>
                SPACE / CLICK
              </span>
            </>
          ) : (
            <div className="cric-tv-seg">
              {Object.values(DELIVERY_TYPES).map((del, i) => (
                <button
                  key={del.id}
                  type="button"
                  className={`cric-tv-seg-btn${hud.selectedDelivery === del.id ? ' active' : ''}`}
                  onClick={() => {
                    engineRef.current?.setDeliveryType?.(del.id);
                    SFX.click();
                  }}
                >
                  {i + 1}. {del.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <Scene3DErrorBoundary icon="🏏" title="3D Cricket Strike & Swing">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 3.6, 15.2], fov: 46, near: 0.2, far: 165 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <CricketWorldScene
            engineRef={engineRef}
            localKeysRef={localKeysRef}
            pointerSwingRef={pointerSwingRef}
            pov={pov}
            running={running}
            paused={paused}
            hud={hud}
            onSyncHud={handleSyncHud}
            onGameEvent={handleGameEvent}
          />
        </Canvas>
      </Scene3DErrorBoundary>
    </div>
  );
}
