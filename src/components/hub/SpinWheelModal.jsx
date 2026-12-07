import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SPIN_GAMES } from '../../data/arcadeData';
import { SFX } from '../../utils/audio';

export default function SpinWheelModal({ wheelOpen, onCloseWheel, onLaunchGame }) {
  const canvasRef = useRef(null);
  const rotationRef = useRef(0);
  const animRafRef = useRef(null);
  const [spinning, setSpinning] = useState(false);
  const [resultGame, setResultGame] = useState(null);

  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 20;
    const slices = SPIN_GAMES.length;
    const sliceAngle = (Math.PI * 2) / slices;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(rotationRef.current);

    for (let i = 0; i < slices; i++) {
      const startAngle = i * sliceAngle;
      const endAngle = (i + 1) * sliceAngle;

      ctx.fillStyle = SPIN_GAMES[i].color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.stroke();

      const textAngle = startAngle + sliceAngle / 2;
      ctx.save();
      ctx.rotate(textAngle);
      ctx.translate(radius * 0.65, 0);
      ctx.rotate(-textAngle - rotationRef.current);

      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 14px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SPIN_GAMES[i].emoji, 0, 0);

      ctx.font = '600 11px "Space Grotesk", sans-serif';
      ctx.fillText(SPIN_GAMES[i].name, 0, 18);
      ctx.restore();
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#7c3aed';
    ctx.font = 'bold 16px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);

    ctx.restore();
  }, []);

  useEffect(() => {
    if (wheelOpen) {
      rotationRef.current = 0;
      drawWheel();
    }
  }, [wheelOpen, drawWheel]);

  useEffect(() => {
    return () => {
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    SFX.select();

    const spins = 3 + Math.random() * 2;
    const duration = 3000 + Math.random() * 2000;
    const startRotation = rotationRef.current;
    const targetRotation = startRotation + spins * Math.PI * 2 + Math.random() * Math.PI * 2;
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      const easeProgress = 1 - Math.pow(1 - progress, 3);

      rotationRef.current = startRotation + (targetRotation - startRotation) * easeProgress;
      drawWheel();

      if (progress < 1) {
        animRafRef.current = requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        const sliceAngle = (Math.PI * 2) / SPIN_GAMES.length;
        const pointerAngle = (((Math.PI * 1.5 - rotationRef.current) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const selectedIndex = Math.floor(pointerAngle / sliceAngle) % SPIN_GAMES.length;
        onCloseWheel();
        setResultGame(SPIN_GAMES[selectedIndex]);
        SFX.levelUp();
      }
    };

    animRafRef.current = requestAnimationFrame(animate);
  };

  return (
    <>
      <div className={`spin-modal${wheelOpen ? '' : ' hidden'}`} id="spinModal">
        <div className="spin-container">
          <button
            className="spin-close-btn"
            id="spinCloseBtn"
            onClick={() => {
              if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
              setSpinning(false);
              onCloseWheel();
            }}
          >
            ✕
          </button>
          <div className="spin-wheel-wrapper">
            <div className="spin-indicator">▼</div>
            <canvas ref={canvasRef} id="spinCanvas" width={500} height={500} />
          </div>
          <button className="spin-button" id="spinButton" disabled={spinning} onClick={handleSpin}>
            <span>🎰</span> SPIN
          </button>
        </div>
      </div>

      <div className={`spin-result-modal${resultGame ? '' : ' hidden'}`} id="spinResultModal">
        <div className="spin-result-card">
          <button className="spin-close-btn" id="resultCloseBtn" onClick={() => setResultGame(null)}>
            ✕
          </button>
          <div className="result-avatar" id="resultAvatar">
            {resultGame ? <span key={resultGame.key}>{resultGame.emoji}</span> : null}
          </div>
          <div className="result-title" id="resultTitle">
            {resultGame ? resultGame.name : 'GAME'}
          </div>
          <div className="result-text">Feeling lucky? Let&apos;s go!</div>
          <div className="result-buttons">
            <button
              className="btn"
              id="resultPlayBtn"
              onClick={() => {
                if (!resultGame) return;
                const key = resultGame.key;
                setResultGame(null);
                onLaunchGame(key);
              }}
            >
              ▶ PLAY NOW
            </button>
            <button
              className="btn btn-secondary"
              id="resultSpinAgainBtn"
              onClick={() => {
                setResultGame(null);
                onCloseWheel(true);
              }}
            >
              <span>🎡</span> SPIN AGAIN
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
