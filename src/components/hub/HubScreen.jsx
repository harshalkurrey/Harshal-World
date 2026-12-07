import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ASSETS } from '../../data/assets';
import { useLenisScroll } from '../../hooks/useLenisScroll';
import Navbar from './Navbar';
import HeroSection from './HeroSection';
import DailyRewardsCard from './DailyRewardsCard';
import GameGridSection from './GameGridSection';
import SpinWheelModal from './SpinWheelModal';
import HubBottomSection from './HubBottomSection';
import AchievementsSection from './AchievementsSection';
import SettingsModal from './SettingsModal';
import { SFX } from '../../utils/audio';

gsap.registerPlugin(ScrollTrigger);

export default function HubScreen({
  visible,
  state,
  onToggleSound,
  onCycleTheme,
  onChangeVolume,
  onSaveName,
  onSelectEmojiAvatar,
  onResetScores,
  onClaimDaily,
  onLaunchGame,
  onScrollProgress,
  showToast,
}) {
  const scrollWrapRef = useRef(null);
  const contentRef = useRef(null);
  const searchInputRef = useRef(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [wheelOpen, setWheelOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const overallBest = useMemo(() => Math.max(...Object.values(state.bestScores || {}), 0), [state.bestScores]);

  const { showBackToTop, scrollToTop } = useLenisScroll({
    active: visible,
    wrapperRef: scrollWrapRef,
    contentRef,
    onScrollProgress,
  });

  // GSAP ScrollTrigger animations synced with Lenis smooth scroll
  useEffect(() => {
    const scroller = scrollWrapRef.current;
    const container = contentRef.current;
    if (!visible || !scroller || !container) return undefined;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      const revealEls = container.querySelectorAll('.reveal-section');
      revealEls.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              scroller,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      container.querySelectorAll('.games-grid').forEach((grid) => {
        const cards = grid.querySelectorAll('.game-card');
        if (!cards.length) return;
        gsap.fromTo(
          cards,
          { opacity: 0, y: 26, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.52,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: grid,
              scroller,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      const smallItems = container.querySelectorAll('.stat-box, .achievement-item');
      if (smallItems.length) {
        gsap.fromTo(
          smallItems,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.04,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: smallItems[0],
              scroller,
              start: 'top 92%',
              once: true,
            },
          }
        );
      }
    }, container);

    return () => ctx.revert();
  }, [visible, searchTerm, activeFilter]);

  // '/' hotkey to focus game search when Hub is active and no modal is open
  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (wheelOpen || settingsOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, wheelOpen, settingsOpen]);

  return (
    <>
      <div className={`screen${visible ? '' : ' hidden'}`} id="hub-screen">
        <Navbar
          name={state.name}
          bestScore={overallBest}
          soundOn={state.soundOn}
          theme={state.theme}
          onToggleSound={onToggleSound}
          onCycleTheme={onCycleTheme}
          onOpenSettings={() => {
            setSettingsOpen(true);
            SFX.click();
          }}
        />
        <div ref={scrollWrapRef} className="hub-scroll-wrap">
          <div ref={contentRef} className="hub-content">
            <HeroSection
              name={state.name}
              avatar={state.avatar}
              xp={state.xp}
              gamesPlayed={state.gamesPlayed}
              bestCombo={state.bestCombo}
              coins={state.coins}
              theme={state.theme}
              onOpenSpin={() => setWheelOpen(true)}
              onLaunchFeatured={onLaunchGame}
            />
            <DailyRewardsCard dailyChallenge={state.dailyChallenge} onClaim={onClaimDaily} />
            <GameGridSection
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              searchInputRef={searchInputRef}
              bestScores={state.bestScores}
              onOpenSpin={() => setWheelOpen(true)}
              onLaunchGame={onLaunchGame}
            />
            <HubBottomSection
              leaderboard={state.leaderboard}
              totalScore={state.totalScore}
              gamesPlayed={state.gamesPlayed}
              bestCombo={state.bestCombo}
              xp={state.xp}
            />
            <AchievementsSection unlockedIds={state.achievements} />

            {/* Footer branding */}
            <div
              style={{
                textAlign: 'center',
                padding: '1.5rem 0 1rem',
                opacity: 0.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '.5rem',
              }}
            >
              <img src={ASSETS.logo} alt="Logo" style={{ width: '18px', height: '18px', borderRadius: '50%' }} />
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '.68rem', color: 'var(--text2)', fontWeight: 600 }}>
                HARSHAL WORLD &copy; 2026
              </span>
            </div>
          </div>
        </div>
        <button
          id="backToTopBtn"
          className={`back-to-top-btn${showBackToTop ? ' visible' : ''}`}
          title="Back to Top"
          onClick={scrollToTop}
        >
          ▲
        </button>

        <SpinWheelModal
          wheelOpen={wheelOpen}
          onCloseWheel={(reopen) => setWheelOpen(Boolean(reopen))}
          onLaunchGame={onLaunchGame}
        />
      </div>

      <SettingsModal
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onToggleSound={onToggleSound}
        onChangeVolume={onChangeVolume}
        onSaveName={onSaveName}
        onSelectEmojiAvatar={onSelectEmojiAvatar}
        onResetScores={onResetScores}
        showToast={showToast}
      />
    </>
  );
}
