import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  DIFFICULTY_CONFIGS,
  Difficulty,
  FloatingCallout,
  GameState,
  HudSnapshot,
  INTRUSIVE_THOUGHTS,
  RunStats,
  STUNTS,
  StuntDefinition,
  TrafficEntity,
  TrafficKind,
} from '../types/game';

interface GameCanvasProps {
  gameState: GameState;
  difficulty: Difficulty;
  runId: number;
  bestScore: number;
  touchControls: {
    left: boolean;
    right: boolean;
    throttle: boolean;
    brake: boolean;
    stuntTrigger: number;
  };
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const CAR_COLORS = ['#DC2626', '#2563EB', '#F8FAFC', '#F59E0B', '#0D9488', '#64748B'];

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  difficulty,
  runId,
  bestScore,
  touchControls,
  onHudUpdate,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef(gameState);
  const difficultyRef = useRef(difficulty);
  const bestScoreRef = useRef(bestScore);
  const touchRef = useRef(touchControls);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onGameOverRef = useRef(onGameOver);

  gameStateRef.current = gameState;
  difficultyRef.current = difficulty;
  bestScoreRef.current = bestScore;
  touchRef.current = touchControls;
  onHudUpdateRef.current = onHudUpdate;
  onGameOverRef.current = onGameOver;

  // Mutable simulation state inside ref for 60fps loop without React re-renders
  const simRef = useRef({
    playerX: 0, // -0.95 to 0.95
    playerVx: 0,
    speedKmh: 63,
    height: 0, // meters above road
    vy: 0, // vertical velocity m/s
    leanAngle: 0, // visual roll radians
    pitchAngle: 0, // visual pitch
    distanceMeters: 0,
    score: 0,
    combo: 1,
    maxCombo: 1,
    rampsLaunched: 0,
    stuntsLanded: 0,
    bestAirTime: 0,
    topSpeedKmh: 63,
    integrity: 3,
    maxIntegrity: 3,
    invulnTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    airTime: 0,
    rampChain: 0,
    stuntsQueuedInAir: 0,
    activeStunt: null as StuntDefinition | null,
    stuntTimer: 0,
    stuntCycleIndex: 0,
    lastStuntTrigger: 0,
    thoughtIndex: 0,
    thoughtTimer: 0,
    temptationLevel: 0,
    spawnTimer: 0.4,
    nextId: 1,
    traffic: [] as TrafficEntity[],
    callouts: [] as FloatingCallout[],
    particles: [] as Particle[],
    lastHudSync: 0,
    ended: false,
  });

  // Reset simulation whenever a new run starts
  useEffect(() => {
    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    const s = simRef.current;
    s.playerX = -0.15;
    s.playerVx = 0;
    s.speedKmh = cfg.baseSpeedKmh;
    s.height = 0;
    s.vy = 0;
    s.leanAngle = 0;
    s.pitchAngle = 0;
    s.distanceMeters = 0;
    s.score = 0;
    s.combo = 1;
    s.maxCombo = 1;
    s.rampsLaunched = 0;
    s.stuntsLanded = 0;
    s.bestAirTime = 0;
    s.topSpeedKmh = cfg.baseSpeedKmh;
    s.integrity = cfg.maxIntegrity;
    s.maxIntegrity = cfg.maxIntegrity;
    s.invulnTimer = 0;
    s.shakeTimer = 0;
    s.shakeIntensity = 0;
    s.airTime = 0;
    s.rampChain = 0;
    s.stuntsQueuedInAir = 0;
    s.activeStunt = null;
    s.stuntTimer = 0;
    s.stuntCycleIndex = 0;
    s.lastStuntTrigger = touchRef.current.stuntTrigger;
    s.thoughtIndex = 0;
    s.thoughtTimer = 0;
    s.temptationLevel = 0.35;
    s.spawnTimer = 0.35;
    s.nextId = 1;
    s.traffic = [
      // Immediately place an iconic lumber truck ahead just like the photo!
      {
        id: s.nextId++,
        kind: 'lumber_truck',
        x: 0.08,
        targetX: 0.08,
        z: 36,
        speed: 14,
        halfWidth: 0.25,
        length: 6.2,
        color: '#E2E8F0',
        used: false,
        nearMissScored: false,
        wobblePhase: 0,
      },
      {
        id: s.nextId++,
        kind: 'sedan',
        x: -0.58,
        targetX: -0.58,
        z: 74,
        speed: 15,
        halfWidth: 0.2,
        length: 4.4,
        color: '#2563EB',
        used: false,
        nearMissScored: false,
        wobblePhase: 1.4,
      },
      {
        id: s.nextId++,
        kind: 'lumber_truck',
        x: 0.56,
        targetX: 0.56,
        z: 108,
        speed: 15.5,
        halfWidth: 0.25,
        length: 6.2,
        color: '#CBD5E1',
        used: false,
        nearMissScored: false,
        wobblePhase: 2.1,
      },
    ];
    s.callouts = [
      {
        id: s.nextId++,
        text: 'AIM FOR THE WOODEN PLANKS',
        subtext: 'Throttle up with W / Up Arrow',
        tone: 'amber',
        age: 0,
        duration: 2.8,
        xOffset: 0,
        yOffset: -20,
      },
    ];
    s.particles = [];
    s.ended = false;
  }, [runId]);

  useEffect(() => {
    const keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      stuntPressed: false,
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current !== 'PLAYING') return;
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') {
        keys.left = true;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        keys.right = true;
      } else if (code === 'ArrowUp' || code === 'KeyW') {
        keys.up = true;
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        keys.down = true;
      } else if (code === 'Space' || code === 'KeyJ' || code === 'KeyK' || code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) {
          keys.stuntPressed = true;
        }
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

    const addCallout = (text: string, tone: FloatingCallout['tone'], subtext?: string) => {
      const s = simRef.current;
      s.callouts.push({
        id: s.nextId++,
        text,
        subtext,
        tone,
        age: 0,
        duration: 1.65,
        xOffset: (Math.random() - 0.5) * 40,
        yOffset: 0,
      });
      if (s.callouts.length > 5) {
        s.callouts.shift();
      }
    };

