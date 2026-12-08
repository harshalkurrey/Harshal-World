import React, { Component, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';

export function responsiveFov(baseFov, size) {
  if (!size || !size.width || !size.height) return baseFov;
  const aspect = size.width / size.height;
  if (aspect >= 1.25) return baseFov;
  const refTan = Math.tan(((baseFov * Math.PI) / 180) * 0.5) * 1.25;
  const vertTan = refTan / Math.max(0.56, aspect);
  const deg = (Math.atan(vertTan) * 2 * 180) / Math.PI;
  return Math.min(82, Math.max(baseFov, Number(deg.toFixed(2))));
}

function ResponsiveCameraRig({ enabled = true }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const baseFovRef = useRef(null);

  useEffect(() => {
    if (!enabled || !camera?.isPerspectiveCamera) return;
    if (baseFovRef.current === null) baseFovRef.current = camera.fov;
    const nextFov = responsiveFov(baseFovRef.current, size);
    if (Math.abs(camera.fov - nextFov) > 0.1) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }, [enabled, camera, size.width, size.height]);

  return null;
}

export class Scene3DErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || '3D WebGL context could not be initialized.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            background: '#ffffff',
            color: '#0f172a',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '2.2rem' }}>{this.props.icon || '🎮'}</div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: '#7c3aed' }}>
            {this.props.title || '3D White Arena Mode'}
          </div>
          <p style={{ maxWidth: '380px', fontSize: '0.88rem', color: '#475569' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Retry 3D View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function WhiteStudioLighting({
  fogNear = 18,
  fogFar = 48,
  shadowExtent = 16,
  adaptiveCamera = true,
}) {
  return (
    <>
      <ResponsiveCameraRig enabled={adaptiveCamera} />
      <color attach="background" args={['#ffffff']} />
      <fog attach="fog" args={['#ffffff', fogNear, fogFar]} />
      <ambientLight intensity={1.08} color="#ffffff" />
      <hemisphereLight args={['#ffffff', '#e2e8f0', 0.92]} />
      <directionalLight
        position={[12, 22, 14]}
        intensity={1.38}
        color="#fffbeb"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={2}
        shadow-camera-far={65}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-12, 12, -10]} intensity={0.48} color="#ddd6fe" />
      <directionalLight position={[10, 8, -14]} intensity={0.34} color="#cffafe" />
    </>
  );
}
