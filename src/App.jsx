import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import NotificationBox from './components/common/NotificationBox';
import AchievementToasts from './components/common/AchievementToasts';
import LoadingScreen from './components/screens/LoadingScreen';
import NameScreen from './components/screens/NameScreen';
import LevelScreen from './components/screens/LevelScreen';
import HubScreen from './components/hub/HubScreen';
import GameScreen from './components/game/GameScreen';
import { useArcadeState } from './hooks/useArcadeState';
import { initTwemojiObserver } from './utils/emoji';

const ArcadeScene = lazy(() => import('./canvas/ArcadeScene'));

export default function App() {
  const {
    state,
    stateRef,
    notifications,
    achievementToasts,
    dismissNotification,
    dismissAchievementToast,
    clearAllToasts,
    showToast,
    updateNameAndAvatar,
    updatePlayerName,
    updateLevel,
    cycleTheme,
    toggleSound,
    updateVolume,
    updateEmojiAvatar,
    recordGameStarted,
    recordBestCombo,
    recordGameResult,
    claimDailyReward,
    resetProgress,
  } = useArcadeState();

  const [screen, setScreen] = useState('loading');
  const [activeGame, setActiveGame] = useState('');
  const [launchToken, setLaunchToken] = useState(0);
  const scrollProgressRef = useRef(0);

  useEffect(() => {
    return initTwemojiObserver();
  }, []);

  const handleLoadingComplete = useCallback(() => {
    setScreen(stateRef.current.name ? 'hub' : 'name');
  }, [stateRef]);

  const handleNameSubmit = useCallback(
    (name, avatar) => {
      updateNameAndAvatar(name, avatar);
      setScreen('level');
    },
    [updateNameAndAvatar]
  );

  const handleSelectLevel = useCallback(
    (level) => {
      updateLevel(level);
      setScreen('hub');
    },
    [updateLevel]
  );

  const handleLaunchGame = useCallback((gameKey) => {
    setActiveGame(gameKey);
    setLaunchToken((t) => t + 1);
    setScreen('game');
  }, []);

  const handleReturnHub = useCallback(() => {
    setScreen('hub');
    setActiveGame('');
  }, []);

  const handleScrollProgress = useCallback((p) => {
    scrollProgressRef.current = p;
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <ArcadeScene theme={state.theme} paused={screen === 'game'} scrollProgressRef={scrollProgressRef} />
      </Suspense>

      <LoadingScreen visible={screen === 'loading'} onComplete={handleLoadingComplete} />

      <NameScreen visible={screen === 'name'} onSubmit={handleNameSubmit} />

      <LevelScreen
        visible={screen === 'level'}
        currentLevel={state.level}
        onSelectLevel={handleSelectLevel}
      />

      <HubScreen
        visible={screen === 'hub'}
        state={state}
        onToggleSound={toggleSound}
        onCycleTheme={cycleTheme}
        onChangeVolume={updateVolume}
        onSaveName={updatePlayerName}
        onSelectEmojiAvatar={updateEmojiAvatar}
        onResetScores={resetProgress}
        onClaimDaily={claimDailyReward}
        onLaunchGame={handleLaunchGame}
        onScrollProgress={handleScrollProgress}
        showToast={showToast}
      />

      <GameScreen
        visible={screen === 'game'}
        activeGame={activeGame}
        launchToken={launchToken}
        state={state}
        stateRef={stateRef}
        onReturnHub={handleReturnHub}
        onRestartGame={handleLaunchGame}
        onGameStarted={recordGameStarted}
        onRecordCombo={recordBestCombo}
        onRecordResult={recordGameResult}
      />

      <NotificationBox notifications={notifications} onDismiss={dismissNotification} />
      <AchievementToasts
        toasts={achievementToasts}
        onDismiss={dismissAchievementToast}
        onClearAll={clearAllToasts}
      />
    </>
  );
}
