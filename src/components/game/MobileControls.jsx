import React, { useEffect, useRef, useState } from 'react';

function DPad({ keysRef, onDirection }) {
  const [pressedDir, setPressedDir] = useState(null);

  const bindDir = (dir) => {
    const keyName = `Arrow${dir.charAt(0).toUpperCase()}${dir.slice(1)}`;
    const press = (e) => {
      e.preventDefault();
      keysRef.current[keyName] = true;
      setPressedDir(dir);
      onDirection?.(dir.toUpperCase());
    };
    const release = (e) => {
      e.preventDefault();
      keysRef.current[keyName] = false;
      setPressedDir((prev) => (prev === dir ? null : prev));
    };
    return {
      onTouchStart: press,
      onTouchEnd: release,
      onTouchCancel: release,
    };
  };

  return (
    <div className="dpad">
      <div className={`dpad-btn dpad-up${pressedDir === 'up' ? ' pressed' : ''}`} data-dir="up" {...bindDir('up')}>
        ▲
      </div>
      <div className={`dpad-btn dpad-left${pressedDir === 'left' ? ' pressed' : ''}`} data-dir="left" {...bindDir('left')}>
        ◀
      </div>
      <div className="dpad-btn dpad-center">●</div>
      <div className={`dpad-btn dpad-right${pressedDir === 'right' ? ' pressed' : ''}`} data-dir="right" {...bindDir('right')}>
        ▶
      </div>
      <div className={`dpad-btn dpad-down${pressedDir === 'down' ? ' pressed' : ''}`} data-dir="down" {...bindDir('down')}>
        ▼
      </div>
    </div>
  );
}

export default function MobileControls({ activeGame, keysRef, onSliderMove, onSnakeDirection }) {
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const [thumbPct, setThumbPct] = useState(50);
  const [pressedBtn, setPressedBtn] = useState(null);

  useEffect(() => {
    if (activeGame === 'space') setThumbPct(50);
  }, [activeGame]);

  useEffect(() => {
    const getPct = (clientX) => {
      const track = trackRef.current;
      if (!track) return 0.5;
      const rect = track.getBoundingClientRect();
      return Math.max(0, Math.min(1, (clientX - rect.left) / (rect.width || 1)));
    };
    const move = (clientX) => {
      const pct = getPct(clientX);
      setThumbPct(pct * 100);
      onSliderMove?.(pct);
    };
    const onMouseMove = (e) => {
      if (draggingRef.current) move(e.clientX);
    };
    const onMouseUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [onSliderMove]);

  const handleTrackTouch = (e) => {
    e.preventDefault();
    const track = trackRef.current;
    if (!track || !e.touches.length) return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.touches[0].clientX - rect.left) / (rect.width || 1)));
    setThumbPct(pct * 100);
    onSliderMove?.(pct);
  };

  const bindKeyTouch = (id, keyName) => ({
    onTouchStart: (e) => {
      e.preventDefault();
      keysRef.current[keyName] = true;
      setPressedBtn(id);
    },
    onTouchEnd: (e) => {
      e.preventDefault();
      keysRef.current[keyName] = false;
      setPressedBtn((prev) => (prev === id ? null : prev));
    },
    onTouchCancel: (e) => {
      e.preventDefault();
      keysRef.current[keyName] = false;
      setPressedBtn((prev) => (prev === id ? null : prev));
    },
  });

  return (
    <>
      <div className={`mobile-controls${activeGame === 'space' ? ' active' : ''}`} id="mobileSpace">
        <div className="space-slider-wrap" id="spaceSliderWrap">
          <div
            ref={trackRef}
            className="space-slider-track"
            id="spaceSliderTrack"
            onTouchStart={(e) => {
              draggingRef.current = true;
              handleTrackTouch(e);
            }}
            onTouchMove={(e) => {
              if (draggingRef.current) handleTrackTouch(e);
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              draggingRef.current = false;
            }}
            onMouseDown={(e) => {
              draggingRef.current = true;
              const track = trackRef.current;
              if (!track) return;
              const rect = track.getBoundingClientRect();
              const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
              setThumbPct(pct * 100);
              onSliderMove?.(pct);
            }}
          >
            <div className="space-slider-thumb" id="spaceSliderThumb" style={{ left: `${thumbPct}%` }}>
              🚀
            </div>
          </div>
        </div>
        <div className="space-bottom-row">
          <div
            className={`mobile-btn mobile-btn-lg${pressedBtn === 'spaceLeft' ? ' pressed' : ''}`}
            id="spaceLeft"
            data-dir="left"
            {...bindKeyTouch('spaceLeft', 'ArrowLeft')}
          >
            ◀
          </div>
          <div
            className={`mobile-btn mobile-btn-bomb${pressedBtn === 'spaceBomb' ? ' pressed' : ''}`}
            id="spaceBomb"
            {...bindKeyTouch('spaceBomb', 'b')}
          >
            💣
          </div>
          <div
            className={`mobile-btn mobile-btn-lg${pressedBtn === 'spaceRight' ? ' pressed' : ''}`}
            id="spaceRight"
            data-dir="right"
            {...bindKeyTouch('spaceRight', 'ArrowRight')}
          >
            ▶
          </div>
        </div>
        <div className="fire-btn" id="fireBtn" {...bindKeyTouch('fireBtn', ' ')}>
          🔥
        </div>
      </div>

      <div className={`mobile-controls${activeGame === 'asteroid' ? ' active' : ''}`} id="mobileAsteroid">
        <DPad keysRef={keysRef} />
      </div>

      <div className={`mobile-controls${activeGame === 'zombie' ? ' active' : ''}`} id="mobileZombie">
        <DPad keysRef={keysRef} />
        <div
          className={`mobile-btn mobile-btn-lg${pressedBtn === 'zJump' ? ' pressed' : ''}`}
          style={{ position: 'absolute', right: '100px', bottom: '24px' }}
          {...bindKeyTouch('zJump', ' ')}
        >
          ⬆️
        </div>
        <div
          className={`fire-btn${pressedBtn === 'zFire' ? ' pressed' : ''}`}
          style={{ right: '20px', bottom: '20px' }}
          {...bindKeyTouch('zFire', 'FireTouch')}
        >
          🔥
        </div>
      </div>

      <div className={`mobile-controls${activeGame === 'snake' ? ' active' : ''}`} id="mobileSnake">
        <DPad keysRef={keysRef} onDirection={onSnakeDirection} />
      </div>
    </>
  );
}
