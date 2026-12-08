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
  POWERUP_TYPES,
  SUBWAY_LANES,
  SUBWAY_TRAIN_ROOF_Y,
  createSubwayEngine,
} from '../../games/subwayEngine.js';
import { SFX } from '../../utils/audio.js';
import { Scene3DErrorBoundary, WhiteStudioLighting, responsiveFov } from './Scene3DBase.jsx';

const MAX_TRAINS = 10;
const MAX_BARRIERS = 14;
const MAX_COINS = 84;
const MAX_PICKUPS = 3;
const MAX_ARCHES = 10;
const MAX_STATIONS = 3;
const MAX_TREES = 16;
const MAX_BUILDINGS = 16;
const MAX_PARTICLES = 72;

function createMetroTrackTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Crushed dark-granite railway ballast
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(30, 41, 59, 0.25)' : i % 2 === 0 ? 'rgba(241, 245, 249, 0.24)' : 'rgba(71, 85, 105, 0.2)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }

  const laneCenters = [100, 256, 412];
  for (const cx of laneCenters) {
    ctx.fillStyle = 'rgba(100, 116, 139, 0.42)';
    ctx.fillRect(cx - 66, 0, 132, 512);

    // Timber cross ties + iron rail baseplates + center drainage gravel groove
    for (let y = 10; y < 512; y += 48) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(cx - 56, y, 112, 16);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(cx - 54, y + 2, 108, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 43, y + 2, 13, 12);
      ctx.fillRect(cx + 30, y + 2, 13, 12);
    }

    // Twin Steel I-Rails with bright polished crown highlights
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 40, 0, 9, 512);
    ctx.fillRect(cx + 31, 0, 9, 512);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(cx - 37, 0, 3, 512);
    ctx.fillRect(cx + 34, 0, 3, 512);
  }

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 16, 512);
  ctx.fillRect(496, 0, 16, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  tex.anisotropy = 4;
  return tex;
}

function createPlatformTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 512);

  // Granite slab grid lines
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Yellow Tactile Safety Strips + Warning Dashes along platform edge
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 22, 512);
  ctx.fillRect(234, 0, 22, 512);
  ctx.fillStyle = '#0f172a';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(22, y, 5, 20);
    ctx.fillRect(229, y, 5, 20);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 11);
  return tex;
}

function createGraffitiWallTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Concrete wall masonry base
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 1024, 256);

  // Ceramic metro station upper tile band
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 14, 1024, 96);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 110);
    ctx.stroke();
  }

  // Vivid Metro Line Horizontal Stripes
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 110, 1024, 18);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 128, 1024, 8);

  // Framed Urban Subway Posters & Colorful Street Art Murals
  const artBlocks = [
    { x: 64, col: '#db2777', label: 'METRO SURF' },
    { x: 320, col: '#7c3aed', label: 'CITY LINE 1' },
    { x: 580, col: '#16a34a', label: 'EXPRESS' },
    { x: 830, col: '#0284c7', label: 'CENTRAL YARD' },
  ];
  for (const ab of artBlocks) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ab.x - 4, 26, 138, 72);
    ctx.fillStyle = ab.col;
    ctx.fillRect(ab.x, 30, 130, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ab.label, ab.x + 65, 67);

    // Spray splatter paint underneath on concrete wall
    ctx.fillStyle = ab.col;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(ab.x + 35, 185, 28, 0, Math.PI * 2);
    ctx.arc(ab.x + 75, 196, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(5, 1);
  tex.anisotropy = 4;
  return tex;
}

function createCityStreetTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Lush Grass Median Parkway Strip + Pedestrian Sidewalk + Multi-Lane Asphalt Street
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, 56, 512);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(56, 0, 32, 512);
  ctx.fillStyle = '#334155';
  ctx.fillRect(88, 0, 168, 512);

  // Dashed highway lane markings
  ctx.fillStyle = '#f8fafc';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(168, y, 6, 32);
  }
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(92, 0, 4, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  return tex;
}

function createTrainSideTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#cbd5e1';
  for (let y = 92; y < 124; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  const doorPositions = [88, 256, 424];
  for (const dx of doorPositions) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(dx - 24, 14, 48, 108);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx - 24, 14, 48, 108);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dx - 2, 14, 4, 108);
    ctx.fillRect(dx - 18, 24, 13, 46);
    ctx.fillRect(dx + 5, 24, 13, 46);
  }

  for (const wx of [24, 148, 194, 314, 360, 470]) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(wx, 26, 36, 42);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.fillRect(wx + 4, 30, 12, 34);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(165, 98, 18, 0, Math.PI * 2);
  ctx.arc(340, 96, 15, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createRampHazardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#0f172a';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 24 + 256, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  for (const cy of [70, 175]) {
    ctx.beginPath();
    ctx.moveTo(128, cy - 26);
    ctx.lineTo(176, cy + 14);
    ctx.lineTo(156, cy + 14);
    ctx.lineTo(128, cy - 10);
    ctx.lineTo(100, cy + 14);
    ctx.lineTo(80, cy + 14);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createSkylineBuildingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 18; y < 490; y += 34) {
    for (let x = 18; x < 238; x += 38) {
      const lit = (x * y) % 5 === 0;
      ctx.fillStyle = lit ? '#bae6fd' : '#334155';
      ctx.fillRect(x, y, 24, 22);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function SubwayRailwayGround({ engineRef }) {
  const trackTex = useMemo(() => createMetroTrackTexture(), []);
  const platTex = useMemo(() => createPlatformTexture(), []);
  const wallTex = useMemo(() => createGraffitiWallTexture(), []);
  const streetTex = useMemo(() => createCityStreetTexture(), []);

  useFrame(() => {
    const engine = engineRef.current?.engine;
    if (!engine) return;
    const offTrack = (engine.trackScroll * 0.085) % 1;
    trackTex.offset.y = offTrack;
    platTex.offset.y = offTrack;
    streetTex.offset.y = offTrack;
    wallTex.offset.x = (engine.trackScroll * 0.032) % 1;
  });

  return (
    <group>
      {/* Sunlit City Horizon Asphalt Streets + Green Parkways Left & Right */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-25, -0.04, -45]} receiveShadow>
        <planeGeometry args={[36, 150]} />
        <meshStandardMaterial map={streetTex} roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[25, -0.04, -45]} receiveShadow>
        <planeGeometry args={[36, 150]} />
        <meshStandardMaterial map={streetTex} roughness={0.85} />
      </mesh>

      {/* 3-Track Crushed Ballast & Gleaming Steel Railway Bed */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -45]} receiveShadow>
        <planeGeometry args={[9.2, 150]} />
        <meshStandardMaterial map={trackTex} roughness={0.85} />
      </mesh>

      {/* Left & Right Raised Boarding Platforms with Yellow Tactile Warning Strips */}
      {[-6.2, 6.2].map((px) => (
        <group key={px} position={[px, 0.44, -45]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.2, 0.88, 150]} />
            <meshStandardMaterial color="#64748b" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[3.2, 150]} />
            <meshStandardMaterial map={platTex} roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Continuous Graffiti-Lined Metro Corridor Retaining Walls */}
      <mesh position={[-7.85, 2.05, -45]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[150, 3.2]} />
        <meshStandardMaterial map={wallTex} roughness={0.78} />
      </mesh>
      <mesh position={[7.85, 2.05, -45]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[150, 3.2]} />
        <meshStandardMaterial map={wallTex} roughness={0.78} />
      </mesh>

      {/* Overhead Electric Traction Catenary Cables above all 3 tracks */}
      {SUBWAY_LANES.map((lx) => (
        <mesh key={lx} position={[lx, 4.35, -45]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 150, 6]} />
          <meshBasicMaterial color="#334155" />
        </mesh>
      ))}
    </group>
  );
}

function PowerupModelMesh({ type, color }) {
  if (type === 'jetpack') {
    return (
      <group>
        {[-0.14, 0.14].map((jx) => (
          <mesh key={jx} position={[jx, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.56, 10]} />
            <meshStandardMaterial color="#db2777" metalness={0.35} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 0.24, 0]}>
          <boxGeometry args={[0.38, 0.14, 0.22]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      </group>
    );
  }
  if (type === 'magnet') {
    return (
      <group rotation={[0, 0, Math.PI]}>
        <mesh>
          <torusGeometry args={[0.26, 0.09, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#dc2626" metalness={0.4} roughness={0.3} />
        </mesh>
        {[-0.26, 0.26].map((mx) => (
          <mesh key={mx} position={[mx, -0.1, 0]}>
            <boxGeometry args={[0.16, 0.22, 0.16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.6} />
          </mesh>
        ))}
      </group>
    );
  }
  if (type === 'sneakers') {
    return (
      <group>
        <mesh position={[0, -0.1, 0]}>
          <boxGeometry args={[0.32, 0.12, 0.56]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.08, 0.06]}>
          <boxGeometry args={[0.28, 0.28, 0.36]} />
          <meshStandardMaterial color="#16a34a" roughness={0.35} />
        </mesh>
      </group>
    );
  }
  if (type === 'board') {
    return (
      <group rotation={[0.45, 0, 0]}>
        <mesh>
          <boxGeometry args={[0.34, 0.08, 0.88]} />
          <meshStandardMaterial color="#7c3aed" emissive="#a855f7" emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.16, 0.02, 0.72]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
      </group>
    );
  }
  return (
    <mesh>
      <octahedronGeometry args={[0.38, 0]} />
      <meshStandardMaterial color={color || '#f59e0b'} emissive="#f59e0b" emissiveIntensity={0.35} />
    </mesh>
  );
}

const SKIN_TONE = '#e6ac80';
const SKIN_SHADE = '#cf8e60';
const GUARD_SKIN = '#eba883';

function createHoodieJacketTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Rich cobalt-teal street hoodie fleece weave
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Dark slate open denim-vest side overlay frames (+Z back = 0..42 & 214..256, -Z front = 86..170)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(46, 0, 46, 240);
  ctx.fillRect(164, 0, 46, 240);

  // Inner crisp white crew-neck tee triangle visible at front center (u = 0.5 -> x = 128)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(106, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(128, 72);
  ctx.closePath();
  ctx.fill();

  // Metallic front full zipper & ribbed hem waist trim
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(126, 68, 4, 170);
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, 224, 256, 32);

  // Hood back emblem (wrapped around u = 0 / 1 -> x = 0 & 256)
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(28, 92);
  ctx.lineTo(14, 128);
  ctx.lineTo(0, 144);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(256, 74);
  ctx.lineTo(228, 92);
  ctx.lineTo(242, 128);
  ctx.lineTo(256, 144);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createDenimJeansTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal indigo twill denim lines + faded knee wash
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(147, 197, 253, 0.08)' : 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 1);
  }
  const wash = ctx.createRadialGradient(128, 128, 8, 128, 128, 88);
  wash.addColorStop(0, 'rgba(147, 197, 253, 0.24)');
  wash.addColorStop(1, 'rgba(30, 58, 138, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 48, 256, 160);

  // Orange double contrast side-seams
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 256);
  ctx.moveTo(192, 0);
  ctx.lineTo(192, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function createInspectorVestTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Deep navy transit shirt collar & upper shoulders
  ctx.fillStyle = '#172554';
  ctx.fillRect(0, 0, 256, 256);

  // High-vis neon lime/amber transit vest
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 32, 256, 212);

  // Crisp white inner dress shirt collar + navy tie at front center (x = 128)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(106, 0);
  ctx.lineTo(150, 0);
  ctx.lineTo(128, 82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(123, 6, 10, 74);

  // Silver retroreflective chest & waist 3M safety stripes
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 148, 256, 16);
  ctx.fillRect(0, 200, 256, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 152, 256, 8);
  ctx.fillRect(0, 204, 256, 8);

  // Gold Shield Badge on left chest + Transit stripe back bar
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(98, 108, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 74, 48, 24);
  ctx.fillRect(208, 74, 48, 24);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function buildAnatomicalLatheGeometry(points, segments = 18) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(vecs, segments);
}

