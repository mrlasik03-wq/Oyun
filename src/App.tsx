import { useState, useEffect, useCallback, useRef } from 'react';
import { AdMob } from '@capacitor-community/admob';
const INTERSTITIAL_AD_ID = 'ca-app-pub-9898526534071465/9591190498';
import {
  STAGE_DURATION_SECONDS,
  TOTAL_LEVELS,
  getBoardSizeForDifficulty,
  getDifficultyForLevel,
  pickIsStageTimed,
  pickRandomLayerCount,
  generateLayerStack,
  createGameState,
  resetCurrentPuzzle,
  applyFill,
  applyToggleFlag,
  applyHint,
  getClueProgress,
  getClueNeighborCoords,
  isCellWatchedByClue,
  type Difficulty,
  type GameState,
  type PuzzleData,
  type ToolMode,
} from './game/puzzle';
import {
  playFillSound,
  playFlagSound,
  playWrongSound,
  playGameOverSound,
  playWinSound,
  playClueDoneSound,
  playCascadeSound,
} from './game/sound';
import { syncAmbientMusic } from './game/music';
import { loadStats, saveStats, type StoredStats, type TextureMode } from './game/storage';
import { TRANSLATIONS, formatNumber, type LanguageCode } from './game/i18n';
import { LanguageProvider } from './game/LanguageContext';
import { loadOrTickLeaderboardBots, tickLeaderboardBotsLive } from './game/leaderboard';
import { TopHud } from './components/TopHud';
import { RuleVisualGuide } from './components/RuleVisualGuide';
import {
  GameBoard,
  BLOCK_IMG,
  NUMBERED_BLOCK_IMG,
  CASCADE_STEP_MS,
  CASCADE_ANIM_MS,
} from './components/GameBoard';
import { BottomDock } from './components/BottomDock';
import { StatusOverlay } from './components/StatusOverlay';
import { RankUpOverlay, type RankUpData } from './components/RankUpOverlay';
import { SettingsModal } from './components/SettingsModal';
import { MainMenu } from './components/MainMenu';
import { LoadingScreen } from './components/LoadingScreen';
import { LeaderboardModal } from './components/LeaderboardModal';
import { HowToPlayModal } from './components/HowToPlayModal';

const AUTO_RESTART_SECONDS = 3;

function buildStage(
  level: number,
  lastMediumTimed?: boolean
): {
  difficulty: Difficulty;
  isTimed: boolean;
  stack: PuzzleData[];
} {
  const difficulty = getDifficultyForLevel(level);
  const size = getBoardSizeForDifficulty(difficulty);
  const isTimed = pickIsStageTimed(difficulty, Math.random, lastMediumTimed);
  const stack = generateLayerStack(size, pickRandomLayerCount(), Math.random, difficulty);
  return { difficulty, isTimed, stack };
}

