import React, { useState } from 'react';
import { getZombieLevelConfig, ZOMBIE_MAX_LEVEL } from '../../games/zombieEngine.js';

export const TUTORIAL_FEATURES = [
  {
    step: 1,
    title: '1/7 • MOVE & ROTATE VIEW',
    desc: 'Use W / A / S / D (or Arrow Keys) to move, and click + move Mouse (or Q/E) to rotate camera.',
  },
  {
    step: 2,
    title: '2/7 • JUMP ACTION',
    desc: 'Press SPACE to jump over obstacles and climb tactical dark crates.',
  },
  {
    step: 3,
    title: '3/7 • SWITCH CAMERA POV',
    desc: 'Press V (or click POV button) to switch between 1st-Person Eye View & 3rd-Person Behind View.',
  },
  {
    step: 4,
    title: '4/7 • SWITCH BETWEEN 2 GUNS',
    desc: 'Press 1 (Rifle) / 2 (Pistol), Tab, or scroll Mouse Wheel to switch weapons — press R to reload.',
  },
  {
    step: 5,
    title: '5/7 • AIM & ELIMINATE TARGET',
    desc: 'Left-Click (hold) to shoot the zombie ahead and watch hit stagger & collapse animations!',
  },
  {
    step: 6,
    title: '6/7 • LOOT MEDIKIT, SCOPE & BETTER GUN',
    desc: 'Walk over glowing loot drops ahead! Then Right-Click / press F to test Optical Scope Zoom (or H to heal).',
  },
  {
    step: 7,
    title: '7/7 • SPECIAL ENEMY DRILL (BOMBER / ARCHER / KATANA)',
    desc: 'Shoot the rushing Bomber from safe range before it blasts! Watch for Katana dashers & Archers in Levels 1–100.',
  },
];

const CONTROLS_GUIDE = [
  { key: 'W A S D / Arrows', label: 'Run & Strafe' },
  { key: 'Mouse Move / Q E', label: 'Rotate Screen' },
  { key: 'Left Click', label: 'Fire Active Gun' },
  { key: 'Wheel / 1 / 2 / Tab', label: 'Switch Rifle & Pistol' },
  { key: 'Space', label: 'Jump' },
  { key: 'V', label: 'Eye View ↔ Behind View' },
  { key: 'Right Click / F', label: 'Toggle Scope Zoom' },
  { key: 'H', label: 'Use Medikit (+45 HP)' },
  { key: 'R', label: 'Reload Magazine' },
  { key: 'L / Esc', label: 'Level Map / Pause' },
];

