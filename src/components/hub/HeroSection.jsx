import React, { Suspense, lazy } from 'react';
import { FALLBACK_AVATAR, LEVELS_XP } from '../../data/arcadeData';
import { getRank, getRankClass } from '../../utils/storage';
import { SFX } from '../../utils/audio';

const HeroShowcase3D = lazy(() => import('./HeroShowcase3D'));

export default function HeroSection({
  name,
  avatar,
  xp,
  gamesPlayed,
  bestCombo,
  coins,
  theme = 'default',
  onOpenSpin,
  onLaunchFeatured,
}) {
  const rank = getRank(xp);
  const rankIndex = LEVELS_XP.indexOf(rank);
  const nextRank = LEVELS_XP[rankIndex + 1];
  const pct = nextRank ? Math.min(100, Math.round(((xp - rank.min) / (rank.max - rank.min)) * 100)) : 100;

  return (
    <section className="hero-modern reveal-section">
      <div className="hero-modern-left">
        {/* Player Status Pill Row */}
        <div className="hero-identity-row">
          <div className="hero-avatar hero-avatar-sm">
            <img
              id="hubAvatar"
              src={avatar || FALLBACK_AVATAR}
              alt="avatar"
              onError={(e) => {
                if (e.currentTarget.src !== FALLBACK_AVATAR) e.currentTarget.src = FALLBACK_AVATAR;
              }}
            />
          </div>
          <span className={`rank-badge ${getRankClass(rank.name)}`} id="rankBadge">
            {rank.name}
          </span>
          <span className="hero-xp-pill" id="rankXp">
            {xp} / {rank.max === Infinity ? '∞' : rank.max} XP
          </span>
        </div>

        {/* Modern Editorial Display Title */}
        <div className="hero-kicker">3D LIGHT STUDIO ARCADE</div>
        <h1 className="hero-modern-title">
          Ready to play, <span className="hero-name" id="heroName">{name || 'Player'}</span>
        </h1>
        <p className="hero-modern-sub">
          7 interactive 3D worlds running natively in WebGL — climb ranks, unlock all 100 missions, and chase records.
        </p>

        {/* Sleek XP Progress */}
        <div className="hero-xp-block">
          <div className="xp-bar-wrap">
            <div className="xp-bar" id="xpBar" style={{ width: `${pct}%` }} />
          </div>
          <div className="xp-label">
            <span id="xpLabel">{xp} XP total</span>
            <span id="xpNext">{nextRank ? `${rank.max - xp} XP to ${nextRank.name}` : 'MAX RANK 🏆'}</span>
          </div>
        </div>

        {/* Quick Actions + Crisp Stat Trio */}
        <div className="hero-actions-row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              SFX.select();
              onLaunchFeatured?.('zombie');
            }}
          >
            ▶ PLAY 3D ARENA
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              SFX.click();
              onOpenSpin?.();
            }}
          >
            🎲 LUCKY SPIN
          </button>
        </div>

        <div className="hero-stats-inline">
          <div className="stat-chip">
            <strong id="statGames">{gamesPlayed}</strong>
            <span>Played</span>
          </div>
          <div className="stat-chip">
            <strong id="statCombo">{bestCombo}x</strong>
            <span>Best Combo</span>
          </div>
          <div className="stat-chip">
            <strong id="statCoins">{coins}</strong>
            <span>🪙 Coins</span>
          </div>
        </div>
      </div>

      {/* Live 24/7 Animated Non-Space 3D Studio Centerpiece */}
      <div className="hero-modern-right">
        <div className="hero-3d-badge">
          <span className="hero-live-dot" />
          <span>24/7 LIVE 3D STUDIO</span>
        </div>
        <Suspense fallback={<div className="hero-3d-placeholder" />}>
          <HeroShowcase3D theme={theme} />
        </Suspense>
      </div>
    </section>
  );
}