export default function App() {
    useEffect(() => {
    AdMob.initialize({ initializeForTesting: false })
      .then(() => AdMob.prepareInterstitial({ adId: INTERSTITIAL_AD_ID, isTesting: false }))
      .then(() => AdMob.showInterstitial())
      .catch(() => {});
  }, []);
  const [initialSetup] = useState<{
    stats: StoredStats;
    difficulty: Difficulty;
    isTimed: boolean;
    stack: PuzzleData[];
  }>(() => {
    const loaded = loadStats();
    const stage = buildStage(loaded.currentLevel, loaded.lastMediumTimed);
    const updated: StoredStats = {
      ...loaded,
      lastDifficulty: stage.difficulty,
      lastMediumTimed: stage.difficulty === 'medium' ? stage.isTimed : loaded.lastMediumTimed,
    };
    saveStats(updated);
    return {
      stats: updated,
      difficulty: stage.difficulty,
      isTimed: stage.isTimed,
      stack: stage.stack,
    };
  });
  const [stats, setStats] = useState<StoredStats>(initialSetup.stats);
  const [currentLevel, setCurrentLevel] = useState<number>(initialSetup.stats.currentLevel);
  const [completedLevel, setCompletedLevel] = useState<number | null>(null);
  const [stageDifficulty, setStageDifficulty] = useState<Difficulty>(initialSetup.difficulty);
  const [isStageTimed, setIsStageTimed] = useState<boolean>(initialSetup.isTimed);
  const [layerStack, setLayerStack] = useState<PuzzleData[]>(initialSetup.stack);
  const [gameState, setGameState] = useState<GameState>(() => createGameState(initialSetup.stack[0]));
  const [toolMode, setToolMode] = useState<ToolMode>('fill');
  const [layerIndex, setLayerIndex] = useState<number>(0);
  const [layerTransition, setLayerTransition] = useState<'idle' | 'dropping' | 'entering' | 'revealing'>('idle');
  const [layerClearing, setLayerClearing] = useState<boolean>(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(STAGE_DURATION_SECONDS);
  const [stageElapsedSeconds, setStageElapsedSeconds] = useState<number>(0);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const [restartCountdown, setRestartCountdown] = useState<number>(AUTO_RESTART_SECONDS);
  const [screen, setScreen] = useState<'menu' | 'loading' | 'playing'>('menu');
  const [loadingTarget, setLoadingTarget] = useState<'playing' | 'menu'>('playing');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [screenErrorFlash, setScreenErrorFlash] = useState<number>(0);
  const [levelToast, setLevelToast] = useState<{ level: number; difficulty: Difficulty; nonce: number } | null>(null);
  const [rankUpData, setRankUpData] = useState<RankUpData | null>(null);
  const mutedRef = useRef<boolean>(stats.muted);
  const timedOutRef = useRef<boolean>(timedOut);
  const currentLevelRef = useRef<number>(currentLevel);
  const stageDifficultyRef = useRef<Difficulty>(stageDifficulty);
  const isStageTimedRef = useRef<boolean>(isStageTimed);
  const remainingSecondsRef = useRef<number>(remainingSeconds);
  const stageElapsedSecondsRef = useRef<number>(stageElapsedSeconds);
  const lastMediumTimedRef = useRef<boolean | undefined>(initialSetup.stats.lastMediumTimed);
  const totalChocolatesRef = useRef<number>(initialSetup.stats.totalChocolates);
  const completedLayersChocolatesRef = useRef<number>(0);
  const pendingNextStageRef = useRef<{
    nextLevel: number;
    stage: { difficulty: Difficulty; isTimed: boolean; stack: PuzzleData[] };
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const layerStackRef = useRef<PuzzleData[]>(layerStack);
  const layerIndexRef = useRef<number>(layerIndex);
  const totalLayersRef = useRef<number>(layerStack.length);
  const layerTransitionRef = useRef<'idle' | 'dropping' | 'entering' | 'revealing'>(layerTransition);
  const layerTimersRef = useRef<number[]>([]);
  const totalLayers = layerStack.length;
  const nextLayerCells = layerStack[layerIndex + 1]?.cells ?? null;

  useEffect(() => {
    timedOutRef.current = timedOut;
  }, [timedOut]);

  useEffect(() => {
    currentLevelRef.current = currentLevel;
  }, [currentLevel]);

  useEffect(() => {
    stageDifficultyRef.current = stageDifficulty;
  }, [stageDifficulty]);

  useEffect(() => {
    isStageTimedRef.current = isStageTimed;
  }, [isStageTimed]);

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds;
  }, [remainingSeconds]);

  useEffect(() => {
    stageElapsedSecondsRef.current = stageElapsedSeconds;
  }, [stageElapsedSeconds]);

  useEffect(() => {
    mutedRef.current = stats.muted;
  }, [stats.muted]);

  useEffect(() => {
    totalChocolatesRef.current = stats.totalChocolates;
  }, [stats.totalChocolates]);

  // Rivals keep climbing randomly only while the player is actively in the game
  useEffect(() => {
    if (screen !== 'playing' || gameState.phase !== 'playing') return;
    const id = window.setInterval(() => {
      tickLeaderboardBotsLive();
    }, 10000);
    return () => window.clearInterval(id);
  }, [screen, gameState.phase]);

  useEffect(() => {
    syncAmbientMusic(!stats.muted && stats.musicEnabled);
  }, [stats.muted, stats.musicEnabled]);

  useEffect(() => {
    return () => {
      syncAmbientMusic(false);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = stats.language;
    document.title = TRANSLATIONS[stats.language].appTitle;
  }, [stats.language]);

  useEffect(() => {
    layerStackRef.current = layerStack;
    totalLayersRef.current = layerStack.length;
  }, [layerStack]);

  useEffect(() => {
    layerIndexRef.current = layerIndex;
  }, [layerIndex]);

  useEffect(() => {
    layerTransitionRef.current = layerTransition;
  }, [layerTransition]);

  const clearLayerTimers = useCallback(() => {
    for (const id of layerTimersRef.current) {
      window.clearTimeout(id);
    }
    layerTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearLayerTimers();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearLayerTimers]);

  // Mirror phase to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state =
      screen === 'playing' ? (gameState.phase === 'playing' ? 'playing' : 'gameover') : screen;
  }, [screen, gameState.phase]);

  // Brief soft red screen tint whenever the player taps a wrong block
  useEffect(() => {
    if (screen !== 'playing' || gameState.lastHeartBreakNonce <= 0) return;
    setScreenErrorFlash(gameState.lastHeartBreakNonce);
    const id = window.setTimeout(() => setScreenErrorFlash(0), 380);
    return () => window.clearTimeout(id);
  }, [screen, gameState.lastHeartBreakNonce]);

  // 10-minute stage countdown timer ONLY while actively playing a timed medium ('Orta') stage
  useEffect(() => {
    if (screen !== 'playing' || gameState.phase !== 'playing') return;
    if (isStageTimed) {
      const id = window.setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            window.clearInterval(id);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => window.clearInterval(id);
    }

    const id = window.setInterval(() => {
      setStageElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, isStageTimed, gameState.phase, gameState.puzzle.id]);

  // Trigger stage timeout ONLY on timed medium ('Orta') stages when the 10-minute clock reaches 0:00
  useEffect(() => {
    if (screen !== 'playing' || !isStageTimed || remainingSeconds > 0 || gameState.phase !== 'playing') return;
    clearLayerTimers();
    layerTransitionRef.current = 'idle';
    setLayerClearing(false);
    setLayerTransition('idle');
    setTimedOut(true);
    timedOutRef.current = true;
    playGameOverSound(mutedRef.current);
    setStats((currentStats) => {
      const updated: StoredStats = {
        ...currentStats,
        streak: 0,
      };
      saveStats(updated);
      return updated;
    });
    setGameState((prev) => (prev.phase === 'playing' ? { ...prev, phase: 'restarting' } : prev));
  }, [isStageTimed, remainingSeconds, gameState.phase, clearLayerTimers]);

  const handleRestartSame = useCallback(() => {
    clearLayerTimers();
    layerTransitionRef.current = 'idle';
    setLayerClearing(false);
    setLayerTransition('idle');
    setToolMode('fill');
    if (timedOutRef.current) {
      completedLayersChocolatesRef.current = 0;
      setTimedOut(false);
      timedOutRef.current = false;
      setRemainingSeconds(STAGE_DURATION_SECONDS);
      setStageElapsedSeconds(0);
      layerIndexRef.current = 0;
      setLayerIndex(0);
      setGameState(createGameState(layerStackRef.current[0]));
      return;
    }
    setGameState((prev) => resetCurrentPuzzle(prev));
  }, [clearLayerTimers]);

  // Keep defeat screen visible until the player taps TEKRAR DENE or ANA MENÜ
  useEffect(() => {
    setRestartCountdown(AUTO_RESTART_SECONDS);
  }, [gameState.phase]);

  const triggerBoardIntro = useCallback((boardSize: number) => {
    setIntroActive(true);
    playCascadeSound(mutedRef.current, boardSize, CASCADE_STEP_MS);
    const maxDelay = Math.max(0, (boardSize - 1) * 2 * CASCADE_STEP_MS);
    const duration = maxDelay + CASCADE_ANIM_MS + 40;
    const id = window.setTimeout(() => {
      setIntroActive(false);
    }, duration);
    layerTimersRef.current.push(id);
  }, []);

  const handleNewPuzzle = useCallback(() => {
    clearLayerTimers();
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setLevelToast(null);
    setRankUpData(null);
    pendingNextStageRef.current = null;
    completedLayersChocolatesRef.current = 0;

    const targetLevel = currentLevelRef.current;
    const stage = buildStage(targetLevel, lastMediumTimedRef.current);
    currentLevelRef.current = targetLevel;
    stageDifficultyRef.current = stage.difficulty;
    isStageTimedRef.current = stage.isTimed;
    if (stage.difficulty === 'medium') {
      lastMediumTimedRef.current = stage.isTimed;
    }
    setCurrentLevel(targetLevel);
    setCompletedLevel(null);
    setStageDifficulty(stage.difficulty);
    setIsStageTimed(stage.isTimed);
    setStats((prev) => {
      const next: StoredStats = {
        ...prev,
        currentLevel: targetLevel,
        lastDifficulty: stage.difficulty,
        lastMediumTimed: stage.difficulty === 'medium' ? stage.isTimed : prev.lastMediumTimed,
      };
      saveStats(next);
      return next;
    });
    layerStackRef.current = stage.stack;
    totalLayersRef.current = stage.stack.length;
    layerIndexRef.current = 0;
    setLayerStack(stage.stack);
    setLayerIndex(0);
    setLayerClearing(false);
    setTimedOut(false);
    timedOutRef.current = false;
    setRemainingSeconds(STAGE_DURATION_SECONDS);
    setStageElapsedSeconds(0);
    setToolMode('fill');
    setScreen('playing');
    layerTransitionRef.current = 'idle';
    setLayerTransition('idle');
    setGameState(createGameState(stage.stack[0]));
    triggerBoardIntro(stage.stack[0].size);
  }, [clearLayerTimers, triggerBoardIntro]);

  const startPendingNextLevel = useCallback(() => {
    const pending = pendingNextStageRef.current;
    pendingNextStageRef.current = null;
    setRankUpData(null);
    if (!pending) {
      layerTransitionRef.current = 'idle';
      setLayerTransition('idle');
      return;
    }
    const { nextLevel, stage } = pending;
    layerStackRef.current = stage.stack;
    totalLayersRef.current = stage.stack.length;
    layerIndexRef.current = 0;
    completedLayersChocolatesRef.current = 0;
    setCurrentLevel(nextLevel);
    setCompletedLevel(null);
    setStageDifficulty(stage.difficulty);
    setIsStageTimed(stage.isTimed);
    setLayerStack(stage.stack);
    setLayerIndex(0);
    setLayerClearing(false);
    setTimedOut(false);
    timedOutRef.current = false;
    setRemainingSeconds(STAGE_DURATION_SECONDS);
    setStageElapsedSeconds(0);
    setToolMode('fill');
    layerTransitionRef.current = 'idle';
    setLayerTransition('idle');
    setGameState(createGameState(stage.stack[0]));
    triggerBoardIntro(stage.stack[0].size);

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setLevelToast({ level: nextLevel, difficulty: stage.difficulty, nonce: Date.now() });
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setLevelToast(null);
    }, 1650);
  }, [triggerBoardIntro]);

  const advanceToNextLevel = useCallback(
    (
      nextLevel: number,
      rankInfo: Omit<RankUpData, 'nonce'>
    ) => {
      clearLayerTimers();
      const stage = buildStage(nextLevel, lastMediumTimedRef.current);
      currentLevelRef.current = nextLevel;
      stageDifficultyRef.current = stage.difficulty;
      isStageTimedRef.current = stage.isTimed;
      if (stage.difficulty === 'medium') {
        lastMediumTimedRef.current = stage.isTimed;
      }
      pendingNextStageRef.current = { nextLevel, stage };

      // First shatter the completed board in place, then reveal the animated chocolate & rank-up card
      layerTransitionRef.current = 'revealing';
      setLayerClearing(true);
      const revealId = window.setTimeout(() => {
        setRankUpData({ ...rankInfo, nonce: Date.now() });
      }, 660);
      layerTimersRef.current.push(revealId);
    },
    [clearLayerTimers]
  );

  const handlePlayFromMenu = useCallback(() => {
    setIsLeaderboardOpen(false);
    setIsHowToPlayOpen(false);
    setIsSettingsOpen(false);
    setIsGuideOpen(false);
    setLoadingTarget('playing');
    setScreen('loading');
  }, []);

  const handleLoadingComplete = useCallback(() => {
    if (loadingTarget === 'menu') {
      setScreen('menu');
      return;
    }
    setScreen('playing');
    const currentSize = layerStackRef.current[layerIndexRef.current]?.size ?? 7;
    triggerBoardIntro(currentSize);
  }, [loadingTarget, triggerBoardIntro]);

  const handleOpenMenu = useCallback(() => {
    clearLayerTimers();
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setLevelToast(null);
    setRankUpData(null);
    pendingNextStageRef.current = null;
    completedLayersChocolatesRef.current = 0;
    layerTransitionRef.current = 'idle';
    setLayerClearing(false);
    setLayerTransition('idle');
    setIsLeaderboardOpen(false);
    setIsHowToPlayOpen(false);
    setIsSettingsOpen(false);
    setIsGuideOpen(false);
    setIntroActive(false);
    setLoadingTarget('menu');
    setScreen('loading');
  }, [clearLayerTimers]);

  const advanceToNextLayer = useCallback(
    (elapsed: number, hearts: number, combo: number, bestCombo: number) => {
      clearLayerTimers();
      layerTransitionRef.current = 'revealing';
      setLayerClearing(true);
      // Shatter the entire completed top layer in place, uncovering the real next layer already beneath it
      const peelId = window.setTimeout(() => {
        const nextIdx = layerIndexRef.current + 1;
        const nextPuzzle = layerStackRef.current[nextIdx];
        if (!nextPuzzle) {
          setLayerClearing(false);
          layerTransitionRef.current = 'idle';
          setLayerTransition('idle');
          return;
        }
        layerIndexRef.current = nextIdx;
        setLayerClearing(false);
        setLayerIndex(nextIdx);
        setToolMode('fill');
        setGameState((prev) => {
          const fresh = createGameState(nextPuzzle);
          return {
            ...fresh,
            hearts: Math.max(1, hearts),
            elapsedSeconds: Math.max(prev.elapsedSeconds, elapsed),
            combo,
            bestCombo,
          };
        });
        setLayerTransition('revealing');
        const settleId = window.setTimeout(() => {
          layerTransitionRef.current = 'idle';
          setLayerTransition('idle');
        }, 180);
        layerTimersRef.current.push(settleId);
      }, 600);
      layerTimersRef.current.push(peelId);
    },
    [clearLayerTimers]
  );

  const handleToggleMute = useCallback(() => {
    setStats((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveStats(next);
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setStats((prev) => {
      const isCurrentlyActive = !prev.muted && prev.musicEnabled;
      const nextMusicEnabled = !isCurrentlyActive;
      const next = {
        ...prev,
        musicEnabled: nextMusicEnabled,
        muted: nextMusicEnabled ? false : prev.muted,
      };
      saveStats(next);
      return next;
    });
  }, []);

  const handleSelectTextureMode = useCallback((mode: TextureMode) => {
    setStats((prev) => {
      const next = { ...prev, textureMode: mode };
      saveStats(next);
      return next;
    });
  }, []);

  const handleSelectLanguage = useCallback((language: LanguageCode) => {
    setStats((prev) => {
      const next = { ...prev, language };
      saveStats(next);
      return next;
    });
  }, []);

  const checkNeighborClueDone = (prev: GameState, nextState: GameState, row: number, col: number) => {
    const size = prev.puzzle.size;
    for (const nb of getClueNeighborCoords(size, row, col)) {
      const clueCell = prev.cells[nb.row][nb.col];
      if (clueCell.kind === 'clue' && isCellWatchedByClue(nb.row, nb.col, clueCell.clueValue, row, col)) {
        const before = getClueProgress(prev.cells, nb.row, nb.col);
        const after = getClueProgress(nextState.cells, nb.row, nb.col);
        if (
          (!before.isSatisfied && after.isSatisfied) ||
          (!before.rowSatisfied && after.rowSatisfied) ||
          (!before.colSatisfied && after.colSatisfied)
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const handleCellPrimaryClick = useCallback(
    (row: number, col: number) => {
      if (layerTransitionRef.current !== 'idle') return;
      setGameState((prev) => {
        const { nextState, event } = applyFill(prev, row, col);
        if (event === 'ignored') return prev;

        if (event === 'correct') {
          playFillSound(mutedRef.current);
          if (checkNeighborClueDone(prev, nextState, row, col)) {
            playClueDoneSound(mutedRef.current);
          }
        } else if (event === 'wrong') {
          playWrongSound(mutedRef.current);
        } else if (event === 'gameover') {
          playGameOverSound(mutedRef.current);
          setStats((currentStats) => {
            const updated: StoredStats = {
              ...currentStats,
              streak: 0,
            };
            saveStats(updated);
            return updated;
          });
        } else if (event === 'win') {
          playWinSound(mutedRef.current);
          if (layerIndexRef.current + 1 < totalLayersRef.current) {
            completedLayersChocolatesRef.current += nextState.foundTargets;
            advanceToNextLayer(
              nextState.elapsedSeconds,
              nextState.hearts,
              nextState.combo,
              nextState.bestCombo
            );
            return { ...nextState, phase: 'playing' };
          }
          const finishedLevel = currentLevelRef.current;
          const nextLevel = Math.min(TOTAL_LEVELS, finishedLevel + 1);
          const earnedChocolates = completedLayersChocolatesRef.current + nextState.foundTargets;
          completedLayersChocolatesRef.current = 0;
          const beforeChocolates = totalChocolatesRef.current;
          const afterChocolates = beforeChocolates + earnedChocolates;
          totalChocolatesRef.current = afterChocolates;
          const botsSnapshot = loadOrTickLeaderboardBots();
          const finishedSec = Math.max(
            1,
            isStageTimedRef.current
              ? STAGE_DURATION_SECONDS - remainingSecondsRef.current
              : stageElapsedSecondsRef.current
          );
          const diffKey = stageDifficultyRef.current;
          setStats((currentStats) => {
            const nextStreak = currentStats.streak + 1;
            const prevBest = currentStats.bestTimes?.[diffKey];
            const updated: StoredStats = {
              ...currentStats,
              currentLevel: nextLevel,
              solvedCount: currentStats.solvedCount + 1,
              totalChocolates: afterChocolates,
              streak: nextStreak,
              bestStreak: Math.max(currentStats.bestStreak, nextStreak),
              bestTimes: {
                ...currentStats.bestTimes,
                [diffKey]: prevBest !== undefined ? Math.min(prevBest, finishedSec) : finishedSec,
              },
            };
            saveStats(updated);
            return updated;
          });
          advanceToNextLevel(nextLevel, {
            completedLevel: finishedLevel,
            earnedChocolates,
            beforeChocolates,
            afterChocolates,
            bots: botsSnapshot,
          });
          return { ...nextState, phase: 'playing' };
        }

        return nextState;
      });
    },
    [advanceToNextLayer, advanceToNextLevel]
  );

  const handleCellFlagToggle = useCallback((row: number, col: number) => {
    if (layerTransitionRef.current !== 'idle') return;
    setGameState((prev) => {
      const { nextState, toggled } = applyToggleFlag(prev, row, col);
      if (toggled) {
        playFlagSound(mutedRef.current);
      }
      return nextState;
    });
  }, []);

  const handleHint = useCallback(() => {
    if (layerTransitionRef.current !== 'idle') return;
    setGameState((prev) => {
      const { nextState, event, cell } = applyHint(prev);
      if (event === 'ignored' || !cell) return prev;

      if (event === 'win') {
        playWinSound(mutedRef.current);
        if (layerIndexRef.current + 1 < totalLayersRef.current) {
          completedLayersChocolatesRef.current += nextState.foundTargets;
          advanceToNextLayer(
            nextState.elapsedSeconds,
            nextState.hearts,
            nextState.combo,
            nextState.bestCombo
          );
          return { ...nextState, phase: 'playing' };
        }
        const finishedLevel = currentLevelRef.current;
        const nextLevel = Math.min(TOTAL_LEVELS, finishedLevel + 1);
        const earnedChocolates = completedLayersChocolatesRef.current + nextState.foundTargets;
        completedLayersChocolatesRef.current = 0;
        const beforeChocolates = totalChocolatesRef.current;
        const afterChocolates = beforeChocolates + earnedChocolates;
        totalChocolatesRef.current = afterChocolates;
        const botsSnapshot = loadOrTickLeaderboardBots();
        const finishedSec = Math.max(
          1,
          isStageTimedRef.current
            ? STAGE_DURATION_SECONDS - remainingSecondsRef.current
            : stageElapsedSecondsRef.current
        );
        const diffKey = stageDifficultyRef.current;
        setStats((currentStats) => {
          const nextStreak = currentStats.streak + 1;
          const prevBest = currentStats.bestTimes?.[diffKey];
          const updated: StoredStats = {
            ...currentStats,
            currentLevel: nextLevel,
            solvedCount: currentStats.solvedCount + 1,
            totalChocolates: afterChocolates,
            streak: nextStreak,
            bestStreak: Math.max(currentStats.bestStreak, nextStreak),
            bestTimes: {
              ...currentStats.bestTimes,
              [diffKey]: prevBest !== undefined ? Math.min(prevBest, finishedSec) : finishedSec,
            },
          };
          saveStats(updated);
          return updated;
        });
        advanceToNextLevel(nextLevel, {
          completedLevel: finishedLevel,
          earnedChocolates,
          beforeChocolates,
          afterChocolates,
          bots: botsSnapshot,
        });
        return { ...nextState, phase: 'playing' };
      } else {
        playFillSound(mutedRef.current);
        if (checkNeighborClueDone(prev, nextState, cell.row, cell.col)) {
          playClueDoneSound(mutedRef.current);
        }
      }

      return nextState;
    });
  }, [advanceToNextLayer, advanceToNextLevel]);

  // Keyboard shortcuts: Escape = close modals, R = reset, H = hint, M = mute, Enter/Space = overlay action
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      if (isSettingsOpen || isLeaderboardOpen || isHowToPlayOpen || isGuideOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setIsSettingsOpen(false);
          setIsLeaderboardOpen(false);
          setIsHowToPlayOpen(false);
          setIsGuideOpen(false);
        }
        return;
      }

      if (screen === 'menu') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlePlayFromMenu();
        } else if (key === 'm') {
          handleToggleMute();
        }
        return;
      }

      if (screen === 'loading') {
        if (key === 'm') {
          handleToggleMute();
        }
        return;
      }

      if (gameState.phase === 'won' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNewPuzzle();
        return;
      }
      if (gameState.phase === 'restarting' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleRestartSame();
        return;
      }

      if (key === 'h' && !e.ctrlKey && !e.metaKey) {
        handleHint();
      } else if (key === 'r' && !e.ctrlKey && !e.metaKey) {
        handleRestartSame();
      } else if (key === 'x' && !e.ctrlKey && !e.metaKey) {
        setToolMode((prev) => (prev === 'fill' ? 'flag' : 'fill'));
      } else if (key === 'm') {
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    isSettingsOpen,
    isLeaderboardOpen,
    isHowToPlayOpen,
    isGuideOpen,
    gameState.phase,
    handlePlayFromMenu,
    handleNewPuzzle,
    handleRestartSame,
    handleToggleMute,
    handleHint,
  ]);

  const t = TRANSLATIONS[stats.language];

  return (
    <LanguageProvider language={stats.language} setLanguage={handleSelectLanguage}>
    <main className="h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-center px-1 py-1.5 sm:px-3 sm:py-2 relative isolate">
      {screen === 'menu' ? (
        <MainMenu
          currentLevel={currentLevel}
          muted={stats.muted}
          onPlay={handlePlayFromMenu}
          onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
          onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      ) : screen === 'loading' ? (
        <LoadingScreen target={loadingTarget} onComplete={handleLoadingComplete} />
      ) : (
        <>
          <div
            className="fixed inset-0 pointer-events-none z-0 overflow-hidden transform-gpu"
            aria-hidden="true"
          >
            <img
              src="/assets/background.jpg"
              alt=""
              decoding="sync"
              loading="eager"
              className="h-full w-full object-cover object-center"
            />
          </div>

          {screenErrorFlash > 0 && (
            <div
              key={`screen-error-${screenErrorFlash}`}
              aria-hidden="true"
              data-testid="screen-error-flash"
              className="fixed inset-0 pointer-events-none z-40 animate-screen-error-flash"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(220, 38, 56, 0.14) 0%, rgba(210, 28, 48, 0.28) 65%, rgba(180, 14, 34, 0.46) 100%)',
              }}
            />
          )}

          <div className="relative z-10 w-full max-w-[640px] max-h-full flex flex-col items-center gap-1.5 sm:gap-2">
            <div className="relative w-full shrink-0 z-30 px-1.5 sm:px-0">
              <TopHud
                currentLevel={currentLevel}
                hearts={gameState.hearts}
                maxHearts={gameState.maxHearts}
                layerIndex={layerIndex}
                totalLayers={totalLayers}
                breakNonce={gameState.lastHeartBreakNonce}
                remainingSeconds={remainingSeconds}
                isTimed={isStageTimed}
                difficulty={stageDifficulty}
                muted={stats.muted}
                guideOpen={isGuideOpen}
                onToggleGuide={() => setIsGuideOpen((prev) => !prev)}
                onToggleMute={handleToggleMute}
                onOpenSettings={() => {
                  setIsGuideOpen(false);
                  setIsSettingsOpen(true);
                }}
                onOpenMenu={handleOpenMenu}
              />

              {levelToast && (
                <div
                  key={`level-toast-${levelToast.nonce}`}
                  role="status"
                  aria-live="polite"
                  data-testid="next-level-toast"
                  className="pointer-events-none absolute left-1/2 top-[calc(100%+10px)] z-30 inline-flex items-center gap-2 rounded-full bg-[#4C291B]/95 border border-[#EBC59B]/85 px-4 py-1.5 shadow-[0_8px_20px_rgba(65,35,24,0.34)] whitespace-nowrap animate-level-toast"
                >
                  <span className="font-display text-[13px] sm:text-[14px] font-extrabold text-[#FFF8EE] tabular-nums">
                    {t.levelLabel(formatNumber(levelToast.level, stats.language))}
                  </span>
                  <span className="h-3 w-px bg-[#FFF8EE]/30" aria-hidden="true" />
                  <span
                    className={`font-display text-[13px] sm:text-[14px] font-extrabold ${
                      levelToast.difficulty === 'easy'
                        ? 'text-[#9CF28A]'
                        : levelToast.difficulty === 'medium'
                          ? 'text-[#FFD178]'
                          : 'text-[#FF8C97]'
                    }`}
                  >
                    {levelToast.difficulty === 'easy'
                      ? t.easy
                      : levelToast.difficulty === 'medium'
                        ? t.medium
                        : t.hard}
                  </span>
                </div>
              )}

              {isGuideOpen && (
                <>
                  <div
                    aria-hidden="true"
                    className="fixed inset-0 z-20"
                    onClick={() => setIsGuideOpen(false)}
                  />
                  <div
                    data-testid="guide-popover"
                    className="absolute left-1.5 right-1.5 sm:left-0 sm:right-0 top-[calc(100%+8px)] z-30 animate-overlay-in"
                  >
                    <RuleVisualGuide textureMode={stats.textureMode} />
                  </div>
                </>
              )}
            </div>

            {currentLevel === 1 &&
              gameState.phase === 'playing' &&
              !levelToast &&
              !layerClearing &&
              !isGuideOpen && (
                <button
                  type="button"
                  data-testid="first-level-tip"
                  onClick={() => setIsGuideOpen(true)}
                  className="shrink-0 w-[calc(100%-12px)] max-w-[520px] flex flex-col items-center gap-1.5 rounded-2xl bg-[#FFF8F6]/96 border-[2.5px] border-[#E02D3C] ring-2 ring-[#E02D3C]/15 px-3 py-2 shadow-[0_6px_18px_rgba(224,45,60,0.18)] text-center transition-transform active:scale-[0.99] cursor-pointer"
                >
                  <p className="font-display text-[11.5px] sm:text-[12.5px] font-bold leading-snug text-[#4E2A1E]">
                    {gameState.foundTargets === 0 ? (
                      <>
                        {t.tutorialFirst}{' '}
                        <span className="text-[#C81E2B] font-extrabold">
                          {t.tutorialFirstWarn}
                        </span>
                      </>
                    ) : (
                      <>
                        {t.tutorialSecond}{' '}
                        <span className="text-[#C81E2B] font-extrabold">
                          {t.tutorialSecondWarn}
                        </span>
                      </>
                    )}
                  </p>
                  <div
                    aria-label={t.colorMapAria}
                    className="flex flex-wrap items-center justify-center gap-1.5"
                  >
                    {[1, 2, 3, 4, 5, 6].map((val) => {
                      const src =
                        stats.textureMode === 'numbered'
                          ? NUMBERED_BLOCK_IMG[val]
                          : BLOCK_IMG[val];
                      return (
                        <span
                          key={val}
                          className="inline-flex items-center gap-0.5 rounded-full bg-white/95 border border-[#EBC7C9] px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#5B3624] shadow-[0_1px_3px_rgba(92,52,32,0.08)]"
                        >
                          <img
                            src={src}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className="h-3.5 w-3.5 object-contain"
                          />
                          {val}
                        </span>
                      );
                    })}
                  </div>
                </button>
              )}

            <div
              className="w-full shrink-0 mx-auto"
              style={{
                maxWidth:
                  currentLevel === 1
                    ? 'min(100%, calc(100dvh - 238px))'
                    : 'min(100%, calc(100dvh - 154px))',
              }}
            >
              <GameBoard
                puzzleId={gameState.puzzle.id}
                cells={gameState.cells}
                nextLayerCells={nextLayerCells}
                toolMode={toolMode}
                textureMode={stats.textureMode}
                combo={gameState.combo}
                disabled={
                  gameState.phase !== 'playing' ||
                  layerClearing ||
                  layerTransition !== 'idle' ||
                  introActive
                }
                layerIndex={layerIndex}
                totalLayers={totalLayers}
                layerTransition={layerTransition}
                layerClearing={layerClearing}
                introActive={introActive}
                lastErrorCell={gameState.lastErrorCell}
                lastFilledCell={gameState.lastFilledCell}
                lastHintCell={gameState.lastHintCell}
                lastHeartBreakNonce={gameState.lastHeartBreakNonce}
                onCellPrimaryClick={handleCellPrimaryClick}
                onCellFlagToggle={handleCellFlagToggle}
              />
            </div>

            <div className="w-full shrink-0">
              <BottomDock
                toolMode={toolMode}
                hintsLeft={gameState.hintsLeft}
                disabled={gameState.phase !== 'playing' || layerClearing || layerTransition !== 'idle'}
                onSelectToolMode={setToolMode}
                onHint={handleHint}
                onReset={handleRestartSame}
              />
            </div>
          </div>

          <RankUpOverlay data={rankUpData} onFinish={startPendingNextLevel} />

          <StatusOverlay
            phase={gameState.phase}
            completedLevel={completedLevel ?? currentLevel}
            timedOut={timedOut}
            difficulty={stageDifficulty}
            foundTargets={gameState.foundTargets}
            totalTargets={gameState.totalTargets}
            totalLayers={totalLayers}
            hearts={gameState.hearts}
            maxHearts={gameState.maxHearts}
            elapsedSeconds={
              isStageTimed
                ? Math.max(0, STAGE_DURATION_SECONDS - remainingSeconds)
                : stageElapsedSeconds
            }
            bestTimeSeconds={stats.bestTimes?.[stageDifficulty]}
            streak={stats.streak}
            solvedCount={stats.solvedCount}
            restartCountdown={restartCountdown}
            muted={stats.muted}
            onToggleMute={handleToggleMute}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenMenu={handleOpenMenu}
            onRestartSame={handleRestartSame}
            onNextPuzzle={handleNewPuzzle}
          />
        </>
      )}

      <LeaderboardModal
        open={isLeaderboardOpen}
        stats={stats}
        onClose={() => setIsLeaderboardOpen(false)}
      />

      <HowToPlayModal
        open={isHowToPlayOpen}
        textureMode={stats.textureMode}
        onClose={() => setIsHowToPlayOpen(false)}
      />

      <SettingsModal
        open={isSettingsOpen}
        textureMode={stats.textureMode}
        muted={stats.muted}
        musicEnabled={stats.musicEnabled}
        onSelectTextureMode={handleSelectTextureMode}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onClose={() => setIsSettingsOpen(false)}
      />
    </main>
    </LanguageProvider>
  );
}
