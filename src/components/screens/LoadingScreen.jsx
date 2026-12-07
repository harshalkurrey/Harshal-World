import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { ASSETS } from '../../data/assets';
import { QUOTES } from '../../data/arcadeData';
import { Scene3DErrorBoundary, WhiteStudioLighting } from '../game/Scene3DBase.jsx';
import {
  ArcadeCoin3D,
  Gamepad3D,
  GamingDice3D,
  GoldenTrophy3D,
  JoystickPedestal3D,
  PuzzleBlock3D,
} from '../../canvas/ArcadeObjects3D.jsx';

function springScale(ref, targetVisible, delta) {
  if (!ref.current) return;
  const target = targetVisible ? 1 : 0.001;
  const next = THREE.MathUtils.lerp(ref.current.scale.x, target, Math.min(1, delta * 9));
  ref.current.scale.setScalar(next);
  ref.current.visible = next > 0.02;
}

function LoaderShowcaseScene({ progressRef, mouseRef }) {
  const stageGroupRef = useRef(null);
  const ringRef = useRef(null);
  const gamepadWrapRef = useRef(null);
  const diceWrapRef = useRef(null);
  const joystickWrapRef = useRef(null);
  const puzzleWrapRef = useRef(null);
  const coinsWrapRef = useRef(null);
  const trophyWrapRef = useRef(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const p = progressRef.current || 0;

    if (stageGroupRef.current) {
      const mx = mouseRef.current?.x || 0;
      const my = mouseRef.current?.y || 0;
      stageGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        stageGroupRef.current.rotation.y,
        t * 0.25 + mx * 0.45,
        delta * 4
      );
      stageGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        stageGroupRef.current.rotation.x,
        my * 0.16,
        delta * 4
      );
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = -t * 0.65;
    }

    // Sequenced progressive reveal synced with 0-100% loader
    springScale(gamepadWrapRef, true, delta);
    if (gamepadWrapRef.current) {
      gamepadWrapRef.current.position.y = Math.sin(t * 2.2) * 0.12;
    }

    springScale(diceWrapRef, p >= 18, delta);
    if (diceWrapRef.current) {
      diceWrapRef.current.rotation.x = t * 1.1;
      diceWrapRef.current.rotation.y = t * 1.4;
      diceWrapRef.current.position.y = 0.55 + Math.sin(t * 2.5 + 1) * 0.12;
    }

    springScale(joystickWrapRef, p >= 36, delta);
    if (joystickWrapRef.current) {
      joystickWrapRef.current.position.y = -0.3 + Math.sin(t * 2.1 + 2) * 0.08;
    }

    springScale(puzzleWrapRef, p >= 54, delta);
    if (puzzleWrapRef.current) {
      puzzleWrapRef.current.rotation.x = -t * 0.85;
      puzzleWrapRef.current.rotation.z = t * 0.65;
      puzzleWrapRef.current.position.y = 0.55 + Math.sin(t * 2.3 + 3) * 0.12;
    }

    springScale(coinsWrapRef, p >= 70, delta);
    if (coinsWrapRef.current) {
      coinsWrapRef.current.rotation.y = -t * 1.25;
    }

    springScale(trophyWrapRef, p >= 84, delta);
    if (trophyWrapRef.current) {
      trophyWrapRef.current.position.y = 1.05 + Math.sin(t * 2.8) * 0.09;
    }
  });

  return (
    <>
      <WhiteStudioLighting fogNear={14} fogFar={32} shadowExtent={10} />

      {/* Crisp White Studio Floor Disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]} receiveShadow>
        <circleGeometry args={[3.6, 48]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.23, 0]}>
        <ringGeometry args={[3.15, 3.32, 48]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.18} />
      </mesh>

      <group ref={stageGroupRef}>
        {/* Center Hero: 3D Gamepad Controller */}
        <group ref={gamepadWrapRef} position={[0, 0, 0.25]}>
          <Gamepad3D bodyColor="#0f172a" accentColor="#7c3aed" scale={0.95} />
        </group>

        {/* Left Side: Tactile Gaming Die & Arcade Joystick */}
        <group ref={diceWrapRef} position={[-2.15, 0.55, 0.35]} scale={0.001}>
          <GamingDice3D bodyColor="#0f172a" pipColor="#ffffff" scale={0.68} />
        </group>

        <group ref={joystickWrapRef} position={[-2.05, -0.35, -0.55]} scale={0.001}>
          <JoystickPedestal3D baseColor="#0f172a" ballColor="#db2777" scale={0.72} />
        </group>

        {/* Right Side: Rubik Puzzle Cube & Arcade Coins */}
        <group ref={puzzleWrapRef} position={[2.1, 0.55, 0.25]} scale={0.001}>
          <PuzzleBlock3D scale={0.92} />
        </group>

        <group ref={coinsWrapRef} position={[2.0, -0.3, -0.55]} scale={0.001}>
          <ArcadeCoin3D scale={0.78} />
        </group>

        {/* Climax Centerpiece: Championship Gold Trophy */}
        <group ref={trophyWrapRef} position={[0, 1.05, -0.35]} scale={0.001}>
          <GoldenTrophy3D scale={0.85} />
        </group>
      </group>
    </>
  );
}

