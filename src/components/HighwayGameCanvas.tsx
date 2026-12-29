import React, { useEffect, useRef } from 'react';
import { highwaySoundEngine } from '../audio/highwaySoundEngine';
import {
  HIGHWAY_LEVELS,
  HIGHWAY_MODES,
  HighwayCallout,
  HighwayEntity,
  HighwayGameState,
  HighwayHudSnapshot,
  HighwayLevelConfig,
  HighwayMode,
  HighwayRunStats,
} from '../types/highwayGame';

interface HighwayGameCanvasProps {
  gameState: HighwayGameState;
  mode: HighwayMode;
  level: number;
  carryLives: number | null;
  carryScore: number;
  runId: number;
  bestScore: number;
  touchControls: {
    left: boolean;
    right: boolean;
    throttle: boolean;
    brake: boolean;
    hornTrigger: number;
  };
  onHudUpdate: (hud: HighwayHudSnapshot) => void;
  onLevelComplete: (stats: HighwayRunStats, remainingLives: number) => void;
  onGameOver: (stats: HighwayRunStats) => void;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface TreeProp {
  side: -1 | 1;
  offsetX: number;
  z: number;
  height: number;
  canopyW: number;
  shade: string;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

const TREE_SHADES = ['#3F6212', '#4D7C0F', '#365314', '#4A6B2A'];
const SEDAN_COLORS = ['#B91C1C', '#1D4ED8', '#CBD5E1', '#B45309'];
const MOTO_COLORS = ['#0284C7', '#DC2626', '#16A34A', '#F59E0B'];

const getLevelConfig = (levelNum: number): HighwayLevelConfig =>
  HIGHWAY_LEVELS[Math.max(0, Math.min(HIGHWAY_LEVELS.length - 1, levelNum - 1))];

export const HighwayGameCanvas: React.FC<HighwayGameCanvasProps> = ({
  gameState,
  mode,
  level,
  carryLives,
  carryScore,
  runId,
  bestScore,
  touchControls,
  onHudUpdate,
  onLevelComplete,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef(gameState);
  const modeRef = useRef(mode);
  const levelRef = useRef(level);
  const bestScoreRef = useRef(bestScore);
  const touchRef = useRef(touchControls);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onLevelCompleteRef = useRef(onLevelComplete);
  const onGameOverRef = useRef(onGameOver);

  gameStateRef.current = gameState;
  modeRef.current = mode;
  levelRef.current = level;
  bestScoreRef.current = bestScore;
  touchRef.current = touchControls;
  onHudUpdateRef.current = onHudUpdate;
  onLevelCompleteRef.current = onLevelComplete;
  onGameOverRef.current = onGameOver;

  const simRef = useRef({
    playerX: -0.34,
    playerVx: 0,
    wheelAngle: 0,
    speedKmh: 162,
    fuel: 96,
    engineTemp: 44,
    hornCharge: 1,
    hornFlashTimer: 0,
    lastHornTrigger: 0,
    distanceMeters: 0,
    levelDistanceMeters: 0,
    activeLevel: 1,
    score: 0,
    lives: 3,
    maxLives: 3,
    invulnTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    closePasses: 0,
    hornsSaved: 0,
    fuelCollected: 0,
    streak: 0,
    maxStreak: 0,
    topSpeedKmh: 162,
    spawnTimer: 1.5,
    nextId: 1,
    entities: [] as HighwayEntity[],
    trees: [] as TreeProp[],
    rain: [] as RainDrop[],
    callouts: [] as HighwayCallout[],
    dust: [] as DustParticle[],
    lastHudSync: 0,
    ended: false,
    warningText: null as string | null,
  });

  useEffect(() => {
    const modeCfg = HIGHWAY_MODES[modeRef.current];
    const startLvl = modeRef.current === 'campaign' ? levelRef.current : 1;
    const lvlCfg = getLevelConfig(startLvl);
    const s = simRef.current;

    s.playerX = -0.34;
    s.playerVx = 0;
    s.wheelAngle = 0;
    s.speedKmh = lvlCfg.cruiseKmh;
    s.fuel = 96;
    s.engineTemp = 44;
    s.hornCharge = 1;
    s.hornFlashTimer = 0;
    s.lastHornTrigger = touchRef.current.hornTrigger;
    s.levelDistanceMeters = 0;
    s.activeLevel = startLvl;

    if (carryLives !== null && modeRef.current === 'campaign') {
      s.lives = Math.max(1, Math.min(modeCfg.lives, carryLives));
      s.score = carryScore;
    } else {
      s.lives = modeCfg.lives;
      s.score = 0;
      s.distanceMeters = 0;
      s.closePasses = 0;
      s.hornsSaved = 0;
      s.fuelCollected = 0;
      s.streak = 0;
      s.maxStreak = 0;
      s.topSpeedKmh = lvlCfg.cruiseKmh;
    }
    s.maxLives = modeCfg.lives;
    s.invulnTimer = 0;
    s.shakeTimer = 0;
    s.shakeIntensity = 0;
    s.spawnTimer = 1.4;
    s.nextId = 1;
    s.ended = false;
    s.warningText = null;
    s.dust = [];

    // Signature opening overtaking moment matching the photo
    s.entities = [
      {
        id: s.nextId++,
        kind: 'bus',
        x: -0.36,
        targetX: -0.36,
        z: 112,
        oncomingSpeed: 18 + (startLvl - 1) * 2,
        halfWidth: 0.25,
        length: 9.5,
        alerted: false,
        scored: false,
        hit: false,
        variant: 0,
        animPhase: 0,
      },
      {
        id: s.nextId++,
        kind: 'tanker',
        x: 0.34,
        targetX: 0.34,
        z: 126,
        oncomingSpeed: 15 + (startLvl - 1) * 1.6,
        halfWidth: 0.27,
        length: 12,
        alerted: false,
        scored: false,
        hit: false,
        variant: 0,
        animPhase: 0,
      },
      {
        id: s.nextId++,
        kind: 'pedestrian',
        x: -1.04,
        targetX: -1.04,
        z: 66,
        oncomingSpeed: 1.4,
        halfWidth: 0.1,
        length: 1.5,
        alerted: false,
        scored: false,
        hit: false,
        variant: 0,
        animPhase: 0.3,
      },
    ];

    s.callouts = [
      {
        id: s.nextId++,
        text:
          modeRef.current === 'campaign'
            ? `STAGE ${lvlCfg.level} · ${lvlCfg.name.toUpperCase()}`
            : modeRef.current === 'sudden_death'
              ? '1-LIFE RUSH — ZERO MISTAKES'
              : 'ENDLESS HIGHWAY',
        subtext:
          modeRef.current === 'campaign'
            ? `Target ${lvlCfg.targetMeters} m · Avoid oncoming traffic & obstacles`
            : 'Steer clear or press SPACE to blast the horn',
        tone: 'amber',
        age: 0,
        duration: 2.8,
        yOffset: 0,
      },
    ];

    const trees: TreeProp[] = [];
    for (let i = 0; i < 36; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      trees.push({
        side,
        offsetX: 1.85 + Math.random() * 3.1,
        z: 10 + i * 5.0 + Math.random() * 3,
        height: 4.2 + Math.random() * 3.6,
        canopyW: 4.6 + Math.random() * 3.8,
        shade: TREE_SHADES[Math.floor(Math.random() * TREE_SHADES.length)],
      });
    }
    s.trees = trees;

    s.rain = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 22,
      speed: 0.85 + Math.random() * 0.75,
    }));
  }, [runId, carryLives, carryScore]);