function SneakerMesh() {
  return (
    <group>
      {/* Clean Vulcanized White Rubber Midsole + Dark Grip Tread */}
      <mesh position={[0, -0.025, -0.04]} castShadow>
        <boxGeometry args={[0.145, 0.036, 0.305]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.42} />
      </mesh>
      <mesh position={[0, -0.042, -0.04]}>
        <boxGeometry args={[0.148, 0.012, 0.308]} />
        <meshStandardMaterial color="#0f172a" roughness={0.78} />
      </mesh>
      {/* Rounded White Front Toe Cap */}
      <mesh position={[0, -0.008, -0.15]} scale={[1.02, 0.68, 1.05]} castShadow>
        <sphereGeometry args={[0.068, 12, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </mesh>
      {/* Sculpted Emerald-Green High-Top Canvas Quarter & Heel Counter */}
      <mesh position={[0, 0.024, -0.005]} castShadow>
        <boxGeometry args={[0.136, 0.072, 0.215]} />
        <meshStandardMaterial color="#16a34a" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.068, 0.048]} castShadow>
        <cylinderGeometry args={[0.064, 0.068, 0.07, 12]} />
        <meshStandardMaterial color="#15803d" roughness={0.55} />
      </mesh>
      {/* White Padded Tongue & 3 Crossed Shoelace Bars */}
      <mesh position={[0, 0.052, -0.068]} rotation={[-0.45, 0, 0]}>
        <boxGeometry args={[0.088, 0.07, 0.028]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {[-0.08, -0.105, -0.13].map((lz, idx) => (
        <mesh key={idx} position={[0, 0.046 - idx * 0.01, lz]}>
          <boxGeometry args={[0.092, 0.012, 0.016]} />
          <meshStandardMaterial color="#ffffff" roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function SprinterCharacter({ charRefs }) {
  const hoodieTex = useMemo(() => createHoodieJacketTexture(), []);
  const denimTex = useMemo(() => createDenimJeansTexture(), []);
  const torsoGeo = useMemo(
    () =>
      buildAnatomicalLatheGeometry([
        [0.01, 0],
        [0.185, 0.01],
        [0.19, 0.14],
        [0.232, 0.34],
        [0.225, 0.46],
        [0.115, 0.51],
        [0.01, 0.515],
      ]),
    []
  );

  return (
    <group ref={charRefs.runnerRef} position={[0, 0, 0]}>
      <group ref={charRefs.runnerBodyRef}>
        {/* Denim Pelvis & Webbed Skate Belt with Metallic Silver Buckle */}
        <group position={[0, 0.78, 0]}>
          <mesh scale={[1.18, 0.82, 0.88]} castShadow>
            <sphereGeometry args={[0.19, 16, 12]} />
            <meshStandardMaterial map={denimTex} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.06, 0]} scale={[1.16, 1, 0.86]}>
            <cylinderGeometry args={[0.195, 0.195, 0.048, 16]} />
            <meshStandardMaterial color="#1c1917" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.06, -0.168]}>
            <boxGeometry args={[0.075, 0.056, 0.025]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.22} />
          </mesh>
        </group>

        {/* Upper Torso Pivot (Spine Counter-Twist + Breathing) */}
        <group ref={charRefs.runnerTorsoRef} position={[0, 0.84, 0]}>
          {/* Tapered V-Shape Hoodie & Jacket Shell */}
          <mesh geometry={torsoGeo} scale={[1.14, 1.0, 0.84]} castShadow>
            <meshStandardMaterial map={hoodieTex} roughness={0.55} />
          </mesh>
          {/* Draped 3D Hoodie Collar Hood resting Behind Neck + White Drawstrings */}
          <mesh position={[0, 0.49, 0.11]} rotation={[0.55, 0, 0]} castShadow>
            <torusGeometry args={[0.135, 0.058, 10, 18, Math.PI * 1.45]} />
            <meshStandardMaterial color="#0369a1" roughness={0.58} />
          </mesh>
          {[-0.035, 0.035].map((dx) => (
            <mesh key={dx} position={[dx, 0.4, -0.175]} rotation={[0.12, 0, 0]}>
              <cylinderGeometry args={[0.008, 0.009, 0.15, 6]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
          ))}

          {/* Contoured Street Backpack (Always Crisp in Chase View) */}
          <group ref={charRefs.backpackRef} position={[0, 0.28, 0.215]}>
            <mesh scale={[1, 1, 0.65]} castShadow>
              <capsuleGeometry args={[0.145, 0.2, 6, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.05, 0.095]} castShadow>
              <boxGeometry args={[0.21, 0.18, 0.05]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            {/* Bright Yellow Accent Zipper Strip & Top Handle */}
            <mesh position={[0, 0.02, 0.122]}>
              <boxGeometry args={[0.18, 0.022, 0.015]} />
              <meshStandardMaterial color="#facc15" roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.22, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.045, 0.012, 6, 12, Math.PI]} />
              <meshStandardMaterial color="#0284c7" />
            </mesh>
            {/* Spray Can tucked in Side Mesh Pocket */}
            <mesh position={[0.16, -0.05, 0.01]} rotation={[0, 0, -0.15]}>
              <cylinderGeometry args={[0.032, 0.032, 0.16, 10]} />
              <meshStandardMaterial color="#22c55e" metalness={0.35} roughness={0.3} />
            </mesh>
            <mesh position={[0.17, 0.04, 0.01]} rotation={[0, 0, -0.15]}>
              <cylinderGeometry args={[0.026, 0.026, 0.035, 10]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          </group>

          {/* Ergonomic Shoulder Straps wrapping over clavicles */}
          {[-0.14, 0.14].map((sx) => (
            <mesh key={sx} position={[sx, 0.36, 0]} rotation={[0.18, 0, 0]} scale={[0.7, 1, 1.45]}>
              <torusGeometry args={[0.165, 0.022, 8, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.55} />
            </mesh>
          ))}

          {/* Head & Expressive Face Pivot */}
          <group ref={charRefs.runnerHeadRef} position={[0, 0.54, -0.01]}>
            {/* Neck */}
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.068, 0.082, 0.12, 12]} />
              <meshStandardMaterial color={SKIN_SHADE} roughness={0.58} />
            </mesh>
            {/* Sculpted Cranium + Tapered Jaw */}
            <mesh position={[0, 0.185, 0]} castShadow>
              <sphereGeometry args={[0.175, 18, 16]} />
              <meshStandardMaterial color={SKIN_TONE} roughness={0.52} />
            </mesh>
            <mesh position={[0, 0.115, -0.025]} scale={[0.88, 0.72, 0.88]}>
              <sphereGeometry args={[0.145, 14, 12]} />
              <meshStandardMaterial color={SKIN_TONE} roughness={0.52} />
            </mesh>
            {/* Anatomically Placed Ears */}
            {[-0.168, 0.168].map((ex) => (
              <mesh key={ex} position={[ex, 0.18, 0.015]} scale={[0.42, 0.88, 0.58]}>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshStandardMaterial color={SKIN_SHADE} roughness={0.56} />
              </mesh>
            ))}
            {/* Sculpted Nose, Brows, Glossy Eyes & Confident Smile (-Z Front) */}
            <mesh position={[0, 0.175, -0.175]} rotation={[0.28, 0, 0]}>
              <capsuleGeometry args={[0.019, 0.032, 4, 8]} />
              <meshStandardMaterial color={SKIN_SHADE} roughness={0.5} />
            </mesh>
            {[-0.062, 0.062].map((ex) => (
              <group key={ex}>
                {/* Eyebrow */}
                <mesh position={[ex, 0.238, -0.154]} rotation={[0, 0, ex < 0 ? 0.14 : -0.14]}>
                  <boxGeometry args={[0.052, 0.015, 0.022]} />
                  <meshStandardMaterial color="#451a03" roughness={0.65} />
                </mesh>
                {/* Eye Sclera + Iris + Specular Catchlight */}
                <mesh position={[ex, 0.205, -0.156]} scale={[1.1, 0.9, 0.5]}>
                  <sphereGeometry args={[0.025, 10, 10]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.2} />
                </mesh>
                <mesh position={[ex, 0.205, -0.166]}>
                  <sphereGeometry args={[0.014, 10, 10]} />
                  <meshStandardMaterial color="#271306" roughness={0.15} />
                </mesh>
                <mesh position={[ex + 0.005, 0.212, -0.177]}>
                  <sphereGeometry args={[0.0045, 6, 6]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
            {/* Confident Smirk */}
            <mesh position={[0, 0.128, -0.155]} rotation={[0.18, 0, Math.PI]}>
              <torusGeometry args={[0.034, 0.007, 6, 12, Math.PI]} />
              <meshStandardMaterial color="#7f1d1d" />
            </mesh>

            {/* Textured Brown Hair Fringe (Front forehead + Sides + Rear Snapback Hair Tuft) */}
            <mesh position={[0, 0.245, -0.142]} rotation={[0.45, 0, 0]} scale={[1.15, 0.45, 0.55]}>
              <sphereGeometry args={[0.11, 12, 10]} />
              <meshStandardMaterial color="#451a03" roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.215, 0.165]}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial color="#451a03" roughness={0.78} />
            </mesh>

            {/* Iconic 6-Panel Red & White Snapback Cap (Backwards!) */}
            <mesh position={[0, 0.25, 0.008]} rotation={[-0.12, 0, 0]} castShadow>
              <sphereGeometry args={[0.186, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
              <meshStandardMaterial color="#dc2626" roughness={0.62} />
            </mesh>
            {/* White Front Cap Panel over Forehead (worn backwards = rear bill on +Z) */}
            <mesh position={[0, 0.258, 0.008]} rotation={[-0.12, 0, 0]}>
              <sphereGeometry args={[0.188, 12, 10, Math.PI * 1.22, Math.PI * 0.56, 0.08, Math.PI * 0.42]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.55} />
            </mesh>
            {/* Curved Visor Bill pointing Backwards (+Z) */}
            <mesh position={[0, 0.228, 0.168]} rotation={[0.12, 0, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.145, 0.022, 16, 1, false, -Math.PI * 0.48, Math.PI * 0.96]} />
              <meshStandardMaterial color="#991b1b" roughness={0.5} />
            </mesh>
            {/* Sport Visor Sunglasses propped on Brow */}
            <group position={[0, 0.285, -0.11]} rotation={[-0.55, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.25, 0.052, 0.032]} />
                <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.4} />
              </mesh>
              {[-0.062, 0.062].map((lx) => (
                <mesh key={lx} position={[lx, 0, -0.014]}>
                  <boxGeometry args={[0.092, 0.038, 0.012]} />
                  <meshStandardMaterial color="#0284c7" metalness={0.85} roughness={0.12} />
                </mesh>
              ))}
            </group>
          </group>

          {/* Two-Segment Left & Right Arms (Seamless Shoulder + Hoodie Sleeve + Bare Forearm + Wristband + Hand) */}
          <group ref={charRefs.runnerArmLRef} position={[-0.275, 0.43, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.078, 12, 10]} />
              <meshStandardMaterial color="#0284c7" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <cylinderGeometry args={[0.072, 0.058, 0.24, 12]} />
              <meshStandardMaterial color="#0284c7" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.24, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 0.035, 12]} />
              <meshStandardMaterial color="#bae6fd" roughness={0.6} />
            </mesh>
            <group ref={charRefs.runnerForeArmLRef} position={[0, -0.26, 0]}>
              <mesh>
                <sphereGeometry args={[0.052, 10, 10]} />
                <meshStandardMaterial color={SKIN_TONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.105, 0]} castShadow>
                <cylinderGeometry args={[0.05, 0.038, 0.21, 10]} />
                <meshStandardMaterial color={SKIN_TONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.195, 0]}>
                <cylinderGeometry args={[0.043, 0.043, 0.038, 10]} />
                <meshStandardMaterial color="#dc2626" roughness={0.5} />
              </mesh>
              <mesh position={[0, -0.245, -0.01]} scale={[0.8, 1.08, 1.05]}>
                <sphereGeometry args={[0.048, 10, 10]} />
                <meshStandardMaterial color={SKIN_SHADE} roughness={0.55} />
              </mesh>
            </group>
          </group>

          <group ref={charRefs.runnerArmRRef} position={[0.275, 0.43, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.078, 12, 10]} />
              <meshStandardMaterial color="#0284c7" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <cylinderGeometry args={[0.072, 0.058, 0.24, 12]} />
              <meshStandardMaterial color="#0284c7" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.24, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 0.035, 12]} />
              <meshStandardMaterial color="#bae6fd" roughness={0.6} />
            </mesh>
            <group ref={charRefs.runnerForeArmRRef} position={[0, -0.26, 0]}>
              <mesh>
                <sphereGeometry args={[0.052, 10, 10]} />
                <meshStandardMaterial color={SKIN_TONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.105, 0]} castShadow>
                <cylinderGeometry args={[0.05, 0.038, 0.21, 10]} />
                <meshStandardMaterial color={SKIN_TONE} roughness={0.52} />
              </mesh>
              <mesh position={[0, -0.195, 0]}>
                <cylinderGeometry args={[0.043, 0.043, 0.038, 10]} />
                <meshStandardMaterial color="#0f172a" roughness={0.45} />
              </mesh>
              <mesh position={[0, -0.245, -0.01]} scale={[0.8, 1.08, 1.05]}>
                <sphereGeometry args={[0.048, 10, 10]} />
                <meshStandardMaterial color={SKIN_SHADE} roughness={0.55} />
              </mesh>
            </group>
          </group>

          {/* Twin Rocket Jetpack + Thruster Plumes */}
          <group ref={charRefs.jetpackRef} position={[0, 0.14, 0.34]} visible={false}>
            {[-0.12, 0.12].map((jx) => (
              <mesh key={jx} position={[jx, 0, 0]}>
                <cylinderGeometry args={[0.088, 0.105, 0.52, 12]} />
                <meshStandardMaterial color="#db2777" metalness={0.45} roughness={0.3} />
              </mesh>
            ))}
            <mesh ref={charRefs.jetFlameLRef} position={[-0.12, -0.45, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.11, 0.52, 8]} />
              <meshBasicMaterial color="#fbbf24" />
            </mesh>
            <mesh ref={charRefs.jetFlameRRef} position={[0.12, -0.45, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.11, 0.52, 8]} />
              <meshBasicMaterial color="#f97316" />
            </mesh>
          </group>
        </group>

        {/* Two-Segment Left & Right Denim Legs (Hip Socket -> Denim Thigh -> Knee -> Cuffed Calf -> Multi-Part Sneakers) */}
        <group ref={charRefs.runnerLegLRef} position={[-0.125, 0.78, 0]}>
          <mesh>
            <sphereGeometry args={[0.088, 12, 10]} />
            <meshStandardMaterial map={denimTex} roughness={0.65} />
          </mesh>
          <mesh position={[0, -0.19, 0]} castShadow>
            <cylinderGeometry args={[0.088, 0.072, 0.36, 12]} />
            <meshStandardMaterial map={denimTex} roughness={0.65} />
          </mesh>
          <group ref={charRefs.runnerShinLRef} position={[0, -0.38, 0]}>
            <mesh>
              <sphereGeometry args={[0.074, 12, 10]} />
              <meshStandardMaterial map={denimTex} roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.15, 0]} castShadow>
              <cylinderGeometry args={[0.072, 0.056, 0.28, 12]} />
              <meshStandardMaterial map={denimTex} roughness={0.65} />
            </mesh>
            <mesh position={[0, -0.295, 0]}>
              <cylinderGeometry args={[0.064, 0.064, 0.048, 12]} />
              <meshStandardMaterial color="#93c5fd" roughness={0.7} />
            </mesh>
            <mesh position={[0, -0.33, 0]}>
              <cylinderGeometry args={[0.052, 0.048, 0.055, 10]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.6} />
            </mesh>
            <group ref={charRefs.shoeLRef} position={[0, -0.355, 0]}>
              <SneakerMesh />
            </group>
          </group>
        </group>

        <group ref={charRefs.runnerLegRRef} position={[0.125, 0.78, 0]}>
          <mesh>
            <sphereGeometry args={[0.088, 12, 10]} />
            <meshStandardMaterial map={denimTex} roughness={0.65} />
          </mesh>
          <mesh position={[0, -0.19, 0]} castShadow>
            <cylinderGeometry args={[0.088, 0.072, 0.36, 12]} />
            <meshStandardMaterial map={denimTex} roughness={0.65} />
          </mesh>
          <group ref={charRefs.runnerShinRRef} position={[0, -0.38, 0]}>
            <mesh>
              <sphereGeometry args={[0.074, 12, 10]} />
              <meshStandardMaterial map={denimTex} roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.15, 0]} castShadow>
              <cylinderGeometry args={[0.072, 0.056, 0.28, 12]} />
              <meshStandardMaterial map={denimTex} roughness={0.65} />
            </mesh>
            <mesh position={[0, -0.295, 0]}>
              <cylinderGeometry args={[0.064, 0.064, 0.048, 12]} />
              <meshStandardMaterial color="#93c5fd" roughness={0.7} />
            </mesh>
            <mesh position={[0, -0.33, 0]}>
              <cylinderGeometry args={[0.052, 0.048, 0.055, 10]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.6} />
            </mesh>
            <group ref={charRefs.shoeRRef} position={[0, -0.355, 0]}>
              <SneakerMesh />
            </group>
          </group>
        </group>
      </group>

      {/* Neon Surf Hoverboard */}
      <group ref={charRefs.boardMeshRef} position={[0, 0.08, 0]} visible={false}>
        <mesh>
          <boxGeometry args={[0.46, 0.08, 1.42]} />
          <meshStandardMaterial color="#7c3aed" emissive="#a855f7" emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[0.3, 0.03, 1.2]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
      </group>

      {/* Coin Magnet Halo */}
      <mesh ref={charRefs.magnetRingRef} position={[0, 0.95, 0]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[0.68, 0.05, 8, 24]} />
        <meshBasicMaterial color="#0284c7" />
      </mesh>
    </group>
  );
}