export default function ZombieHUD({
  hud,
  unlockedLevel,
  levelMenuOpen,
  pov,
  damageFlashActive,
  radarDots,
  tutorialStepIdx,
  tutorialDone,
  onSetLevelMenuOpen,
  onTogglePov,
  onSelectLevel,
  onStartTutorial,
  onNextLevel,
}) {
  const [showControlsGuide, setShowControlsGuide] = useState(false);
  const activeStep = TUTORIAL_FEATURES[Math.min(tutorialStepIdx, TUTORIAL_FEATURES.length - 1)];
  const isTutorial = hud.level === 0;
  const reserveText = hud.activeReserve === Infinity ? '∞' : hud.activeReserve;

  return (
    <>
      {/* Damage Vignette Flash */}
      {damageFlashActive && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 9,
            boxShadow: 'inset 0 0 90px 28px rgba(220, 38, 38, 0.52)',
            background: 'radial-gradient(circle, transparent 58%, rgba(220, 38, 38, 0.16) 100%)',
          }}
        />
      )}

      {/* Clean Minimal Combat HUD (No Clutter / No Uncertain Details) */}
      <div className="arena-3d-hud-top" style={{ maxWidth: 'calc(100% - 140px)' }}>
        <button
          type="button"
          className="arena-white-pill arena-white-btn"
          style={{
            background: '#0f172a',
            color: '#ffffff',
            borderColor: '#0f172a',
            boxShadow: '0 4px 0 #334155',
          }}
          onClick={() => onSetLevelMenuOpen((v) => !v)}
          title="Open Missions"
        >
          {isTutorial ? (
            <span>🎓 <strong style={{ color: '#38bdf8' }}>TUTORIAL</strong></span>
          ) : (
            <span>🗺️ Lvl <strong style={{ color: '#a78bfa' }}>{hud.level}</strong>/100</span>
          )}
        </button>

        <div
          className="arena-white-pill"
          style={{
            background: '#0f172a',
            color: '#f8fafc',
            borderColor: '#1e293b',
            boxShadow: '0 4px 0 #334155',
          }}
        >
          <span>
            ❤️ <strong style={{ color: hud.hp <= 30 ? '#f87171' : '#34d399' }}>{hud.hp}</strong>
          </span>
          {!isTutorial && (
            <>
              <span className="pill-divider" style={{ color: '#475569' }}>•</span>
              <span>
                🧟 <strong style={{ color: '#fbbf24' }}>{hud.waveRemaining}</strong>
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          className="arena-white-pill arena-white-btn"
          style={{
            background: pov === 'first' ? '#4c1d95' : '#0f172a',
            color: '#ffffff',
            borderColor: '#334155',
            boxShadow: '0 4px 0 #1e293b',
          }}
          onClick={onTogglePov}
          title="Switch Camera POV [V]"
        >
          {pov === 'first' ? '👁️ Eye' : '🎥 Behind'}
        </button>
      </div>

      {/* Top Right Compact Ammo Pill + Zombie Radar + Boss HP (only when Boss active) */}
      <div className="arena-3d-powerups" style={{ alignItems: 'flex-end', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            className="arena-white-pill"
            style={{
              background: '#0f172a',
              color: '#f8fafc',
              borderColor: '#1e293b',
              boxShadow: '0 4px 0 #334155',
            }}
          >
            <strong style={{ color: '#fbbf24' }}>{hud.activeSlot === 0 ? hud.primaryName : hud.secondaryName}</strong>
            <span>{hud.reloading ? '⟳' : `${hud.activeAmmo}/${reserveText}`}</span>
            <span className="pill-divider" style={{ color: '#475569' }}>|</span>
            <span>💊 {hud.medikits}</span>
            {hud.hasScope && (
              <>
                <span className="pill-divider" style={{ color: '#475569' }}>|</span>
                <span style={{ color: hud.scoped ? '#38bdf8' : '#cbd5e1' }}>🔭 {hud.scopeZoom}x</span>
              </>
            )}
          </div>

          <div
            className="zombie-radar-circle"
            style={{
              width: '74px',
              height: '74px',
              borderRadius: '50%',
              background: 'rgba(15, 23, 42, 0.92)',
              border: '2px solid #334155',
              boxShadow: '0 6px 16px rgba(15,23,42,0.22)',
              position: 'relative',
              overflow: 'hidden',
            }}
            title="Zombie Radar"
          >
            <div style={{ position: 'absolute', inset: '22%', borderRadius: '50%', border: '1px solid rgba(148,163,184,0.22)' }} />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '5px',
                width: 0,
                height: 0,
                transform: 'translateX(-50%)',
                borderLeft: '5px solid transparent',
                borderRight: '5px solid transparent',
                borderBottom: '8px solid #38bdf8',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#ffffff',
                transform: 'translate(-50%, -50%)',
              }}
            />
            {(radarDots || []).map((dot, idx) => (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${50 + dot.rx * 40}%`,
                  top: `${50 + dot.rz * 40}%`,
                  width: dot.isBoss ? '7px' : '5px',
                  height: dot.isBoss ? '7px' : '5px',
                  borderRadius: '50%',
                  background: dot.isBoss ? '#fbbf24' : '#ef4444',
                  transform: 'translate(-50%, -50%)',
                }}
              />
            ))}
          </div>
        </div>

        {hud.bossMaxHp > 0 && (
          <div
            className="arena-white-pill"
            style={{
              flexDirection: 'column',
              alignItems: 'stretch',
              gap: '4px',
              minWidth: '170px',
              background: '#0f172a',
              color: '#ffffff',
              borderColor: '#e11d48',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: '#fda4af' }}>
              <span>👑 BOSS</span>
              <span>{Math.max(0, hud.bossHp)} / {hud.bossMaxHp}</span>
            </div>
            <div style={{ height: '6px', background: '#334155', borderRadius: '4px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
                  height: '100%',
                  background: '#f43f5e',
                  transition: 'width 0.15s',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Focused Single-Card Tutorial Tracker (ONLY visible during Level 0 Tutorial) */}
      {isTutorial && !levelMenuOpen && !tutorialDone && (
        <div
          className="zombie-tutorial-card"
          style={{
            position: 'absolute',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(15, 23, 42, 0.94)',
            color: '#ffffff',
            padding: '12px 18px',
            borderRadius: '14px',
            border: '2px solid #38bdf8',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
            zIndex: 8,
            maxWidth: '520px',
            width: 'calc(100% - 32px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: '0.78rem', color: '#38bdf8' }}>
              {activeStep.title}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#e2e8f0', marginTop: '3px', lineHeight: 1.35 }}>
              {activeStep.desc}
            </div>
          </div>
          <button
            type="button"
            className="arena-white-pill arena-white-btn"
            style={{ flexShrink: 0, fontSize: '0.68rem' }}
            onClick={() => onSelectLevel(1)}
          >
            Skip → Lvl 1
          </button>
        </div>
      )}

      {/* Tutorial Complete Card */}
      {isTutorial && tutorialDone && !levelMenuOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(248, 250, 252, 0.90)',
            backdropFilter: 'blur(8px)',
            zIndex: 20,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            textAlign: 'center',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '2.5rem' }}>🎓</div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: '1.5rem', color: '#0f172a' }}>
            ALL 7 FEATURES MASTERED!
          </div>
          <p style={{ fontSize: '0.9rem', color: '#334155', maxWidth: '400px', fontWeight: 700 }}>
            You are ready for the 100-Level Zombie Campaign.
          </p>
          <button type="button" className="btn" onClick={() => onSelectLevel(1)}>
            ▶ START LEVEL 1 (Enter)
          </button>
        </div>
      )}

      {/* Dark Crisp Crosshair & Optical Scope */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 4,
        }}
      >
        {hud.scoped ? (
          <div
            style={{
              width: 'min(260px, 60vw)',
              height: 'min(260px, 60vw)',
              borderRadius: '50%',
              border: '3px solid #0f172a',
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.34), inset 0 0 24px rgba(15, 23, 42, 0.35)',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div style={{ position: 'absolute', width: '100%', height: '1.5px', background: 'rgba(15, 23, 42, 0.85)' }} />
            <div style={{ position: 'absolute', height: '100%', width: '1.5px', background: 'rgba(15, 23, 42, 0.85)' }} />
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444' }} />
          </div>
        ) : (
          <div style={{ position: 'relative', width: '22px', height: '22px', opacity: 0.9 }}>
            <div style={{ position: 'absolute', left: '10px', top: 0, width: '2px', height: '6px', background: '#0f172a' }} />
            <div style={{ position: 'absolute', left: '10px', bottom: 0, width: '2px', height: '6px', background: '#0f172a' }} />
            <div style={{ position: 'absolute', top: '10px', left: 0, width: '6px', height: '2px', background: '#0f172a' }} />
            <div style={{ position: 'absolute', top: '10px', right: 0, width: '6px', height: '2px', background: '#0f172a' }} />
            <div style={{ position: 'absolute', left: '9px', top: '9px', width: '4px', height: '4px', borderRadius: '50%', background: '#ef4444' }} />
          </div>
        )}
      </div>

      {/* Mission Select (Pre-Level-1 Tutorial + Clear 1..100 Levels + Optional Controls Sheet) */}
      {levelMenuOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(248, 250, 252, 0.97)',
            backdropFilter: 'blur(12px)',
            zIndex: 25,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '18px 20px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              width: '100%',
              maxWidth: '780px',
              marginBottom: '12px',
              padding: '14px 18px',
              background: '#0f172a',
              color: '#ffffff',
              borderRadius: '16px',
              boxShadow: '0 6px 0 #334155',
            }}
          >
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: '1.06rem' }}>
                🧟 ZOMBIE MISSIONS (TUTORIAL + LEVELS 1–100)
              </div>
              <div style={{ fontSize: '0.74rem', color: '#cbd5e1', marginTop: '3px' }}>
                Play the interactive 7-Feature Tutorial first or deploy directly to any unlocked level!
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="btn"
                style={{ padding: '8px 14px', fontSize: '0.75rem', background: 'linear-gradient(135deg, #0284c7, #0ea5e9)' }}
                onClick={onStartTutorial}
              >
                🎓 START TUTORIAL
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: '8px 14px', fontSize: '0.75rem' }}
                onClick={() => onSelectLevel(unlockedLevel)}
              >
                ▶ PLAY LVL {unlockedLevel}
              </button>
              <button
                type="button"
                className="arena-white-pill arena-white-btn"
                onClick={() => setShowControlsGuide((v) => !v)}
              >
                🎮 {showControlsGuide ? 'Hide Controls' : 'All Controls'}
              </button>
            </div>
          </div>

          {showControlsGuide && (
            <div
              style={{
                width: '100%',
                maxWidth: '780px',
                marginBottom: '12px',
                padding: '12px 16px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '14px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: '8px',
              }}
            >
              {CONTROLS_GUIDE.map((item) => (
                <div
                  key={item.key}
                  style={{
                    padding: '7px 10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                  }}
                >
                  <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, color: '#0f172a' }}>
                    {item.key}
                  </div>
                  <div style={{ color: '#475569', marginTop: '2px' }}>{item.label}</div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(62px, 1fr))',
              gap: '8px',
              width: '100%',
              maxWidth: '780px',
              paddingBottom: '24px',
            }}
          >
            {Array.from({ length: ZOMBIE_MAX_LEVEL }, (_, i) => i + 1).map((lvl) => {
              const cfg = getZombieLevelConfig(lvl);
              const unlocked = lvl <= unlockedLevel;
              const isCurr = lvl === hud.level;
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && onSelectLevel(lvl)}
                  style={{
                    padding: '9px 4px',
                    borderRadius: '12px',
                    border: isCurr ? '2px solid #7c3aed' : unlocked ? '1px solid #1e293b' : '1px solid #cbd5e1',
                    background: !unlocked ? '#e2e8f0' : isCurr ? '#1e1b4b' : '#0f172a',
                    color: !unlocked ? '#64748b' : '#ffffff',
                    fontFamily: "var(--font-display)",
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: unlocked ? 'pointer' : 'not-allowed',
                    opacity: unlocked ? 1 : 0.7,
                    boxShadow: unlocked ? '0 4px 0 #334155' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '3px',
                  }}
                >
                  <span>{lvl}</span>
                  <span style={{ fontSize: '0.56rem', color: unlocked ? '#a78bfa' : '#64748b' }}>
                    {!unlocked ? '🔒' : cfg.hasBoss ? '👑' : cfg.tierLabel.slice(0, 4)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Level Clear Card */}
      {hud.levelClear && !levelMenuOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(248, 250, 252, 0.90)',
            backdropFilter: 'blur(8px)',
            zIndex: 20,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            textAlign: 'center',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '2.5rem' }}>{hud.level >= 100 ? '👑' : '🏆'}</div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontSize: '1.55rem', color: '#0f172a' }}>
            {hud.level >= 100 ? 'ALL 100 LEVELS CONQUERED!' : `LEVEL ${hud.level} CLEARED!`}
          </div>
          <p style={{ fontSize: '0.9rem', color: '#334155', maxWidth: '410px', fontWeight: 700 }}>
            {hud.level >= 100
              ? `Final Score: ${hud.score}. You defeated the Level 100 Overlord!`
              : `Level ${hud.level + 1} is now OPEN! Guns, ammo, scope & medikits carry forward.`}
          </p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
            {hud.level < 100 && (
              <button type="button" className="btn" onClick={() => onNextLevel(hud.level + 1)}>
                ▶ PLAY LEVEL {hud.level + 1} (Enter)
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => onSetLevelMenuOpen(true)}>
              🗺️ LEVELS [L]
            </button>
          </div>
        </div>
      )}
    </>
  );
}
