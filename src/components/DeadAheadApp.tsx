import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Fuel,
  Heart,
  Lock,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { highwaySoundEngine } from '../audio/highwaySoundEngine';
import {
  HIGHWAY_LEVELS,
  HIGHWAY_MODES,
  HighwayGameState,
  HighwayHudSnapshot,
  HighwayMode,
  HighwayRunStats,
} from '../types/highwayGame';
import { HighwayGameCanvas } from './HighwayGameCanvas';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton';

interface DeadAheadAppProps {
  onSwitchGame: () => void;
}

const ORIGIN_HIGHWAY_PHOTO = '/assets/aistudio/1798081744042_74b2b86d.jpg';
const STORAGE_BEST_SCORE = 'dead_ahead_180_best_score';
const STORAGE_BEST_DIST = 'dead_ahead_180_best_distance';
const STORAGE_UNLOCKED_LVL = 'dead_ahead_180_unlocked_level';

const readNum = (key: string, fallback = 0): number => {
  try {
    const raw = window.localStorage.getItem(key);
    const n = raw ? Number(raw) : fallback;
    return Number.isFinite(n) && n > 0 ? n : fallback;
  } catch {
    return fallback;
  }
};

export const DeadAheadApp: React.FC<DeadAheadAppProps> = ({ onSwitchGame }) => {
  const [gameState, setGameState] = useState<HighwayGameState>('TITLE_MENU');
  const [mode, setMode] = useState<HighwayMode>('campaign');
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [unlockedLevel, setUnlockedLevel] = useState<number>(() =>
    Math.min(HIGHWAY_LEVELS.length, Math.max(1, readNum(STORAGE_UNLOCKED_LVL, 1)))
  );
  const [carryLives, setCarryLives] = useState<number | null>(null);
  const [carryScore, setCarryScore] = useState<number>(0);

  const [runId, setRunId] = useState(1);
  const [muted, setMuted] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const [bestScore, setBestScore] = useState(() => readNum(STORAGE_BEST_SCORE, 0));
  const [bestDist, setBestDist] = useState(() => readNum(STORAGE_BEST_DIST, 0));
  const [lastStats, setLastStats] = useState<HighwayRunStats | null>(null);

  const [hud, setHud] = useState<HighwayHudSnapshot>({
    score: 0,
    bestScore: 0,
    distanceMeters: 0,
    levelDistanceMeters: 0,
    levelTargetMeters: HIGHWAY_LEVELS[0].targetMeters,
    level: 1,
    levelName: HIGHWAY_LEVELS[0].name,
    speedKmh: HIGHWAY_LEVELS[0].cruiseKmh,
    fuel: 96,
    engineTemp: 44,
    hornCharge: 1,
    hornActive: false,
    onDirt: false,
    braking: false,
    lives: 3,
    maxLives: 3,
    passes: 0,
    streak: 0,
    warningText: null,
  });

  const [touchControls, setTouchControls] = useState({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    hornTrigger: 0,
  });

  const saveRecords = useCallback((stats: HighwayRunStats) => {
    setBestScore((prev) => {
      const next = Math.max(prev, stats.score);
      try {
        window.localStorage.setItem(STORAGE_BEST_SCORE, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
    setBestDist((prev) => {
      const next = Math.max(prev, stats.distanceMeters);
      try {
        window.localStorage.setItem(STORAGE_BEST_DIST, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const startRun = useCallback(
    (levelOverride?: number) => {
      const targetLevel = levelOverride ?? selectedLevel;
      highwaySoundEngine.setMuted(muted);
      highwaySoundEngine.start();
      setCarryLives(null);
      setCarryScore(0);
      setSelectedLevel(targetLevel);
      setLastStats(null);
      setRunId((prev) => prev + 1);
      setGameState('PLAYING');
    },
    [muted, selectedLevel]
  );

  const startNextLevel = useCallback(() => {
    const nextLvl = Math.min(HIGHWAY_LEVELS.length, selectedLevel + 1);
    highwaySoundEngine.setMuted(muted);
    highwaySoundEngine.start();
    setSelectedLevel(nextLvl);
    setLastStats(null);
    setRunId((prev) => prev + 1);
    setGameState('PLAYING');
  }, [muted, selectedLevel]);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') {
        highwaySoundEngine.stop();
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        highwaySoundEngine.start();
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  const returnToMenu = useCallback(() => {
    highwaySoundEngine.stop();
    setCarryLives(null);
    setCarryScore(0);
    setGameState('TITLE_MENU');
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      highwaySoundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleLevelComplete = useCallback(
    (stats: HighwayRunStats, remainingLives: number) => {
      saveRecords(stats);
      setLastStats(stats);
      setCarryLives(remainingLives);
      setCarryScore(stats.score);

      if (stats.levelReached < HIGHWAY_LEVELS.length) {
        const nextUnlocked = stats.levelReached + 1;
        setUnlockedLevel((prev) => {
          const updated = Math.max(prev, nextUnlocked);
          try {
            window.localStorage.setItem(STORAGE_UNLOCKED_LVL, String(updated));
          } catch {
            // Ignore storage error
          }
          return updated;
        });
        setGameState('LEVEL_COMPLETE');
      } else {
        setGameState('VICTORY');
      }
    },
    [saveRecords]
  );

  const handleGameOver = useCallback(
    (stats: HighwayRunStats) => {
      saveRecords(stats);
      setLastStats(stats);
      setGameState('GAME_OVER');
    },
    [saveRecords]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        if (gameState === 'TITLE_MENU' || gameState === 'GAME_OVER' || gameState === 'VICTORY') {
          e.preventDefault();
          startRun(gameState === 'VICTORY' ? 1 : selectedLevel);
        } else if (gameState === 'LEVEL_COMPLETE') {
          e.preventDefault();
          startNextLevel();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, selectedLevel, startNextLevel, startRun, togglePause]);

  useEffect(() => {
    return () => {
      highwaySoundEngine.stop();
    };
  }, []);

  const setTouchFlag = (key: 'left' | 'right' | 'throttle' | 'brake', value: boolean) => {
    setTouchControls((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
  };

  const triggerHorn = () => {
    setTouchControls((prev) => ({ ...prev, hornTrigger: prev.hornTrigger + 1 }));
  };

  const activeModeCfg = HIGHWAY_MODES[mode];
  const progressPct = Math.min(
    100,
    Math.round((hud.levelDistanceMeters / Math.max(1, hud.levelTargetMeters)) * 100)
  );

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Live 60FPS Rural Highway First-Person Canvas */}
      <div className="absolute inset-0">
        <HighwayGameCanvas
          gameState={gameState}
          mode={mode}
          level={selectedLevel}
          carryLives={carryLives}
          carryScore={carryScore}
          runId={runId}
          bestScore={bestScore}
          touchControls={touchControls}
          onHudUpdate={setHud}
          onLevelComplete={handleLevelComplete}
          onGameOver={handleGameOver}
        />
      </div>

      {/* Active HUD */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-1.5 bg-gradient-to-b from-slate-950/92 via-slate-950/58 to-transparent px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between gap-4">
              {/* Left: Score / Level / Passes */}
              <div className="pointer-events-auto flex flex-wrap items-center gap-x-3.5 gap-y-1 text-sm">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xs font-medium text-slate-400">Score</span>
                  <span className="font-mono text-lg font-bold tabular-nums text-white sm:text-xl">
                    {hud.score.toLocaleString()}
                  </span>
                </div>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xs font-medium text-slate-400">
                    {mode === 'campaign' ? `Stage ${hud.level}/${HIGHWAY_LEVELS.length}` : `Zone ${hud.level}`}
                  </span>
                  <span className="hidden text-xs font-semibold text-amber-300 sm:inline">
                    {hud.levelName}
                  </span>
                </div>
                <span className="hidden text-slate-600 md:inline" aria-hidden="true">·</span>
                <div className="hidden items-baseline gap-1.5 md:flex">
                  <span className="text-xs font-medium text-slate-400">Dodges</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-emerald-400">
                    {hud.passes}
                  </span>
                </div>
              </div>

              {/* Center: Limited Lives + Fuel */}
              <div className="flex items-center gap-4">
                <div className="hidden items-center gap-1.5 text-xs font-medium sm:flex">
                  <Fuel
                    className={`h-3.5 w-3.5 ${hud.fuel < 25 ? 'text-red-400' : 'text-amber-400'}`}
                    aria-hidden="true"
                  />
                  <span className={`font-mono font-bold tabular-nums ${hud.fuel < 25 ? 'text-red-400' : 'text-white'}`}>
                    {hud.fuel}%
                  </span>
                </div>

                <div
                  className="flex items-center gap-1.5"
                  aria-label={`Lives remaining: ${hud.lives} of ${hud.maxLives}`}
                >
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: hud.maxLives }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`h-4 w-4 transition-colors ${
                          i < hud.lives
                            ? 'fill-red-500 text-red-500'
                            : 'fill-transparent text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-white">
                    {hud.lives}/{hud.maxLives}
                  </span>
                </div>
              </div>

              {/* Right: Mute & Pause */}
              <div className="pointer-events-auto flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900/80 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={togglePause}
                  aria-label={gameState === 'PAUSED' ? 'Resume' : 'Pause'}
                  className="flex h-10 items-center gap-2 rounded-lg bg-slate-900/80 px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
                >
                  {gameState === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
                </button>
              </div>
            </div>

            {/* Level Progress Bar (Campaign Mode) */}
            {mode === 'campaign' && (
              <div className="flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full bg-amber-400 transition-all duration-100"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-300 whitespace-nowrap shrink-0">
                  {hud.levelDistanceMeters} / {hud.levelTargetMeters} m
                </span>
              </div>
            )}
          </header>

          {/* Dynamic Warning Prompt */}
          <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
            {hud.warningText ? (
              <div className="rounded-lg bg-red-950/85 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-lg backdrop-blur-sm">
                {hud.warningText}
              </div>
            ) : hud.onDirt ? (
              <div className="rounded-lg bg-amber-950/80 px-3.5 py-1 text-xs font-semibold text-amber-200">
                Red-Dirt Shoulder · Watch for pedestrians
              </div>
            ) : null}
          </div>

          {/* Mobile Touch Controls */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 md:hidden">
            <div className="pointer-events-auto flex gap-2">
              <button
                type="button"
                onPointerDown={() => setTouchFlag('left', true)}
                onPointerUp={() => setTouchFlag('left', false)}
                onPointerLeave={() => setTouchFlag('left', false)}
                onPointerCancel={() => setTouchFlag('left', false)}
                className="flex h-12 w-14 items-center justify-center rounded-xl bg-slate-900/85 text-xs font-bold text-white active:bg-sky-600"
              >
                Left
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchFlag('right', true)}
                onPointerUp={() => setTouchFlag('right', false)}
                onPointerLeave={() => setTouchFlag('right', false)}
                onPointerCancel={() => setTouchFlag('right', false)}
                className="flex h-12 w-14 items-center justify-center rounded-xl bg-slate-900/85 text-xs font-bold text-white active:bg-sky-600"
              >
                Right
              </button>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onPointerDown={triggerHorn}
                className={`flex h-12 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                  hud.hornCharge >= 1 ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/90 text-slate-400'
                }`}
              >
                <Megaphone className="h-4 w-4" />
                <span>Horn</span>
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchFlag('brake', true)}
                onPointerUp={() => setTouchFlag('brake', false)}
                onPointerLeave={() => setTouchFlag('brake', false)}
                onPointerCancel={() => setTouchFlag('brake', false)}
                className="flex h-12 w-14 items-center justify-center rounded-xl bg-slate-900/85 text-xs font-bold text-slate-200 active:bg-red-600"
              >
                Brake
              </button>
            </div>
          </div>

          {/* Desktop Hint Strip */}
          <div className="pointer-events-none absolute bottom-3 left-6 z-10 hidden items-center gap-2 text-xs text-slate-200/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] md:flex">
            <span>A / D or Arrows: Steer</span>
            <span aria-hidden="true">·</span>
            <span>W / Up: Floor It</span>
            <span aria-hidden="true">·</span>
            <span>S / Down: Air Brakes</span>
            <span aria-hidden="true">·</span>
            <span>Space / H: Air Horn</span>
            <span aria-hidden="true">·</span>
            <span>P: Pause</span>
          </div>
        </>
      )}

      {/* TITLE MENU */}
      {gameState === 'TITLE_MENU' && (
        <main className="relative z-30 flex h-full w-full items-center justify-center overflow-y-auto bg-slate-950/78 p-4 backdrop-blur-sm sm:p-8">
          <div className="grid w-full max-w-5xl grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl lg:grid-cols-12">
            {/* Left Column: User's highway photo */}
            <div className="relative min-h-56 bg-slate-950 lg:col-span-5">
              {!imageFailed ? (
                <img
                  src={ORIGIN_HIGHWAY_PHOTO}
                  alt="Driver point of view at 180 km/h facing an oncoming white coach bus overtaking a red-and-white semi truck with a pedestrian on the left dirt shoulder"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full max-h-[300px] w-full object-cover lg:max-h-full"
                />
              ) : (
                <div className="flex h-full min-h-56 flex-col items-center justify-center bg-slate-900 p-6 text-center">
                  <span className="font-display text-lg font-bold text-red-400">
                    180 km/h Highway Frame
                  </span>
                  <p className="mt-2 text-sm text-slate-400">
                    White bus overtaking a tanker head-on with a pedestrian on the shoulder.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent p-5">
                <p className="text-xs font-medium text-slate-300">
                  Dodge oncoming buses, tankers, sedans, bikes &amp; obstacles · 180 km/h
                </p>
              </div>
            </div>

            {/* Right Column: Title, Modes, Levels, Controls, Actions */}
            <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
                  <span>Oncoming Traffic Survival</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    Best: {bestScore.toLocaleString()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    Longest: {bestDist.toLocaleString()} m
                  </span>
                </div>

                <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-5xl">
                  Dead Ahead 180
                </h1>

                <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-300">
                  Avoid collisions with oncoming buses, tankers, sedans, motorcycles, barricades,
                  and fallen logs across 10 stages while managing limited lives and fuel. Blast your
                  air horn to clear shoulders and nudge oncoming vehicles back.
                </p>

                {/* Mode Selector */}
                <div className="mt-5">
                  <label className="block text-xs font-semibold text-slate-400">Game Mode</label>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1.5">
                    {(Object.keys(HIGHWAY_MODES) as HighwayMode[]).map((key) => {
                      const cfg = HIGHWAY_MODES[key];
                      const active = mode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setMode(key)}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 sm:text-sm ${
                            active
                              ? 'bg-red-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }`}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">{activeModeCfg.summary}</p>
                </div>

                {/* Level Picker for Campaign Mode */}
                {mode === 'campaign' && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-400">Select Stage</span>
                      <span className="font-mono text-slate-500">
                        Unlocked {unlockedLevel}/{HIGHWAY_LEVELS.length}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-5 gap-1.5">
                      {HIGHWAY_LEVELS.map((lvl) => {
                        const locked = lvl.level > unlockedLevel;
                        const active = selectedLevel === lvl.level;
                        return (
                          <button
                            key={lvl.level}
                            type="button"
                            disabled={locked}
                            onClick={() => setSelectedLevel(lvl.level)}
                            className={`flex flex-col items-center justify-center rounded-lg border px-1.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                              locked
                                ? 'cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-600'
                                : active
                                  ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                                  : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:text-white'
                            }`}
                          >
                            {locked ? (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <span className="font-mono font-bold">S{lvl.level}</span>
                            )}
                            <span className="mt-0.5 text-[10px] font-normal text-slate-400">
                              {lvl.targetMeters}m
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300">
                      Stage {selectedLevel}:{' '}
                      <span className="font-semibold text-amber-300">
                        {HIGHWAY_LEVELS[selectedLevel - 1].name}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={() => startRun(mode === 'campaign' ? selectedLevel : 1)}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-red-600 px-7 font-display text-base font-bold text-white transition-transform hover:bg-red-500 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {mode === 'campaign' ? `Start Stage ${selectedLevel}` : 'Hit the Highway'}
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <PWAInstallButton variant="compact" />
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    <span>{muted ? 'Muted' : 'Audio'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchGame}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-800 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Bridge Game</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* PAUSE OVERLAY */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/72 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-7">
            <h2 className="font-display text-2xl font-bold text-white">Run Paused</h2>
            <p className="mt-1 text-sm text-slate-400">
              Stage {hud.level} · Lives{' '}
              <span className="font-mono tabular-nums text-white">
                {hud.lives}/{hud.maxLives}
              </span>{' '}
              · Fuel <span className="font-mono tabular-nums text-white">{hud.fuel}%</span>
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-600 font-semibold text-white transition-colors hover:bg-red-500"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={() => startRun(mode === 'campaign' ? selectedLevel : 1)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-800 font-semibold text-slate-100 transition-colors hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={returnToMenu}
                className="flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/60 hover:text-white"
              >
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEVEL COMPLETE */}
      {gameState === 'LEVEL_COMPLETE' && lastStats && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-700/50 bg-slate-900 p-6 shadow-2xl sm:p-8">
            <span className="text-xs font-semibold text-emerald-400">
              Stage {lastStats.levelReached} Complete
            </span>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold text-white">
              {lastStats.levelName} Cleared!
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-4 border-y border-slate-800 py-4">
              <div>
                <div className="text-xs text-slate-400">Stage Bonus</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-emerald-400">
                  +{(lastStats.levelBonus ?? 0).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Total Score</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-400">
                  {lastStats.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Lives Left</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
                  {carryLives ?? hud.lives}/{hud.maxLives}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startNextLevel}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 font-display text-base font-bold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
              >
                <span>Next Stage ({lastStats.levelReached + 1})</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={returnToMenu}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAMPAIGN VICTORY */}
      {gameState === 'VICTORY' && lastStats && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/84 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-amber-500/50 bg-slate-900 p-6 shadow-2xl sm:p-8">
            <div className="flex items-center gap-2 text-amber-400">
              <Trophy className="h-5 w-5" />
              <span className="text-xs font-bold">All {HIGHWAY_LEVELS.length} Stages Complete</span>
            </div>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-white">
              Highway Champion!
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              You survived every oncoming overtake and obstacle from {HIGHWAY_LEVELS[0].name} through{' '}
              {HIGHWAY_LEVELS[HIGHWAY_LEVELS.length - 1].name}.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-4 border-y border-slate-800 py-4">
              <div>
                <div className="text-xs text-slate-400">Final Score</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-amber-400">
                  {lastStats.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Dodges</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-emerald-400">
                  {lastStats.closePasses}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Top Speed</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
                  {lastStats.topSpeedKmh}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => startRun(1)}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 font-display text-base font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Campaign Again</span>
              </button>
              <button
                type="button"
                onClick={returnToMenu}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SUMMARY */}
      {gameState === 'GAME_OVER' && lastStats && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-red-400">
                Out of Lives · Stage {lastStats.levelReached}
              </span>
              {lastStats.isNewBest && (
                <span className="text-xs font-bold text-amber-400">New Personal Best</span>
              )}
            </div>

            <h2 className="mt-2 font-display text-2xl font-extrabold text-white [text-wrap:balance] sm:text-3xl">
              {lastStats.reason}
            </h2>

            <div className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-800 py-5 sm:grid-cols-3">
              <div>
                <div className="text-xs text-slate-400">Final Score</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-amber-400">
                  {lastStats.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Distance</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
                  {lastStats.distanceMeters.toLocaleString()} m
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Clean Dodges</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-emerald-400">
                  {lastStats.closePasses}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Horn Saves</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-sky-400">
                  {lastStats.hornsSaved}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Top Speed</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-200">
                  {lastStats.topSpeedKmh} km/h
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Fuel Grabbed</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-200">
                  {lastStats.fuelCollected}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => startRun(mode === 'campaign' ? lastStats.levelReached : 1)}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-6 font-display text-base font-bold text-white transition-colors hover:bg-red-500 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={returnToMenu}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineBanner />
    </div>
  );
};