function ChaserSquad({ charRefs }) {
  const vestTex = useMemo(() => createInspectorVestTexture(), []);
  const guardTorsoGeo = useMemo(
    () =>
      buildAnatomicalLatheGeometry([
        [0.01, 0],
        [0.245, 0.02],
        [0.28, 0.16],
        [0.275, 0.34],
        [0.245, 0.48],
        [0.13, 0.54],
        [0.01, 0.545],
      ]),
    []
  );
  const dogChestGeo = useMemo(
    () =>
      buildAnatomicalLatheGeometry([
        [0.01, -0.26],
        [0.115, -0.18],
        [0.13, 0],
        [0.17, 0.14],
        [0.145, 0.25],
        [0.01, 0.27],
      ]),
    []
  );

  return (
    <group ref={charRefs.chaserRef} position={[0, 0, 3.8]}>
      {/* Burly Transit Inspector Guard */}
      <group ref={charRefs.chaserBodyRef}>
        {/* Heavy Duty Trousers Pelvis + Leather Utility Belt & Radio */}
        <group position={[0, 0.78, 0]}>
          <mesh scale={[1.25, 0.86, 1.02]} castShadow>
            <sphereGeometry args={[0.23, 16, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.07, 0]} scale={[1.22, 1, 1.0]}>
            <cylinderGeometry args={[0.245, 0.245, 0.068, 16]} />
            <meshStandardMaterial color="#18181b" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.07, -0.24]}>
            <boxGeometry args={[0.09, 0.068, 0.03]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.22} />
          </mesh>
          {/* Walkie-Talkie Holster on Hip */}
          <mesh position={[-0.29, 0.08, 0.04]}>
            <boxGeometry args={[0.055, 0.12, 0.06]} />
            <meshStandardMaterial color="#090d16" />
          </mesh>
          <mesh position={[-0.29, 0.17, 0.04]}>
            <cylinderGeometry args={[0.008, 0.012, 0.1, 6]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        </group>

        {/* Burly Upper Torso with Hi-Vis Vest */}
        <group position={[0, 0.84, 0]}>
          <mesh geometry={guardTorsoGeo} scale={[1.18, 1.02, 1.0]} castShadow>
            <meshStandardMaterial map={vestTex} roughness={0.55} />
          </mesh>

          {/* Guard Head: Rounded Jaw + Mustache + Stern Brows + Peaked Transit Cap */}
          <group position={[0, 0.56, -0.02]}>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.095, 0.11, 0.1, 12]} />
              <meshStandardMaterial color={GUARD_SKIN} roughness={0.58} />
            </mesh>
            <mesh position={[0, 0.19, 0]} scale={[1.05, 1.02, 1.0]} castShadow>
              <sphereGeometry args={[0.195, 16, 14]} />
              <meshStandardMaterial color={GUARD_SKIN} roughness={0.56} />
            </mesh>
            {[-0.19, 0.19].map((ex) => (
              <mesh key={ex} position={[ex, 0.18, 0.02]} scale={[0.42, 0.82, 0.55]}>
                <sphereGeometry args={[0.055, 10, 10]} />
                <meshStandardMaterial color="#d48c6a" roughness={0.6} />
              </mesh>
            ))}
            {/* Bulbous Rose Nose */}
            <mesh position={[0, 0.175, -0.198]}>
              <sphereGeometry args={[0.036, 10, 10]} />
              <meshStandardMaterial color="#dc7c62" roughness={0.5} />
            </mesh>
            {/* Bushy Brown Handlebar Mustache */}
            {[-0.048, 0.048].map((mx) => (
              <mesh key={mx} position={[mx, 0.132, -0.182]} rotation={[0, 0, mx < 0 ? 0.28 : -0.28]} scale={[1.35, 0.72, 0.8]}>
                <sphereGeometry args={[0.04, 10, 10]} />
                <meshStandardMaterial color="#6b3410" roughness={0.82} />
              </mesh>
            ))}
            {/* Stern Eyes + Furrowed Brows */}
            {[-0.068, 0.068].map((ex) => (
              <group key={ex}>
                <mesh position={[ex, 0.245, -0.175]} rotation={[0, 0, ex < 0 ? -0.22 : 0.22]}>
                  <boxGeometry args={[0.062, 0.022, 0.026]} />
                  <meshStandardMaterial color="#451a03" roughness={0.8} />
                </mesh>
                <mesh position={[ex, 0.21, -0.176]}>
                  <sphereGeometry args={[0.024, 10, 10]} />
                  <meshStandardMaterial color="#ffffff" />
                </mesh>
                <mesh position={[ex, 0.21, -0.194]}>
                  <sphereGeometry args={[0.013, 8, 8]} />
                  <meshStandardMaterial color="#1e293b" />
                </mesh>
              </group>
            ))}
            {/* Official Peaked Transit Inspector Cap + Gold Shield Emblem */}
            <mesh position={[0, 0.305, 0.01]} castShadow>
              <cylinderGeometry args={[0.215, 0.19, 0.125, 16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.245, -0.16]} rotation={[0.16, 0, 0]}>
              <cylinderGeometry args={[0.17, 0.185, 0.022, 16, 1, false, Math.PI * 0.55, Math.PI * 0.9]} />
              <meshStandardMaterial color="#020617" metalness={0.35} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.305, -0.198]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.036, 0.036, 0.018, 12]} />
              <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>

          {/* Left Two-Segment Articulated Guard Arm */}
          <group ref={charRefs.chaserArmLRef} position={[-0.33, 0.44, 0]}>
            <mesh>
              <sphereGeometry args={[0.082, 10, 10]} />
              <meshStandardMaterial color="#172554" />
            </mesh>
            <mesh position={[0, -0.12, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.065, 0.22, 10]} />
              <meshStandardMaterial color="#172554" />
            </mesh>
            <group ref={charRefs.chaserForeArmLRef} position={[0, -0.24, 0]}>
              <mesh position={[0, -0.1, 0]}>
                <cylinderGeometry args={[0.058, 0.046, 0.2, 10]} />
                <meshStandardMaterial color={GUARD_SKIN} />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <sphereGeometry args={[0.052, 10, 10]} />
                <meshStandardMaterial color={GUARD_SKIN} />
              </mesh>
            </group>
          </group>

          {/* Right Two-Segment Guard Arm gripping Heavy Metallic Flashlight */}
          <group ref={charRefs.chaserArmRRef} position={[0.33, 0.44, 0]}>
            <mesh>
              <sphereGeometry args={[0.082, 10, 10]} />
              <meshStandardMaterial color="#172554" />
            </mesh>
            <mesh position={[0, -0.12, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.065, 0.22, 10]} />
              <meshStandardMaterial color="#172554" />
            </mesh>
            <group ref={charRefs.chaserForeArmRRef} position={[0, -0.24, 0]}>
              <mesh position={[0, -0.1, 0]}>
                <cylinderGeometry args={[0.058, 0.046, 0.2, 10]} />
                <meshStandardMaterial color={GUARD_SKIN} />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <sphereGeometry args={[0.052, 10, 10]} />
                <meshStandardMaterial color={GUARD_SKIN} />
              </mesh>
              {/* Guard Flashlight with Glowing Warm Lens */}
              <group position={[0, -0.24, -0.12]} rotation={[Math.PI * 0.42, 0, 0]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.032, 0.028, 0.28, 10]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.28} />
                </mesh>
                <mesh position={[0, -0.15, 0]}>
                  <cylinderGeometry args={[0.048, 0.032, 0.06, 10]} />
                  <meshStandardMaterial color="#334155" metalness={0.7} />
                </mesh>
                <mesh position={[0, -0.182, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.01, 10]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* Two-Segment Left & Right Inspector Legs + Thick Patrol Boots */}
        <group ref={charRefs.chaserLegLRef} position={[-0.14, 0.78, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.08, 0.36, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.65} />
          </mesh>
          <group ref={charRefs.chaserShinLRef} position={[0, -0.37, 0]}>
            <mesh>
              <sphereGeometry args={[0.08, 10, 10]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0, -0.16, 0]} castShadow>
              <cylinderGeometry args={[0.078, 0.065, 0.32, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.65} />
            </mesh>
            <mesh ref={charRefs.bootLRef} position={[0, -0.35, -0.05]} castShadow>
              <boxGeometry args={[0.16, 0.11, 0.31]} />
              <meshStandardMaterial color="#020617" roughness={0.35} />
            </mesh>
          </group>
        </group>

        <group ref={charRefs.chaserLegRRef} position={[0.14, 0.78, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.08, 0.36, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.65} />
          </mesh>
          <group ref={charRefs.chaserShinRRef} position={[0, -0.37, 0]}>
            <mesh>
              <sphereGeometry args={[0.08, 10, 10]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0, -0.16, 0]} castShadow>
              <cylinderGeometry args={[0.078, 0.065, 0.32, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.65} />
            </mesh>
            <mesh ref={charRefs.bootRRef} position={[0, -0.35, -0.05]} castShadow>
              <boxGeometry args={[0.16, 0.11, 0.31]} />
              <meshStandardMaterial color="#020617" roughness={0.35} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Articulated 4-Legged Galloping Guard Hound */}
      <group ref={charRefs.dogGroupRef} position={[0.74, 0.42, -0.22]}>
        <group ref={charRefs.dogBodyRef}>
          {/* Muscular Boxer/Shepherd Chest-to-Flank Torso */}
          <mesh geometry={dogChestGeo} rotation={[-Math.PI / 2, 0, 0]} castShadow>
            <meshStandardMaterial color="#7c3614" roughness={0.65} />
          </mesh>
          {/* Warm Tan Chest Blaze */}
          <mesh position={[0, -0.04, -0.18]} scale={[0.9, 1.15, 0.65]}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial color="#d6a370" roughness={0.7} />
          </mesh>
          {/* Sculpted Hound Head + Snout + Ears + Wet Black Nose + Red Collar */}
          <group position={[0, 0.16, -0.29]}>
            <mesh castShadow>
              <sphereGeometry args={[0.135, 12, 12]} />
              <meshStandardMaterial color="#61280c" roughness={0.68} />
            </mesh>
            {/* Dark Muzzle & Black Wet Nose */}
            <mesh position={[0, -0.03, -0.13]} scale={[0.85, 0.78, 1.15]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial color="#2c1509" roughness={0.65} />
            </mesh>
            <mesh position={[0, -0.005, -0.205]}>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshStandardMaterial color="#0a0a0a" roughness={0.18} />
            </mesh>
            {/* Pink Panting Tongue */}
            <mesh position={[0, -0.068, -0.15]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.036, 0.055, 0.015]} />
              <meshStandardMaterial color="#fb7185" roughness={0.4} />
            </mesh>
            {/* Glossy Dark Eyes & Expressive Tan Eyebrow Dots */}
            {[-0.055, 0.055].map((ex) => (
              <group key={ex}>
                <mesh position={[ex, 0.035, -0.112]}>
                  <sphereGeometry args={[0.018, 8, 8]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.15} />
                </mesh>
                <mesh position={[ex, 0.068, -0.105]}>
                  <sphereGeometry args={[0.016, 6, 6]} />
                  <meshStandardMaterial color="#d6a370" />
                </mesh>
              </group>
            ))}
            {/* Floppy Alert Hound Ears */}
            {[-0.125, 0.125].map((ex) => (
              <mesh key={ex} position={[ex, 0.04, 0.01]} rotation={[0.15, 0, ex < 0 ? 0.35 : -0.35]}>
                <capsuleGeometry args={[0.032, 0.09, 4, 6]} />
                <meshStandardMaterial color="#451a03" roughness={0.75} />
              </mesh>
            ))}
          </group>
          {/* Red Studded Collar + Brass ID Tag */}
          <mesh position={[0, 0.07, -0.19]} rotation={[0.45, 0, 0]}>
            <torusGeometry args={[0.125, 0.022, 8, 16]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.055, -0.25]}>
            <cylinderGeometry args={[0.025, 0.025, 0.01, 10]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
          </mesh>
          {/* Wagging Curved Hound Tail */}
          <mesh ref={charRefs.dogTailRef} position={[0, 0.09, 0.25]} rotation={[-0.65, 0, 0]}>
            <capsuleGeometry args={[0.026, 0.2, 4, 8]} />
            <meshStandardMaterial color="#451a03" />
          </mesh>

          {/* 4 Individual Galloping Dog Legs + Dark Paws */}
          <group ref={charRefs.dogLegFLRef} position={[-0.105, -0.08, -0.14]}>
            <mesh position={[0, -0.14, 0]}>
              <capsuleGeometry args={[0.042, 0.2, 4, 8]} />
              <meshStandardMaterial color="#61280c" />
            </mesh>
            <mesh position={[0, -0.29, -0.02]}>
              <sphereGeometry args={[0.044, 8, 8]} />
              <meshStandardMaterial color="#2c1509" />
            </mesh>
          </group>
          <group ref={charRefs.dogLegFRRef} position={[0.105, -0.08, -0.14]}>
            <mesh position={[0, -0.14, 0]}>
              <capsuleGeometry args={[0.042, 0.2, 4, 8]} />
              <meshStandardMaterial color="#61280c" />
            </mesh>
            <mesh position={[0, -0.29, -0.02]}>
              <sphereGeometry args={[0.044, 8, 8]} />
              <meshStandardMaterial color="#2c1509" />
            </mesh>
          </group>
          <group ref={charRefs.dogLegBLRef} position={[-0.105, -0.08, 0.14]}>
            <mesh position={[0, -0.14, 0]}>
              <capsuleGeometry args={[0.046, 0.2, 4, 8]} />
              <meshStandardMaterial color="#61280c" />
            </mesh>
            <mesh position={[0, -0.29, -0.02]}>
              <sphereGeometry args={[0.044, 8, 8]} />
              <meshStandardMaterial color="#2c1509" />
            </mesh>
          </group>
          <group ref={charRefs.dogLegBRRef} position={[0.105, -0.08, 0.14]}>
            <mesh position={[0, -0.14, 0]}>
              <capsuleGeometry args={[0.046, 0.2, 4, 8]} />
              <meshStandardMaterial color="#61280c" />
            </mesh>
            <mesh position={[0, -0.29, -0.02]}>
              <sphereGeometry args={[0.044, 8, 8]} />
              <meshStandardMaterial color="#2c1509" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

function sampleHumanSprintLeg(phase, strideScale = 1.0) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const thighX = (s * 0.92 + 0.08) * strideScale;
  const recoverySnap = Math.max(0, c);
  const rearFold = Math.max(0, -s) * 0.34;
  const shockAbsorb = Math.max(0, s) * Math.max(0, -c) * 0.24;
  const shinX = (-0.1 - recoverySnap * 1.18 - rearFold - shockAbsorb) * strideScale;
  const ankleX = (s < 0 ? -s * 0.56 : -s * 0.24) * strideScale;
  return { thighX, shinX, ankleX };
}

