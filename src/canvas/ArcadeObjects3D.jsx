import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

/** Sculpted 3D Retro Arcade Gamepad Controller (non-space toy studio asset) */
export function Gamepad3D({
  bodyColor = '#1e293b',
  accentColor = '#7c3aed',
  scale = 1,
  animate = true,
  ...props
}) {
  const ref = useRef(null);
  useFrame((state) => {
    if (!animate || !ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = Math.sin(t * 0.9) * 0.25;
    ref.current.rotation.z = Math.cos(t * 0.7) * 0.08;
  });

  return (
    <group ref={ref} scale={scale} {...props}>
      {/* Main body bar */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.9, 0.34]} />
        <meshStandardMaterial color={bodyColor} roughness={0.32} metalness={0.22} />
      </mesh>
      {/* Left & Right ergonomic grips */}
      {[-0.78, 0.78].map((gx) => (
        <mesh key={gx} position={[gx, -0.35, 0]} rotation={[0, 0, gx < 0 ? 0.22 : -0.22]} castShadow>
          <capsuleGeometry args={[0.26, 0.56, 6, 12]} />
          <meshStandardMaterial color={bodyColor} roughness={0.35} metalness={0.18} />
        </mesh>
      ))}
      {/* Accent Trim Bar */}
      <mesh position={[0, 0.42, 0.06]}>
        <boxGeometry args={[1.1, 0.09, 0.26]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.25} />
      </mesh>
      {/* Cross D-Pad (+) */}
      <group position={[-0.55, 0.08, 0.2]}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.12, 0.08]} />
          <meshStandardMaterial color="#0f172a" roughness={0.3} />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.12, 0.38, 0.08]} />
          <meshStandardMaterial color="#0f172a" roughness={0.3} />
        </mesh>
      </group>
      {/* 4 Colorful Action Buttons (A/B/X/Y) */}
      {[
        [0.54, 0.22, '#06b6d4'],
        [0.7, 0.08, '#ef4444'],
        [0.54, -0.06, '#10b981'],
        [0.38, 0.08, '#f59e0b'],
      ].map(([bx, by, c], i) => (
        <mesh key={i} position={[bx, by, 0.19]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.075, 0.08, 12]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.22} roughness={0.22} />
        </mesh>
      ))}
      {/* Dual Analog Sticks */}
      {[-0.25, 0.25].map((sx, idx) => (
        <mesh key={idx} position={[sx, -0.22, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.15, 0.14, 14]} />
          <meshStandardMaterial color={idx === 0 ? '#0f172a' : accentColor} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted 3D Arcade Joystick Cabinet Base */
export function JoystickPedestal3D({
  baseColor = '#0f172a',
  ballColor = '#ec4899',
  scale = 1,
  animate = true,
  ...props
}) {
  const stickRef = useRef(null);
  useFrame((state) => {
    if (!animate || !stickRef.current) return;
    const t = state.clock.elapsedTime;
    stickRef.current.rotation.x = Math.sin(t * 2.2) * 0.24;
    stickRef.current.rotation.z = Math.cos(t * 1.8) * 0.24;
  });

  return (
    <group scale={scale} {...props}>
      {/* Base Deck */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.34, 1.0]} />
        <meshStandardMaterial color={baseColor} roughness={0.35} metalness={0.2} />
      </mesh>
      {/* Top Plate */}
      <mesh position={[0, 0.19, 0]}>
        <boxGeometry args={[1.28, 0.06, 0.88]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
      </mesh>
      {/* Animated Stick + Glossy Ball Top */}
      <group ref={stickRef} position={[-0.28, 0.22, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.065, 0.56, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.6, 0]} castShadow>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial color={ballColor} roughness={0.18} metalness={0.15} />
        </mesh>
      </group>
      {/* Two Tactile Arcade Pushbuttons */}
      {[
        [0.24, -0.14, '#0891b2'],
        [0.44, 0.12, '#f59e0b'],
      ].map(([px, pz, col], i) => (
        <mesh key={i} position={[px, 0.25, pz]} castShadow>
          <cylinderGeometry args={[0.11, 0.12, 0.1, 14]} />
          <meshStandardMaterial color={col} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted 3D Championship Trophy Cup */
export function GoldenTrophy3D({ scale = 1, animate = true, ...props }) {
  const ref = useRef(null);
  useFrame((state) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.7;
  });

  return (
    <group ref={ref} scale={scale} {...props}>
      {/* Dark Pedestal Plinth */}
      <mesh position={[0, -0.52, 0]} castShadow>
        <boxGeometry args={[0.72, 0.26, 0.72]} />
        <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* Stem */}
      <mesh position={[0, -0.24, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.22, 0.36, 14]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.22} metalness={0.68} />
      </mesh>
      {/* Main Gold Cup */}
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.46, 0.22, 0.66, 18]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.18} metalness={0.72} />
      </mesh>
      {/* Cup Rim */}
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.46, 0.045, 10, 22]} />
        <meshStandardMaterial color="#d97706" roughness={0.2} metalness={0.7} />
      </mesh>
      {/* Side Handles */}
      {[-0.44, 0.44].map((hx) => (
        <mesh key={hx} position={[hx, 0.28, 0]} rotation={[0, 0, hx < 0 ? 0.15 : -0.15]} castShadow>
          <torusGeometry args={[0.16, 0.04, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.2} metalness={0.65} />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted 3D Tactile Gaming Die (D6) */
export function GamingDice3D({ bodyColor = '#0f172a', pipColor = '#ffffff', scale = 1, ...props }) {
  return (
    <group scale={scale} {...props}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.92, 0.92]} />
        <meshStandardMaterial color={bodyColor} roughness={0.26} metalness={0.22} />
      </mesh>
      {/* Front Face (5 pips) & Back Face (2 pips) */}
      {[
        [0, 0, 0.47],
        [-0.22, 0.22, 0.47],
        [0.22, 0.22, 0.47],
        [-0.22, -0.22, 0.47],
        [0.22, -0.22, 0.47],
      ].map(([x, y, z], i) => (
        <mesh key={`f-${i}`} position={[x, y, z]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color={pipColor} emissive={pipColor} emissiveIntensity={0.2} />
        </mesh>
      ))}
      {/* Top Face (3 pips) */}
      {[
        [-0.22, 0.47, -0.22],
        [0, 0.47, 0],
        [0.22, 0.47, 0.22],
      ].map(([x, y, z], i) => (
        <mesh key={`t-${i}`} position={[x, y, z]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.25} />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted 3D Arcade Coin Token */
export function ArcadeCoin3D({ scale = 1, animate = true, ...props }) {
  const ref = useRef(null);
  useFrame((state) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 1.9;
  });

  return (
    <group ref={ref} scale={scale} {...props}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.48, 0.48, 0.1, 24]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.2} metalness={0.72} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <torusGeometry args={[0.38, 0.04, 10, 24]} />
        <meshStandardMaterial color="#b45309" roughness={0.25} metalness={0.6} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.24, 0.24, 0.13]} />
        <meshStandardMaterial color="#0f172a" roughness={0.35} />
      </mesh>
    </group>
  );
}

/** Sculpted 3D 2x2 Rubik-Style Arcade Puzzle Cube */
export function PuzzleBlock3D({ scale = 1, ...props }) {
  const colors = ['#7c3aed', '#0891b2', '#059669', '#f59e0b', '#db2777', '#0f172a', '#2563eb', '#e11d48'];
  const offsets = [-0.21, 0.21];
  let idx = 0;

  return (
    <group scale={scale} {...props}>
      {offsets.map((x) =>
        offsets.map((y) =>
          offsets.map((z) => {
            const c = colors[idx++ % colors.length];
            return (
              <mesh key={`${x}-${y}-${z}`} position={[x, y, z]} castShadow>
                <boxGeometry args={[0.36, 0.36, 0.36]} />
                <meshStandardMaterial color={c} roughness={0.25} metalness={0.14} />
              </mesh>
            );
          })
        )
      )}
    </group>
  );
}