  useEffect(() => {
    const keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      hornPressed: false,
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current !== 'PLAYING') return;
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
      else if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
      else if (code === 'ArrowUp' || code === 'KeyW') keys.up = true;
      else if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;
      else if (code === 'Space' || code === 'KeyH') {
        e.preventDefault();
        if (!e.repeat) keys.hornPressed = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
      else if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
      else if (code === 'ArrowUp' || code === 'KeyW') keys.up = false;
      else if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let animId = 0;
    let lastTime = performance.now();

    const addCallout = (text: string, tone: HighwayCallout['tone'], subtext?: string) => {
      const s = simRef.current;
      s.callouts.push({
        id: s.nextId++,
        text,
        subtext,
        tone,
        age: 0,
        duration: 1.55,
        yOffset: 0,
      });
      if (s.callouts.length > 4) s.callouts.shift();
    };

    const spawnBurst = (cx: number, cy: number, color: string, count: number) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 190;
        s.dust.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.35,
          size: 3 + Math.random() * 5,
          color,
        });
      }
    };

    const buildStats = (reason: string, levelBonus?: number): HighwayRunStats => {
      const s = simRef.current;
      const lvlCfg = getLevelConfig(s.activeLevel);
      const finalScore = Math.round(s.score);
      return {
        score: finalScore,
        bestScore: Math.max(bestScoreRef.current, finalScore),
        distanceMeters: Math.round(s.distanceMeters),
        levelReached: s.activeLevel,
        levelName: lvlCfg.name,
        closePasses: s.closePasses,
        hornsSaved: s.hornsSaved,
        fuelCollected: s.fuelCollected,
        topSpeedKmh: Math.round(s.topSpeedKmh),
        maxStreak: s.maxStreak,
        reason,
        isNewBest: finalScore > bestScoreRef.current,
        levelBonus,
      };
    };

    const endRun = (reason: string) => {
      const s = simRef.current;
      if (s.ended) return;
      s.ended = true;
      highwaySoundEngine.playImpact(true);
      highwaySoundEngine.stop();
      onGameOverRef.current(buildStats(reason));
    };

    const finishLevel = () => {
      const s = simRef.current;
      if (s.ended) return;
      s.ended = true;
      const lvlCfg = getLevelConfig(s.activeLevel);
      const lifeBonus = s.lives * 250;
      const totalBonus = lvlCfg.clearBonus + lifeBonus;
      s.score += totalBonus;
      highwaySoundEngine.playLevelComplete();
      highwaySoundEngine.stop();
      onLevelCompleteRef.current(buildStats(`Cleared ${lvlCfg.name}!`, totalBonus), s.lives);
    };

    const spawnWave = (lvlCfg: HighwayLevelConfig) => {
      const s = simRef.current;
      const progression = (lvlCfg.level - 1) * 0.1;
      const roll = Math.random();

      let cursor = lvlCfg.doubleOvertakeChance;
      if (roll < cursor) {
        const busOnLeft = Math.random() < 0.7;
        const busX = busOnLeft ? -0.34 : 0.34;
        const tankerX = busOnLeft ? 0.36 : -0.36;
        s.entities.push({
          id: s.nextId++,
          kind: 'bus',
          x: busX,
          targetX: busX,
          z: 192,
          oncomingSpeed: 19 + progression * 14,
          halfWidth: 0.25,
          length: 9.5,
          alerted: false,
          scored: false,
          hit: false,
          variant: Math.floor(Math.random() * 2),
          animPhase: 0,
        });
        s.entities.push({
          id: s.nextId++,
          kind: 'tanker',
          x: tankerX,
          targetX: tankerX,
          z: 202 + Math.random() * 18,
          oncomingSpeed: 15 + progression * 10,
          halfWidth: 0.27,
          length: 12,
          alerted: false,
          scored: false,
          hit: false,
          variant: Math.floor(Math.random() * 2),
          animPhase: 0,
        });
        if (Math.random() < 0.5) {
          const pSide = Math.random() < 0.6 ? -1 : 1;
          s.entities.push({
            id: s.nextId++,
            kind: 'pedestrian',
            x: pSide * 1.05,
            targetX: pSide * 1.05,
            z: 152 + Math.random() * 35,
            oncomingSpeed: 1.5,
            halfWidth: 0.1,
            length: 1.5,
            alerted: false,
            scored: false,
            hit: false,
            variant: Math.floor(Math.random() * 3),
            animPhase: Math.random() * Math.PI * 2,
          });
        }
        return;
      }

      cursor += lvlCfg.sedanChance;
      if (roll < cursor) {
        const laneX = Math.random() < 0.5 ? -0.35 : 0.35;
        s.entities.push({
          id: s.nextId++,
          kind: 'sedan',
          x: laneX,
          targetX: laneX,
          z: 195,
          oncomingSpeed: 28 + progression * 16,
          halfWidth: 0.2,
          length: 4.5,
          alerted: false,
          scored: false,
          hit: false,
          variant: Math.floor(Math.random() * SEDAN_COLORS.length),
          animPhase: 0,
        });
        return;
      }

      cursor += lvlCfg.motoChance;
      if (roll < cursor) {
        // Fast oncoming lane-splitting motorcycle
        const laneX = (Math.random() - 0.5) * 0.9;
        s.entities.push({
          id: s.nextId++,
          kind: 'motorcycle',
          x: laneX,
          targetX: laneX,
          z: 196,
          oncomingSpeed: 33 + progression * 18,
          halfWidth: 0.1,
          length: 2.3,
          alerted: false,
          scored: false,
          hit: false,
          variant: Math.floor(Math.random() * MOTO_COLORS.length),
          animPhase: Math.random() * Math.PI * 2,
        });
        return;
      }

      cursor += lvlCfg.obstacleChance;
      if (roll < cursor) {
        // Striped construction barrier or fallen timber log
        const isBarrier = Math.random() < 0.55;
        const laneX = (Math.random() - 0.5) * 1.15;
        s.entities.push({
          id: s.nextId++,
          kind: isBarrier ? 'barrier' : 'log',
          x: laneX,
          targetX: laneX,
          z: 174,
          oncomingSpeed: 0,
          halfWidth: isBarrier ? 0.21 : 0.24,
          length: 1.8,
          alerted: false,
          scored: false,
          hit: false,
          variant: 0,
          animPhase: 0,
        });
        return;
      }

      cursor += lvlCfg.goatChance;
      if (roll < cursor) {
        const startSide = Math.random() < 0.5 ? -1 : 1;
        s.entities.push({
          id: s.nextId++,
          kind: 'goat',
          x: startSide * 0.72,
          targetX: startSide * 0.24,
          z: 168,
          oncomingSpeed: 0.8,
          halfWidth: 0.13,
          length: 2,
          alerted: false,
          scored: false,
          hit: false,
          variant: Math.floor(Math.random() * 2),
          animPhase: Math.random() * Math.PI * 2,
        });
        return;
      }

      cursor += lvlCfg.potholeChance;
      if (roll < cursor) {
        s.entities.push({
          id: s.nextId++,
          kind: 'pothole',
          x: (Math.random() - 0.5) * 1.15,
          targetX: 0,
          z: 170,
          oncomingSpeed: 0,
          halfWidth: 0.17,
          length: 3.2,
          alerted: false,
          scored: false,
          hit: false,
          variant: 0,
          animPhase: 0,
        });
        return;
      }

      if (Math.random() < 0.45 || s.fuel < 48) {
        const side = Math.random() < 0.5 ? -1 : 1;
        s.entities.push({
          id: s.nextId++,
          kind: 'fuel',
          x: side * 0.92,
          targetX: side * 0.92,
          z: 175,
          oncomingSpeed: 0,
          halfWidth: 0.16,
          length: 2.5,
          alerted: false,
          scored: false,
          hit: false,
          variant: 0,
          animPhase: 0,
        });
      } else {
        const isBus = Math.random() < 0.56;
        const laneX = Math.random() < 0.55 ? -0.34 : 0.34;
        s.entities.push({
          id: s.nextId++,
          kind: isBus ? 'bus' : 'tanker',
          x: laneX,
          targetX: laneX,
          z: 185,
          oncomingSpeed: (isBus ? 21 : 16) + progression * 14,
          halfWidth: isBus ? 0.25 : 0.27,
          length: isBus ? 9.5 : 12,
          alerted: false,
          scored: false,
          hit: false,
          variant: Math.floor(Math.random() * 2),
          animPhase: 0,
        });
      }
    };

    const fireHorn = () => {
      const s = simRef.current;
      if (s.hornCharge < 1) return;
      s.hornCharge = 0;
      s.hornFlashTimer = 0.42;
      highwaySoundEngine.playAirHorn();

      let warnedCount = 0;
      for (const ent of s.entities) {
        if (ent.z > 8 && ent.z < 155 && !ent.alerted) {
          if (ent.kind === 'pedestrian') {
            ent.alerted = true;
            ent.targetX = ent.x < 0 ? -1.48 : 1.48;
            warnedCount++;
            s.hornsSaved++;
            s.score += 120;
          } else if (ent.kind === 'goat') {
            ent.alerted = true;
            ent.targetX = ent.x < 0 ? -1.52 : 1.52;
            warnedCount++;
            s.hornsSaved++;
            s.score += 140;
          } else if (ent.kind === 'bus' || ent.kind === 'sedan' || ent.kind === 'motorcycle') {
            ent.alerted = true;
            ent.targetX = ent.x < 0 ? ent.x - 0.22 : ent.x + 0.22;
            warnedCount++;
            s.score += 80;
          }
        }
      }

      if (warnedCount > 0) {
        highwaySoundEngine.playSafeClear();
        addCallout('PATH CLEARED!', 'sky', `Horn warned ${warnedCount} oncoming hazard${warnedCount > 1 ? 's' : ''}`);
      } else {
        addCallout('HONK!', 'amber');
      }
    };

    const stepSimulation = (dt: number, width: number, height: number) => {
      const s = simRef.current;
      const modeCfg = HIGHWAY_MODES[modeRef.current];
      const lvlCfg = getLevelConfig(s.activeLevel);

      if (touchRef.current.hornTrigger !== s.lastHornTrigger) {
        s.lastHornTrigger = touchRef.current.hornTrigger;
        keys.hornPressed = true;
      }

      if (keys.hornPressed) {
        keys.hornPressed = false;
        fireHorn();
      }

      s.hornCharge = Math.min(1, s.hornCharge + dt * 0.58);
      if (s.hornFlashTimer > 0) s.hornFlashTimer = Math.max(0, s.hornFlashTimer - dt);

      const steerInput =
        (keys.right || touchRef.current.right ? 1 : 0) - (keys.left || touchRef.current.left ? 1 : 0);
      const throttle = keys.up || touchRef.current.throttle;
      const braking = keys.down || touchRef.current.brake;
      const onDirt = Math.abs(s.playerX) > 0.84;

      if (throttle) {
        s.speedKmh += 38 * dt;
      } else if (braking) {
        s.speedKmh -= 78 * dt;
      } else {
        const target = onDirt ? lvlCfg.cruiseKmh * 0.86 : lvlCfg.cruiseKmh;
        s.speedKmh += (target - s.speedKmh) * 1.15 * dt;
      }
      s.speedKmh = Math.max(lvlCfg.minKmh, Math.min(lvlCfg.maxKmh, s.speedKmh));
      if (s.speedKmh > s.topSpeedKmh) s.topSpeedKmh = s.speedKmh;

      const playerMps = s.speedKmh / 3.6;

      const grip = lvlCfg.palette.rain ? 4.4 : onDirt ? 3.9 : 5.5;
      const targetVx = steerInput * (onDirt ? 1.18 : 1.44);
      s.playerVx += (targetVx - s.playerVx) * Math.min(1, grip * dt * 2.1);
      s.playerX += s.playerVx * dt;

      if (s.playerX < -1.26) {
        s.playerX = -1.26;
        s.playerVx = Math.max(0, s.playerVx * -0.2);
      } else if (s.playerX > 1.26) {
        s.playerX = 1.26;
        s.playerVx = Math.min(0, s.playerVx * -0.2);
      }

      const targetWheel = steerInput * 0.68;
      s.wheelAngle += (targetWheel - s.wheelAngle) * Math.min(1, 9.5 * dt);

      const fuelRate = (1.72 + (s.speedKmh > 184 ? 1.0 : 0)) * lvlCfg.fuelDrainMult;
      s.fuel = Math.max(0, s.fuel - fuelRate * dt);
      if (s.fuel <= 0) {
        endRun('Ran out of fuel before reaching the next stage');
        return;
      }

      const tempTarget = throttle ? 88 : braking ? 58 : onDirt ? 68 : 54;
      s.engineTemp += (tempTarget - s.engineTemp) * dt * 0.25;
      s.engineTemp = Math.max(30, Math.min(98, s.engineTemp));

      if (onDirt && Math.random() < 0.72) {
        const dustSide = s.playerX < 0 ? 0.16 : 0.84;
        s.dust.push({
          x: width * (dustSide + (Math.random() - 0.5) * 0.12),
          y: height * 0.68,
          vx: (s.playerX < 0 ? -1 : 1) * (40 + Math.random() * 80),
          vy: -30 - Math.random() * 55,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
          size: 8 + Math.random() * 14,
          color: Math.random() < 0.5 ? '#C2410C' : '#EA580C',
        });
      }

      if (lvlCfg.palette.rain) {
        for (const r of s.rain) {
          r.y += r.speed * dt;
          r.x -= 0.08 * dt;
          if (r.y > 0.68) {
            r.y = -0.05;
            r.x = Math.random() * 1.1;
          }
        }
      }

      const dz = playerMps * dt;
      s.distanceMeters += dz;
      s.levelDistanceMeters += dz;
      const speedBonus = s.speedKmh >= 178 ? 1.6 : 1.0;
      s.score += dz * 1.45 * speedBonus * modeCfg.scoreMult;

      if (modeRef.current === 'campaign' && s.levelDistanceMeters >= lvlCfg.targetMeters) {
        finishLevel();
        return;
      }

      if (modeRef.current !== 'campaign') {
        const computedLevel = Math.min(HIGHWAY_LEVELS.length, 1 + Math.floor(s.distanceMeters / 800));
        if (computedLevel > s.activeLevel) {
          s.activeLevel = computedLevel;
          const nextZone = getLevelConfig(computedLevel);
          highwaySoundEngine.playLevelComplete();
          addCallout(`STAGE ${nextZone.level}: ${nextZone.name.toUpperCase()}`, 'sky', 'Traffic intensity increased');
        }
      }

      for (const tree of s.trees) {
        tree.z -= dz;
        if (tree.z < 2) {
          tree.z += 180;
          tree.offsetX = 1.85 + Math.random() * 3.1;
          tree.height = 4.2 + Math.random() * 3.6;
          tree.canopyW = 4.6 + Math.random() * 3.8;
        }
      }

      s.spawnTimer -= dt * lvlCfg.density * (playerMps / 46);
      if (s.spawnTimer <= 0) {
        spawnWave(lvlCfg);
        s.spawnTimer = 1.32 + Math.random() * 0.6;
      }

      let warningText: string | null = null;
      const nextEntities: HighwayEntity[] = [];

      for (const ent of s.entities) {
        ent.x += (ent.targetX - ent.x) * Math.min(1, dt * (ent.kind === 'bus' ? 1.4 : 3.2));
        ent.animPhase += dt * (ent.kind === 'goat' ? 9 : 6.5);

        const closingSpeed = playerMps + ent.oncomingSpeed;
        ent.z -= closingSpeed * dt;

        if (
          (ent.kind === 'bus' || ent.kind === 'sedan' || ent.kind === 'tanker' || ent.kind === 'motorcycle') &&
          ent.z > 8 &&
          ent.z < 116 &&
          Math.abs(ent.x - s.playerX) < 0.46
        ) {
          warningText =
            ent.kind === 'motorcycle'
              ? 'ONCOMING MOTORCYCLE — CHANGE LANE'
              : ent.kind === 'sedan'
                ? 'ONCOMING CAR — STEER CLEAR'
                : ent.kind === 'bus'
                  ? 'ONCOMING BUS — STEER OR HONK'
                  : 'ONCOMING TANKER AHEAD';
        } else if (
          (ent.kind === 'barrier' || ent.kind === 'log') &&
          ent.z > 8 &&
          ent.z < 92 &&
          Math.abs(ent.x - s.playerX) < 0.36
        ) {
          warningText = ent.kind === 'barrier' ? 'ROAD BARRIER AHEAD' : 'FALLEN LOG ON ROAD';
        } else if (
          ent.kind === 'pedestrian' &&
          ent.z > 6 &&
          ent.z < 85 &&
          !ent.alerted &&
          Math.abs(ent.x - s.playerX) < 0.34
        ) {
          warningText = 'PEDESTRIAN ON SHOULDER — HONK!';
        } else if (s.fuel < 22) {
          warningText = 'LOW FUEL — GRAB A JERRYCAN';
        } else if (s.engineTemp > 84) {
          warningText = 'ENGINE HOT — EASE THROTTLE';
        }

        const dx = Math.abs(s.playerX - ent.x);
        const hitHalfW = ent.halfWidth + 0.135;

        if (
          !ent.scored &&
          !ent.hit &&
          (ent.kind === 'bus' || ent.kind === 'tanker' || ent.kind === 'sedan' || ent.kind === 'motorcycle') &&
          ent.z < 0 &&
          ent.z > -14 &&
          dx >= hitHalfW &&
          dx < hitHalfW + 0.38
        ) {
          ent.scored = true;
          s.closePasses += 1;
          s.streak = Math.min(12, s.streak + 1);
          if (s.streak > s.maxStreak) s.maxStreak = s.streak;
          const bonus = Math.round(180 * (1 + s.streak * 0.25) * modeCfg.scoreMult);
          s.score += bonus;
          highwaySoundEngine.playClosePass(s.streak);
          addCallout('CLEAN DODGE!', 'emerald', `+${bonus} · Streak x${s.streak}`);
        }

        if (!ent.hit && ent.z <= 4.2 && ent.z >= -ent.length * 0.35 && dx < hitHalfW) {
          if (ent.kind === 'fuel') {
            ent.hit = true;
            s.fuel = Math.min(100, s.fuel + 34);
            s.fuelCollected += 1;
            s.score += 220;
            highwaySoundEngine.playFuelPickup();
            spawnBurst(width * 0.5, height * 0.62, '#22C55E', 14);
            addCallout('REFUELED!', 'emerald', '+34% Fuel · +220');
          } else if (ent.kind === 'pothole') {
            ent.hit = true;
            s.shakeTimer = 0.26;
            s.shakeIntensity = 9;
            s.engineTemp = Math.min(98, s.engineTemp + 8);
            s.speedKmh = Math.max(lvlCfg.minKmh, s.speedKmh - 14);
            highwaySoundEngine.playImpact(false);
            addCallout('POTHOLE!', 'amber', 'Suspension jolted');
          } else if (s.invulnTimer <= 0) {
            ent.hit = true;
            s.streak = 0;
            s.lives -= 1;
            s.invulnTimer = 1.45;
            s.shakeTimer = 0.42;
            s.shakeIntensity = 18;
            s.speedKmh = Math.max(lvlCfg.minKmh, s.speedKmh * 0.72);
            spawnBurst(width * 0.5, height * 0.56, '#EF4444', 26);

            if (s.lives <= 0) {
              const reasonMap: Record<string, string> = {
                bus: 'Head-on collision with an overtaking coach bus',
                tanker: 'Collided with an oncoming tanker rig',
                sedan: 'Slammed into a speeding oncoming car',
                motorcycle: 'Collided with an oncoming motorcycle',
                barrier: 'Crashed into a highway barricade',
                log: 'Struck fallen timber across the road',
                pedestrian: 'Failed to clear a pedestrian on the shoulder',
                goat: 'Struck livestock crossing the rural road',
              };
              endRun(reasonMap[ent.kind] ?? 'Out of lives after highway collision');
              return;
            }
            highwaySoundEngine.playImpact(true);
            addCallout(
              `-1 LIFE (${s.lives} LEFT)`,
              'red',
              ent.kind === 'barrier' || ent.kind === 'log'
                ? 'Steer around road obstacles'
                : 'Watch oncoming vehicles & honk'
            );
          }
        }

        if (ent.z > -16 && !(ent.kind === 'fuel' && ent.hit)) {
          nextEntities.push(ent);
        }
      }
      s.entities = nextEntities;
      s.warningText = warningText;

      if (s.invulnTimer > 0) s.invulnTimer -= dt;
      if (s.shakeTimer > 0) s.shakeTimer -= dt;

      s.callouts = s.callouts.filter((c) => {
        c.age += dt;
        c.yOffset -= 24 * dt;
        return c.age < c.duration;
      });

      s.dust = s.dust.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        return p.life < p.maxLife;
      });

      highwaySoundEngine.update(s.speedKmh, throttle, braking, onDirt);
    };

    const drawScene = (ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number) => {
      const s = simRef.current;
      const lvlCfg = getLevelConfig(s.activeLevel);
      const pal = lvlCfg.palette;
      const onDirt = Math.abs(s.playerX) > 0.84;

      const shakeX =
        s.shakeTimer > 0
          ? (Math.random() - 0.5) * s.shakeIntensity
          : onDirt
            ? (Math.random() - 0.5) * 4.5
            : Math.sin(timeSec * 36) * (s.speedKmh / 240);
      const shakeY =
        s.shakeTimer > 0
          ? (Math.random() - 0.5) * s.shakeIntensity
          : onDirt
            ? (Math.random() - 0.5) * 4.2
            : Math.cos(timeSec * 29) * (s.speedKmh / 260);

      ctx.save();
      ctx.translate(shakeX, shakeY);

      const horizonY = height * 0.36;

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, pal.skyTop);
      skyGrad.addColorStop(0.55, pal.skyMid);
      skyGrad.addColorStop(1, pal.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-30, -30, width + 60, horizonY + 40);

      // Night stars in Stage 9
      if (pal.night) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        for (let i = 0; i < 42; i++) {
          const sx = ((i * 97) % 100) / 100 * width;
          const sy = ((i * 53) % 80) / 100 * horizonY;
          ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1.2, i % 5 === 0 ? 2 : 1.2);
        }
      }

      // Dramatic sun glow on Amber Dust / Sunset / Dawn stages
      if (pal.sunGlow) {
        const sunGrad = ctx.createRadialGradient(
          width * 0.5,
          horizonY - 8,
          10,
          width * 0.5,
          horizonY - 8,
          Math.min(width, height) * 0.42
        );
        sunGrad.addColorStop(0, pal.sunGlow);
        sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, width, horizonY + 40);
      }

      // Layered realistic clouds
      for (let i = 0; i < 9; i++) {
        const cx = ((i * 220 + timeSec * (3.5 + (i % 3) * 2)) % (width + 360)) - 180;
        const cy = horizonY * (0.16 + (i % 4) * 0.17);
        const r = 32 + (i % 3) * 18;
        ctx.fillStyle = pal.night
          ? 'rgba(30, 41, 59, 0.42)'
          : pal.rain
            ? 'rgba(51, 65, 85, 0.65)'
            : pal.sunGlow
              ? 'rgba(254, 215, 170, 0.34)'
              : i % 2 === 0
                ? 'rgba(255,255,255,0.7)'
                : 'rgba(226,232,240,0.58)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.9, cy + 5, r * 0.78, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.85, cy + 7, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grass plain
      const grassGrad = ctx.createLinearGradient(0, horizonY, 0, height);
      grassGrad.addColorStop(0, pal.grassTop);
      grassGrad.addColorStop(0.32, pal.grassMid);
      grassGrad.addColorStop(1, pal.grassBottom);
      ctx.fillStyle = grassGrad;
      ctx.fillRect(-30, horizonY, width + 60, height - horizonY + 40);

      // Distant treeline ridge
      ctx.fillStyle = pal.treeline;
      for (let x = -40; x < width + 80; x += 48) {
        const rh = 12 + Math.sin(x * 0.04) * 7 + (x % 3) * 4;
        ctx.beginPath();
        ctx.arc(x, horizonY + 2, rh, Math.PI, 0);
        ctx.fill();
      }

      const camHeight = 1.85;
      const roadHalfMeters = 4.3;
      const focal = height * 0.9;

      const project = (worldXNorm: number, z: number, worldY = 0) => {
        const cz = Math.max(1.4, z);
        const scale = focal / cz;
        const sx = width * 0.5 + (worldXNorm * roadHalfMeters - s.playerX * roadHalfMeters * 0.65) * scale;
        const sy = horizonY + (camHeight - worldY) * scale;
        return { x: sx, y: sy, scale };
      };

      const maxZ = 205;
      const minZ = 1.6;
      const strips = 44;
      const scroll = s.distanceMeters;

      for (let i = strips - 1; i >= 0; i--) {
        const z1 = minZ * Math.pow(maxZ / minZ, i / strips);
        const z2 = minZ * Math.pow(maxZ / minZ, (i + 1) / strips);

        const dirtShade = Math.floor((z1 + scroll) / 6) % 2 === 0 ? pal.dirtEven : pal.dirtOdd;
        const roadShade = Math.floor((z1 + scroll) / 8) % 2 === 0 ? pal.roadEven : pal.roadOdd;

        const d1L = project(-1.42, z1, 0);
        const d1R = project(1.42, z1, 0);
        const d2L = project(-1.42, z2, 0);
        const d2R = project(1.42, z2, 0);

        ctx.fillStyle = dirtShade;
        ctx.beginPath();
        ctx.moveTo(d1L.x, d1L.y);
        ctx.lineTo(d1R.x, d1R.y);
        ctx.lineTo(d2R.x, d2R.y);
        ctx.lineTo(d2L.x, d2L.y);
        ctx.closePath();
        ctx.fill();

        const r1L = project(-0.82, z1, 0);
        const r1R = project(0.82, z1, 0);
        const r2L = project(-0.82, z2, 0);
        const r2R = project(0.82, z2, 0);

        ctx.fillStyle = roadShade;
        ctx.beginPath();
        ctx.moveTo(r1L.x, r1L.y);
        ctx.lineTo(r1R.x, r1R.y);
        ctx.lineTo(r2R.x, r2R.y);
        ctx.lineTo(r2L.x, r2L.y);
        ctx.closePath();
        ctx.fill();

        // Dark tire wear tracks
        [-0.36, 0.36].forEach((lane) => {
          const t1a = project(lane - 0.14, z1, 0);
          const t1b = project(lane + 0.14, z1, 0);
          const t2a = project(lane - 0.14, z2, 0);
          const t2b = project(lane + 0.14, z2, 0);
          ctx.fillStyle = pal.rain ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.18)';
          ctx.beginPath();
          ctx.moveTo(t1a.x, t1a.y);
          ctx.lineTo(t1b.x, t1b.y);
          ctx.lineTo(t2b.x, t2b.y);
          ctx.lineTo(t2a.x, t2a.y);
          ctx.closePath();
          ctx.fill();
        });

        if (Math.floor((z1 + scroll) / 7) % 2 === 0) {
          const c1 = project(0, z1, 0);
          const c2 = project(0, z2, 0);
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.45)';
          ctx.lineWidth = Math.max(1, c1.scale * 0.06);
          ctx.beginPath();
          ctx.moveTo(c1.x, c1.y);
          ctx.lineTo(c2.x, c2.y);
          ctx.stroke();
        }
      }

      // Soft horizon atmospheric haze blending road into distance
      const hazeGrad = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + height * 0.16);
      hazeGrad.addColorStop(0, pal.hazeColor);
      hazeGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, horizonY - 12, width, height * 0.16 + 12);

      // Trees
      const sortedTrees = [...s.trees].sort((a, b) => b.z - a.z);
      for (const tree of sortedTrees) {
        if (tree.z < 3 || tree.z > maxZ) continue;
        const base = project(tree.side * tree.offsetX, tree.z, 0);
        const h = tree.height * base.scale;
        const cw = tree.canopyW * base.scale;
        if (cw < 4) continue;

        ctx.fillStyle = pal.night ? '#111827' : '#3E3226';
        ctx.fillRect(base.x - Math.max(1, cw * 0.06), base.y - h * 0.72, Math.max(2, cw * 0.12), h * 0.72);
        ctx.fillStyle = pal.night ? '#0F1A14' : tree.shade;
        ctx.beginPath();
        ctx.ellipse(base.x, base.y - h * 0.76, cw * 0.52, h * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(base.x - cw * 0.24, base.y - h * 0.68, cw * 0.32, h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(base.x + cw * 0.24, base.y - h * 0.68, cw * 0.32, h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw entities back -> front
      const sortedEnts = [...s.entities].sort((a, b) => b.z - a.z);
      for (const ent of sortedEnts) {
        if (ent.z < 1.8 || ent.z > maxZ) continue;
        const base = project(ent.x, ent.z, 0);
        const w = ent.halfWidth * (roadHalfMeters * 2) * base.scale;

        // Atmospheric distance opacity fade
        const fogFade = ent.z > 140 ? Math.max(0.28, 1 - (ent.z - 140) / 85) : 1;
        ctx.save();
        ctx.globalAlpha = fogFade;

        // Soft radial contact shadow
        if (ent.kind !== 'pothole') {
          const shGrad = ctx.createRadialGradient(base.x, base.y + 2, w * 0.08, base.x, base.y + 2, w * 0.66);
          shGrad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
          shGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx.fillStyle = shGrad;
          ctx.beginPath();
          ctx.ellipse(base.x, base.y + 2, w * 0.66, Math.max(2, w * 0.14), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const drawHeadlightGlow = (lx: number, ly: number, rad: number) => {
          const gl = ctx.createRadialGradient(lx, ly, 1, lx, ly, rad);
          gl.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
          gl.addColorStop(0.4, pal.night || pal.rain ? 'rgba(253, 224, 71, 0.65)' : 'rgba(253, 224, 71, 0.35)');
          gl.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = gl;
          ctx.beginPath();
          ctx.arc(lx, ly, rad, 0, Math.PI * 2);
          ctx.fill();
        };

        if (ent.kind === 'bus') {
          const bh = 3.25 * base.scale;
          const left = base.x - w * 0.5;
          const top = base.y - bh;

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(left + w * 0.08, base.y - bh * 0.14, w * 0.16, bh * 0.16);
          ctx.fillRect(left + w * 0.76, base.y - bh * 0.14, w * 0.16, bh * 0.16);

          const bodyGrad = ctx.createLinearGradient(left, top, left + w, base.y);
          bodyGrad.addColorStop(0, '#FFFFFF');
          bodyGrad.addColorStop(0.55, '#E2E8F0');
          bodyGrad.addColorStop(1, '#94A3B8');
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(left, top, w, bh * 0.9, Math.max(2, w * 0.12));
          ctx.fill();

          const winGrad = ctx.createLinearGradient(left, top, left + w, top + bh * 0.5);
          winGrad.addColorStop(0, '#0B1120');
          winGrad.addColorStop(0.45, '#334155');
          winGrad.addColorStop(1, '#0F172A');
          ctx.fillStyle = winGrad;
          ctx.beginPath();
          ctx.roundRect(left + w * 0.08, top + bh * 0.11, w * 0.84, bh * 0.42, Math.max(2, w * 0.06));
          ctx.fill();

          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = Math.max(1.5, base.scale * 0.09);
          ctx.beginPath();
          ctx.moveTo(left + w * 0.04, top + bh * 0.16);
          ctx.lineTo(left - w * 0.12, top + bh * 0.24);
          ctx.lineTo(left - w * 0.12, top + bh * 0.42);
          ctx.moveTo(left + w * 0.96, top + bh * 0.16);
          ctx.lineTo(left + w * 1.12, top + bh * 0.24);
          ctx.lineTo(left + w * 1.12, top + bh * 0.42);
          ctx.stroke();

          ctx.fillStyle = '#1E293B';
          ctx.fillRect(left + w * 0.12, top + bh * 0.72, w * 0.76, bh * 0.11);

          drawHeadlightGlow(left + w * 0.17, top + bh * 0.65, w * (pal.night || pal.rain ? 0.36 : 0.2));
          drawHeadlightGlow(left + w * 0.83, top + bh * 0.65, w * (pal.night || pal.rain ? 0.36 : 0.2));
        } else if (ent.kind === 'tanker') {
          const th = 3.55 * base.scale;
          const left = base.x - w * 0.5;
          const top = base.y - th;

          ctx.fillStyle = '#CBD5E1';
          ctx.beginPath();
          ctx.ellipse(base.x - w * 0.18, top + th * 0.46, w * 0.45, th * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(left + w * 0.08, base.y - th * 0.15, w * 0.18, th * 0.17);
          ctx.fillRect(left + w * 0.74, base.y - th * 0.15, w * 0.18, th * 0.17);

          const cabGrad = ctx.createLinearGradient(left, top, left + w, base.y);
          cabGrad.addColorStop(0, '#F8FAFC');
          cabGrad.addColorStop(1, '#94A3B8');
          ctx.fillStyle = cabGrad;
          ctx.beginPath();
          ctx.roundRect(left, top + th * 0.18, w, th * 0.72, Math.max(2, w * 0.08));
          ctx.fill();

          const redGrad = ctx.createLinearGradient(left, top, left + w, top + th * 0.28);
          redGrad.addColorStop(0, '#DC2626');
          redGrad.addColorStop(1, '#7F1D1D');
          ctx.fillStyle = redGrad;
          ctx.beginPath();
          ctx.roundRect(left + w * 0.03, top, w * 0.94, th * 0.28, Math.max(2, w * 0.12));
          ctx.fill();

          ctx.fillStyle = '#1E293B';
          ctx.fillRect(left + w * 0.1, top + th * 0.26, w * 0.8, th * 0.22);

          ctx.fillStyle = '#334155';
          ctx.fillRect(left + w * 0.18, top + th * 0.56, w * 0.64, th * 0.24);
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = Math.max(1, base.scale * 0.04);
          ctx.beginPath();
          ctx.moveTo(left + w * 0.22, top + th * 0.66);
          ctx.lineTo(left + w * 0.78, top + th * 0.72);
          ctx.stroke();

          drawHeadlightGlow(left + w * 0.15, top + th * 0.76, w * (pal.night || pal.rain ? 0.36 : 0.2));
          drawHeadlightGlow(left + w * 0.85, top + th * 0.76, w * (pal.night || pal.rain ? 0.36 : 0.2));
        } else if (ent.kind === 'sedan') {
          const ch = 1.55 * base.scale;
          const left = base.x - w * 0.5;
          const top = base.y - ch;
          const bodyColor = SEDAN_COLORS[ent.variant % SEDAN_COLORS.length];

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(left + w * 0.06, base.y - ch * 0.22, w * 0.16, ch * 0.24);
          ctx.fillRect(left + w * 0.78, base.y - ch * 0.22, w * 0.16, ch * 0.24);

          const carGrad = ctx.createLinearGradient(left, top, left, base.y);
          carGrad.addColorStop(0, '#FFFFFF');
          carGrad.addColorStop(0.28, bodyColor);
          carGrad.addColorStop(1, '#0F172A');
          ctx.fillStyle = carGrad;
          ctx.beginPath();
          ctx.roundRect(left, top + ch * 0.34, w, ch * 0.52, Math.max(2, w * 0.08));
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(left + w * 0.14, top + ch * 0.04, w * 0.72, ch * 0.36, Math.max(2, w * 0.08));
          ctx.fill();

          ctx.fillStyle = '#1E293B';
          ctx.fillRect(left + w * 0.2, top + ch * 0.12, w * 0.6, ch * 0.22);
          ctx.fillRect(left + w * 0.28, top + ch * 0.56, w * 0.44, ch * 0.16);

          drawHeadlightGlow(left + w * 0.16, top + ch * 0.54, w * (pal.night || pal.rain ? 0.38 : 0.22));
          drawHeadlightGlow(left + w * 0.84, top + ch * 0.54, w * (pal.night || pal.rain ? 0.38 : 0.22));
        } else if (ent.kind === 'motorcycle') {
          const mh = 1.62 * base.scale;
          const mw = w;
          // Front tire
          ctx.fillStyle = '#090D16';
          ctx.beginPath();
          ctx.roundRect(base.x - mw * 0.16, base.y - mh * 0.45, mw * 0.32, mh * 0.45, Math.max(2, mw * 0.08));
          ctx.fill();
          // Forks
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = Math.max(1, base.scale * 0.045);
          ctx.beginPath();
          ctx.moveTo(base.x - mw * 0.2, base.y - mh * 0.22);
          ctx.lineTo(base.x - mw * 0.12, base.y - mh * 0.58);
          ctx.moveTo(base.x + mw * 0.2, base.y - mh * 0.22);
          ctx.lineTo(base.x + mw * 0.12, base.y - mh * 0.58);
          ctx.stroke();
          // Fairing & handlebars
          ctx.fillStyle = MOTO_COLORS[ent.variant % MOTO_COLORS.length];
          ctx.beginPath();
          ctx.ellipse(base.x, base.y - mh * 0.54, mw * 0.34, mh * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = Math.max(1.5, base.scale * 0.055);
          ctx.beginPath();
          ctx.moveTo(base.x - mw * 0.52, base.y - mh * 0.62);
          ctx.lineTo(base.x + mw * 0.52, base.y - mh * 0.62);
          ctx.stroke();
          // Rider & helmet
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.roundRect(base.x - mw * 0.3, base.y - mh * 0.85, mw * 0.6, mh * 0.32, Math.max(2, mw * 0.14));
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(base.x, base.y - mh * 0.92, Math.max(2, mw * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(base.x - mw * 0.16, base.y - mh * 0.95, mw * 0.32, mh * 0.08);
          drawHeadlightGlow(base.x, base.y - mh * 0.52, mw * (pal.night || pal.rain ? 0.68 : 0.45));
        } else if (ent.kind === 'barrier') {
          const bh = 1.2 * base.scale;
          const left = base.x - w * 0.5;
          ctx.fillStyle = '#334155';
          ctx.fillRect(left + w * 0.1, base.y - bh * 0.72, w * 0.08, bh * 0.72);
          ctx.fillRect(left + w * 0.82, base.y - bh * 0.72, w * 0.08, bh * 0.72);
          [0.86, 0.54].forEach((frac) => {
            const py = base.y - bh * frac;
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(left, py, w, bh * 0.22);
            ctx.fillStyle = '#DC2626';
            for (let stripe = 0; stripe < 4; stripe++) {
              ctx.fillRect(left + stripe * (w * 0.26), py, w * 0.12, bh * 0.22);
            }
          });
          const flash = Math.floor(timeSec * 6) % 2 === 0;
          ctx.fillStyle = flash ? '#FDE047' : '#F59E0B';
          ctx.beginPath();
          ctx.arc(left + w * 0.16, base.y - bh * 0.94, Math.max(2, w * 0.06), 0, Math.PI * 2);
          ctx.arc(left + w * 0.84, base.y - bh * 0.94, Math.max(2, w * 0.06), 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'log') {
          const lh = 0.55 * base.scale;
          const left = base.x - w * 0.5;
          const logGrad = ctx.createLinearGradient(left, base.y - lh, left, base.y);
          logGrad.addColorStop(0, '#B45309');
          logGrad.addColorStop(0.5, '#78350F');
          logGrad.addColorStop(1, '#451A03');
          ctx.fillStyle = logGrad;
          ctx.beginPath();
          ctx.roundRect(left, base.y - lh, w, lh, Math.max(2, lh * 0.45));
          ctx.fill();
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.ellipse(left + lh * 0.28, base.y - lh * 0.5, Math.max(2, lh * 0.26), lh * 0.42, 0, 0, Math.PI * 2);
          ctx.ellipse(left + w - lh * 0.28, base.y - lh * 0.5, Math.max(2, lh * 0.26), lh * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'pedestrian') {
          const ph = 1.78 * base.scale;
          const bob = Math.sin(ent.animPhase) * ph * 0.04;
          const shirtColors = ['#F8FAFC', '#FACC15', '#38BDF8'];
          const shirt = shirtColors[ent.variant % shirtColors.length];

          ctx.fillStyle = '#1E293B';
          ctx.fillRect(base.x - ph * 0.1, base.y - ph * 0.42, ph * 0.08, ph * 0.42);
          ctx.fillRect(base.x + ph * 0.02, base.y - ph * 0.42 + bob, ph * 0.08, ph * 0.42);
          ctx.fillStyle = shirt;
          ctx.fillRect(base.x - ph * 0.14, base.y - ph * 0.76 + bob, ph * 0.28, ph * 0.36);
          ctx.fillStyle = '#4A2C1D';
          ctx.beginPath();
          ctx.arc(base.x, base.y - ph * 0.88 + bob, Math.max(1.5, ph * 0.12), 0, Math.PI * 2);
          ctx.fill();

          if (!ent.alerted && ent.z < 90 && ent.z > 8) {
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
            ctx.lineWidth = Math.max(1.2, base.scale * 0.06);
            ctx.beginPath();
            ctx.arc(base.x, base.y - ph * 0.9, ph * 0.22, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (ent.kind === 'goat') {
          const gh = 0.95 * base.scale;
          const gw = 1.25 * base.scale;
          const hop = Math.abs(Math.sin(ent.animPhase)) * gh * 0.16;

          ctx.fillStyle = ent.variant === 0 ? '#F1F5F9' : '#B45309';
          ctx.beginPath();
          ctx.ellipse(base.x, base.y - gh * 0.52 - hop, gw * 0.42, gh * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(base.x - gw * 0.26, base.y - gh * 0.42 - hop, gw * 0.08, gh * 0.42);
          ctx.fillRect(base.x + gw * 0.18, base.y - gh * 0.42 - hop, gw * 0.08, gh * 0.42);
          ctx.beginPath();
          ctx.arc(base.x + (ent.x < 0 ? gw * 0.4 : -gw * 0.4), base.y - gh * 0.72 - hop, Math.max(2, gh * 0.18), 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'pothole') {
          const pw = 1.45 * base.scale;
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.ellipse(base.x, base.y, pw * 0.55, Math.max(2, pw * 0.16), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = Math.max(1, base.scale * 0.05);
          ctx.stroke();
        } else if (ent.kind === 'fuel') {
          const fh = 1.05 * base.scale;
          const floatY = Math.sin(timeSec * 5.2) * fh * 0.12;
          const cy = base.y - fh * 0.65 + floatY;

          ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
          ctx.beginPath();
          ctx.arc(base.x, cy, fh * 0.68, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(base.x - fh * 0.34, cy - fh * 0.38, fh * 0.68, fh * 0.76, Math.max(2, fh * 0.1));
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(base.x - fh * 0.18, cy - fh * 0.08, fh * 0.36, fh * 0.16);
        }

        ctx.restore();
      }

      // Dust particles
      for (const p of s.dust) {
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha * 0.68);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Monsoon rain streaks on windshield (Stage 8)
      if (pal.rain) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const r of s.rain) {
          const rx = r.x * width;
          const ry = r.y * height;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + r.len);
        }
        ctx.stroke();
      }

      // High-beam flash
      if (s.hornFlashTimer > 0) {
        const fa = (s.hornFlashTimer / 0.42) * 0.24;
        ctx.fillStyle = `rgba(254, 249, 195, ${fa})`;
        ctx.fillRect(0, 0, width, height * 0.62);
      }

      ctx.restore();

      drawCabDashboard(ctx, width, height, timeSec, Boolean(pal.rain));

      for (const c of s.callouts) {
        const progress = c.age / c.duration;
        const alpha = progress < 0.15 ? progress / 0.15 : Math.max(0, 1 - (progress - 0.15) / 0.85);
        const toneColor = {
          amber: '#FBBF24',
          sky: '#38BDF8',
          emerald: '#34D399',
          red: '#F87171',
        }[c.tone];

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = `800 ${Math.round(Math.max(18, width * 0.025))}px "Archivo", sans-serif`;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillText(c.text, width * 0.5 + 2, height * 0.26 + c.yOffset + 2);
        ctx.fillStyle = toneColor;
        ctx.fillText(c.text, width * 0.5, height * 0.26 + c.yOffset);

        if (c.subtext) {
          ctx.font = `600 ${Math.round(Math.max(12, width * 0.013))}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(c.subtext, width * 0.5, height * 0.26 + c.yOffset + 24);
        }
        ctx.restore();
      }

      if (s.invulnTimer > 0.7) {
        ctx.fillStyle = `rgba(239, 68, 68, ${(s.invulnTimer - 0.7) * 0.3})`;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const drawAnalogDial = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      minLabel: string,
      maxLabel: string,
      ticks: number,
      norm: number,
      unitText: string,
      highlightMax?: boolean
    ) => {
      // Metallic bezel
      const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      bezelGrad.addColorStop(0, '#64748B');
      bezelGrad.addColorStop(0.5, '#1E293B');
      bezelGrad.addColorStop(1, '#475569');
      ctx.fillStyle = bezelGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#070A12';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      const startAng = Math.PI * 0.78;
      const sweep = Math.PI * 1.44;

      for (let i = 0; i <= ticks; i++) {
        const f = i / ticks;
        const ang = startAng + f * sweep;
        const isMajor = i % 2 === 0;
        const rIn = r * (isMajor ? 0.76 : 0.84);
        const rOut = r * 0.92;
        ctx.strokeStyle = highlightMax && f > 0.8 ? '#EF4444' : '#E2E8F0';
        ctx.lineWidth = Math.max(1, r * (isMajor ? 0.036 : 0.02));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
        ctx.stroke();
      }

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `600 ${Math.round(r * 0.2)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(minLabel, cx - r * 0.44, cy + r * 0.46);
      ctx.fillText(maxLabel, cx + r * 0.44, cy + r * 0.46);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 ${Math.round(r * 0.16)}px "JetBrains Mono", monospace`;
      ctx.fillText(unitText, cx, cy - r * 0.26);

      const nAng = startAng + Math.max(0, Math.min(1.04, norm)) * sweep;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(2, r * 0.052);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(nAng) * r * 0.18, cy - Math.sin(nAng) * r * 0.18);
      ctx.lineTo(cx + Math.cos(nAng) * r * 0.78, cy + Math.sin(nAng) * r * 0.78);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glass sheen arc
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.94, Math.PI * 1.05, Math.PI * 1.9);
      ctx.fill();
    };

    const drawCabDashboard = (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      timeSec: number,
      raining: boolean
    ) => {
      const s = simRef.current;
      const u = Math.max(0.7, Math.min(1.32, Math.min(width / 980, height / 620)));

      // Windshield wiper (sweeps actively in Monsoon Squall!)
      ctx.save();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 7 * u;
      ctx.lineCap = 'round';
      const pivotX = width * 0.18;
      const pivotY = height * 0.65;
      const sweepAng = raining ? -Math.PI * 0.18 + Math.sin(timeSec * 5.2) * 0.72 : -Math.PI * 0.06;
      ctx.translate(pivotX, pivotY);
      ctx.rotate(sweepAng);
      ctx.beginPath();
      ctx.moveTo(-22 * u, 0);
      ctx.lineTo(155 * u, 0);
      ctx.stroke();
      ctx.restore();

      const dashTop = height * 0.61;
      const dashGrad = ctx.createLinearGradient(0, dashTop, 0, height);
      dashGrad.addColorStop(0, '#18202C');
      dashGrad.addColorStop(0.28, '#0B0F17');
      dashGrad.addColorStop(1, '#04060A');
      ctx.fillStyle = dashGrad;
      ctx.beginPath();
      ctx.moveTo(-10, height + 10);
      ctx.lineTo(-10, dashTop + 26 * u);
      ctx.quadraticCurveTo(width * 0.5, dashTop - 32 * u, width + 10, dashTop + 26 * u);
      ctx.lineTo(width + 10, height + 10);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#2A3444';
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.moveTo(0, dashTop + 26 * u);
      ctx.quadraticCurveTo(width * 0.5, dashTop - 30 * u, width, dashTop + 26 * u);
      ctx.stroke();

      const cx = width * 0.5;
      const clusterY = height * 0.805;
      const clusterW = 460 * u;
      const clusterH = 165 * u;

      ctx.fillStyle = '#06090F';
      ctx.strokeStyle = '#263141';
      ctx.lineWidth = 2.5 * u;
      ctx.beginPath();
      ctx.roundRect(cx - clusterW * 0.5, clusterY - clusterH * 0.5, clusterW, clusterH, 22 * u);
      ctx.fill();
      ctx.stroke();

      const rpmNorm = 0.25 + ((s.speedKmh - 95) / 128) * 0.56;
      drawAnalogDial(ctx, cx - 148 * u, clusterY + 8 * u, 62 * u, '0', '35', 10, rpmNorm, 'x100r/min', false);

      const spdNorm = s.speedKmh / 220;
      drawAnalogDial(ctx, cx + 148 * u, clusterY + 8 * u, 62 * u, '0', '220', 10, spdNorm, 'km/h', true);

      const stripW = 94 * u;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - stripW * 0.5, clusterY - 62 * u, stripW, 8 * u);
      ctx.fillStyle = s.hornCharge >= 1 ? '#F59E0B' : '#38BDF8';
      ctx.fillRect(cx - stripW * 0.5, clusterY - 62 * u, stripW * s.hornCharge, 8 * u);

      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - 52 * u, clusterY - 46 * u, 104 * u, 36 * u, 6 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.speedKmh >= 182 ? '#F87171' : '#38BDF8';
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(18 * u)}px "JetBrains Mono", monospace`;
      ctx.fillText(`${Math.round(s.speedKmh)}`, cx, clusterY - 21 * u);

      const drawMiniBar = (bx: number, labelL: string, labelR: string, val: number, warn: boolean) => {
        const bw = 42 * u;
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(bx - bw * 0.5, clusterY + 14 * u, bw, 6 * u);
        ctx.fillStyle = warn ? '#EF4444' : '#E2E8F0';
        ctx.fillRect(bx - bw * 0.5, clusterY + 14 * u, bw * Math.max(0, Math.min(1, val)), 6 * u);
        ctx.fillStyle = '#94A3B8';
        ctx.font = `600 ${Math.round(9 * u)}px "JetBrains Mono", monospace`;
        ctx.fillText(labelL, bx - bw * 0.5 - 8 * u, clusterY + 20 * u);
        ctx.fillText(labelR, bx + bw * 0.5 + 8 * u, clusterY + 20 * u);
      };

      drawMiniBar(cx - 32 * u, 'E', 'F', s.fuel / 100, s.fuel < 22);
      drawMiniBar(cx + 32 * u, 'C', 'H', s.engineTemp / 100, s.engineTemp > 82);

      const blink = Math.floor(timeSec * 4) % 2 === 0;
      const engWarn = s.engineTemp > 82 || s.lives < s.maxLives;
      const batWarn = s.fuel < 25 || s.lives <= 1;

      ctx.fillStyle = engWarn && blink ? '#F59E0B' : 'rgba(245, 158, 11, 0.72)';
      ctx.fillRect(cx - 32 * u, clusterY + 42 * u, 16 * u, 11 * u);
      ctx.fillStyle = batWarn && blink ? '#EF4444' : 'rgba(239, 68, 68, 0.75)';
      ctx.fillRect(cx + 16 * u, clusterY + 42 * u, 16 * u, 11 * u);

      ctx.save();
      ctx.translate(cx, height * 0.99);
      ctx.rotate(s.wheelAngle * 0.52);

      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 34 * u;
      ctx.beginPath();
      ctx.arc(0, 22 * u, 285 * u, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      ctx.strokeStyle = '#313C4E';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.arc(0, 22 * u, 272 * u, Math.PI * 1.16, Math.PI * 1.84);
      ctx.stroke();
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const tw = Math.max(1, Math.round(rect.width * dpr));
        const th = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          if (gameStateRef.current === 'PLAYING' && !simRef.current.ended) {
            stepSimulation(dt, rect.width, rect.height);
          }
          drawScene(ctx, rect.width, rect.height, now / 1000);
          ctx.restore();
        }
      }

      if (now - simRef.current.lastHudSync > 65) {
        simRef.current.lastHudSync = now;
        const s = simRef.current;
        const lvlCfg = getLevelConfig(s.activeLevel);
        onHudUpdateRef.current({
          score: Math.round(s.score),
          bestScore: Math.max(bestScoreRef.current, Math.round(s.score)),
          distanceMeters: Math.round(s.distanceMeters),
          levelDistanceMeters: Math.round(s.levelDistanceMeters),
          levelTargetMeters: lvlCfg.targetMeters,
          level: s.activeLevel,
          levelName: lvlCfg.name,
          speedKmh: Math.round(s.speedKmh),
          fuel: Math.round(s.fuel),
          engineTemp: Math.round(s.engineTemp),
          hornCharge: s.hornCharge,
          hornActive: s.hornFlashTimer > 0,
          onDirt: Math.abs(s.playerX) > 0.84,
          braking: keys.down || touchRef.current.brake,
          lives: s.lives,
          maxLives: s.maxLives,
          passes: s.closePasses,
          streak: s.streak,
          warningText: s.warningText,
        });
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};