function sampleHumanSprintArm(phase, sideSign, swingScale = 1.0) {
  const s = Math.sin(phase);
  const armX = (s * 0.92 - 0.1) * swingScale;
  const armZ = sideSign * (0.14 + Math.max(0, -s) * 0.09);
  const foreArmX = 0.78 + (s + 1) * 0.38;
  const foreArmY = sideSign * (0.1 + Math.max(0, s) * 0.22);
  return { armX, armZ, foreArmX, foreArmY };
}

function SubwayWorldScene({
  engineRef,
  queuedInputsRef,
  running,
  paused,
  onSyncHud,
  onGameEvent,
}) {
  const { camera } = useThree();
  const trainSideTex = useMemo(() => createTrainSideTexture(), []);
  const rampTex = useMemo(() => createRampHazardTexture(), []);
  const buildingTex = useMemo(() => createSkylineBuildingTexture(), []);

  const squashYRef = useRef(1);
  const runnerYawRef = useRef(-2.65);
  const prevStepHalfRef = useRef(0);
  const runnerShadowRef = useRef(null);

  const runnerRef = useRef(null);
  const runnerBodyRef = useRef(null);
  const runnerTorsoRef = useRef(null);
  const backpackRef = useRef(null);
  const runnerHeadRef = useRef(null);
  const runnerLegLRef = useRef(null);
  const runnerLegRRef = useRef(null);
  const runnerShinLRef = useRef(null);
  const runnerShinRRef = useRef(null);
  const runnerArmLRef = useRef(null);
  const runnerArmRRef = useRef(null);
  const runnerForeArmLRef = useRef(null);
  const runnerForeArmRRef = useRef(null);
  const shoeLRef = useRef(null);
  const shoeRRef = useRef(null);
  const boardMeshRef = useRef(null);
  const jetpackRef = useRef(null);
  const jetFlameLRef = useRef(null);
  const jetFlameRRef = useRef(null);
  const magnetRingRef = useRef(null);

  const chaserRef = useRef(null);
  const chaserBodyRef = useRef(null);
  const chaserLegLRef = useRef(null);
  const chaserLegRRef = useRef(null);
  const chaserShinLRef = useRef(null);
  const chaserShinRRef = useRef(null);
  const bootLRef = useRef(null);
  const bootRRef = useRef(null);
  const chaserArmLRef = useRef(null);
  const chaserForeArmLRef = useRef(null);
  const chaserArmRRef = useRef(null);
  const chaserForeArmRRef = useRef(null);
  const dogGroupRef = useRef(null);
  const dogBodyRef = useRef(null);
  const dogLegFLRef = useRef(null);
  const dogLegFRRef = useRef(null);
  const dogLegBLRef = useRef(null);
  const dogLegBRRef = useRef(null);
  const dogTailRef = useRef(null);

  const charRefs = useMemo(
    () => ({
      runnerRef,
      runnerBodyRef,
      runnerTorsoRef,
      backpackRef,
      runnerHeadRef,
      runnerLegLRef,
      runnerLegRRef,
      runnerShinLRef,
      runnerShinRRef,
      runnerArmLRef,
      runnerArmRRef,
      runnerForeArmLRef,
      runnerForeArmRRef,
      shoeLRef,
      shoeRRef,
      boardMeshRef,
      jetpackRef,
      jetFlameLRef,
      jetFlameRRef,
      magnetRingRef,
      chaserRef,
      chaserBodyRef,
      chaserLegLRef,
      chaserLegRRef,
      chaserShinLRef,
      chaserShinRRef,
      bootLRef,
      bootRRef,
      chaserArmLRef,
      chaserForeArmLRef,
      chaserArmRRef,
      chaserForeArmRRef,
      dogGroupRef,
      dogBodyRef,
      dogLegFLRef,
      dogLegFRRef,
      dogLegBLRef,
      dogLegBRRef,
      dogTailRef,
    }),
    []
  );

  const trainGroupRefs = useRef([]);
  const trainRampRefs = useRef([]);
  const trainBeamRefs = useRef([]);
  const trainBodyMats = useRef([]);
  const trainAccentMats = useRef([]);
  const barrierLowRefs = useRef([]);
  const barrierHighRefs = useRef([]);
  const pillarRefs = useRef([]);
  const stationRefs = useRef([]);
  const treeRefs = useRef([]);
  const buildingRefs = useRef([]);
  const coinInstRef = useRef(null);
  const pickupRefs = useRef([]);
  const [pickupKinds, setPickupKinds] = useState(['jetpack', 'magnet', 'board']);
  const prevPickupSigRef = useRef('');
  const particleInstRef = useRef(null);

  const particlesRef = useRef([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const prevSnapRef = useRef('');

  const emitBurst = useCallback((x, y, z, color, count = 16) => {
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
        vy: 0.05 + Math.random() * 0.18,
        vz: Math.sin(angle) * spd,
        life: 1.0,
        decay: 0.036 + Math.random() * 0.02,
        size: 0.12 + Math.random() * 0.1,
        color,
      });
    }
  }, []);

  const emitStepDust = useCallback((x, y, z, count = 3) => {
    const pool = particlesRef.current;
    for (let i = 0; i < count; i++) {
      if (pool.length >= MAX_PARTICLES) pool.shift();
      pool.push({
        x: x + (Math.random() - 0.5) * 0.14,
        y: y + 0.04,
        z: z + 0.12 + Math.random() * 0.12,
        vx: (Math.random() - 0.5) * 0.04,
        vy: 0.025 + Math.random() * 0.055,
        vz: 0.14 + Math.random() * 0.16,
        life: 0.85,
        decay: 0.065 + Math.random() * 0.03,
        size: 0.08 + Math.random() * 0.05,
        color: '#cbd5e1',
      });
    }
  }, []);

  useFrame((state, delta) => {
    const sim = engineRef.current;
    if (!sim) return;
    const { engine } = sim;
    const t = state.clock.elapsedTime;

    if (running && !paused && !engine.dead) {
      const q = queuedInputsRef.current;
      const events = sim.step(delta * 1000, {
        leftOnce: q.left,
        rightOnce: q.right,
        upOnce: q.up,
        downOnce: q.down,
      });
      q.left = false;
      q.right = false;
      q.up = false;
      q.down = false;

      for (const ev of events) {
        if (ev.type === 'swipe') SFX.laneSwipe();
        else if (ev.type === 'jump') {
          SFX.jump();
          squashYRef.current = 1.18;
        } else if (ev.type === 'roll') SFX.rollSlide();
        else if (ev.type === 'land') {
          SFX.land();
          squashYRef.current = 0.78;
          emitBurst(ev.x, ev.y + 0.05, 0, '#94a3b8', 8);
        } else if (ev.type === 'coin') {
          SFX.coinCollect();
          emitBurst(ev.x, ev.y, ev.z, '#fbbf24', 5);
        } else if (ev.type === 'powerup') {
          if (ev.powerType === 'jetpack') SFX.jetpackBoost();
          else SFX.powerup();
          emitBurst(engine.player.x, engine.player.y + 0.8, 0, '#06b6d4', 18);
        } else if (ev.type === 'stumble') {
          SFX.stumbleHit();
          emitBurst(engine.player.x, 0.8, 0, '#ef4444', 12);
        } else if (ev.type === 'boardSave') {
          SFX.explosion();
          emitBurst(engine.player.x, 1.0, 0, '#7c3aed', 28);
        }
        onGameEvent(ev);
      }

      const p = engine.player;
      const snap = {
        score: Math.floor(engine.score),
        coins: engine.coinsCollected,
        multiplier: engine.multiplier,
        stumbled: p.stumbleTimer > 0,
        jetpackPct: Math.round((p.jetpackTimer / POWERUP_TYPES.jetpack.duration) * 100),
        sneakerPct: Math.round((p.sneakerTimer / POWERUP_TYPES.sneakers.duration) * 100),
        magnetPct: Math.round((p.magnetTimer / POWERUP_TYPES.magnet.duration) * 100),
        multPct: Math.round((p.multTimer / POWERUP_TYPES.mult.duration) * 100),
        boardPct: Math.round((p.boardTimer / POWERUP_TYPES.board.duration) * 100),
      };
      const key = JSON.stringify(snap);
      if (key !== prevSnapRef.current) {
        prevSnapRef.current = key;
        onSyncHud(snap);
      }

      const pkSig = [0, 1, 2].map((i) => engine.pickups[i]?.type || '').join('|');
      if (pkSig !== prevPickupSigRef.current) {
        prevPickupSigRef.current = pkSig;
        setPickupKinds([
          engine.pickups[0]?.type || 'jetpack',
          engine.pickups[1]?.type || 'magnet',
          engine.pickups[2]?.type || 'board',
        ]);
      }
    }

    const p = engine.player;
    const isIntroShowcase = !running && !paused && !engine.dead && engine.distance < 0.05;
    squashYRef.current += (1 - squashYRef.current) * Math.min(1, delta * 12);

    const ph = p.runPhase;
    const speedRatio = Math.max(0, Math.min(1, (engine.speed - 0.39) / 0.35));
    const floorBase = p.onTrainRoof ? SUBWAY_TRAIN_ROOF_Y : 0;
    const heightAboveFloor = Math.max(0, p.y - floorBase);
    const groundedSprint =
      running && !paused && !engine.dead && heightAboveFloor <= 0.1 && p.boardTimer <= 0 && p.jetpackTimer <= 0;

    // Alternating Footstrike Ballast Dust Puffs & Slide Dust Stream
    const stepHalf = Math.floor(ph / Math.PI);
    if (groundedSprint && p.rollTimer <= 0 && stepHalf !== prevStepHalfRef.current) {
      prevStepHalfRef.current = stepHalf;
      const footX = stepHalf % 2 === 0 ? -0.13 : 0.13;
      emitStepDust(p.x + footX, floorBase, 0.18, 3);
    }
    if (groundedSprint && p.rollTimer > 0 && Math.random() < 0.55) {
      emitStepDust(p.x, floorBase, 0.15, 2);
    }

    // Contact Shadow grounded onto Ballast or Train Roof
    if (runnerShadowRef.current) {
      runnerShadowRef.current.visible = !engine.dead;
      const shScale = Math.max(0.32, 1 - heightAboveFloor * 0.12);
      runnerShadowRef.current.position.set(p.x, floorBase + 0.025, 0);
      runnerShadowRef.current.scale.set(shScale, shScale, 1);
    }

    // 1. Kinetic Two-Joint Sprinter Biomechanics (Flight, Push-Off Ankles, Pelvic Sway & Spine Twist!)
    const targetYaw = isIntroShowcase ? -2.65 + Math.sin(t * 1.1) * 0.12 : 0;
    runnerYawRef.current += (targetYaw - runnerYawRef.current) * Math.min(1, delta * 10);

    if (runnerRef.current) {
      const blink = p.invulnTimer > 0 && Math.floor(t * 22) % 2 === 0;
      runnerRef.current.visible = !engine.dead && !blink;
      const strideBob = isIntroShowcase
        ? Math.sin(t * 2.4) * 0.02
        : heightAboveFloor <= 0.06 && p.rollTimer <= 0 && p.boardTimer <= 0
          ? Math.pow(Math.abs(Math.sin(ph)), 0.72) * 0.125
          : 0;
      const stumbleWobble = p.stumbleTimer > 228 ? Math.sin(t * 28) * 0.14 : 0;
      runnerRef.current.position.set(p.x, p.y + strideBob, 0);
      runnerRef.current.rotation.set(0, runnerYawRef.current, p.tilt + stumbleWobble);
      runnerRef.current.scale.set(
        1 / Math.sqrt(squashYRef.current),
        squashYRef.current,
        1 / Math.sqrt(squashYRef.current)
      );
    }

    const rollT = p.rollTimer > 0 ? 1 - p.rollTimer / 38 : 0;
    const isRolling = p.rollTimer > 0;
    const rollTuck = isRolling ? Math.sin(Math.min(1, rollT * 1.15) * Math.PI) : 0;

    if (runnerBodyRef.current) {
      if (isRolling) {
        runnerBodyRef.current.rotation.set(-rollT * Math.PI * 2, 0, 0);
        runnerBodyRef.current.position.set(0, -0.26, 0);
      } else {
        const pitchLean = isIntroShowcase
          ? 0.03
          : p.jetpackTimer > 0
            ? 0.38
            : p.boardTimer > 0
              ? 0.22
              : 0.15 + speedRatio * 0.16 + Math.cos(ph * 2) * 0.035;
        const hipRollZ = isIntroShowcase || p.boardTimer > 0 || heightAboveFloor > 0.2 ? 0 : Math.cos(ph) * 0.055;
        const hipShiftX = isIntroShowcase || p.boardTimer > 0 || heightAboveFloor > 0.2 ? 0 : -Math.sin(ph) * 0.032;
        runnerBodyRef.current.rotation.set(pitchLean, p.boardTimer > 0 ? 0.65 : 0, hipRollZ);
        runnerBodyRef.current.position.set(hipShiftX, p.boardTimer > 0 ? 0.14 : 0, 0);
      }
    }

    if (runnerTorsoRef.current) {
      const spineTwist = isIntroShowcase
        ? Math.sin(t * 1.4) * 0.05
        : isRolling
          ? 0
          : p.boardTimer > 0
            ? -0.24
            : Math.sin(ph) * 0.17;
      const shoulderRock = isIntroShowcase || isRolling || heightAboveFloor > 0.2 ? 0 : -Math.cos(ph) * 0.068;
      runnerTorsoRef.current.rotation.set(0, spineTwist, shoulderRock);
      runnerTorsoRef.current.position.y = 0.84 + (isIntroShowcase ? Math.sin(t * 2.4) * 0.012 : 0);
    }

    if (backpackRef.current) {
      const packBounce = isIntroShowcase ? Math.sin(t * 2.4) * 0.005 : Math.sin(ph * 2 - 0.9) * 0.024;
      backpackRef.current.position.y = 0.28 + packBounce;
      backpackRef.current.rotation.z = isIntroShowcase ? 0 : -Math.sin(ph) * 0.055;
    }

    if (runnerHeadRef.current) {
      const lookBack = p.stumbleTimer > 0 ? Math.sin(t * 14) * 0.32 : 0;
      const headCounter = isIntroShowcase ? Math.sin(t * 1.6) * 0.12 : -(runnerTorsoRef.current?.rotation.y || 0) * 0.78;
      const headPitch = isRolling ? 0.55 * rollTuck : isIntroShowcase ? -0.04 : -0.05 - speedRatio * 0.08;
      runnerHeadRef.current.rotation.set(headPitch, headCounter + lookBack, 0);
    }

    const inAir = p.jetpackTimer > 0 || heightAboveFloor > 0.22;
    const legL = sampleHumanSprintLeg(ph, 1);
    const legR = sampleHumanSprintLeg(ph + Math.PI, 1);
    const armL = sampleHumanSprintArm(ph + Math.PI, -1, 1);
    const armR = sampleHumanSprintArm(ph, 1, 1);

    let thighLX = 0.12;
    let thighRX = -0.14;
    let shinLX = -0.1;
    let shinRX = -0.18;
    let ankleLX = 0;
    let ankleRX = 0;
    let armLX = -0.1;
    let armRX = 0.16;
    let armLZ = -0.12;
    let armRZ = 0.12;
    let foreArmLX = 0.42;
    let foreArmRX = 0.48;
    let foreArmLY = -0.1;
    let foreArmRY = 0.1;

    if (!isIntroShowcase) {
      if (isRolling) {
        thighLX = thighRX = legL.thighX * (1 - rollTuck) + 1.18 * rollTuck;
        shinLX = shinRX = legL.shinX * (1 - rollTuck) - 1.78 * rollTuck;
        ankleLX = ankleRX = 0.35 * rollTuck;
        armLX = armRX = 1.15 * rollTuck;
        foreArmLX = foreArmRX = 1.48 * rollTuck;
        armLZ = -0.22;
        armRZ = 0.22;
      } else if (p.boardTimer > 0) {
        const surfCarve = Math.sin(t * 4.5) * 0.06;
        thighLX = -0.28 + surfCarve;
        thighRX = 0.26 - surfCarve;
        shinLX = -0.25;
        shinRX = -0.22;
        armLX = -0.35;
        armRX = 0.42;
        armLZ = -0.58;
        armRZ = 0.58;
        foreArmLX = 0.48;
        foreArmRX = 0.52;
      } else if (inAir) {
        if (p.jetpackTimer > 0) {
          thighLX = 0.35 + Math.sin(t * 7) * 0.12;
          thighRX = 0.12 - Math.sin(t * 7) * 0.12;
          shinLX = -0.62;
          shinRX = -0.42;
          ankleLX = ankleRX = 0.42;
          armLX = -0.45;
          armRX = -0.45;
          armLZ = -0.36;
          armRZ = 0.36;
          foreArmLX = foreArmRX = 0.55;
        } else if (p.vy > 0.02) {
          // Explosive Parkour Leap Takeoff
          thighLX = 0.98;
          shinLX = -1.24;
          ankleLX = 0.22;
          thighRX = -0.34;
          shinRX = -0.76;
          ankleRX = 0.45;
          armLX = -0.62;
          armRX = 0.78;
          armLZ = -0.32;
          armRZ = 0.28;
          foreArmLX = 0.85;
          foreArmRX = 1.05;
        } else {
          // Descending: Legs extend down/forward bracing to absorb landing!
          thighLX = 0.54;
          shinLX = -0.32;
          ankleLX = -0.22;
          thighRX = 0.18;
          shinRX = -0.46;
          ankleRX = -0.18;
          armLX = 0.25;
          armRX = -0.2;
          armLZ = -0.48;
          armRZ = 0.48;
          foreArmLX = foreArmRX = 0.65;
        }
      } else {
        thighLX = legL.thighX;
        shinLX = legL.shinX;
        ankleLX = legL.ankleX;
        thighRX = legR.thighX;
        shinRX = legR.shinX;
        ankleRX = legR.ankleX;

        const stumbleFlail = p.stumbleTimer > 228 ? Math.sin(t * 28) * 0.5 : 0;
        armLX = armL.armX + stumbleFlail;
        armLZ = armL.armZ - Math.abs(stumbleFlail) * 0.35;
        foreArmLX = armL.foreArmX;
        foreArmLY = armL.foreArmY;

        armRX = armR.armX - stumbleFlail;
        armRZ = armR.armZ + Math.abs(stumbleFlail) * 0.35;
        foreArmRX = armR.foreArmX;
        foreArmRY = armR.foreArmY;
      }
    }

    if (runnerLegLRef.current && runnerLegRRef.current) {
      runnerLegLRef.current.rotation.x = thighLX;
      runnerLegRRef.current.rotation.x = thighRX;
    }
    if (runnerShinLRef.current && runnerShinRRef.current) {
      runnerShinLRef.current.rotation.x = shinLX;
      runnerShinRRef.current.rotation.x = shinRX;
    }
    if (shoeLRef.current && shoeRRef.current) {
      const shoeScale = p.sneakerTimer > 0 ? 1.48 : 1.0;
      shoeLRef.current.scale.setScalar(shoeScale);
      shoeRRef.current.scale.setScalar(shoeScale);
      shoeLRef.current.rotation.x = ankleLX;
      shoeRRef.current.rotation.x = ankleRX;
    }
    if (runnerArmLRef.current && runnerArmRRef.current) {
      runnerArmLRef.current.rotation.set(armLX, 0, armLZ);
      runnerArmRRef.current.rotation.set(armRX, 0, armRZ);
    }
    if (runnerForeArmLRef.current && runnerForeArmRRef.current) {
      runnerForeArmLRef.current.rotation.set(foreArmLX, foreArmLY, 0);
      runnerForeArmRRef.current.rotation.set(foreArmRX, foreArmRY, 0);
    }

    if (boardMeshRef.current) {
      boardMeshRef.current.visible = p.boardTimer > 0;
      boardMeshRef.current.position.y = 0.08 + Math.sin(t * 10) * 0.03;
    }
    if (jetpackRef.current) {
      jetpackRef.current.visible = p.jetpackTimer > 0;
      if (p.jetpackTimer > 0 && jetFlameLRef.current && jetFlameRRef.current) {
        const fs = 0.85 + Math.sin(t * 36) * 0.25;
        jetFlameLRef.current.scale.set(1, fs, 1);
        jetFlameRRef.current.scale.set(1, fs, 1);
      }
    }
    if (magnetRingRef.current) {
      magnetRingRef.current.visible = p.magnetTimer > 0;
      magnetRingRef.current.rotation.y = t * 5;
    }

    // 2. Burly Inspector Guard (2-Joint Knee & Boot Gait + Flashlight) & 4-Beat Gallop Hound
    if (chaserRef.current) {
      chaserRef.current.visible =
        isIntroShowcase || (!engine.dead && engine.chaser.z < 4.5 && p.jetpackTimer <= 0);
      const cz = isIntroShowcase ? 2.4 : engine.chaser.z;
      const cPh = engine.chaser.stridePhase;
      const cBob = isIntroShowcase ? Math.sin(t * 2.2) * 0.02 : Math.pow(Math.abs(Math.sin(cPh)), 0.72) * 0.09;
      chaserRef.current.position.set(isIntroShowcase ? -0.95 : p.x * 0.88, cBob, cz);
      chaserRef.current.rotation.y = isIntroShowcase ? -2.45 : 0;

      const cLegL = sampleHumanSprintLeg(cPh, 0.86);
      const cLegR = sampleHumanSprintLeg(cPh + Math.PI, 0.86);
      const cArmL = sampleHumanSprintArm(cPh + Math.PI, -1, 0.86);
      const cArmR = sampleHumanSprintArm(cPh, 1, 0.72);

      if (chaserBodyRef.current) {
        chaserBodyRef.current.rotation.set(
          isIntroShowcase ? 0.02 : 0.16,
          isIntroShowcase ? 0 : Math.sin(cPh) * 0.12,
          isIntroShowcase ? 0 : Math.cos(cPh) * 0.05
        );
      }
      if (chaserLegLRef.current && chaserLegRRef.current) {
        chaserLegLRef.current.rotation.x = isIntroShowcase ? 0.08 : cLegL.thighX;
        chaserLegRRef.current.rotation.x = isIntroShowcase ? -0.06 : cLegR.thighX;
      }
      if (chaserShinLRef.current && chaserShinRRef.current) {
        chaserShinLRef.current.rotation.x = isIntroShowcase ? -0.05 : cLegL.shinX;
        chaserShinRRef.current.rotation.x = isIntroShowcase ? -0.08 : cLegR.shinX;
      }
      if (bootLRef.current && bootRRef.current) {
        bootLRef.current.rotation.x = isIntroShowcase ? 0 : cLegL.ankleX;
        bootRRef.current.rotation.x = isIntroShowcase ? 0 : cLegR.ankleX;
      }
      if (chaserArmLRef.current && chaserArmRRef.current) {
        chaserArmLRef.current.rotation.set(
          isIntroShowcase ? 0.08 : cArmL.armX,
          0,
          isIntroShowcase ? -0.12 : cArmL.armZ
        );
        chaserArmRRef.current.rotation.set(
          isIntroShowcase ? 0.45 : -0.35 + cArmR.armX * 0.55,
          0,
          isIntroShowcase ? 0.12 : cArmR.armZ
        );
      }
      if (chaserForeArmLRef.current && chaserForeArmRRef.current) {
        chaserForeArmLRef.current.rotation.set(cArmL.foreArmX, cArmL.foreArmY, 0);
        chaserForeArmRRef.current.rotation.set(0.92, 0.12, 0);
      }

      // 4-Beat Gallop Guard Hound
      const gp = t * 18;
      if (dogBodyRef.current) {
        dogBodyRef.current.position.y = isIntroShowcase ? Math.sin(t * 3) * 0.015 : Math.abs(Math.sin(gp)) * 0.065;
        dogBodyRef.current.rotation.x = isIntroShowcase ? 0 : Math.cos(gp) * 0.14;
      }
      if (dogLegFLRef.current && dogLegFRRef.current && dogLegBLRef.current && dogLegBRRef.current) {
        dogLegFLRef.current.rotation.x = isIntroShowcase ? 0.05 : Math.sin(gp) * 0.78;
        dogLegFRRef.current.rotation.x = isIntroShowcase ? -0.05 : Math.sin(gp + 0.65) * 0.78;
        dogLegBLRef.current.rotation.x = isIntroShowcase ? -0.04 : -Math.sin(gp) * 0.72;
        dogLegBRRef.current.rotation.x = isIntroShowcase ? 0.04 : -Math.sin(gp + 0.65) * 0.72;
      }
      if (dogTailRef.current) {
        dogTailRef.current.rotation.z = Math.sin(t * 15) * 0.42;
      }
    }

    // 3. Scrolling Overhead Gantries, Glass Station Canopies, Boulevard Trees & Skyline Towers
    for (let i = 0; i < MAX_ARCHES; i++) {
      const pil = pillarRefs.current[i];
      if (!pil) continue;
      const baseZ = ((i * 18 + engine.trackScroll) % 108) - 92;
      pil.position.set(0, 0, baseZ);
    }
    for (let i = 0; i < MAX_STATIONS; i++) {
      const stn = stationRefs.current[i];
      if (!stn) continue;
      const stnZ = ((i * 46 + engine.trackScroll) % 138) - 108;
      stn.position.set(0, 0, stnZ);
    }
    for (let i = 0; i < MAX_TREES; i++) {
      const tr = treeRefs.current[i];
      if (!tr) continue;
      const side = i % 2 === 0 ? -9.3 : 9.3;
      const treeZ = ((Math.floor(i / 2) * 16 + engine.trackScroll * 0.96) % 128) - 105;
      tr.position.set(side, 0, treeZ);
    }
    for (let i = 0; i < MAX_BUILDINGS; i++) {
      const bld = buildingRefs.current[i];
      if (!bld) continue;
      const side = i % 2 === 0 ? -15.5 : 15.5;
      const baseZ = ((Math.floor(i / 2) * 17 + engine.trackScroll * 0.88) % 136) - 112;
      bld.position.set(side, 0, baseZ);
    }

    // 4. Pooled Rounded Metro Trains
    for (let i = 0; i < MAX_TRAINS; i++) {
      const grp = trainGroupRefs.current[i];
      const tr = engine.trains[i];
      if (!grp) continue;
      if (!tr) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      grp.position.set(SUBWAY_LANES[tr.lane], 0, tr.z);
      grp.scale.set(1, 1, tr.length / 12);
      if (trainBodyMats.current[i]) trainBodyMats.current[i].color.set(tr.color);
      if (trainAccentMats.current[i]) trainAccentMats.current[i].color.set(tr.accent);
      if (trainRampRefs.current[i]) trainRampRefs.current[i].visible = Boolean(tr.hasRamp);
      if (trainBeamRefs.current[i]) trainBeamRefs.current[i].visible = tr.movingSpeed > 0;
    }

    // 5. Barriers
    for (let i = 0; i < MAX_BARRIERS; i++) {
      const lowM = barrierLowRefs.current[i];
      const highM = barrierHighRefs.current[i];
      const br = engine.barriers[i];
      if (lowM) lowM.visible = Boolean(br && br.kind === 'low');
      if (highM) highM.visible = Boolean(br && br.kind === 'high');
      if (br) {
        const targetRef = br.kind === 'low' ? lowM : highM;
        if (targetRef) targetRef.position.set(SUBWAY_LANES[br.lane], 0, br.z);
      }
    }

    // 6. Instanced Coins
    if (coinInstRef.current) {
      for (let i = 0; i < MAX_COINS; i++) {
        const cn = engine.coins[i];
        if (!cn) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          dummy.position.set(cn.x, cn.y, cn.z);
          dummy.rotation.set(Math.PI / 2, 0, cn.rot);
          dummy.scale.setScalar(1);
        }
        dummy.updateMatrix();
        coinInstRef.current.setMatrixAt(i, dummy.matrix);
      }
      coinInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 7. Distinct 3D Power-Up Models
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const grp = pickupRefs.current[i];
      const pk = engine.pickups[i];
      if (!grp) continue;
      if (!pk) {
        grp.visible = false;
        continue;
      }
      grp.visible = true;
      grp.position.set(pk.x, pk.y + Math.sin(t * 5 + i) * 0.16, pk.z);
      grp.rotation.set(0, t * 2.4, 0);
    }

    // 8. Particles
    if (particleInstRef.current) {
      const pool = particlesRef.current;
      const sf = Math.min(delta * 60, 2.5);
      for (let i = pool.length - 1; i >= 0; i--) {
        const pt = pool[i];
        pt.x += pt.vx * sf;
        pt.y += pt.vy * sf;
        pt.z += pt.vz * sf;
        pt.vy -= 0.006 * sf;
        pt.life -= pt.decay * sf;
        if (pt.life <= 0) pool.splice(i, 1);
      }
      const tmpCol = new THREE.Color();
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
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(pt.size * pt.life);
        dummy.updateMatrix();
        particleInstRef.current.setMatrixAt(i, dummy.matrix);
        tmpCol.set(pt.color);
        particleInstRef.current.setColorAt(i, tmpCol);
      }
      particleInstRef.current.instanceMatrix.needsUpdate = true;
      if (particleInstRef.current.instanceColor) {
        particleInstRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 9. Dynamic Speed FOV + Over-Shoulder Subway Surfers Cam (responsive to portrait/tablet screens)
    const speedFovBoost = Math.min(9, (engine.speed - 0.39) * 24) + (p.jetpackTimer > 0 ? 6 : 0);
    const desiredFov = responsiveFov(isIntroShowcase ? 48 : 56 + speedFovBoost, state.size);
    if (Math.abs(camera.fov - desiredFov) > 0.1) {
      camera.fov += (desiredFov - camera.fov) * Math.min(1, delta * 5);
      camera.updateProjectionMatrix();
    }
    if (isIntroShowcase) {
      camTarget.set(p.x + 1.55, p.y + 1.75, 4.15);
      lookTarget.set(p.x - 0.15, p.y + 1.05, 0.35);
    } else {
      camTarget.set(p.x * 0.72, p.y + 3.45, 7.6);
      lookTarget.set(p.x * 0.65, p.y + 1.15, -18);
    }
    camera.position.lerp(camTarget, Math.min(1, delta * (isIntroShowcase ? 6 : 11)));
    camera.lookAt(lookTarget);
  });

  return (
    <>
      <WhiteStudioLighting fogNear={52} fogFar={132} shadowExtent={32} />
      <SubwayRailwayGround engineRef={engineRef} />

      {/* Overhead Steel Portal Gantry Arches spanning the Tracks */}
      {Array.from({ length: MAX_ARCHES }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            pillarRefs.current[i] = el;
          }}
        >
          {[-4.85, 4.85].map((sx) => (
            <mesh key={sx} position={[sx, 2.5, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.22, 5.0, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.45} roughness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, 4.85, 0]} castShadow>
            <boxGeometry args={[10.1, 0.38, 0.38]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 4.85, 0.22]}>
            <boxGeometry args={[2.6, 0.22, 0.08]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#38bdf8' : '#facc15'} />
          </mesh>
        </group>
      ))}

      {/* Covered Glass & Steel Subway Station Canopy Pavilions */}
      {Array.from({ length: MAX_STATIONS }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            stationRefs.current[i] = el;
          }}
        >
          {[-6.8, 6.8].map((sx) => (
            <group key={sx}>
              <mesh position={[sx, 2.75, -4]}>
                <cylinderGeometry args={[0.14, 0.16, 4.2, 8]} />
                <meshStandardMaterial color="#0f172a" metalness={0.5} />
              </mesh>
              <mesh position={[sx, 2.75, 4]}>
                <cylinderGeometry args={[0.14, 0.16, 4.2, 8]} />
                <meshStandardMaterial color="#0f172a" metalness={0.5} />
              </mesh>
              {/* Platform Bench */}
              <mesh position={[sx + (sx < 0 ? 0.5 : -0.5), 1.15, 0]}>
                <boxGeometry args={[0.7, 0.28, 3.2]} />
                <meshStandardMaterial color="#b45309" roughness={0.6} />
              </mesh>
            </group>
          ))}
          {/* Translucent Sky-Glass Skylight Awning Canopy Roof */}
          <mesh position={[0, 5.05, 0]}>
            <boxGeometry args={[15.8, 0.12, 11.5]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.45} roughness={0.2} />
          </mesh>
          {/* Hanging Arrival LED Signboard */}
          <mesh position={[0, 4.45, 5.5]}>
            <boxGeometry args={[3.4, 0.6, 0.25]} />
            <meshStandardMaterial color="#090d16" />
          </mesh>
          <mesh position={[0, 4.45, 5.65]}>
            <planeGeometry args={[3.1, 0.42]} />
            <meshBasicMaterial color="#fde047" />
          </mesh>
        </group>
      ))}

      {/* Lush Boulevard Street Trees & Daylight Lamp Posts */}
      {Array.from({ length: MAX_TREES }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            treeRefs.current[i] = el;
          }}
        >
          <mesh position={[0, 1.4, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.28, 2.8, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.4, 0]} castShadow>
            <dodecahedronGeometry args={[1.45, 1]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#16a34a' : '#15803d'} roughness={0.85} />
          </mesh>
          <mesh position={[0.45, 4.1, 0.3]} castShadow>
            <dodecahedronGeometry args={[0.95, 1]} />
            <meshStandardMaterial color="#22c55e" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Flanking Sunlit City Skyline Towers */}
      {Array.from({ length: MAX_BUILDINGS }).map((_, i) => {
        const h = 13 + (i % 4) * 4.2;
        return (
          <group
            key={i}
            ref={(el) => {
              buildingRefs.current[i] = el;
            }}
          >
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[8.2, h, 9.2]} />
              <meshStandardMaterial map={buildingTex} color={i % 3 === 0 ? '#e2e8f0' : '#f1f5f9'} roughness={0.75} />
            </mesh>
            <mesh position={[0, h + 0.7, 0]}>
              <boxGeometry args={[3.6, 1.4, 4.0]} />
              <meshStandardMaterial color="#64748b" roughness={0.6} />
            </mesh>
          </group>
        );
      })}

      {/* Pooled Rounded-Crown Graffiti Metro Trains + Bogies + Headlight Cones + Hazard Ramps */}
      {Array.from({ length: MAX_TRAINS }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            trainGroupRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Steel Bogie Undercarriage & 4 Rail Wheels */}
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[1.64, 0.34, 11.4]} />
            <meshStandardMaterial color="#090d16" roughness={0.7} />
          </mesh>
          {[-4.2, -1.6, 1.6, 4.2].map((wz) => (
            <React.Fragment key={wz}>
              <mesh position={[-0.75, 0.22, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.22, 0.22, 0.12, 10]} />
                <meshStandardMaterial color="#475569" metalness={0.6} />
              </mesh>
              <mesh position={[0.75, 0.22, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.22, 0.22, 0.12, 10]} />
                <meshStandardMaterial color="#475569" metalness={0.6} />
              </mesh>
            </React.Fragment>
          ))}

          {/* Main Textured Metro Car Body */}
          <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.92, 1.72, 12]} />
            <meshStandardMaterial
              ref={(el) => {
                trainBodyMats.current[i] = el;
              }}
              map={trainSideTex}
              color="#0284c7"
              roughness={0.32}
            />
          </mesh>
          {/* Smooth Arched Curved Subway Car Roof Crown! */}
          <mesh position={[0, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.25]} castShadow>
            <cylinderGeometry args={[0.96, 0.96, 11.8, 16, 1, false, -Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} metalness={0.2} />
          </mesh>
          {/* Painted Belly Stripe */}
          <mesh position={[0, 0.56, 0]}>
            <boxGeometry args={[1.95, 0.22, 12.02]} />
            <meshStandardMaterial
              ref={(el) => {
                trainAccentMats.current[i] = el;
              }}
              color="#38bdf8"
            />
          </mesh>

          {/* Front Cab Windshield, Steel Grabs, Cowcatcher & LED Lights */}
          <mesh position={[0, 1.46, 6.02]}>
            <planeGeometry args={[1.48, 0.64]} />
            <meshBasicMaterial color="#090d16" />
          </mesh>
          <mesh position={[0, 1.92, 6.02]}>
            <planeGeometry args={[1.05, 0.16]} />
            <meshBasicMaterial color="#f59e0b" />
          </mesh>
          <mesh position={[0, 0.42, 6.04]}>
            <boxGeometry args={[1.88, 0.18, 0.14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} />
          </mesh>
          {[-0.56, 0.56].map((hx) => (
            <mesh key={hx} position={[hx, 0.72, 6.03]}>
              <circleGeometry args={[0.17, 12]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          ))}

          {/* Headlight Beam Cone for Moving Express Trains */}
          <mesh
            ref={(el) => {
              trainBeamRefs.current[i] = el;
            }}
            position={[0, 0.65, 8.8]}
            rotation={[Math.PI / 2, 0, 0]}
            visible={false}
          >
            <coneGeometry args={[1.25, 5.4, 14, 1, true]} />
            <meshBasicMaterial color="#fef08a" transparent opacity={0.18} side={THREE.DoubleSide} />
          </mesh>

          {/* 2 Rooftop HVAC AC Units */}
          {[-2.6, 2.6].map((rz) => (
            <mesh key={rz} position={[0, 2.24, rz]}>
              <boxGeometry args={[1.05, 0.16, 1.6]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.5} />
            </mesh>
          ))}

          {/* Striped Sloped Front Boarding Ramp */}
          <mesh
            ref={(el) => {
              trainRampRefs.current[i] = el;
            }}
            position={[0, 1.07, 7.75]}
            rotation={[Math.atan2(2.15, 3.5), 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[1.78, 0.22, 4.1]} />
            <meshStandardMaterial map={rampTex} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Pooled Jump Hurdles & High Overhead Signal Barriers */}
      {Array.from({ length: MAX_BARRIERS }).map((_, i) => (
        <React.Fragment key={i}>
          <group
            ref={(el) => {
              barrierLowRefs.current[i] = el;
            }}
            visible={false}
          >
            {[-0.78, 0.78].map((lx) => (
              <mesh key={lx} position={[lx, 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.08, 0.84, 8]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
            ))}
            <mesh position={[0, 0.66, 0]} castShadow>
              <boxGeometry args={[1.9, 0.34, 0.18]} />
              <meshStandardMaterial color="#dc2626" />
            </mesh>
            <mesh position={[0, 0.66, 0.1]}>
              <boxGeometry args={[1.55, 0.12, 0.02]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>

          <group
            ref={(el) => {
              barrierHighRefs.current[i] = el;
            }}
            visible={false}
          >
            {[-0.88, 0.88].map((lx) => (
              <mesh key={lx} position={[lx, 1.1, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.08, 2.2, 8]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
            ))}
            <mesh position={[0, 1.65, 0]} castShadow>
              <boxGeometry args={[1.96, 1.04, 0.22]} />
              <meshStandardMaterial map={rampTex} />
            </mesh>
            <mesh position={[0, 1.2, 0.12]}>
              <boxGeometry args={[1.7, 0.18, 0.04]} />
              <meshBasicMaterial color="#dc2626" />
            </mesh>
          </group>
        </React.Fragment>
      ))}

      {/* Instanced Spinning Embossed Gold Coins */}
      <instancedMesh ref={coinInstRef} args={[null, null, MAX_COINS]}>
        <cylinderGeometry args={[0.3, 0.3, 0.09, 18]} />
        <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.38} metalness={0.75} roughness={0.2} />
      </instancedMesh>

      {/* Distinct Sculpted 3D Power-Up Models */}
      {Array.from({ length: MAX_PICKUPS }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            pickupRefs.current[i] = el;
          }}
          visible={false}
        >
          <PowerupModelMesh type={pickupKinds[i]} color={POWERUP_TYPES[pickupKinds[i]]?.color} />
        </group>
      ))}

      {/* Ground Contact Shadow + Sculpted Street Sprinter + Guard Inspector & 4-Beat Hound */}
      <mesh ref={runnerShadowRef} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 18]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.26} />
      </mesh>
      <SprinterCharacter charRefs={charRefs} />
      <ChaserSquad charRefs={charRefs} />

      {/* Burst Particles */}
      <instancedMesh ref={particleInstRef} args={[null, null, MAX_PARTICLES]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial />
      </instancedMesh>
    </>
  );
}

