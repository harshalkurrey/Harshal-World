import React from 'react';
import { ASSETS } from '../../data/assets';
import { GAME_NAMES } from '../../data/arcadeData';

export default function GameHud({
  gameKey,
  score,
  livesDisplay,
  comboCount,
  comboFlashKey,
  paused,
  onBackToHub,
  onTogglePause,
}) {
  const renderHearts = (n) => {
    const max = Math.max(n, 5);
    const items = [];
    for (let i = 0; i < Math.max(0, n); i++) items.push(<span key={`full-${i}`}>❤️</span>);
    for (let i = n; i < max; i++) items.push(<span key={`empty-${i}`}>🖤</span>);
    return items;
  };

  const renderLives = () => {
    if (livesDisplay.mode === 'text') {
      return <span key={livesDisplay.text}>{livesDisplay.text}</span>;
    }
    if (livesDisplay.mode === 'spaceXp') {
      const xp = livesDisplay.xp || 0;
      const xpPercent = Math.min(100, Math.floor((xp / 50) * 100));
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span>{renderHearts(livesDisplay.lives)}</span>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: '#EC4899', fontWeight: 'bold', marginBottom: '2px' }}>
              <span>💎</span> XP {xp}/50
            </div>
            <div
              style={{
                background: '#e2e8f0',
                height: '6px',
                width: '90px',
                border: '1px solid rgba(15,23,42,0.2)',
                borderRadius: '3px',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  background: '#22C55E',
                  height: '100%',
                  width: `${xpPercent}%`,
                  transition: 'width 0.2s',
                }}
              />
            </div>
          </div>
        </div>
      );
    }
    return renderHearts(livesDisplay.lives ?? 3);
  };

  return (
    <div className="game-hud">
      <button className="hud-back" id="backToHub" onClick={onBackToHub}>
        ← HUB
      </button>
      <img
        src={ASSETS.logo}
        alt="Logo"
        className="hud-logo-img"
        style={{
          width: '22px',
          height: '22px',
          borderRadius: '50%',
          filter: 'drop-shadow(0 0 6px rgba(124,58,237,0.5))',
        }}
      />
      <div className="hud-game-name" id="hudGameName">
        {GAME_NAMES[gameKey] || 'GAME'}
      </div>
      <div className="hud-spacer" style={{ flex: 1 }} />
      <div className="hud-lives" id="hudLives">
        {renderLives()}
      </div>
      <div
        key={comboFlashKey}
        className={`hud-combo${comboCount > 2 ? ' combo-flash' : ''}`}
        id="hudCombo"
      >
        {comboCount > 1 ? `${comboCount}x COMBO!` : ''}
      </div>
      <div className="hud-right">
        <div className="hud-score-label" style={{ fontSize: '.75rem', color: 'var(--text2)' }}>SCORE</div>
        <div className="hud-score" id="hudScore">
          {score}
        </div>
        <button className="nav-btn" id="pauseBtn" onClick={onTogglePause}>
          <span key={paused ? 'play' : 'pause'}>{paused ? '▶' : '⏸'}</span>
        </button>
      </div>
    </div>
  );
}