    const spawnBurst = (cx: number, cy: number, color: string, count: number) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 210;
        s.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.35,
          size: 2.5 + Math.random() * 4.5,
          color,
        });
      }
    };

    const spawnTrafficRow = () => {
      const s = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
      const progression = Math.min(1, s.distanceMeters / 2500);
      const lanes = [-0.62, 0, 0.62];
      // Shuffle lanes
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }

      const count = Math.random() < 0.32 + progression * 0.25 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const laneX = lanes[i] + (Math.random() - 0.5) * 0.14;
        const roll = Math.random();
        let kind: TrafficKind = 'sedan';

        if (roll < cfg.lumberRatio) {
          kind = 'lumber_truck';
        } else if (roll < cfg.lumberRatio + 0.14) {
          kind = 'oncoming_car';
        } else if (roll < cfg.lumberRatio + 0.27) {
          kind = 'oncoming_moto';
        } else if (roll < cfg.lumberRatio + 0.4) {
          kind = 'sedan';
        } else if (roll < cfg.lumberRatio + 0.48) {
          kind = 'van';
        } else if (roll < cfg.lumberRatio + 0.56) {
          kind = 'barrier';
        } else if (roll < cfg.lumberRatio + 0.63) {
          kind = 'log';
        } else if (roll < cfg.lumberRatio + 0.7) {
          kind = 'cone';
        } else if (s.integrity < s.maxIntegrity && roll > 0.9) {
          kind = 'wrench';
        } else {
          kind = 'oncoming_car';
        }

        // Prevent impossible 2-wide solid wall without a lumber truck or open lane
        if (i === 1 && count === 2 && kind !== 'lumber_truck' && kind !== 'wrench' && kind !== 'oncoming_moto' && Math.random() < 0.55) {
          kind = 'lumber_truck';
        }

        // Negative speed = coming straight toward the player motorcycle!
        const speedMps =
          kind === 'cone' || kind === 'wrench' || kind === 'barrier' || kind === 'log'
            ? 0
            : kind === 'oncoming_car'
              ? -(14 + Math.random() * 8 + progression * 7)
              : kind === 'oncoming_moto'
                ? -(18 + Math.random() * 9 + progression * 8)
                : kind === 'lumber_truck'
                  ? 13 + Math.random() * 5 + progression * 5
                  : 14 + Math.random() * 7 + progression * 6;

        const halfWidth =
          kind === 'lumber_truck'
            ? 0.25
            : kind === 'van'
              ? 0.24
              : kind === 'sedan' || kind === 'oncoming_car'
                ? 0.2
                : kind === 'barrier'
                  ? 0.22
                  : kind === 'log'
                    ? 0.24
                    : kind === 'oncoming_moto'
                      ? 0.1
                      : kind === 'cone'
                        ? 0.1
                        : 0.13;

        const length =
          kind === 'lumber_truck'
            ? 6.2
            : kind === 'van'
              ? 5.2
              : kind === 'sedan' || kind === 'oncoming_car'
                ? 4.2
                : kind === 'oncoming_moto'
                  ? 2.2
                  : 1.5;

        s.traffic.push({
          id: s.nextId++,
          kind,
          x: laneX,
          targetX: laneX,
          z: 148 + i * (14 + Math.random() * 14),
          speed: speedMps,
          halfWidth,
          length,
          color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
          used: false,
          nearMissScored: false,
          wobblePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const triggerWipeout = (reason: string) => {
      const s = simRef.current;
      if (s.ended) return;
      s.ended = true;
      soundEngine.playCrash();
      soundEngine.stopEngine();

      const finalScore = Math.round(s.score);
      const prevBest = bestScoreRef.current;
      onGameOverRef.current({
        score: finalScore,
        bestScore: Math.max(prevBest, finalScore),
        distanceMeters: Math.round(s.distanceMeters),
        rampsLaunched: s.rampsLaunched,
        stuntsLanded: s.stuntsLanded,
        bestAirTime: Number(s.bestAirTime.toFixed(2)),
        topSpeedKmh: Math.round(s.topSpeedKmh),
        maxCombo: s.maxCombo,
        integrity: 0,
        maxIntegrity: s.maxIntegrity,
        wipeoutReason: reason,
        isNewBest: finalScore > prevBest,
      });
    };

    const stepSimulation = (dt: number, width: number, height: number) => {
      const s = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];

      // Handle touch stunt trigger edge
      if (touchRef.current.stuntTrigger !== s.lastStuntTrigger) {
        s.lastStuntTrigger = touchRef.current.stuntTrigger;
        keys.stuntPressed = true;
      }

      const steerInput =
        (keys.right || touchRef.current.right ? 1 : 0) - (keys.left || touchRef.current.left ? 1 : 0);
      const throttleOn = keys.up || touchRef.current.throttle;
      const brakeOn = keys.down || touchRef.current.brake;

      // Speed physics
      const progressionBoost = Math.min(28, s.distanceMeters * 0.008);
      const cruiseTarget = cfg.baseSpeedKmh + progressionBoost;
      const isAirborne = s.height > 0.02 || s.vy > 0;

      if (!isAirborne) {
        if (throttleOn) {
          s.speedKmh += 64 * dt;
        } else if (brakeOn) {
          s.speedKmh -= 92 * dt;
        } else {
          // Gently settle toward cruise target
          s.speedKmh += (cruiseTarget - s.speedKmh) * 1.4 * dt;
        }
      } else {
        // Maintain momentum in the air with subtle drag
        s.speedKmh -= 4.5 * dt;
      }

      s.speedKmh = Math.max(38, Math.min(cfg.maxSpeedKmh, s.speedKmh));
      if (s.speedKmh > s.topSpeedKmh) s.topSpeedKmh = s.speedKmh;

      const playerMps = s.speedKmh / 3.6;

      // Steering physics (slightly damped while airborne)
      const steerAccel = isAirborne ? 2.4 : 6.8;
      const targetVx = steerInput * (isAirborne ? 0.85 : 1.48);
      s.playerVx += (targetVx - s.playerVx) * Math.min(1, steerAccel * dt * 2.2);
      s.playerX += s.playerVx * dt;

      // Visual lean angle
      const targetLean = -s.playerVx * 0.2;
      s.leanAngle += (targetLean - s.leanAngle) * Math.min(1, 10 * dt);

      // Bridge green railing scrape / wall check
      if (s.playerX < -0.94 || s.playerX > 0.94) {
        s.playerX = Math.max(-0.92, Math.min(0.92, s.playerX));
        s.playerVx *= -0.35;
        if (!isAirborne && s.invulnTimer <= 0) {
          s.integrity -= 1;
          s.invulnTimer = 1.1;
          s.combo = 1;
          s.shakeTimer = 0.3;
          s.shakeIntensity = 9;
          s.speedKmh = Math.max(46, s.speedKmh * 0.72);
          spawnBurst(width * 0.5, height * 0.72, '#22C55E', 14);
          if (s.integrity <= 0) {
            triggerWipeout('Scraped too hard against the green bridge railing');
            return;
          }
          soundEngine.playCrash();
          addCallout('RAIL SCRAPE!', 'red', 'Keep it off the green steel');
        }
      }

      // Distance & passive speed score
      const dz = playerMps * dt;
      s.distanceMeters += dz;
      s.score += dz * 1.6 * cfg.scoreMultiplier * (isAirborne ? 1.5 : 1);

      // Airborne vertical physics & Stunts
      if (isAirborne) {
        s.airTime += dt;
        if (s.airTime > s.bestAirTime) s.bestAirTime = s.airTime;
        s.height += s.vy * dt;
        s.vy -= 14.2 * dt; // Arcade gravity

        // Trigger stunt in mid-air
        if (keys.stuntPressed && !s.activeStunt && s.height > 0.55) {
          const stunt = STUNTS[s.stuntCycleIndex % STUNTS.length];
          s.stuntCycleIndex += 1;
          s.activeStunt = stunt;
          s.stuntTimer = 0;
          s.stuntsQueuedInAir += 1;
          soundEngine.playStuntPop(s.combo);
        }

        if (s.activeStunt) {
          s.stuntTimer += dt;
          if (s.stuntTimer >= s.activeStunt.duration) {
            const pts = Math.round(s.activeStunt.points * s.combo * cfg.scoreMultiplier);
            s.score += pts;
            s.stuntsLanded += 1;
            s.combo = Math.min(12, s.combo + 1);
            if (s.combo > s.maxCombo) s.maxCombo = s.combo;
            addCallout(`${s.activeStunt.label.toUpperCase()}!`, 'sky', `+${pts} pts · x${s.combo}`);
            s.activeStunt = null;
            s.stuntTimer = 0;
          }
        }

        // Touchdown check
        if (s.height <= 0) {
          s.height = 0;
          s.vy = 0;
          const unfinishedProgress = s.activeStunt ? s.stuntTimer / s.activeStunt.duration : 0;
          const badLanding = s.activeStunt !== null && unfinishedProgress > 0.3;

          if (badLanding) {
            s.activeStunt = null;
            s.stuntTimer = 0;
            s.integrity -= 1;
            s.invulnTimer = 1.2;
            s.combo = 1;
            s.rampChain = 0;
            s.shakeTimer = 0.38;
            s.shakeIntensity = 12;
            spawnBurst(width * 0.5, height * 0.78, '#F97316', 18);
            if (s.integrity <= 0) {
              triggerWipeout('Botched the mid-air stunt right before touchdown');
              return;
            }
            soundEngine.playLanding(false);
            addCallout('SLOPPY LANDING!', 'red', 'Finish your trick before touching asphalt');
          } else {
            s.activeStunt = null;
            s.stuntTimer = 0;
            const airBonus = Math.round(s.airTime * 220 * s.combo * cfg.scoreMultiplier);
            s.score += airBonus;
            soundEngine.playLanding(true);
            s.shakeTimer = 0.14;
            s.shakeIntensity = 4;
            if (s.stuntsQueuedInAir > 0 || s.airTime > 0.9) {
              addCallout('CLEAN LANDING!', 'emerald', `+${airBonus} air bonus`);
            }
          }

          s.airTime = 0;
          s.stuntsQueuedInAir = 0;
          s.rampChain = 0;
        }
      } else {
        s.airTime = 0;
        s.stuntsQueuedInAir = 0;
      }

      keys.stuntPressed = false;

      // Visual camera pitch
      const targetPitch = isAirborne ? Math.min(0.42, s.vy * 0.028 + s.height * 0.03) : throttleOn ? 0.03 : 0;
      s.pitchAngle += (targetPitch - s.pitchAngle) * Math.min(1, 7.5 * dt);

      // Timers
      if (s.invulnTimer > 0) s.invulnTimer -= dt;
      if (s.shakeTimer > 0) s.shakeTimer -= dt;

      // Intrusive thought cycling
      s.thoughtTimer += dt;
      if (s.thoughtTimer > 5.5) {
        s.thoughtTimer = 0;
        s.thoughtIndex = (s.thoughtIndex + 1) % INTRUSIVE_THOUGHTS.length;
      }

      // Spawn traffic
      s.spawnTimer -= dt * (playerMps / 19) * cfg.trafficDensity;
      if (s.spawnTimer <= 0) {
        spawnTrafficRow();
        s.spawnTimer = 0.88 + Math.random() * 0.55;
      }

      // Closest lumber truck temptation calculation & entity updates
      let closestRampDist = 999;
      const remainingTraffic: TrafficEntity[] = [];

      for (const ent of s.traffic) {
        // Gentle lane weaving in rush/chaos for some sedans
        if (difficultyRef.current !== 'chill' && ent.kind === 'sedan' && ent.z > 28 && ent.z < 90) {
          ent.x += (ent.targetX - ent.x) * dt * 1.5;
        }

        const relSpeed = playerMps - ent.speed;
        ent.z -= relSpeed * dt;
        ent.wobblePhase += dt * 4.5;

        if (ent.kind === 'lumber_truck' && !ent.used && ent.z > 0) {
          closestRampDist = Math.min(closestRampDist, ent.z);
        }

        // Collision / Ramp / Pickup check near player
        const dx = Math.abs(s.playerX - ent.x);
        const hitWidth = ent.halfWidth + 0.095;

        // Near miss check
        if (
          !ent.nearMissScored &&
          ent.kind !== 'lumber_truck' &&
          ent.kind !== 'wrench' &&
          ent.z < 1.5 &&
          ent.z > -1.5 &&
          s.height < 0.8 &&
          dx >= hitWidth &&
          dx < hitWidth + 0.16 &&
          s.speedKmh > 92
        ) {
          ent.nearMissScored = true;
          const bonus = Math.round(75 * s.combo * cfg.scoreMultiplier);
          s.score += bonus;
          soundEngine.playNearMiss();
          addCallout('CLOSE CALL', 'amber', `+${bonus}`);
        }

        // Active overlap with entity
        if (ent.z <= 2.4 && ent.z >= -ent.length * 0.55 && dx < hitWidth) {
          if (ent.kind === 'wrench') {
            ent.used = true;
            s.integrity = Math.min(s.maxIntegrity, s.integrity + 1);
            s.score += 200;
            soundEngine.playPickup();
            spawnBurst(width * 0.5, height * 0.68, '#10B981', 14);
            addCallout('BIKE REPAIRED', 'emerald', '+1 Integrity · +200');
          } else if (ent.kind === 'lumber_truck' && !ent.used) {
            // Can hit the ramp from ground OR chain onto another truck if low enough (< 3.8m)
            if (s.height <= 3.8) {
              ent.used = true;
              const perfectCenter = dx < ent.halfWidth * 0.56;
              const speedFactor = Math.max(0.85, s.speedKmh / 75);
              const launchVy = (perfectCenter ? 10.6 : 8.4) * Math.min(1.45, speedFactor);

              s.vy = launchVy;
              s.height = Math.max(s.height, 0.28);
              s.speedKmh = Math.min(cfg.maxSpeedKmh, s.speedKmh + (perfectCenter ? 22 : 12));
              s.rampsLaunched += 1;
              s.rampChain += 1;
              s.combo = Math.min(12, s.combo + (perfectCenter ? 1 : 0));
              if (s.combo > s.maxCombo) s.maxCombo = s.combo;

              const launchPts = Math.round((perfectCenter ? 350 : 200) * s.rampChain * cfg.scoreMultiplier);
              s.score += launchPts;

              soundEngine.playPlankLaunch(perfectCenter);
              s.shakeTimer = 0.18;
              s.shakeIntensity = 6;
              spawnBurst(width * 0.5, height * 0.65, '#F59E0B', 16);

              if (s.rampChain > 1) {
                addCallout(`DOUBLE RAMP CHAIN x${s.rampChain}!`, 'amber', `+${launchPts} · Pull a trick!`);
              } else {
                addCallout(
                  perfectCenter ? 'PERFECT PLANK LAUNCH!' : 'WOBBLE LAUNCH!',
                  perfectCenter ? 'amber' : 'sky',
                  `+${launchPts} · Press SPACE for stunts`
                );
              }
            }
          } else if (ent.kind !== 'lumber_truck') {
            // Solid traffic or road obstacle collision when flying below obstacle height
            const obstacleHeight =
              ent.kind === 'cone' || ent.kind === 'log'
                ? 0.72
                : ent.kind === 'barrier'
                  ? 1.1
                  : ent.kind === 'oncoming_moto'
                    ? 1.65
                    : ent.kind === 'van'
                      ? 2.35
                      : 1.75;
            if (s.height < obstacleHeight && s.invulnTimer <= 0) {
              ent.used = true;
              s.integrity -= 1;
              s.invulnTimer = 1.3;
              s.combo = 1;
              s.rampChain = 0;
              s.speedKmh = Math.max(44, s.speedKmh * 0.6);
              s.shakeTimer = 0.36;
              s.shakeIntensity = 14;
              spawnBurst(width * 0.5, height * 0.65, '#EF4444', 22);

              if (s.integrity <= 0) {
                const reasonMap: Record<TrafficKind, string> = {
                  sedan: 'Slammed into a sedan instead of a lumber truck',
                  van: 'Rear-ended a delivery van on the bridge',
                  oncoming_car: 'Head-on collision with an oncoming car',
                  oncoming_moto: 'Collided with an oncoming motorcycle',
                  barrier: 'Crashed into a bridge construction barrier',
                  log: 'Clipped fallen timber logs across the lane',
                  cone: 'Clipped a hazard cone at high speed',
                  lumber_truck: 'Missed the planks',
                  wrench: 'Wrench collision',
                };
                triggerWipeout(reasonMap[ent.kind]);
                return;
              }
              soundEngine.playCrash();
              const calloutText =
                ent.kind === 'oncoming_moto'
                  ? 'HIT ONCOMING BIKE!'
                  : ent.kind === 'oncoming_car'
                    ? 'HEAD-ON CAR HIT!'
                    : ent.kind === 'barrier'
                      ? 'HIT BARRIER!'
                      : ent.kind === 'log'
                        ? 'HIT FALLEN LOG!'
                        : ent.kind === 'cone'
                          ? 'HIT CONE!'
                          : 'TRAFFIC IMPACT!';
              addCallout(calloutText, 'red', 'Avoid oncoming vehicles & obstacles');
            }
          }
        }

        if (ent.z > -10 && !ent.used) {
          remainingTraffic.push(ent);
        } else if (ent.used && ent.kind === 'lumber_truck' && ent.z > -8) {
          // Keep launched lumber truck visible briefly passing underneath
          remainingTraffic.push(ent);
        }
      }
      s.traffic = remainingTraffic;

      // Update temptation meter
      const targetTemptation = closestRampDist < 60 ? Math.max(0.25, 1 - closestRampDist / 60) : 0.15;
      s.temptationLevel += (targetTemptation - s.temptationLevel) * Math.min(1, 4 * dt);

      // Update floating callouts
      s.callouts = s.callouts.filter((c) => {
        c.age += dt;
        c.yOffset -= 26 * dt;
        return c.age < c.duration;
      });

      // Update particles
      s.particles = s.particles.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        return p.life < p.maxLife;
      });

      // Update audio engine
      soundEngine.updateEngine(s.speedKmh, throttleOn, isAirborne);
    };

    const drawScene = (ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number) => {
      const s = simRef.current;

      // Camera shake & stunt roll offsets
      let shakeX = 0;
      let shakeY = 0;
      if (s.shakeTimer > 0) {
        shakeX = (Math.random() - 0.5) * s.shakeIntensity;
        shakeY = (Math.random() - 0.5) * s.shakeIntensity;
      }

      let stuntRoll = 0;
      if (s.activeStunt?.type === 'TWIST_360') {
        const p = Math.min(1, s.stuntTimer / s.activeStunt.duration);
        stuntRoll = p * Math.PI * 2;
      }

      ctx.save();
      ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
      ctx.rotate(s.leanAngle * 0.45 + stuntRoll * 0.15);
      ctx.translate(-width / 2, -height / 2);

      // Horizon position reacts to jump height and pitch
      const horizonY = height * (0.42 + s.height * 0.036 + s.pitchAngle * 0.25);

      // 1. Sky Gradient (sunny blue matching photo)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(height * 0.7, horizonY));
      skyGrad.addColorStop(0, '#0284C7');
      skyGrad.addColorStop(0.55, '#38BDF8');
      skyGrad.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-width * 0.2, -height * 0.2, width * 1.4, height * 1.4);

      // Clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 290 + timeSec * (6 + i)) % (width + 300)) - 150;
        const cy = horizonY * (0.25 + (i % 3) * 0.18);
        const r = 28 + (i % 3) * 14;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.85, cy + 4, r * 0.78, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.8, cy + 6, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Distant Mountains & Hillside Town (right side like the photo)
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-width * 0.2, horizonY);
      ctx.lineTo(width * 0.18, horizonY - height * 0.06);
      ctx.lineTo(width * 0.48, horizonY - height * 0.02);
      ctx.lineTo(width * 0.72, horizonY - height * 0.11);
      ctx.lineTo(width * 0.96, horizonY - height * 0.14);
      ctx.lineTo(width * 1.2, horizonY - height * 0.08);
      ctx.lineTo(width * 1.2, horizonY + 10);
      ctx.closePath();
      ctx.fill();

      // Green mountain slopes
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(width * 0.42, horizonY);
      ctx.quadraticCurveTo(width * 0.74, horizonY - height * 0.1, width * 1.2, horizonY - height * 0.04);
      ctx.lineTo(width * 1.2, horizonY + 8);
      ctx.closePath();
      ctx.fill();

      // Distant hillside houses on right
      for (let i = 0; i < 11; i++) {
        const bx = width * 0.64 + i * (width * 0.032);
        const by = horizonY - 12 - (i % 3) * 5;
        ctx.fillStyle = i % 2 === 0 ? '#E2E8F0' : '#F1F5F9';
        ctx.fillRect(bx, by, 12, 10);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(bx - 1, by - 3, 14, 3);
      }

      // Valley/River floor below horizon when jumping high
      if (horizonY < height) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-width * 0.2, horizonY, width * 1.4, height * 1.2);
      }

      // 3. Perspective Projection Helper for the Bridge Road
      // Camera sits at world y = 1.35 + s.height, looking down the road
      const camHeight = 1.45 + s.height * 1.25;
      const roadWidthWorld = 9.2; // meters total asphalt width
      const focal = height * 0.85;

      const project = (worldXNorm: number, z: number, worldY = 0) => {
        const clampedZ = Math.max(1.2, z);
        const scale = focal / clampedZ;
        const screenX = width * 0.5 + (worldXNorm * (roadWidthWorld * 0.5) - s.playerX * (roadWidthWorld * 0.5) * 0.58) * scale;
        const screenY = horizonY + (camHeight - worldY) * scale;
        return { x: screenX, y: screenY, scale };
      };

      // Draw Road & Green Bridge Railings from far to near using horizontal strips
      const maxZ = 155;
      const minZ = 1.5;
      const stripCount = 42;
      const stripeScroll = s.distanceMeters;

      for (let i = stripCount - 1; i >= 0; i--) {
        const t1 = i / stripCount;
        const t2 = (i + 1) / stripCount;
        // Exponential z distribution for smooth horizon detail
        const z1 = minZ * Math.pow(maxZ / minZ, t1);
        const z2 = minZ * Math.pow(maxZ / minZ, t2);

        const p1L = project(-1.05, z1, 0);
        const p1R = project(1.05, z1, 0);
        const p2L = project(-1.05, z2, 0);
        const p2R = project(1.05, z2, 0);

        const p1InnerL = project(-0.96, z1, 0);
        const p1InnerR = project(0.96, z1, 0);
        const p2InnerL = project(-0.96, z2, 0);
        const p2InnerR = project(0.96, z2, 0);

        // Asphalt strip
        const asphaltShade = Math.floor((z1 + stripeScroll) / 8) % 2 === 0 ? '#64748B' : '#5B6A7E';
        ctx.fillStyle = asphaltShade;
        ctx.beginPath();
        ctx.moveTo(p1InnerL.x, p1InnerL.y);
        ctx.lineTo(p1InnerR.x, p1InnerR.y);
        ctx.lineTo(p2InnerR.x, p2InnerR.y);
        ctx.lineTo(p2InnerL.x, p2InnerL.y);
        ctx.closePath();
        ctx.fill();

        // Black & White striped bridge curbs (matching the photo!)
        const curbWhite = Math.floor((z1 + stripeScroll) / 3.2) % 2 === 0;
        ctx.fillStyle = curbWhite ? '#F8FAFC' : '#0F172A';
        // Left curb
        ctx.beginPath();
        ctx.moveTo(p1L.x, p1L.y);
        ctx.lineTo(p1InnerL.x, p1InnerL.y);
        ctx.lineTo(p2InnerL.x, p2InnerL.y);
        ctx.lineTo(p2L.x, p2L.y);
        ctx.closePath();
        ctx.fill();
        // Right curb
        ctx.beginPath();
        ctx.moveTo(p1InnerR.x, p1InnerR.y);
        ctx.lineTo(p1R.x, p1R.y);
        ctx.lineTo(p2R.x, p2R.y);
        ctx.lineTo(p2InnerR.x, p2InnerR.y);
        ctx.closePath();
        ctx.fill();

        // Yellow right shoulder line (like the photo)
        const y1R = project(0.88, z1, 0);
        const y2R = project(0.88, z2, 0);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = Math.max(1, p1InnerR.scale * 0.08);
        ctx.beginPath();
        ctx.moveTo(y1R.x, y1R.y);
        ctx.lineTo(y2R.x, y2R.y);
        ctx.stroke();

        // Dashed white lane dividers (3-lane bridge)
        if (Math.floor((z1 + stripeScroll) / 6.5) % 2 === 0) {
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.lineWidth = Math.max(1, p1InnerR.scale * 0.075);
          [-0.33, 0.33].forEach((laneDivider) => {
            const d1 = project(laneDivider, z1, 0);
            const d2 = project(laneDivider, z2, 0);
            ctx.beginPath();
            ctx.moveTo(d1.x, d1.y);
            ctx.lineTo(d2.x, d2.y);
            ctx.stroke();
          });
        }

        // Occasional iconic red road stripe on left lane (seen in the photo!)
        if (Math.floor((z1 + stripeScroll) / 28) % 3 === 0 && Math.floor(z1 + stripeScroll) % 28 < 4) {
          const r1a = project(-0.62, z1, 0);
          const r2a = project(-0.62, z2, 0);
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = Math.max(2, p1InnerL.scale * 0.14);
          ctx.beginPath();
          ctx.moveTo(r1a.x, r1a.y);
          ctx.lineTo(r2a.x, r2a.y);
          ctx.stroke();
        }
      }

      // 4. Iconic Green Bridge Steel Railings & Streetlight Posts
      const railPostSpacing = 12;
      const firstPostZ = railPostSpacing - (stripeScroll % railPostSpacing);

      // Continuous green top & mid rail beams
      [-1.12, 1.12].forEach((railX) => {
        const nearB = project(railX, minZ, 1.05);
        const farB = project(railX, maxZ, 1.05);
        const nearM = project(railX, minZ, 0.55);
        const farM = project(railX, maxZ, 0.55);

        ctx.strokeStyle = '#16A34A';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(nearB.x, nearB.y);
        ctx.lineTo(farB.x, farB.y);
        ctx.stroke();

        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(nearM.x, nearM.y);
        ctx.lineTo(farM.x, farM.y);
        ctx.stroke();
      });

      for (let z = firstPostZ; z < maxZ; z += railPostSpacing) {
        if (z < 2.2) continue;
        // Green railing vertical posts
        [-1.12, 1.12].forEach((railX) => {
          const bot = project(railX, z, 0);
          const top = project(railX, z, 1.15);
          ctx.strokeStyle = '#22C55E';
          ctx.lineWidth = Math.max(2, bot.scale * 0.12);
          ctx.beginPath();
          ctx.moveTo(bot.x, bot.y);
          ctx.lineTo(top.x, top.y);
          ctx.stroke();
        });

        // Tall green light poles every 2nd post
        const worldPostIdx = Math.round((z + stripeScroll) / railPostSpacing);
        if (worldPostIdx % 2 === 0) {
          [-1.16, 1.16].forEach((poleX) => {
            const pBot = project(poleX, z, 0);
            const pTop = project(poleX, z, 5.2);
            const armTip = project(poleX * 0.72, z, 4.9);
            ctx.strokeStyle = '#16A34A';
            ctx.lineWidth = Math.max(1.5, pBot.scale * 0.1);
            ctx.beginPath();
            ctx.moveTo(pBot.x, pBot.y);
            ctx.lineTo(pTop.x, pTop.y);
            ctx.lineTo(armTip.x, armTip.y);
            ctx.stroke();
          });
        }

        // Yellow pedestrian warning diamond sign on left side occasionally (like the photo!)
        if (worldPostIdx % 5 === 0) {
          const sBase = project(-1.14, z, 0);
          const sSign = project(-1.14, z, 2.3);
          const sz = Math.max(4, sSign.scale * 0.42);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = Math.max(1, sBase.scale * 0.06);
          ctx.beginPath();
          ctx.moveTo(sBase.x, sBase.y);
          ctx.lineTo(sSign.x, sSign.y);
          ctx.stroke();

          ctx.save();
          ctx.translate(sSign.x, sSign.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.5;
          ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }

      // 5. Sort & Draw Traffic Entities (back-to-front)
      const sortedTraffic = [...s.traffic].sort((a, b) => b.z - a.z);
      for (const ent of sortedTraffic) {
        if (ent.z < 1.8 || ent.z > maxZ) continue;
        const base = project(ent.x, ent.z, 0);
        const w = ent.halfWidth * roadWidthWorld * base.scale;
        const h =
          ent.kind === 'lumber_truck'
            ? 1.9 * base.scale
            : ent.kind === 'van'
              ? 2.25 * base.scale
              : ent.kind === 'sedan' || ent.kind === 'oncoming_car'
                ? 1.5 * base.scale
                : ent.kind === 'oncoming_moto'
                  ? 1.55 * base.scale
                  : ent.kind === 'barrier'
                    ? 1.15 * base.scale
                    : ent.kind === 'log'
                      ? 0.52 * base.scale
                      : ent.kind === 'cone'
                        ? 0.72 * base.scale
                        : 0.9 * base.scale;

        if (w < 2) continue;

        // Soft photorealistic contact shadow
        const shadowGrad = ctx.createRadialGradient(
          base.x,
          base.y + 2,
          w * 0.1,
          base.x,
          base.y + 2,
          w * 1.16
        );
        shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
        shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.ellipse(base.x, base.y + 2, w * 1.16, Math.max(2, h * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();

        if (ent.kind === 'lumber_truck') {
          // Pickup truck body
          const truckLeft = base.x - w;
          const truckTop = base.y - h;
          const truckW = w * 2;
          const truckH = h;

          // Tires
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(truckLeft + truckW * 0.04, base.y - truckH * 0.22, truckW * 0.16, truckH * 0.24);
          ctx.fillRect(truckLeft + truckW * 0.8, base.y - truckH * 0.22, truckW * 0.16, truckH * 0.24);

          // Silver/white pickup tailgate & cab
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(truckLeft + truckW * 0.05, truckTop + truckH * 0.28, truckW * 0.9, truckH * 0.56);
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(truckLeft + truckW * 0.12, truckTop + truckH * 0.05, truckW * 0.76, truckH * 0.28);
          // Rear window
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(truckLeft + truckW * 0.2, truckTop + truckH * 0.1, truckW * 0.6, truckH * 0.16);

          // Red brake lights
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(truckLeft + truckW * 0.07, truckTop + truckH * 0.34, truckW * 0.09, truckH * 0.16);
          ctx.fillRect(truckLeft + truckW * 0.84, truckTop + truckH * 0.34, truckW * 0.09, truckH * 0.16);

          // ICONIC WOODEN PLANK RAMP leaning off tailgate onto asphalt!
          const plankBottomW = truckW * 0.76;
          const plankTopW = truckW * 0.52;
          const plankTopY = truckTop - truckH * 0.32;
          const plankBottomY = base.y + truckH * 0.06;

          ctx.save();
          // Shadow under planks
          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.beginPath();
          ctx.moveTo(base.x - plankTopW * 0.52, plankTopY + 4);
          ctx.lineTo(base.x + plankTopW * 0.52, plankTopY + 4);
          ctx.lineTo(base.x + plankBottomW * 0.54, plankBottomY + 4);
          ctx.lineTo(base.x - plankBottomW * 0.54, plankBottomY + 4);
          ctx.closePath();
          ctx.fill();

          // Individual golden wooden planks (7 beams side by side like the photo)
          const numPlanks = 7;
          for (let p = 0; p < numPlanks; p++) {
            const f0 = p / numPlanks - 0.5;
            const f1 = (p + 1) / numPlanks - 0.5;
            const wobble = Math.sin(ent.wobblePhase + p * 0.8) * (base.scale * 0.01);

            ctx.fillStyle = p % 2 === 0 ? '#EAB308' : '#D97706';
            if (p % 3 === 0) ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.moveTo(base.x + f0 * plankTopW, plankTopY + wobble);
            ctx.lineTo(base.x + f1 * plankTopW, plankTopY + wobble);
            ctx.lineTo(base.x + f1 * plankBottomW, plankBottomY);
            ctx.lineTo(base.x + f0 * plankBottomW, plankBottomY);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = Math.max(0.6, base.scale * 0.018);
            ctx.stroke();
          }

          // Cross-tie rope/strap around bundle (just like the photo!)
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = Math.max(1, base.scale * 0.03);
          const strapY1 = plankTopY + (plankBottomY - plankTopY) * 0.36;
          const strapY2 = plankTopY + (plankBottomY - plankTopY) * 0.52;
          const strapW1 = plankTopW + (plankBottomW - plankTopW) * 0.36;
          ctx.beginPath();
          ctx.moveTo(base.x - strapW1 * 0.5, strapY1);
          ctx.lineTo(base.x + strapW1 * 0.5, strapY2);
          ctx.stroke();

          // Subtle amber target chevron when within 50m and unused
          if (!ent.used && ent.z < 52 && ent.z > 4) {
            const pulse = 0.55 + Math.sin(timeSec * 9) * 0.35;
            ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
            ctx.lineWidth = Math.max(1.5, base.scale * 0.06);
            const chevY = plankTopY + (plankBottomY - plankTopY) * 0.65;
            const chevW = plankBottomW * 0.25;
            ctx.beginPath();
            ctx.moveTo(base.x - chevW, chevY);
            ctx.lineTo(base.x, chevY - chevW * 0.5);
            ctx.lineTo(base.x + chevW, chevY);
            ctx.stroke();
          }
          ctx.restore();
        } else if (ent.kind === 'sedan' || ent.kind === 'van') {
          const left = base.x - w;
          const top = base.y - h;
          const cw = w * 2;

          // Tires
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(left + cw * 0.06, base.y - h * 0.22, cw * 0.16, h * 0.22);
          ctx.fillRect(left + cw * 0.78, base.y - h * 0.22, cw * 0.16, h * 0.22);

          // Main body
          ctx.fillStyle = ent.color;
          ctx.beginPath();
          ctx.roundRect(left, top + h * (ent.kind === 'van' ? 0.05 : 0.3), cw, h * (ent.kind === 'van' ? 0.78 : 0.55), Math.max(2, cw * 0.08));
          ctx.fill();

          if (ent.kind === 'sedan') {
            ctx.fillStyle = ent.color;
            ctx.beginPath();
            ctx.roundRect(left + cw * 0.12, top + h * 0.04, cw * 0.76, h * 0.34, Math.max(2, cw * 0.06));
            ctx.fill();
          }

          // Rear glass
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(left + cw * 0.18, top + h * 0.1, cw * 0.64, h * (ent.kind === 'van' ? 0.25 : 0.2));

          // Tail lights
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(left + cw * 0.06, top + h * 0.42, cw * 0.14, h * 0.14);
          ctx.fillRect(left + cw * 0.8, top + h * 0.42, cw * 0.14, h * 0.14);
        } else if (ent.kind === 'oncoming_car') {
          const left = base.x - w;
          const top = base.y - h;
          const cw = w * 2;
          // Tires
          ctx.fillStyle = '#0B0F17';
          ctx.fillRect(left + cw * 0.05, base.y - h * 0.22, cw * 0.16, h * 0.24);
          ctx.fillRect(left + cw * 0.79, base.y - h * 0.22, cw * 0.16, h * 0.24);
          // Metallic shaded car body
          const carGrad = ctx.createLinearGradient(left, top, left, base.y);
          carGrad.addColorStop(0, '#FFFFFF');
          carGrad.addColorStop(0.28, ent.color);
          carGrad.addColorStop(1, '#0F172A');
          ctx.fillStyle = carGrad;
          ctx.beginPath();
          ctx.roundRect(left, top + h * 0.3, cw, h * 0.56, Math.max(2, cw * 0.09));
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(left + cw * 0.13, top + h * 0.04, cw * 0.74, h * 0.34, Math.max(2, cw * 0.08));
          ctx.fill();
          // Windshield with diagonal reflection glare
          const winGrad = ctx.createLinearGradient(left, top, left + cw, top + h * 0.32);
          winGrad.addColorStop(0, '#0F172A');
          winGrad.addColorStop(0.55, '#334155');
          winGrad.addColorStop(1, '#0B1120');
          ctx.fillStyle = winGrad;
          ctx.fillRect(left + cw * 0.19, top + h * 0.1, cw * 0.62, h * 0.2);
          // Front chrome grille
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(left + cw * 0.28, top + h * 0.55, cw * 0.44, h * 0.16);
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = Math.max(0.8, base.scale * 0.025);
          ctx.strokeRect(left + cw * 0.28, top + h * 0.55, cw * 0.44, h * 0.16);
          // Bright oncoming headlight bloom
          [left + cw * 0.14, left + cw * 0.86].forEach((lx) => {
            const glow = ctx.createRadialGradient(lx, top + h * 0.53, 1, lx, top + h * 0.53, cw * 0.22);
            glow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
            glow.addColorStop(0.45, 'rgba(253, 224, 71, 0.45)');
            glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, top + h * 0.53, cw * 0.22, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (ent.kind === 'oncoming_moto') {
          const mh = h;
          const mw = w * 2;
          // Front rubber tire
          ctx.fillStyle = '#090D16';
          ctx.beginPath();
          ctx.roundRect(base.x - mw * 0.14, base.y - mh * 0.44, mw * 0.28, mh * 0.44, Math.max(2, mw * 0.08));
          ctx.fill();
          // Front metallic forks
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = Math.max(1.2, base.scale * 0.045);
          ctx.beginPath();
          ctx.moveTo(base.x - mw * 0.18, base.y - mh * 0.22);
          ctx.lineTo(base.x - mw * 0.12, base.y - mh * 0.58);
          ctx.moveTo(base.x + mw * 0.18, base.y - mh * 0.22);
          ctx.lineTo(base.x + mw * 0.12, base.y - mh * 0.58);
          ctx.stroke();
          // Fairing + handlebars
          ctx.fillStyle = ent.color;
          ctx.beginPath();
          ctx.ellipse(base.x, base.y - mh * 0.54, mw * 0.34, mh * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = Math.max(1.5, base.scale * 0.055);
          ctx.beginPath();
          ctx.moveTo(base.x - mw * 0.48, base.y - mh * 0.62);
          ctx.lineTo(base.x + mw * 0.48, base.y - mh * 0.62);
          ctx.stroke();
          // Rider jacket & helmet with visor reflection
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.roundRect(base.x - mw * 0.3, base.y - mh * 0.84, mw * 0.6, mh * 0.32, Math.max(2, mw * 0.14));
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(base.x, base.y - mh * 0.92, Math.max(2, mw * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(base.x - mw * 0.16, base.y - mh * 0.95, mw * 0.32, mh * 0.08);
          // Single bright oncoming headlight beam
          const hGlow = ctx.createRadialGradient(
            base.x,
            base.y - mh * 0.52,
            1,
            base.x,
            base.y - mh * 0.52,
            mw * 0.52
          );
          hGlow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          hGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.55)');
          hGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = hGlow;
          ctx.beginPath();
          ctx.arc(base.x, base.y - mh * 0.52, mw * 0.52, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'barrier') {
          const left = base.x - w;
          const bw = w * 2;
          // Steel legs
          ctx.fillStyle = '#334155';
          ctx.fillRect(left + bw * 0.1, base.y - h * 0.72, bw * 0.08, h * 0.72);
          ctx.fillRect(left + bw * 0.82, base.y - h * 0.72, bw * 0.08, h * 0.72);
          // Striped red/white barricade planks
          [0.86, 0.54].forEach((frac) => {
            const py = base.y - h * frac;
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(left, py, bw, h * 0.22);
            ctx.fillStyle = '#DC2626';
            for (let stripe = 0; stripe < 4; stripe++) {
              ctx.fillRect(left + stripe * (bw * 0.26), py, bw * 0.12, h * 0.22);
            }
          });
          // Amber flashing warning beacons
          const flash = Math.floor(timeSec * 6) % 2 === 0;
          ctx.fillStyle = flash ? '#FDE047' : '#F59E0B';
          ctx.beginPath();
          ctx.arc(left + bw * 0.16, base.y - h * 0.94, Math.max(2, bw * 0.06), 0, Math.PI * 2);
          ctx.arc(left + bw * 0.84, base.y - h * 0.94, Math.max(2, bw * 0.06), 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'log') {
          const left = base.x - w;
          const bw = w * 2;
          const logGrad = ctx.createLinearGradient(left, base.y - h, left, base.y);
          logGrad.addColorStop(0, '#B45309');
          logGrad.addColorStop(0.45, '#92400E');
          logGrad.addColorStop(1, '#451A03');
          ctx.fillStyle = logGrad;
          ctx.beginPath();
          ctx.roundRect(left, base.y - h, bw, h, Math.max(2, h * 0.45));
          ctx.fill();
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.ellipse(left + h * 0.3, base.y - h * 0.5, Math.max(2, h * 0.3), h * 0.44, 0, 0, Math.PI * 2);
          ctx.ellipse(left + bw - h * 0.3, base.y - h * 0.5, Math.max(2, h * 0.3), h * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'cone') {
          ctx.fillStyle = '#EA580C';
          ctx.beginPath();
          ctx.moveTo(base.x - w * 0.85, base.y);
          ctx.lineTo(base.x + w * 0.85, base.y);
          ctx.lineTo(base.x + w * 0.22, base.y - h);
          ctx.lineTo(base.x - w * 0.22, base.y - h);
          ctx.closePath();
          ctx.fill();
          // Reflective stripe
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(base.x - w * 0.45, base.y - h * 0.55, w * 0.9, h * 0.18);
        } else if (ent.kind === 'wrench') {
          const floatY = Math.sin(timeSec * 5) * h * 0.14;
          const cy = base.y - h * 0.6 + floatY;
          ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
          ctx.beginPath();
          ctx.arc(base.x, cy, w * 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = Math.max(2, base.scale * 0.1);
          ctx.beginPath();
          ctx.arc(base.x, cy, w * 0.85, 0, Math.PI * 2);
          ctx.stroke();
          // Simple cross / plus repair icon
          ctx.fillStyle = '#ECFDF5';
          ctx.fillRect(base.x - w * 0.16, cy - w * 0.5, w * 0.32, w);
          ctx.fillRect(base.x - w * 0.5, cy - w * 0.16, w, w * 0.32);
        }
      }

      // 6. Particles & Speed Lines
      for (const p of s.particles) {
        const alpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (s.speedKmh > 105) {
        const lineAlpha = Math.min(0.42, (s.speedKmh - 105) / 140);
        ctx.strokeStyle = `rgba(255, 255, 255, ${lineAlpha})`;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + timeSec * 1.8;
          const rInner = Math.min(width, height) * 0.38;
          const rOuter = Math.max(width, height) * 0.72;
          ctx.beginPath();
          ctx.moveTo(width / 2 + Math.cos(ang) * rInner, height * 0.52 + Math.sin(ang) * rInner);
          ctx.lineTo(width / 2 + Math.cos(ang) * rOuter, height * 0.52 + Math.sin(ang) * rOuter);
          ctx.stroke();
        }
      }

      ctx.restore();

      // 7. First-Person Motorcycle Cockpit & Digital Dash (Inspired directly by the user's photo!)
      drawMotorcycleCockpit(ctx, width, height, timeSec);

      // 8. Floating In-Canvas Callouts (Stunts, Perfect Launch, Warnings)
      for (const c of s.callouts) {
        const progress = c.age / c.duration;
        const alpha = progress < 0.15 ? progress / 0.15 : Math.max(0, 1 - (progress - 0.15) / 0.85);
        const colorMap = {
          amber: '#FBBF24',
          sky: '#38BDF8',
          emerald: '#34D399',
          red: '#F87171',
        };
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.font = `800 ${Math.round(Math.max(18, width * 0.025))}px "Archivo", sans-serif`;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.fillText(c.text, width * 0.5 + c.xOffset + 2, height * 0.28 + c.yOffset + 2);
        ctx.fillStyle = colorMap[c.tone];
        ctx.fillText(c.text, width * 0.5 + c.xOffset, height * 0.28 + c.yOffset);

        if (c.subtext) {
          ctx.font = `600 ${Math.round(Math.max(12, width * 0.013))}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(c.subtext, width * 0.5 + c.xOffset, height * 0.28 + c.yOffset + 24);
        }
        ctx.restore();
      }

      // Invulnerability red edge flash
      if (s.invulnTimer > 0.6) {
        ctx.fillStyle = `rgba(239, 68, 68, ${(s.invulnTimer - 0.6) * 0.32})`;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const drawMotorcycleCockpit = (ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number) => {
      const s = simRef.current;
      const isAirborne = s.height > 0.02;
      const roadVib = isAirborne ? 0 : Math.sin(timeSec * 38) * (s.speedKmh / 160) * 1.8;

      let stuntBarsOffsetY = 0;
      let stuntBarSpin = 0;
      let handsOff = false;

      if (s.activeStunt) {
        const p = Math.min(1, s.stuntTimer / s.activeStunt.duration);
        const arc = Math.sin(p * Math.PI);
        if (s.activeStunt.type === 'NO_HANDER') {
          handsOff = true;
        } else if (s.activeStunt.type === 'BARSPIN') {
          stuntBarSpin = p * Math.PI * 2;
        } else if (s.activeStunt.type === 'SUPERMAN') {
          handsOff = true;
          stuntBarsOffsetY = arc * 48;
        } else if (s.activeStunt.type === 'WHEELIE_TUCK') {
          stuntBarsOffsetY = -arc * 34;
        }
      }

      const cx = width * 0.5;
      const cy = height * 0.87 + roadVib + stuntBarsOffsetY + (isAirborne ? -12 : 0);
      const scale = Math.min(width / 1100, height / 640);
      const u = Math.max(0.72, Math.min(1.3, scale));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.leanAngle * 0.85 + stuntBarSpin);

      // Fuel tank & dark blue metallic fairing shoulders (matching the photo's black/blue bike)
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-260 * u, 160 * u);
      ctx.quadraticCurveTo(-175 * u, 30 * u, -65 * u, 28 * u);
      ctx.lineTo(65 * u, 28 * u);
      ctx.quadraticCurveTo(175 * u, 30 * u, 260 * u, 160 * u);
      ctx.closePath();
      ctx.fill();

      // Blue sport fairing pinstripes
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.moveTo(-210 * u, 125 * u);
      ctx.quadraticCurveTo(-135 * u, 52 * u, -65 * u, 44 * u);
      ctx.moveTo(210 * u, 125 * u);
      ctx.quadraticCurveTo(135 * u, 52 * u, 65 * u, 44 * u);
      ctx.stroke();

      // Key ignition cylinder in center
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, 42 * u, 16 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(0, 42 * u, 10 * u, 0, Math.PI * 2);
      ctx.fill();

      // Mirrors on stalks
      [-1, 1].forEach((side) => {
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 6 * u;
        ctx.beginPath();
        ctx.moveTo(side * 125 * u, -18 * u);
        ctx.lineTo(side * 155 * u, -48 * u);
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(side * 172 * u, -52 * u, 26 * u, 12 * u, side * -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.globalAlpha = 0.25;
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Curved black handlebars
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 18 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-265 * u, 26 * u);
      ctx.quadraticCurveTo(-140 * u, -18 * u, -42 * u, 12 * u);
      ctx.lineTo(42 * u, 12 * u);
      ctx.quadraticCurveTo(140 * u, -18 * u, 265 * u, 26 * u);
      ctx.stroke();

      // Left & Right Switch Housings
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-210 * u, -12 * u, 42 * u, 36 * u, 6 * u);
      ctx.roundRect(168 * u, -12 * u, 42 * u, 36 * u, 6 * u);
      ctx.fill();

      // Iconic Red Kill Switch on right handlebar (from photo!)
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(178 * u, -4 * u, 16 * u, 18 * u);

      // Left & Right Grips
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.roundRect(-275 * u, 10 * u, 68 * u, 24 * u, 8 * u);
      ctx.roundRect(207 * u, 10 * u, 68 * u, 24 * u, 8 * u);
      ctx.fill();

      // Rider Hands (hide or float away during No-Hander / Superman!)
      if (!handsOff) {
        [-1, 1].forEach((side) => {
          ctx.fillStyle = '#D99B6C';
          ctx.beginPath();
          ctx.ellipse(side * 246 * u, 24 * u, 26 * u, 18 * u, side * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#925B36';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }

      // Digital + Analog Instrument Cluster (Center Dash — matches the photo's blue LCD speedo!)
      const dashY = -36 * u;
      ctx.fillStyle = '#0B1120';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5 * u;
      ctx.beginPath();
      ctx.roundRect(-96 * u, dashY - 34 * u, 192 * u, 64 * u, 16 * u);
      ctx.fill();
      ctx.stroke();

      // Left Circular Tachometer
      const tachX = -38 * u;
      const tachY = dashY - 2 * u;
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(tachX, tachY, 24 * u, 0, Math.PI * 2);
      ctx.fill();

      const rpmNorm = Math.min(1, Math.max(0.1, (s.speedKmh - 25) / 170));
      // Tach arc
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.arc(tachX, tachY, 19 * u, Math.PI * 0.8, Math.PI * 0.8 + rpmNorm * Math.PI * 1.45);
      ctx.stroke();

      // Redline zone
      ctx.strokeStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(tachX, tachY, 19 * u, Math.PI * 1.95, Math.PI * 2.25);
      ctx.stroke();

      // Tach Needle
      const needleAng = Math.PI * 0.8 + rpmNorm * Math.PI * 1.45;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(tachX, tachY);
      ctx.lineTo(tachX + Math.cos(needleAng) * 16 * u, tachY + Math.sin(needleAng) * 16 * u);
      ctx.stroke();

      // Right Cyan-Blue Backlit Digital LCD Screen (showing live KM/H!)
      const lcdX = -2 * u;
      const lcdY = dashY - 22 * u;
      const lcdGrad = ctx.createLinearGradient(lcdX, lcdY, lcdX + 82 * u, lcdY + 40 * u);
      lcdGrad.addColorStop(0, '#0284C7');
      lcdGrad.addColorStop(1, '#38BDF8');
      ctx.fillStyle = lcdGrad;
      ctx.beginPath();
      ctx.roundRect(lcdX, lcdY, 82 * u, 40 * u, 6 * u);
      ctx.fill();

      ctx.fillStyle = '#082F49';
      ctx.textAlign = 'right';
      ctx.font = `800 ${Math.round(23 * u)}px "JetBrains Mono", monospace`;
      ctx.fillText(String(Math.round(s.speedKmh)), lcdX + 58 * u, lcdY + 28 * u);

      ctx.textAlign = 'left';
      ctx.font = `700 ${Math.round(9 * u)}px "JetBrains Mono", monospace`;
      ctx.fillText('KM/H', lcdX + 60 * u, lcdY + 27 * u);

      // Temptation bar at top of LCD
      ctx.fillStyle = 'rgba(8, 47, 73, 0.25)';
      ctx.fillRect(lcdX + 6 * u, lcdY + 5 * u, 70 * u, 4 * u);
      ctx.fillStyle = s.temptationLevel > 0.7 ? '#F59E0B' : '#082F49';
      ctx.fillRect(lcdX + 6 * u, lcdY + 5 * u, 70 * u * Math.min(1, s.temptationLevel), 4 * u);

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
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

      // Sync lightweight HUD snapshot ~15fps to avoid unnecessary React renders
      if (now - simRef.current.lastHudSync > 65) {
        simRef.current.lastHudSync = now;
        const s = simRef.current;
        onHudUpdateRef.current({
          score: Math.round(s.score),
          bestScore: Math.max(bestScoreRef.current, Math.round(s.score)),
          distanceMeters: Math.round(s.distanceMeters),
          speedKmh: Math.round(s.speedKmh),
          combo: s.combo,
          integrity: s.integrity,
          maxIntegrity: s.maxIntegrity,
          isAirborne: s.height > 0.05,
          airTime: s.airTime,
          airHeight: s.height,
          activeStuntLabel: s.activeStunt?.label ?? null,
          activeStuntProgress: s.activeStunt ? Math.min(1, s.stuntTimer / s.activeStunt.duration) : 0,
          temptationLevel: s.temptationLevel,
          intrusiveThought: INTRUSIVE_THOUGHTS[s.thoughtIndex],
          rampChain: s.rampChain,
          stuntsQueuedInAir: s.stuntsQueuedInAir,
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