export default function Subway3DGame({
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
  const queuedInputsRef = useRef({ left: false, right: false, up: false, down: false });
  const swipeStartRef = useRef(null);
  const endedRef = useRef(false);

  const [hud, setHud] = useState({
    score: 0,
    coins: 0,
    multiplier: 1,
    stumbled: false,
    jetpackPct: 0,
    sneakerPct: 0,
    magnetPct: 0,
    multPct: 0,
    boardPct: 0,
  });

  useEffect(() => {
    if (!active) return;
    endedRef.current = false;
    queuedInputsRef.current = { left: false, right: false, up: false, down: false };
    const sim = createSubwayEngine(level);
    engineRef.current = sim;
    onScoreChange?.(0);
    onLivesTextUpdate?.('🪙 0');
  }, [active, launchToken, level, onScoreChange, onLivesTextUpdate]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (!running || paused) return;
      if (e.repeat) return;

      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        e.preventDefault();
        queuedInputsRef.current.left = true;
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        e.preventDefault();
        queuedInputsRef.current.right = true;
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        e.preventDefault();
        queuedInputsRef.current.up = true;
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        e.preventDefault();
        queuedInputsRef.current.down = true;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, running, paused]);

  const handleSyncHud = useCallback(
    (snap) => {
      setHud(snap);
      onScoreChange?.(snap.score);
      onLivesTextUpdate?.(
        snap.boardPct > 0 ? `🛹 ${snap.coins} Coins` : `🪙 ${snap.coins} Coins`
      );
    },
    [onScoreChange, onLivesTextUpdate]
  );

  const handleGameEvent = useCallback(
    (ev) => {
      if (ev.type === 'coin') {
        onAddCombo?.();
      } else if (ev.type === 'powerup' || ev.type === 'boardSave') {
        onShake?.();
        onFloatText?.(ev.text, true);
      } else if (ev.type === 'stumble') {
        onResetCombo?.();
        onShake?.();
        onFloatText?.(ev.text, false);
      } else if (ev.type === 'gameover' && !endedRef.current) {
        endedRef.current = true;
        onResetCombo?.();
        onShake?.();
        onEndGame?.(ev.score, 'subway');
      }
    },
    [onAddCombo, onResetCombo, onFloatText, onShake, onEndGame]
  );

  if (!active || !engineRef.current) return null;

  const paddedScore = String(hud.score).padStart(6, '0');
  const beatPct = prevBestScore > 0 ? Math.min(100, Math.round((hud.score / prevBestScore) * 100)) : 100;
  const isNewRecord = prevBestScore > 0 && hud.score > prevBestScore;

  const activePowers = [
    hud.jetpackPct > 0 && { key: 'jetpack', icon: '🚀', label: 'JETPACK', pct: hud.jetpackPct, color: '#db2777' },
    hud.sneakerPct > 0 && { key: 'sneaker', icon: '👟', label: 'SNEAKERS', pct: hud.sneakerPct, color: '#16a34a' },
    hud.magnetPct > 0 && { key: 'magnet', icon: '🧲', label: 'MAGNET', pct: hud.magnetPct, color: '#0284c7' },
    hud.multPct > 0 && { key: 'mult', icon: '⚡', label: '2X SCORE', pct: hud.multPct, color: '#f59e0b' },
    hud.boardPct > 0 && { key: 'board', icon: '🛹', label: 'HOVERBOARD', pct: hud.boardPct, color: '#7c3aed' },
  ].filter(Boolean);

  return (
    <div
      className="arena-3d-stage"
      onPointerDown={(e) => {
        if (!running || paused) return;
        if (e.target.closest('button')) return;
        swipeStartRef.current = { x: e.clientX, y: e.clientY, triggered: false };
      }}
      onPointerMove={(e) => {
        const s = swipeStartRef.current;
        if (!s || !running || paused) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.hypot(dx, dy) < 22) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          queuedInputsRef.current[dx < 0 ? 'left' : 'right'] = true;
        } else {
          queuedInputsRef.current[dy < 0 ? 'up' : 'down'] = true;
        }
        // Reset anchor cleanly so continuous multi-directional swipes feel instant
        s.x = e.clientX;
        s.y = e.clientY;
        s.triggered = true;
      }}
      onPointerUp={() => {
        swipeStartRef.current = null;
      }}
      onPointerCancel={() => {
        swipeStartRef.current = null;
      }}
    >
      {/* Subway Surfers Top-Left Active Power-Up Countdown Gauges */}
      <div className="sub-powers-left">
        {activePowers.map((pw) => (
          <div key={pw.key} className="sub-power-gauge">
            <span className="sub-power-icon">{pw.icon}</span>
            <div className="sub-power-info">
              <div className="sub-power-name">{pw.label}</div>
              <div className="sub-power-bar-bg">
                <div
                  className="sub-power-bar-fill"
                  style={{ width: `${pw.pct}%`, background: pw.color }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Top-Center High Score Beat Meter */}
      <div className="sub-hs-bar-wrap">
        <div className="sub-hs-pill">
          {isNewRecord
            ? '🏆 NEW HIGH SCORE!'
            : prevBestScore > 0
              ? `🏆 BEST TO BEAT: ${prevBestScore}`
              : '🚇 METRO RUNNER 3D'}
        </div>
        {prevBestScore > 0 && (
          <div className="sub-hs-track">
            <div className="sub-hs-fill" style={{ width: `${beatPct}%` }} />
          </div>
        )}
      </div>

      {/* Iconic Top-Right Subway Surfers Skewed Score + Multiplier + Gold Coin Pill */}
      <div className="sub-hud-top-right">
        <div className="sub-score-row">
          <div className={`sub-mult-badge${hud.multiplier > 1 ? ' boosted' : ''}`}>
            ×{hud.multiplier}
          </div>
          <div className="sub-score-capsule">{paddedScore}</div>
        </div>
        <div className="sub-coin-capsule">
          <span>🪙</span>
          <span>{hud.coins}</span>
        </div>
      </div>

      {/* Inspector Danger Warning */}
      {hud.stumbled && (
        <div className="sub-guard-alert">🚨 INSPECTOR RIGHT BEHIND YOU — DON&apos;T STUMBLE!</div>
      )}

      {/* Clean Strict WASD / Arrow Keys Hint Strip */}
      <div className="sub-keys-hint">
        <span>⬅️ ➡️ A / D Swipe</span>
        <span>•</span>
        <span>⬆️ W Jump</span>
        <span>•</span>
        <span>⬇️ S Roll / Slam</span>
      </div>

      <Scene3DErrorBoundary icon="🚇" title="3D Metro Runner">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 3.45, 7.6], fov: 56, near: 0.2, far: 165 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <SubwayWorldScene
            engineRef={engineRef}
            queuedInputsRef={queuedInputsRef}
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
