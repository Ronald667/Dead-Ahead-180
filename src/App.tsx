/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  Clock,
  Flame,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { DeadAheadApp } from './components/DeadAheadApp';
import { GameCanvas } from './components/GameCanvas';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import {
  BIKE_CONFIGS,
  BikeId,
  CameraMode,
  DIFFICULTY_CONFIGS,
  Difficulty,
  GameState,
  HudSnapshot,
  RunStats,
  WEATHER_CONFIGS,
  WeatherId,
} from './types/game';

const ORIGIN_IMAGE_SRC = '/assets/aistudio/1796723202914_b6fc4335.jpg';
const STORAGE_BEST_SCORE_KEY = 'intrusive_throttle_best_score';
const STORAGE_BEST_DIST_KEY = 'intrusive_throttle_best_distance';

const readStoredNumber = (key: string): number => {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
};

function IntrusiveThrottleApp({ onSwitchGame }: { onSwitchGame: () => void }) {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('rush');
  const [bike, setBike] = useState<BikeId>('street');
  const [weather, setWeather] = useState<WeatherId>('sunny');
  const [cameraMode, setCameraMode] = useState<CameraMode>('fpv');
  const [runId, setRunId] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [imageFailed, setImageFailed] = useState<boolean>(false);

  const [bestScore, setBestScore] = useState<number>(() => readStoredNumber(STORAGE_BEST_SCORE_KEY));
  const [bestDistance, setBestDistance] = useState<number>(() => readStoredNumber(STORAGE_BEST_DIST_KEY));
  const [lastRunStats, setLastRunStats] = useState<RunStats | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    bestScore: 0,
    distanceMeters: 0,
    stage: 1,
    speedKmh: 63,
    gear: 2,
    combo: 1,
    closeCalls: 0,
    integrity: 3,
    maxIntegrity: 3,
    nitro: 65,
    nitroActive: false,
    wheelieActive: false,
    drafting: false,
    slowMoActive: false,
    hornReady: true,
    isAirborne: false,
    airTime: 0,
    airHeight: 0,
    activeStuntLabel: null,
    activeStuntProgress: 0,
    temptationLevel: 0.35,
    intrusiveThought: 'God, pls get this stupid idea out of my head',
    rampChain: 0,
    stuntsQueuedInAir: 0,
  });

  const [touchControls, setTouchControls] = useState({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    nitro: false,
    wheelie: false,
    slowMo: false,
    hornTrigger: 0,
    stuntTrigger: 0,
  });

  const startRide = useCallback(() => {
    soundEngine.setMuted(muted);
    soundEngine.startEngine();
    setLastRunStats(null);
    setRunId((prev) => prev + 1);
    setGameState('PLAYING');
  }, [muted]);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') {
        soundEngine.stopEngine();
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        soundEngine.startEngine();
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  const returnToMenu = useCallback(() => {
    soundEngine.stopEngine();
    setGameState('TITLE_MENU');
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleGameOver = useCallback((stats: RunStats) => {
    setLastRunStats(stats);
    setBestScore((prev) => {
      const updated = Math.max(prev, stats.score);
      try {
        window.localStorage.setItem(STORAGE_BEST_SCORE_KEY, String(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    setBestDistance((prev) => {
      const updated = Math.max(prev, stats.distanceMeters);
      try {
        window.localStorage.setItem(STORAGE_BEST_DIST_KEY, String(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    setGameState('GAME_OVER');
  }, []);

  // Global keyboard shortcuts for Pause, Camera, & quick restart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'KeyC' && !e.repeat) {
        setCameraMode((prev) => (prev === 'fpv' ? 'chase' : 'fpv'));
      } else if (
        e.code === 'Enter' &&
        (gameState === 'TITLE_MENU' || gameState === 'GAME_OVER') &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        startRide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, startRide, togglePause]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      soundEngine.stopEngine();
    };
  }, []);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((prev) => (prev === 'fpv' ? 'chase' : 'fpv'));
  }, []);

  const setTouchFlag = (
    key: 'left' | 'right' | 'throttle' | 'brake' | 'nitro' | 'wheelie' | 'slowMo',
    value: boolean
  ) => {
    setTouchControls((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
  };

  const triggerTouchStunt = () => {
    setTouchControls((prev) => ({ ...prev, stuntTrigger: prev.stuntTrigger + 1 }));
  };

  const triggerTouchHorn = () => {
    setTouchControls((prev) => ({ ...prev, hornTrigger: prev.hornTrigger + 1 }));
  };

  const activeConfig = DIFFICULTY_CONFIGS[difficulty];
  const integrityPercent = Math.round((hud.integrity / Math.max(1, hud.maxIntegrity)) * 100);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Live 3D WebGL PBR Bridge Canvas */}
      <div className="absolute inset-0">
        <GameCanvas
          gameState={gameState}
          difficulty={difficulty}
          bike={bike}
          weather={weather}
          cameraMode={cameraMode}
          runId={runId}
          bestScore={bestScore}
          touchControls={touchControls}
          onHudUpdate={setHud}
          onGameOver={handleGameOver}
        />
      </div>

      {/* Active Gameplay HUD Overlay */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 bg-gradient-to-b from-slate-950/85 via-slate-950/50 to-transparent px-4 py-3 sm:px-6">
            {/* Left Metric Strip */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-slate-400">Score</span>
                <span className="font-mono text-lg font-bold tabular-nums text-white sm:text-xl">
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-slate-400">Combo</span>
                <span className="font-mono text-base font-bold tabular-nums text-amber-400">
                  x{hud.combo}
                </span>
              </div>
              <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                ·
              </span>
              <div className="hidden items-baseline gap-1.5 sm:flex">
                <span className="text-xs font-medium text-slate-400">Stage</span>
                <span className="font-mono text-base font-bold tabular-nums text-sky-400">
                  {hud.stage}
                </span>
              </div>
              <span className="hidden text-slate-600 md:inline" aria-hidden="true">
                ·
              </span>
              <div className="hidden items-baseline gap-1.5 md:flex">
                <span className="text-xs font-medium text-slate-400">Distance</span>
                <span className="font-mono text-base font-semibold tabular-nums text-slate-200">
                  {hud.distanceMeters.toLocaleString()} m
                </span>
              </div>
            </div>

            {/* Center Nitro + Integrity Bars (Non-hue-only) */}
            <div className="hidden items-center gap-4 lg:flex">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Flame
                  className={`h-3.5 w-3.5 ${hud.nitroActive ? 'text-sky-300' : 'text-sky-500'}`}
                  aria-hidden="true"
                />
                <span>Nitro</span>
                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.nitroActive ? 'bg-amber-300' : 'bg-sky-400'
                    }`}
                    style={{ width: `${hud.nitro}%` }}
                  />
                </div>
                <span className="w-8 font-mono tabular-nums text-white">{hud.nitro}%</span>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Wrench className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Bike</span>
                <span className="font-mono tabular-nums text-white">
                  {hud.integrity}/{hud.maxIntegrity} ({integrityPercent}%)
                </span>
                <div className="flex items-center gap-1" aria-label={`Bike integrity ${hud.integrity} of ${hud.maxIntegrity}`}>
                  {Array.from({ length: hud.maxIntegrity }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-2.5 w-5 rounded-sm transition-colors ${
                        i < hud.integrity
                          ? hud.integrity === 1
                            ? 'bg-red-500'
                            : 'bg-emerald-400'
                          : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Right Controls */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleCameraMode}
                aria-label={`Switch camera view (current: ${cameraMode === 'fpv' ? 'Cockpit' : 'Chase'})`}
                className="flex h-10 items-center gap-1.5 rounded-lg bg-slate-900/90 px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
              >
                <Camera className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">{cameraMode === 'fpv' ? 'Cockpit' : 'Chase'}</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900/90 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={togglePause}
                aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="flex h-10 items-center gap-2 rounded-lg bg-slate-900/80 px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Subtle Intrusive Thought / Mid-Air Trick / Drafting / Slow-Mo Bar */}
          <div className="pointer-events-none absolute inset-x-0 top-14 z-10 flex flex-col items-center gap-1.5 px-4">
            {hud.isAirborne ? (
              <div className="mt-1 flex flex-col items-center gap-1.5 rounded-lg border border-slate-700/60 bg-slate-950/88 px-4 py-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <span>AIR TIME {hud.airTime.toFixed(1)}s</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {hud.activeStuntLabel
                      ? `Performing: ${hud.activeStuntLabel}`
                      : 'Press SPACE or Tap Stunt!'}
                  </span>
                </div>
                {hud.activeStuntLabel && (
                  <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-75"
                      style={{ width: `${Math.round(hud.activeStuntProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ) : hud.slowMoActive ? (
              <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-950/90 px-3.5 py-1 text-xs font-semibold text-amber-200">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Slow Motion Active</span>
              </div>
            ) : hud.drafting ? (
              <div className="mt-1 rounded-lg border border-emerald-400/50 bg-emerald-950/90 px-3.5 py-1 text-xs font-semibold text-emerald-200">
                Slipstream Drafting · Charging Nitro
              </div>
            ) : hud.wheelieActive ? (
              <div className="mt-1 rounded-lg border border-sky-400/40 bg-sky-950/90 px-3.5 py-1 text-xs font-semibold text-sky-200">
                Wheelie Active · Building Score &amp; Nitro
              </div>
            ) : (
              <p className="mt-1 text-center text-xs font-medium text-slate-100/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] sm:text-sm">
                “{hud.intrusiveThought}”
              </p>
            )}
          </div>

          {/* Mobile / Pointer Touch Controls (visible on touch devices or narrow screens) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 md:hidden">
            <div className="pointer-events-auto flex gap-2">
              <button
                type="button"
                onPointerDown={() => setTouchFlag('left', true)}
                onPointerUp={() => setTouchFlag('left', false)}
                onPointerLeave={() => setTouchFlag('left', false)}
                onPointerCancel={() => setTouchFlag('left', false)}
                className="flex h-12 w-14 items-center justify-center rounded-xl bg-slate-900/80 text-sm font-bold text-white active:bg-sky-600"
              >
                Left
              </button>
              <button
                type="button"
                onPointerDown={() => setTouchFlag('right', true)}
                onPointerUp={() => setTouchFlag('right', false)}
                onPointerLeave={() => setTouchFlag('right', false)}
                onPointerCancel={() => setTouchFlag('right', false)}
                className="flex h-12 w-14 items-center justify-center rounded-xl bg-slate-900/80 text-sm font-bold text-white active:bg-sky-600"
              >
                Right
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {hud.isAirborne ? (
                <button
                  type="button"
                  onPointerDown={triggerTouchStunt}
                  className="flex h-12 items-center justify-center rounded-xl bg-amber-500 px-5 text-sm font-bold text-slate-950 active:bg-amber-400"
                >
                  Stunt
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onPointerDown={triggerTouchHorn}
                    aria-label="Horn"
                    className={`flex h-12 w-11 items-center justify-center rounded-xl ${
                      hud.hornReady ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/80 text-slate-500'
                    }`}
                  >
                    <Megaphone className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchFlag('slowMo', true)}
                    onPointerUp={() => setTouchFlag('slowMo', false)}
                    onPointerLeave={() => setTouchFlag('slowMo', false)}
                    onPointerCancel={() => setTouchFlag('slowMo', false)}
                    className={`flex h-12 w-11 items-center justify-center rounded-xl text-[11px] font-bold ${
                      hud.slowMoActive
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900/90 text-slate-200 active:bg-amber-400 active:text-slate-950'
                    }`}
                  >
                    Slow
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchFlag('wheelie', true)}
                    onPointerUp={() => setTouchFlag('wheelie', false)}
                    onPointerLeave={() => setTouchFlag('wheelie', false)}
                    onPointerCancel={() => setTouchFlag('wheelie', false)}
                    className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900/90 text-[11px] font-bold text-slate-200 active:bg-sky-600"
                  >
                    Lift
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchFlag('nitro', true)}
                    onPointerUp={() => setTouchFlag('nitro', false)}
                    onPointerLeave={() => setTouchFlag('nitro', false)}
                    onPointerCancel={() => setTouchFlag('nitro', false)}
                    className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500 text-[11px] font-bold text-slate-950 active:bg-amber-400"
                  >
                    Nitro
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setTouchFlag('throttle', true)}
                    onPointerUp={() => setTouchFlag('throttle', false)}
                    onPointerLeave={() => setTouchFlag('throttle', false)}
                    onPointerCancel={() => setTouchFlag('throttle', false)}
                    className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 active:bg-emerald-400"
                  >
                    Gas
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Subtle Desktop Control Hint Footer */}
          <div className="pointer-events-none absolute bottom-3 left-6 z-10 hidden items-center gap-2 text-xs text-slate-200/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] md:flex">
            <span>A / D: Steer</span>
            <span aria-hidden="true">·</span>
            <span>W / S: Gas / Brake</span>
            <span aria-hidden="true">·</span>
            <span>Shift: Nitro</span>
            <span aria-hidden="true">·</span>
            <span>Q: Wheelie</span>
            <span aria-hidden="true">·</span>
            <span>H: Horn</span>
            <span aria-hidden="true">·</span>
            <span>C: Camera</span>
            <span aria-hidden="true">·</span>
            <span>F: Slow-Mo</span>
            <span aria-hidden="true">·</span>
            <span>Space (Air): Stunt</span>
            <span aria-hidden="true">·</span>
            <span>P: Pause</span>
          </div>
        </>
      )}

      {/* TITLE MENU */}
      {gameState === 'TITLE_MENU' && (
        <main className="relative z-30 flex h-full w-full items-center justify-center overflow-y-auto bg-slate-950/88 p-4 sm:p-8">
          <div className="grid w-full max-w-5xl grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl lg:grid-cols-12">
            {/* Left Column: The User's Original Bridge Photo */}
            <div className="relative min-h-64 bg-slate-950 lg:col-span-5">
              {!imageFailed ? (
                <img
                  src={ORIGIN_IMAGE_SRC}
                  alt="First-person motorcycle rider approaching a pickup truck carrying an angled ramp of wooden planks on a sunny green-railed bridge"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full max-h-[360px] w-full object-cover lg:max-h-full"
                />
              ) : (
                <div className="flex h-full min-h-64 flex-col items-center justify-center bg-slate-900 p-6 text-center">
                  <span className="font-display text-lg font-bold text-amber-400">
                    Bridge Origin Frame
                  </span>
                  <p className="mt-2 text-sm text-slate-400">
                    63 km/h behind a pickup truck stacked with wooden planks.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent p-5">
                <p className="text-xs font-medium text-slate-300">
                  Origin photo · 63 km/h on the bridge
                </p>
              </div>
            </div>

            {/* Right Column: Title, Rules, Mode Selector, Start CTA */}
            <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
                  <span>Arcade Bridge Stunt Runner</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-sky-400">
                    Best Score: {bestScore.toLocaleString()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    Longest Run: {bestDistance.toLocaleString()} m
                  </span>
                </div>

                <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-5xl">
                  Intrusive Throttle
                </h1>

                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  You are cruising at 63 km/h behind a truck carrying an irresistible ramp of
                  wooden planks. Dodge oncoming cars, other motorcycles, barricades, and fallen logs,
                  line up dead-center on the timber, pull mid-air tricks, and stick the landing.
                </p>

                {/* Difficulty Segmented Control */}
                <div className="mt-5">
                  <label className="block text-xs font-semibold text-slate-400">
                    Traffic Pace
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1.5">
                    {(Object.keys(DIFFICULTY_CONFIGS) as Difficulty[]).map((key) => {
                      const cfg = DIFFICULTY_CONFIGS[key];
                      const active = difficulty === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setDifficulty(key)}
                          className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 sm:text-sm ${
                            active
                              ? 'bg-sky-500 text-slate-950 shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }`}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">{activeConfig.summary}</p>
                </div>

                {/* Bike & Weather Selectors */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400">Motorcycle</label>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-950 p-1">
                      {(Object.keys(BIKE_CONFIGS) as BikeId[]).map((id) => {
                        const b = BIKE_CONFIGS[id];
                        const active = bike === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setBike(id)}
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400 ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                            }`}
                          >
                            {b.label.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{BIKE_CONFIGS[bike].summary}</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400">Weather</label>
                    <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl bg-slate-950 p-1">
                      {(Object.keys(WEATHER_CONFIGS) as WeatherId[]).map((id) => {
                        const w = WEATHER_CONFIGS[id];
                        const active = weather === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setWeather(id)}
                            className={`rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-400 ${
                              active
                                ? 'bg-slate-200 text-slate-950'
                                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                            }`}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {weather === 'rain'
                        ? 'Wet reflections & rain streaks'
                        : weather === 'night'
                          ? 'Lit bridge lamps & headlight beams'
                          : weather === 'sunset'
                            ? 'Golden sun shafts & haze'
                            : 'Crisp blue sky & mountain haze'}
                    </p>
                  </div>
                </div>

                {/* Camera View & Controls Breakdown */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-400">Camera</span>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-950 p-1">
                      <button
                        type="button"
                        onClick={() => setCameraMode('fpv')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          cameraMode === 'fpv'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                        }`}
                      >
                        Cockpit (FPV)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCameraMode('chase')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          cameraMode === 'chase'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                        }`}
                      >
                        Chase Cam
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Steer: A/D · Nitro: Shift · Wheelie: Q · Horn: H · Slow-Mo: F · Camera: C · Stunt: Space
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={startRide}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-7 font-display text-base font-bold text-slate-950 transition-transform hover:bg-amber-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Ride</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="inline-flex h-10 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.stopEngine();
                      onSwitchGame();
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-800 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Dead Ahead 180</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* PAUSE OVERLAY */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/82 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-7">
            <h2 className="font-display text-2xl font-bold text-white">Ride Paused</h2>
            <p className="mt-1 text-sm text-slate-400">
              Current Score: <span className="font-mono tabular-nums text-white">{hud.score.toLocaleString()}</span>
              {' · '}
              Distance: <span className="font-mono tabular-nums text-white">{hud.distanceMeters.toLocaleString()} m</span>
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 font-semibold text-slate-950 transition-colors hover:bg-amber-300"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume Ride</span>
              </button>
              <button
                type="button"
                onClick={startRide}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-800 font-semibold text-slate-100 transition-colors hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart Ride</span>
              </button>
              <button
                type="button"
                onClick={returnToMenu}
                className="flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/60 hover:text-white"
              >
                Back to Menu
              </button>
              <div className="flex justify-center pt-1">
                <PWAInstallButton variant="compact" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SUMMARY OVERLAY */}
      {gameState === 'GAME_OVER' && lastRunStats && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/88 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-semibold text-red-400">Wipeout on the Bridge</span>
              {lastRunStats.isNewBest && (
                <span className="text-xs font-bold text-amber-400">New Personal Best</span>
              )}
            </div>

            <h2 className="mt-2 font-display text-2xl font-extrabold text-white [text-wrap:balance] sm:text-3xl">
              {lastRunStats.wipeoutReason}
            </h2>

            <div className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-800 py-5 sm:grid-cols-3">
              <div>
                <div className="text-xs text-slate-400">Final Score</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-amber-400">
                  {lastRunStats.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Distance</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-white">
                  {lastRunStats.distanceMeters.toLocaleString()} m
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Ramps Hit</div>
                <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-sky-400">
                  {lastRunStats.rampsLaunched}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Stage / Close Calls</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-emerald-400">
                  S{lastRunStats.stageReached} · {lastRunStats.closeCalls}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Stunts Landed</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-200">
                  {lastRunStats.stuntsLanded}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Top Speed / Air</div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-200">
                  {lastRunStats.topSpeedKmh} · {lastRunStats.bestAirTime.toFixed(1)}s
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startRide}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 font-display text-base font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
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
}

export function App() {
  const [activeGame, setActiveGame] = useState<'dead_ahead' | 'intrusive_throttle'>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('game');
      if (param === 'intrusive_throttle') return 'intrusive_throttle';
    } catch {
      // Ignore invalid URL environments
    }
    return 'dead_ahead';
  });

  if (activeGame === 'dead_ahead') {
    return <DeadAheadApp onSwitchGame={() => setActiveGame('intrusive_throttle')} />;
  }

  return <IntrusiveThrottleApp onSwitchGame={() => setActiveGame('dead_ahead')} />;
}

export default App;
