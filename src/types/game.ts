export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'chill' | 'rush' | 'chaos';

export type TrafficKind =
  | 'lumber_truck'
  | 'sedan'
  | 'van'
  | 'oncoming_car'
  | 'oncoming_moto'
  | 'barrier'
  | 'log'
  | 'cone'
  | 'wrench';

export type StuntType = 'NO_HANDER' | 'SUPERMAN' | 'BARSPIN' | 'WHEELIE_TUCK' | 'TWIST_360';

export interface StuntDefinition {
  type: StuntType;
  label: string;
  points: number;
  duration: number;
}

export interface TrafficEntity {
  id: number;
  kind: TrafficKind;
  /** Normalized road x position: -1 = left curb, 0 = center, +1 = right curb */
  x: number;
  /** Target lane x if weaving */
  targetX: number;
  /** Distance ahead of player in meters */
  z: number;
  /** Forward velocity in m/s */
  speed: number;
  /** Half-width in normalized road units */
  halfWidth: number;
  /** Length in meters */
  length: number;
  /** Accent color for sedans/vans */
  color: string;
  /** Whether ramp has already been hit */
  used: boolean;
  /** Whether player already scored a near miss on this vehicle */
  nearMissScored: boolean;
  /** Plank tilt wobble phase */
  wobblePhase: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  tone: 'amber' | 'sky' | 'emerald' | 'red';
  age: number;
  duration: number;
  xOffset: number;
  yOffset: number;
}

export interface RunStats {
  score: number;
  bestScore: number;
  distanceMeters: number;
  rampsLaunched: number;
  stuntsLanded: number;
  bestAirTime: number;
  topSpeedKmh: number;
  maxCombo: number;
  integrity: number;
  maxIntegrity: number;
  wipeoutReason: string;
  isNewBest: boolean;
}

export interface HudSnapshot {
  score: number;
  bestScore: number;
  distanceMeters: number;
  speedKmh: number;
  combo: number;
  integrity: number;
  maxIntegrity: number;
  isAirborne: boolean;
  airTime: number;
  airHeight: number;
  activeStuntLabel: string | null;
  activeStuntProgress: number;
  temptationLevel: number;
  intrusiveThought: string;
  rampChain: number;
  stuntsQueuedInAir: number;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  summary: string;
  baseSpeedKmh: number;
  maxSpeedKmh: number;
  trafficDensity: number;
  lumberRatio: number;
  maxIntegrity: number;
  scoreMultiplier: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  chill: {
    id: 'chill',
    label: 'Chill Cruise',
    summary: 'Wide ramps, forgiving landings, lighter bridge traffic',
    baseSpeedKmh: 63,
    maxSpeedKmh: 165,
    trafficDensity: 0.78,
    lumberRatio: 0.42,
    maxIntegrity: 4,
    scoreMultiplier: 1,
  },
  rush: {
    id: 'rush',
    label: 'Highway Rush',
    summary: 'Classic 63+ km/h pacing, brisk traffic, crisp stunt timing',
    baseSpeedKmh: 63,
    maxSpeedKmh: 190,
    trafficDensity: 1.0,
    lumberRatio: 0.34,
    maxIntegrity: 3,
    scoreMultiplier: 1.35,
  },
  chaos: {
    id: 'chaos',
    label: 'Pure Chaos',
    summary: 'Dense weaving traffic, fast trucks, massive air combos',
    baseSpeedKmh: 78,
    maxSpeedKmh: 220,
    trafficDensity: 1.28,
    lumberRatio: 0.29,
    maxIntegrity: 3,
    scoreMultiplier: 1.75,
  },
};

export const STUNTS: StuntDefinition[] = [
  { type: 'NO_HANDER', label: 'No-Hander', points: 250, duration: 0.55 },
  { type: 'BARSPIN', label: 'Barspin', points: 300, duration: 0.5 },
  { type: 'WHEELIE_TUCK', label: 'Sky Tuck', points: 350, duration: 0.55 },
  { type: 'SUPERMAN', label: 'Superman', points: 450, duration: 0.72 },
  { type: 'TWIST_360', label: 'Bridge 360', points: 600, duration: 0.8 },
];

export const INTRUSIVE_THOUGHTS = [
  'God, pls get this stupid idea out of my head',
  'Those planks are basically a ramp...',
  '63 km/h is plenty of speed, right?',
  'Physics is more of a polite guideline.',
  'Nobody on the bridge is going to stop you.',
  'Just aim dead center on the timber.',
  'Chain two trucks. You know you want to.',
  'Look, no hands over the green railing.',
];
