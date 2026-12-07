import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';
import { Scene3DErrorBoundary, WhiteStudioLighting } from '../game/Scene3DBase.jsx';
import {
  ArcadeCoin3D,
  Gamepad3D,
  GamingDice3D,
  GoldenTrophy3D,
  JoystickPedestal3D,
  PuzzleBlock3D,
} from '../../canvas/ArcadeObjects3D.jsx';

const HERO_THEME_ACCENTS = {
  default: { primary: '#7c3aed', secondary: '#0891b2', ball: '#db2777' },
  sea: { primary: '#0284c7', secondary: '#06b6d4', ball: '#0ea5e9' },
  sunset: { primary: '#db2777', secondary: '#d97706', ball: '#f43f5e' },
  pixel: { primary: '#059669', secondary: '#10b981', ball: '#d97706' },
};

function HeroCarousel3D({ theme, mouseRef }) {
  const carouselRef = useRef(null);
  const outerRingRef = useRef(null);
  const coinOrbitRef = useRef(null);
  const diceRef = useRef(null);
  const puzzleRef = useRef(null);

  const colors = HERO_THEME_ACCENTS[theme] || HERO_THEME_ACCENTS.default;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const mx = mouseRef.current?.x || 0;
    const my = mouseRef.current?.y || 0;

    if (carouselRef.current) {
      carouselRef.current.rotation.y = THREE.MathUtils.lerp(
        carouselRef.current.rotation.y,
        mx * 0.55 + Math.sin(t * 0.35) * 0.2,
        delta * 3.5
      );
      carouselRef.current.rotation.x = THREE.MathUtils.lerp(
        carouselRef.current.rotation.x,
        my * 0.22,
        delta * 3.5
      );
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.45;
    }
    if (coinOrbitRef.current) {
      coinOrbitRef.current.rotation.y = t * 0.85;
    }
    if (diceRef.current) {
      diceRef.current.rotation.x = t * 0.9;
      diceRef.current.rotation.y = t * 1.1;
    }
    if (puzzleRef.current) {
      puzzleRef.current.rotation.x = -t * 0.7;
      puzzleRef.current.rotation.z = t * 0.55;
    }
  });

  return (
    <>
      <WhiteStudioLighting fogNear={15} fogFar={36} shadowExtent={10} />

      {/* Crisp Light Architectural Studio Disc & Orbit Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, 0]} receiveShadow>
        <circleGeometry args={[3.4, 48]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
      </mesh>
      <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.33, 0]}>
        <ringGeometry args={[2.9, 3.06, 48]} />
        <meshBasicMaterial color={colors.primary} transparent opacity={0.28} />
      </mesh>

      <group ref={carouselRef}>
        {/* Main Hero Centerpiece: Sculpted 3D Gamepad Controller */}
        <Float speed={2.1} rotationIntensity={0.25} floatIntensity={0.45}>
          <Gamepad3D
            position={[0, 0.2, 0.45]}
            rotation={[0.25, 0, 0]}
            scale={1.08}
            bodyColor="#0f172a"
            accentColor={colors.primary}
          />
        </Float>

        {/* Elevated Trophy Crown Behind Left */}
        <Float speed={1.8} rotationIntensity={0.2} floatIntensity={0.35}>
          <GoldenTrophy3D position={[-1.55, 0.75, -0.75]} scale={0.92} />
        </Float>

        {/* Tactile Rocking Arcade Joystick Right Front */}
        <Float speed={2.0} rotationIntensity={0.25} floatIntensity={0.35}>
          <JoystickPedestal3D
            position={[1.7, -0.45, 0.15]}
            rotation={[0.2, -0.4, 0]}
            scale={0.78}
            baseColor="#0f172a"
            ballColor={colors.ball}
          />
        </Float>

        {/* Continuous 24/7 Orbiting Toys (Dice, Puzzle Cube, Coins) */}
        <group ref={coinOrbitRef}>
          <group ref={diceRef} position={[-1.75, -0.25, 0.9]}>
            <GamingDice3D bodyColor="#0f172a" pipColor="#ffffff" scale={0.58} />
          </group>

          <group ref={puzzleRef} position={[1.55, 1.05, -0.55]}>
            <PuzzleBlock3D scale={0.85} />
          </group>

          <ArcadeCoin3D position={[0.1, 1.55, -0.3]} scale={0.62} />
          <ArcadeCoin3D position={[-0.4, -0.95, 1.45]} scale={0.55} />
        </group>
      </group>
    </>
  );
}

export default function HeroShowcase3D({ theme = 'default' }) {
  const mouseRef = useRef({ x: 0, y: 0 });
  const stageColor = useMemo(() => new THREE.Color('#ffffff'), []);

  return (
    <div
      className="hero-3d-stage"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseRef.current.x = ((e.clientX - rect.left) / (rect.width || 1) - 0.5) * 2;
        mouseRef.current.y = ((e.clientY - rect.top) / (rect.height || 1) - 0.5) * 2;
      }}
      onMouseLeave={() => {
        mouseRef.current.x = 0;
        mouseRef.current.y = 0;
      }}
    >
      <Scene3DErrorBoundary icon="🎮" title="3D Studio Showcase">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 1.15, 5.8], fov: 44, near: 0.2, far: 45 }}
          gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl, scene }) => {
            gl.setClearColor('#ffffff', 1);
            scene.background = stageColor;
          }}
        >
          <HeroCarousel3D theme={theme} mouseRef={mouseRef} />
        </Canvas>
      </Scene3DErrorBoundary>
    </div>
  );
}
