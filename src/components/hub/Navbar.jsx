import React from 'react';
import { ASSETS } from '../../data/assets';
import { THEMES } from '../../data/arcadeData';

export default function Navbar({ name, bestScore, soundOn, theme, onToggleSound, onCycleTheme, onOpenSettings }) {
  const themeInfo = THEMES[theme] || THEMES.default;

  return (
    <nav className="navbar">
      <div className="nav-logo">
        <img
          src={ASSETS.logo}
          alt="Logo"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            verticalAlign: 'middle',
            marginRight: '6px',
            filter: 'drop-shadow(0 0 8px rgba(124,58,237,0.6))',
          }}
        />
        HARSHAL WORLD
      </div>
      <div className="nav-greeting">
        Welcome, <span id="navName">{name || 'Player'}</span>
      </div>
      <div className="nav-best">
        <span>🏆</span> <span id="navBest">{bestScore}</span>
      </div>
      <button className="nav-btn" id="soundToggleNav" title="Toggle Sound" onClick={onToggleSound}>
        <span key={soundOn ? 'on' : 'off'}>{soundOn ? '🔊' : '🔇'}</span>
      </button>
      <button className="nav-btn" id="themeToggleNav" title="Cycle Theme" onClick={onCycleTheme}>
        <span key={themeInfo.icon}>{themeInfo.icon}</span> <span>{themeInfo.name}</span>
      </button>
      <button className="nav-btn" id="settingsBtn" onClick={onOpenSettings}>
        <span>⚙️</span>
      </button>
    </nav>
  );
}
