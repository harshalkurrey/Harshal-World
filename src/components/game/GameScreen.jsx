import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ASSETS } from '../../data/assets';
import { SFX } from '../../utils/audio';
import { screenShake, showFloatingText, spawnConfetti } from '../../utils/emoji';
import GameHud from './GameHud';
import MobileControls from './MobileControls';
import TutorialOverlay from './TutorialOverlay';

const Snake3DGame = lazy(() => import('./Snake3DGame'));
const SpaceShooter3D = lazy(() => import('./SpaceShooter3D'));
const FlappyBird3D = lazy(() => import('./FlappyBird3D'));
const AsteroidDodge3D = lazy(() => import('./AsteroidDodge3D'));
const WhackABear3D = lazy(() => import('./WhackABear3D'));
const DinoJump3D = lazy(() => import('./DinoJump3D'));
const ZombieShooter3D = lazy(() => import('./ZombieShooter3D'));
const Cricket3DGame = lazy(() => import('./Cricket3DGame'));
const Racing3DGame = lazy(() => import('./Racing3DGame'));
const Subway3DGame = lazy(() => import('./Subway3DGame'));

export default function GameScreen({
  visible,
  activeGame,
  launchToken,
  state,
  stateRef,
  onReturnHub,
  onRestartGame,
  onGameStarted,
  onRecordCombo,
  onRecordResult,
}) {
  const wrapRef = useRef(null);
  const snake3DRef = useRef(null);
  const space3DRef = useRef(null);
  const keysRef = useRef({});

  const runningRef = useRef(false);
  const pausedRef = useRef(false);
  const comboCountRef = useRef(0);
  const comboTimerRef = useRef(null);
  const currentGameRef = useRef('');

  const [gameRunningState, setGameRunningState] = useState(false);
  const [paused, setPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [livesDisplay, setLivesDisplay] = useState({ mode: 'hearts', lives: 3 });
  const [comboCount, setComboCount] = useState(0);
  const [comboFlashKey, setComboFlashKey] = useState(0);
  const [activeTutorial, setActiveTutorial] = useState(null);
  const [gameOverState, setGameOverState] = useState(null);
  const [dinoSplitMobile, setDinoSplitMobile] = useState(false);

  const isSnake3D = visible && activeGame === 'snake';

  const isMobileViewport = useCallback(() => window.matchMedia('(max-width: 768px)').matches, []);

  const clearAllKeys = useCallback(() => {
    Object.keys(keysRef.current).forEach((k) => {
      keysRef.current[k] = false;
    });
  }, []);

  const updateDinoMobileLayout = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const enabled = visible && currentGameRef.current === 'dino' && isMobileViewport();
    setDinoSplitMobile(enabled);
    wrap.style.setProperty('--dino-mobile-split-pct', '60%');
  }, [visible, isMobileViewport]);

  const stopAllGames = useCallback(() => {
    runningRef.current = false;
    setGameRunningState(false);
    pausedRef.current = false;
    setPaused(false);
    if (comboTimerRef.current) {
      clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    comboCountRef.current = 0;
    setComboCount(0);
    setActiveTutorial(null);
    setGameOverState(null);
    setDinoSplitMobile(false);
    clearAllKeys();
  }, [clearAllKeys]);

  const addCombo = useCallback(() => {
    comboCountRef.current += 1;
    const val = comboCountRef.current;
    setComboCount(val);
    if (val > 2) setComboFlashKey((k) => k + 1);
    onRecordCombo(val);
    if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    comboTimerRef.current = setTimeout(() => {
      comboCountRef.current = 0;
      setComboCount(0);
    }, 2000);
    return val;
  }, [onRecordCombo]);

  const resetCombo = useCallback(() => {
    if (comboTimerRef.current) {
      clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    comboCountRef.current = 0;
    setComboCount(0);
  }, []);

  const handleEndGame = useCallback(
    (finalScore, gameKey, opts = {}) => {
      runningRef.current = false;
      setGameRunningState(false);
      const gKey = gameKey || currentGameRef.current;
      const prevBest = stateRef.current.bestScores?.[gKey] || 0;
      const isHighScore = opts.isHighOverride !== undefined ? opts.isHighOverride : finalScore > prevBest;
      const xpGained =
        opts.xpOverride !== undefined
          ? opts.xpOverride
          : Math.floor(finalScore / 2) + (stateRef.current.gamesPlayed || 0) * 5;

      const rankedUpTo = onRecordResult({
        game: gKey,
        score: finalScore,
        xpGained,
        highScoreOverride: opts.highScoreOverride,
      });

      if (rankedUpTo) {
        SFX.levelUp();
        showFloatingText(wrapRef.current, `🎉 RANK UP: ${rankedUpTo}!`, true);
      }

      const nextBest = Math.max(prevBest, opts.highScoreOverride ?? finalScore);
      setGameOverState({
        isHighScore,
        score: finalScore,
        xpGained,
        bestScore: nextBest,
      });

      if (isHighScore) spawnConfetti();
      if (!opts.silentDieSfx) SFX.die();
    },
    [stateRef, onRecordResult]
  );

  // Launch/re-launch selected 3D game synchronously after #game-screen becomes visible
  useLayoutEffect(() => {
    if (!visible || !activeGame || !launchToken) return;
    stopAllGames();
    currentGameRef.current = activeGame;
    updateDinoMobileLayout();

    if (activeGame === 'snake') {
      runningRef.current = true;
      setGameRunningState(true);
      onGameStarted();
      return;
    }

    const isTouch = 'ontouchstart' in window;
    if ((activeGame === 'space' || activeGame === 'asteroid') && !isTouch) {
      setActiveTutorial(activeGame);
      return;
    }

    if (activeGame === 'flappy') {
      setActiveTutorial('flappy');
      return;
    }

    runningRef.current = true;
    setGameRunningState(true);
    onGameStarted();
  }, [visible, activeGame, launchToken, stopAllGames, updateDinoMobileLayout, onGameStarted]);

  // Stop game when navigating away from GameScreen
  useEffect(() => {
    if (!visible) {
      stopAllGames();
      currentGameRef.current = '';
    }
  }, [visible, stopAllGames]);

  const togglePause = useCallback(() => {
    if (!runningRef.current) return;
    if (activeTutorial) return;
    if (gameOverState) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
  }, [activeTutorial, gameOverState]);

  // Global key tracking + ESC pause + window blur/resize cleanup
  useEffect(() => {
    const onKeyDown = (e) => {
      if (visible && e.key === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }
      keysRef.current[e.key] = true;
      const tag = document.activeElement?.tagName;
      if (e.key === ' ' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
      }
    };
    const onKeyUp = (e) => {
      keysRef.current[e.key] = false;
    };
    const onResize = () => {
      if (visible) updateDinoMobileLayout();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllKeys);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllKeys);
      window.removeEventListener('resize', onResize);
    };
  }, [visible, togglePause, updateDinoMobileLayout, clearAllKeys]);

  const handleTutorialContinue = () => {
    setActiveTutorial(null);
    updateDinoMobileLayout();
    runningRef.current = true;
    setGameRunningState(true);
    onGameStarted();
  };

  const handleQuitToHub = () => {
    stopAllGames();
    onReturnHub();
  };

  const handleLivesHeartsUpdate = useCallback((lives) => {
    setLivesDisplay({ mode: 'hearts', lives });
  }, []);

  const handleSpaceLivesUpdate = useCallback((lives, xp) => {
    setLivesDisplay({ mode: 'spaceXp', xp, lives });
  }, []);

  const handleLivesTextUpdate = useCallback((text) => {
    setLivesDisplay({ mode: 'text', text });
  }, []);

  const handleFloatText = useCallback((msg, big = false) => {
    showFloatingText(wrapRef.current, msg, big);
  }, []);

  const handleShake = useCallback(() => {
    screenShake(wrapRef.current);
  }, []);

  const isRunningActive = gameRunningState && !activeTutorial;

  return (
    <div className={`screen${visible ? '' : ' hidden'}`} id="game-screen">
      <GameHud
        gameKey={activeGame}
        score={score}
        livesDisplay={livesDisplay}
        comboCount={comboCount}
        comboFlashKey={comboFlashKey}
        paused={paused}
        onBackToHub={handleQuitToHub}
        onTogglePause={togglePause}
      />
      <div
        ref={wrapRef}
        className={`game-canvas-wrap arena-3d-wrap${dinoSplitMobile ? ' dino-mobile-split' : ''}${isSnake3D ? ' snake-3d-wrap' : ''}`}
        id="gameCanvasWrap"
      >
        {visible && activeGame && (
          <Suspense fallback={<div className="arena-3d-loading">Loading 3D White Arena...</div>}>
            {activeGame === 'snake' && (
              <Snake3DGame
                ref={snake3DRef}
                active={isSnake3D}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                onScoreChange={setScore}
                onLivesUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'space' && (
              <SpaceShooter3D
                ref={space3DRef}
                active={visible && activeGame === 'space'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                keysRef={keysRef}
                onScoreChange={setScore}
                onLivesUpdate={handleSpaceLivesUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'flappy' && (
              <FlappyBird3D
                active={visible && activeGame === 'flappy'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                onScoreChange={setScore}
                onLivesUpdate={handleLivesHeartsUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'asteroid' && (
              <AsteroidDodge3D
                active={visible && activeGame === 'asteroid'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                keysRef={keysRef}
                onScoreChange={setScore}
                onLivesUpdate={handleLivesHeartsUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'whack' && (
              <WhackABear3D
                active={visible && activeGame === 'whack'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                onScoreChange={setScore}
                onLivesTextUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'dino' && (
              <DinoJump3D
                active={visible && activeGame === 'dino'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                prevBestScore={state.bestScores?.dino || 0}
                onScoreChange={setScore}
                onLivesTextUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'zombie' && (
              <ZombieShooter3D
                active={visible && activeGame === 'zombie'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                keysRef={keysRef}
                onScoreChange={setScore}
                onLivesTextUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'cricket' && (
              <Cricket3DGame
                active={visible && activeGame === 'cricket'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                onScoreChange={setScore}
                onLivesTextUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'racing' && (
              <Racing3DGame
                active={visible && activeGame === 'racing'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                onScoreChange={setScore}
                onLivesTextUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
            {activeGame === 'subway' && (
              <Subway3DGame
                active={visible && activeGame === 'subway'}
                launchToken={launchToken}
                paused={paused}
                running={isRunningActive}
                level={state.level}
                prevBestScore={state.bestScores?.subway || 0}
                onScoreChange={setScore}
                onLivesTextUpdate={handleLivesTextUpdate}
                onAddCombo={addCombo}
                onResetCombo={resetCombo}
                onFloatText={handleFloatText}
                onShake={handleShake}
                onEndGame={handleEndGame}
              />
            )}
          </Suspense>
        )}

        <div className="sr-only" id="dinoMobileHint" aria-live="polite" hidden={!dinoSplitMobile}>
          For Dino Jump on mobile, tap upper area to jump. The lower area shows live game analysis.
        </div>

        {/* Pause Overlay */}
        <div className={`game-overlay${paused ? '' : ' hidden'}`} id="pauseOverlay">
          <div className="overlay-title">PAUSED</div>
          <div className="pause-menu-items">
            <div className="pause-item" id="resumeBtn" style={{ cursor: 'pointer', color: 'var(--neon2)' }} onClick={togglePause}>
              ▶ Resume
            </div>
            <div className="pause-item" id="restartBtn" style={{ cursor: 'pointer' }} onClick={() => onRestartGame(activeGame)}>
              ↩ Restart
            </div>
            <div className="pause-item" id="quitBtn" style={{ cursor: 'pointer', color: 'var(--red)' }} onClick={handleQuitToHub}>
              ✕ Quit to Hub
            </div>
          </div>
        </div>

        {/* Game Over Overlay */}
        <div className={`game-overlay${gameOverState ? '' : ' hidden'}`} id="gameOverOverlay">
          <img
            src={ASSETS.logo}
            alt="Logo"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '50%',
              marginBottom: '.5rem',
              filter: 'drop-shadow(0 0 12px rgba(124,58,237,0.7))',
            }}
          />
          <div className="overlay-title" id="gameOverTitle">
            {gameOverState?.isHighScore ? '🏆 NEW HIGH SCORE!' : 'GAME OVER'}
          </div>
          <div className="overlay-score" id="gameOverScore">
            Score: {gameOverState?.score || 0}
          </div>
          <div id="gameOverExtra" style={{ fontSize: '.85rem', color: 'var(--text2)', marginBottom: '1rem', textAlign: 'center' }}>
            +{gameOverState?.xpGained || 0} XP earned
            <br />
            Best: {gameOverState?.bestScore || 0}
          </div>
          <div style={{ fontSize: '.7rem', color: 'var(--text2)', marginBottom: '.5rem', fontFamily: 'var(--font-display)', letterSpacing: '0.08em' }}>
            HARSHAL WORLD
          </div>
          <div className="overlay-btns">
            <button
              className="btn"
              id="playAgainBtn"
              onClick={() => {
                setGameOverState(null);
                onRestartGame(activeGame);
              }}
            >
              PLAY AGAIN
            </button>
            <button className="btn btn-secondary" id="goHubBtn" onClick={handleQuitToHub}>
              ← HUB
            </button>
          </div>
        </div>

        <MobileControls
          activeGame={visible ? activeGame : ''}
          keysRef={keysRef}
          onSliderMove={(pct) => space3DRef.current?.setSliderPct?.(pct)}
          onSnakeDirection={(dir) => snake3DRef.current?.setDirection?.(dir)}
        />

        <TutorialOverlay activeTutorial={activeTutorial} onContinue={handleTutorialContinue} />
      </div>
    </div>
  );
}
