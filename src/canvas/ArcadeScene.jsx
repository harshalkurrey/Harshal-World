import React, { Component, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';
import {
  ArcadeCoin3D,
  Gamepad3D,
  GamingDice3D,
  GoldenTrophy3D,
  JoystickPedestal3D,
  PuzzleBlock3D,
} from './ArcadeObjects3D.jsx';

const THEME_PALETTES = {
  default: { bg: '#ffffff', primary: '#6d28d9', secondary: '#0891b2', accent: '#db2777', darkBody: '#0f172a', grid: '#cbd5e1' },
  sea: { bg: '#ffffff', primary: '#0284c7', secondary: '#06b6d4', accent: '#0f766e', darkBody: '#0f172a', grid: '#bae6fd' },
  sunset: { bg: '#ffffff', primary: '#db2777', secondary: '#d97706', accent: '#7c3aed', darkBody: '#1e1b4b', grid: '#fbcfe8' },
  pixel: { bg: '#ffffff', primary: '#059669', secondary: '#10b981', accent: '#b45309', darkBody: '#0f172a', grid: '#bbf7d0' },
};

const SCROLL_STATIONS = [-1, -7, -14, -21, -28];

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

function WhiteScrollGallery({ theme, mouseRef, scrollProgressRef }) {
  const { camera } = useThree();
  const palette = THEME_PALETTES[theme] || THEME_PALETTES.default;

  const spinGroupRefs = useRef([]);
  const archRefs = useRef([]);
  const camTargetPos = useMemo(() => new THREE.Vector3(), []);
  const lookTargetPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const mx = mouseRef.current.x;
    const my = mouseRef.current.y;
    const sp = scrollProgressRef?.current || 0;

    // 3D Scroll Flight Camera: glides forward cleanly along the studio corridor as page scrolls 0..1
    const baseZ = 8.4 - sp * 22.5;
    const baseY = 1.65 - Math.sin(sp * Math.PI) * 0.35 - my * 0.45;
    const baseX = mx * 0.9;

    camTargetPos.set(baseX, baseY, baseZ);
    lookTargetPos.set(mx * 0.3, 0.3 - sp * 0.4, baseZ - 14);
    camera.position.lerp(camTargetPos, Math.min(1, delta * 4.5));
    camera.lookAt(lookTargetPos);

    // 24/7 Continuous object rotations
    for (let i = 0; i < spinGroupRefs.current.length; i++) {
      const grp = spinGroupRefs.current[i];
      if (!grp) continue;
      grp.rotation.y = t * (0.45 + (i % 3) * 0.15) * (i % 2 === 0 ? 1 : -1);
      grp.rotation.x = Math.sin(t * 0.7 + i) * 0.22;
    }
    for (let i = 0; i < archRefs.current.length; i++) {
      const arch = archRefs.current[i];
      if (!arch) continue;
      arch.rotation.z = Math.sin(t * 0.35 + i * 0.8) * 0.04;
    }
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.bg, 14, 34]} />

      <ambientLight intensity={1.12} color="#ffffff" />
      <hemisphereLight args={['#ffffff', '#e2e8f0', 0.88]} />
      <directionalLight position={[10, 18, 12]} intensity={1.35} color="#fffbeb" />
      <directionalLight position={[-10, -4, 6]} intensity={0.45} color={palette.secondary} />

      {/* Architectural Light 3D Perspective Runway Floor */}
      <gridHelper args={[54, 36, '#94a3b8', palette.grid]} position={[0, -3.2, -16]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.25, -16]}>
        <planeGeometry args={[56, 62]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.85} />
      </mesh>

      {/* Scroll-Along Sculpted Corridor Arches & 24/7 Animated Non-Space Objects */}
      {SCROLL_STATIONS.map((zPos, idx) => (
        <group
          key={idx}
          ref={(el) => {
            archRefs.current[idx] = el;
          }}
          position={[0, 0, zPos]}
        >
          {/* Crisp Architectural Side Pillars framing center viewport */}
          {[-7.2, 7.2].map((px, sideIdx) => (
            <group key={px} position={[px, -0.5, 0]}>
              <mesh>
                <boxGeometry args={[0.42, 5.4, 0.42]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
              </mesh>
              <mesh position={[sideIdx === 0 ? 0.22 : -0.22, 0, 0]}>
                <boxGeometry args={[0.08, 5.2, 0.44]} />
                <meshStandardMaterial
                  color={sideIdx === 0 ? palette.primary : palette.secondary}
                  emissive={sideIdx === 0 ? palette.primary : palette.secondary}
                  emissiveIntensity={0.22}
                />
              </mesh>
            </group>
          ))}

          {/* Left Wing 24/7 Animated 3D Toy */}
          <Float speed={1.5 + idx * 0.1} rotationIntensity={0.25} floatIntensity={0.55}>
            <group
              ref={(el) => {
                spinGroupRefs.current[idx * 2] = el;
              }}
              position={[-5.3, idx % 2 === 0 ? 1.5 : -0.8, 0.8]}
            >
              {idx % 3 === 0 ? (
                <Gamepad3D bodyColor={palette.darkBody} accentColor={palette.primary} scale={0.85} animate={false} />
              ) : idx % 3 === 1 ? (
                <PuzzleBlock3D scale={1.15} />
              ) : (
                <GoldenTrophy3D scale={0.95} animate={false} />
              )}
            </group>
          </Float>

          {/* Right Wing 24/7 Animated 3D Toy */}
          <Float speed={1.6 + idx * 0.1} rotationIntensity={0.3} floatIntensity={0.6}>
            <group
              ref={(el) => {
                spinGroupRefs.current[idx * 2 + 1] = el;
              }}
              position={[5.3, idx % 2 === 0 ? -0.9 : 1.4, 0.6]}
            >
              {idx % 3 === 0 ? (
                <GamingDice3D bodyColor={palette.darkBody} pipColor="#ffffff" scale={0.88} />
              ) : idx % 3 === 1 ? (
                <JoystickPedestal3D baseColor={palette.darkBody} ballColor={palette.accent} scale={0.92} />
              ) : (
                <ArcadeCoin3D scale={0.95} animate={false} />
              )}
            </group>
          </Float>
        </group>
      ))}
    </>
  );
}

function FallbackCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let raf = 0;
    const pts = [];
    const colors = ['rgba(15,23,42,0.12)', 'rgba(109,40,217,0.16)', 'rgba(8,145,178,0.16)'];
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    const init = () => {
      pts.length = 0;
      const n = Math.min(48, Math.floor((window.innerWidth * window.innerHeight) / 20000));
      for (let i = 0; i < n; i++) {
        pts.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          s: Math.random() * 6 + 4,
          c: colors[i % colors.length],
        });
      }
    };
    const draw = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      pts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, p.s, p.s);
      });
      raf = requestAnimationFrame(draw);
    };
    resize();
    init();
    draw();
    const onResize = () => {
      resize();
      init();
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return <canvas ref={ref} style={{ width: '100%', height: '100%', background: '#ffffff' }} />;
}

export default function ArcadeScene({ theme = 'default', paused = false, scrollProgressRef }) {
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e) => {
      mouseRef.current.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      mouseRef.current.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <div id="particle-bg" aria-hidden="true">
      <WebGLErrorBoundary fallback={<FallbackCanvas />}>
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          dpr={[1, 1.5]}
          camera={{ position: [0, 1.65, 8.4], fov: 50, near: 0.2, far: 75 }}
          gl={{ alpha: false, antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl, scene }) => {
            gl.setClearColor('#ffffff', 1);
            scene.background = new THREE.Color('#ffffff');
          }}
        >
          <WhiteScrollGallery theme={theme} mouseRef={mouseRef} scrollProgressRef={scrollProgressRef} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