export default function LoadingScreen({ visible, onComplete }) {
  const [progress, setProgress] = useState(0);
  const [quote, setQuote] = useState('Preparing your 3D light studio...');
  const [quoteFading, setQuoteFading] = useState(false);
  const rootRef = useRef(null);
  const progressRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!visible) return undefined;

    if (rootRef.current) {
      gsap.fromTo(
        rootRef.current.querySelectorAll('.loader-3d-box, .logo-container, .progress-wrap, .loading-pct, .loading-quote'),
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' }
      );
    }

    let p = 0;
    let qi = 0;
    let doneTimeout = null;
    let quoteFadeTimeout = null;

    const quoteInterval = setInterval(() => {
      setQuoteFading(true);
      quoteFadeTimeout = setTimeout(() => {
        setQuote(QUOTES[qi++ % QUOTES.length]);
        setQuoteFading(false);
      }, 280);
    }, 1250);

    // Smooth ~2.8 second 0-100% immersive 3D landing buildup
    const progressInterval = setInterval(() => {
      p += Math.random() * 1.4 + 1.05;
      if (p > 100) p = 100;
      progressRef.current = p;
      setProgress(p);

      if (p >= 100) {
        clearInterval(progressInterval);
        clearInterval(quoteInterval);
        doneTimeout = setTimeout(() => {
          onCompleteRef.current?.();
        }, 380);
      }
    }, 45);

    return () => {
      clearInterval(progressInterval);
      clearInterval(quoteInterval);
      if (doneTimeout) clearTimeout(doneTimeout);
      if (quoteFadeTimeout) clearTimeout(quoteFadeTimeout);
    };
  }, [visible]);

  return (
    <div
      ref={rootRef}
      className={`screen${visible ? '' : ' hidden'}`}
      id="loading-screen"
      onMouseMove={(e) => {
        mouseRef.current.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        mouseRef.current.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      }}
    >
      {/* Dedicated Immersive 3D Non-Space Landing Diorama on White */}
      <div className="loader-3d-box">
        {visible && (
          <Scene3DErrorBoundary icon="🎮" title="Harshal World 3D">
            <Canvas
              shadows
              dpr={[1, 2]}
              camera={{ position: [0, 1.35, 6.1], fov: 42, near: 0.2, far: 50 }}
              gl={{ antialias: true, powerPreference: 'high-performance' }}
            >
              <LoaderShowcaseScene progressRef={progressRef} mouseRef={mouseRef} />
            </Canvas>
          </Scene3DErrorBoundary>
        )}
      </div>

      <div className="logo-container">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', marginBottom: '0.4rem' }}>
          <img
            src={ASSETS.logo}
            alt="Harshal World Logo"
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              border: '3px solid #0f172a',
              boxShadow: '0 5px 0 #cbd5e1, 0 12px 24px rgba(15, 23, 42, 0.16)',
            }}
          />
          <div style={{ textAlign: 'left' }}>
            <div className="logo-title">HARSHAL WORLD</div>
            <div className="logo-sub">Light Studio 3D Arcade Hub</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.65rem' }}>
        <div className="progress-wrap">
          <div className="progress-bar" id="loadBar" style={{ width: `${progress}%` }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="loading-pct" id="loadPct">
            {Math.floor(progress)}%
          </div>
          {progress >= 20 && (
            <button
              type="button"
              className="nav-btn"
              style={{ fontSize: '0.72rem', padding: '0.25rem 0.7rem' }}
              onClick={() => onCompleteRef.current?.()}
            >
              Skip →
            </button>
          )}
        </div>
      </div>

      <div className="loading-quote" id="loadQuote" style={{ opacity: quoteFading ? 0 : 1 }}>
        {quote}
      </div>
    </div>
  );
}
