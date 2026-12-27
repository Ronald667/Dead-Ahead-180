export type HighwayGameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'VICTORY'
  | 'GAME_OVER';

export type HighwayMode = 'campaign' | 'endless' | 'sudden_death';

export type HighwayEntityKind =
  | 'bus'
  | 'tanker'
  | 'sedan'
  | 'pedestrian'
  | 'goat'
  | 'fuel'
  | 'pothole';

export interface HighwayEntity {
  id: number;
  kind: HighwayEntityKind;
  /** Normalized road x: -1.35..+1.35 (asphalt is -0.82..+0.82, red-dirt shoulders outside) */
  x: number;
  /** Target x when dodging/pulling back after horn */
  targetX: number;
  /** Distance ahead in meters */
  z: number;
  /** Oncoming speed in m/s (positive = moving toward player) */
  oncomingSpeed: number;
  /** Collision half-width in normalized units */
  halfWidth: number;
  /** Length in meters */
  length: number;
  /** Whether entity reacted to air horn/high beams */
  alerted: boolean;
  /** Whether entity already granted a near-miss / safe-pass / pickup */
  scored: boolean;
  /** Whether entity hit player */
  hit: boolean;
  /** Visual variant index */
  variant: number;
  /** Walk/animation phase */
  animPhase: number;
}

export interface HighwayCallout {
  id: number;
  text: string;
  subtext?: string;
  tone: 'amber' | 'sky' | 'emerald' | 'red';
  age: number;
  duration: number;
  yOffset: number;
}

export interface LevelPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  grassTop: string;
  grassMid: string;
  grassBottom: string;
  treeline: string;
  dirtEven: string;
  dirtOdd: string;
}

export interface HighwayLevelConfig {
  level: number;
  name: string;
  targetMeters: number;
  cruiseKmh: number;
  maxKmh: number;
  minKmh: number;
  density: number;
  sedanChance: number;
  goatChance: number;
  potholeChance: number;
  doubleOvertakeChance: number;
  fuelDrainMult: number;
  clearBonus: number;
  palette: LevelPalette;
}

export const HIGHWAY_LEVELS: HighwayLevelConfig[] = [
  {
    level: 1,
    name: 'Morning Savanna',
    targetMeters: 650,
    cruiseKmh: 162,
    maxKmh: 196,
    minKmh: 98,
    density: 0.82,
    sedanChance: 0.12,
    goatChance: 0.08,
    potholeChance: 0.08,
    doubleOvertakeChance: 0.28,
    fuelDrainMult: 0.85,
    clearBonus: 600,
    palette: {
      skyTop: '#94A3B8',
      skyMid: '#CBD5E1',
      skyBottom: '#E2E8F0',
      grassTop: '#849A4B',
      grassMid: '#9A9B52',
      grassBottom: '#78713C',
      treeline: '#3F5A2B',
      dirtEven: '#C98A54',
      dirtOdd: '#BA7A45',
    },
  },
  {
    level: 2,
    name: 'Market Crossing',
    targetMeters: 900,
    cruiseKmh: 170,
    maxKmh: 200,
    minKmh: 102,
    density: 0.96,
    sedanChance: 0.18,
    goatChance: 0.18,
    potholeChance: 0.1,
    doubleOvertakeChance: 0.34,
    fuelDrainMult: 0.95,
    clearBonus: 900,
    palette: {
      skyTop: '#64748B',
      skyMid: '#93C5FD',
      skyBottom: '#DBEAFE',
      grassTop: '#7D9544',
      grassMid: '#8F954B',
      grassBottom: '#6C6934',
      treeline: '#365314',
      dirtEven: '#C27E49',
      dirtOdd: '#B06E3A',
    },
  },
  {
    level: 3,
    name: 'Sedan Sprint',
    targetMeters: 1150,
    cruiseKmh: 178,
    maxKmh: 204,
    minKmh: 108,
    density: 1.08,
    sedanChance: 0.28,
    goatChance: 0.16,
    potholeChance: 0.12,
    doubleOvertakeChance: 0.4,
    fuelDrainMult: 1.02,
    clearBonus: 1200,
    palette: {
      skyTop: '#0284C7',
      skyMid: '#7DD3FC',
      skyBottom: '#E0F2FE',
      grassTop: '#819741',
      grassMid: '#A1A04E',
      grassBottom: '#786E32',
      treeline: '#3B5723',
      dirtEven: '#CA844B',
      dirtOdd: '#B6723B',
    },
  },
  {
    level: 4,
    name: 'Amber Dust',
    targetMeters: 1400,
    cruiseKmh: 185,
    maxKmh: 208,
    minKmh: 112,
    density: 1.22,
    sedanChance: 0.3,
    goatChance: 0.18,
    potholeChance: 0.18,
    doubleOvertakeChance: 0.46,
    fuelDrainMult: 1.1,
    clearBonus: 1600,
    palette: {
      skyTop: '#92400E',
      skyMid: '#D97706',
      skyBottom: '#FDE68A',
      grassTop: '#8C7A3B',
      grassMid: '#A08642',
      grassBottom: '#6D5B2B',
      treeline: '#4E4420',
      dirtEven: '#C06E36',
      dirtOdd: '#A85C2A',
    },
  },
  {
    level: 5,
    name: 'Sunset Redline',
    targetMeters: 1700,
    cruiseKmh: 192,
    maxKmh: 212,
    minKmh: 118,
    density: 1.36,
    sedanChance: 0.32,
    goatChance: 0.2,
    potholeChance: 0.2,
    doubleOvertakeChance: 0.52,
    fuelDrainMult: 1.18,
    clearBonus: 2500,
    palette: {
      skyTop: '#312E81',
      skyMid: '#BE123C',
      skyBottom: '#FDBA74',
      grassTop: '#5E5B2D',
      grassMid: '#6E5E31',
      grassBottom: '#433A1D',
      treeline: '#282616',
      dirtEven: '#9A522C',
      dirtOdd: '#854322',
    },
  },
];

export interface HighwayModeConfig {
  id: HighwayMode;
  label: string;
  summary: string;
  lives: number;
  scoreMult: number;
}

export const HIGHWAY_MODES: Record<HighwayMode, HighwayModeConfig> = {
  campaign: {
    id: 'campaign',
    label: 'Levels',
    summary: '5 highway levels with distance targets, new hazards & 3 lives',
    lives: 3,
    scoreMult: 1.25,
  },
  endless: {
    id: 'endless',
    label: 'Endless',
    summary: 'Nonstop oncoming traffic cycling through all 5 zones · 3 lives',
    lives: 3,
    scoreMult: 1.4,
  },
  sudden_death: {
    id: 'sudden_death',
    label: '1-Life Rush',
    summary: 'One collision ends the run immediately · 2x score multiplier',
    lives: 1,
    scoreMult: 2.0,
  },
};

export interface HighwayHudSnapshot {
  score: number;
  bestScore: number;
  distanceMeters: number;
  levelDistanceMeters: number;
  levelTargetMeters: number;
  level: number;
  levelName: string;
  speedKmh: number;
  fuel: number;
  engineTemp: number;
  hornCharge: number;
  hornActive: boolean;
  onDirt: boolean;
  braking: boolean;
  lives: number;
  maxLives: number;
  passes: number;
  streak: number;
  warningText: string | null;
}

export interface HighwayRunStats {
  score: number;
  bestScore: number;
  distanceMeters: number;
  levelReached: number;
  levelName: string;
  closePasses: number;
  hornsSaved: number;
  fuelCollected: number;
  topSpeedKmh: number;
  maxStreak: number;
  reason: string;
  isNewBest: boolean;
  levelBonus?: number;
}
