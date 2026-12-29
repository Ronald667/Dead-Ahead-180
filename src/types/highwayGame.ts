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
  | 'motorcycle'
  | 'pedestrian'
  | 'goat'
  | 'barrier'
  | 'log'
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
  hazeColor: string;
  grassTop: string;
  grassMid: string;
  grassBottom: string;
  treeline: string;
  dirtEven: string;
  dirtOdd: string;
  roadEven: string;
  roadOdd: string;
  rain?: boolean;
  night?: boolean;
  sunGlow?: string;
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
  motoChance: number;
  goatChance: number;
  obstacleChance: number;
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
    density: 0.84,
    sedanChance: 0.12,
    motoChance: 0.08,
    goatChance: 0.07,
    obstacleChance: 0.06,
    potholeChance: 0.06,
    doubleOvertakeChance: 0.24,
    fuelDrainMult: 0.82,
    clearBonus: 600,
    palette: {
      skyTop: '#64748B',
      skyMid: '#B7C7D8',
      skyBottom: '#E6ECF2',
      hazeColor: 'rgba(230, 236, 242, 0.45)',
      grassTop: '#7D9247',
      grassMid: '#8F934D',
      grassBottom: '#656133',
      treeline: '#3A5128',
      dirtEven: '#C98A54',
      dirtOdd: '#B67742',
      roadEven: '#6E747B',
      roadOdd: '#646A71',
    },
  },
  {
    level: 2,
    name: 'Market Crossing',
    targetMeters: 850,
    cruiseKmh: 168,
    maxKmh: 200,
    minKmh: 100,
    density: 0.94,
    sedanChance: 0.16,
    motoChance: 0.12,
    goatChance: 0.14,
    obstacleChance: 0.08,
    potholeChance: 0.07,
    doubleOvertakeChance: 0.28,
    fuelDrainMult: 0.9,
    clearBonus: 850,
    palette: {
      skyTop: '#4B6F99',
      skyMid: '#94B8DB',
      skyBottom: '#DBEAFE',
      hazeColor: 'rgba(219, 234, 254, 0.42)',
      grassTop: '#758E41',
      grassMid: '#878E48',
      grassBottom: '#5D5D2F',
      treeline: '#2F4820',
      dirtEven: '#C27E49',
      dirtOdd: '#AE6D3A',
      roadEven: '#687078',
      roadOdd: '#5F666E',
    },
  },
  {
    level: 3,
    name: 'Sedan Sprint',
    targetMeters: 1050,
    cruiseKmh: 175,
    maxKmh: 204,
    minKmh: 104,
    density: 1.04,
    sedanChance: 0.24,
    motoChance: 0.14,
    goatChance: 0.1,
    obstacleChance: 0.09,
    potholeChance: 0.08,
    doubleOvertakeChance: 0.32,
    fuelDrainMult: 0.96,
    clearBonus: 1100,
    palette: {
      skyTop: '#1D6FA5',
      skyMid: '#79BDE8',
      skyBottom: '#DDF0FC',
      hazeColor: 'rgba(221, 240, 252, 0.4)',
      grassTop: '#7D923F',
      grassMid: '#9A9B4B',
      grassBottom: '#6C642D',
      treeline: '#344F20',
      dirtEven: '#CA844B',
      dirtOdd: '#B36F39',
      roadEven: '#636A72',
      roadOdd: '#5A6068',
    },
  },
  {
    level: 4,
    name: 'Amber Dust',
    targetMeters: 1250,
    cruiseKmh: 180,
    maxKmh: 206,
    minKmh: 108,
    density: 1.12,
    sedanChance: 0.22,
    motoChance: 0.15,
    goatChance: 0.1,
    obstacleChance: 0.12,
    potholeChance: 0.11,
    doubleOvertakeChance: 0.36,
    fuelDrainMult: 1.0,
    clearBonus: 1400,
    palette: {
      skyTop: '#7C3E12',
      skyMid: '#C9823C',
      skyBottom: '#F5DCA8',
      hazeColor: 'rgba(245, 220, 168, 0.5)',
      grassTop: '#87753A',
      grassMid: '#99803F',
      grassBottom: '#635226',
      treeline: '#483F1D',
      dirtEven: '#BD6B35',
      dirtOdd: '#A65A29',
      roadEven: '#6B625B',
      roadOdd: '#615852',
      sunGlow: 'rgba(253, 224, 71, 0.32)',
    },
  },
  {
    level: 5,
    name: 'Sunset Redline',
    targetMeters: 1450,
    cruiseKmh: 184,
    maxKmh: 208,
    minKmh: 112,
    density: 1.2,
    sedanChance: 0.24,
    motoChance: 0.16,
    goatChance: 0.08,
    obstacleChance: 0.12,
    potholeChance: 0.1,
    doubleOvertakeChance: 0.38,
    fuelDrainMult: 1.04,
    clearBonus: 1700,
    palette: {
      skyTop: '#2E295E',
      skyMid: '#A6334B',
      skyBottom: '#F4A261',
      hazeColor: 'rgba(244, 162, 97, 0.44)',
      grassTop: '#5B562C',
      grassMid: '#6C592F',
      grassBottom: '#3D341A',
      treeline: '#252314',
      dirtEven: '#97502A',
      dirtOdd: '#824221',
      roadEven: '#504A52',
      roadOdd: '#474149',
      sunGlow: 'rgba(251, 146, 60, 0.48)',
    },
  },
  {
    level: 6,
    name: 'Valley Mist',
    targetMeters: 1650,
    cruiseKmh: 188,
    maxKmh: 210,
    minKmh: 114,
    density: 1.26,
    sedanChance: 0.25,
    motoChance: 0.17,
    goatChance: 0.08,
    obstacleChance: 0.13,
    potholeChance: 0.09,
    doubleOvertakeChance: 0.4,
    fuelDrainMult: 1.08,
    clearBonus: 2000,
    palette: {
      skyTop: '#334155',
      skyMid: '#64748B',
      skyBottom: '#CBD5E1',
      hazeColor: 'rgba(203, 213, 225, 0.56)',
      grassTop: '#546E4E',
      grassMid: '#627858',
      grassBottom: '#3E4C37',
      treeline: '#293829',
      dirtEven: '#9C7354',
      dirtOdd: '#8B6548',
      roadEven: '#525A63',
      roadOdd: '#495059',
    },
  },
  {
    level: 7,
    name: 'Timber Convoy',
    targetMeters: 1850,
    cruiseKmh: 191,
    maxKmh: 212,
    minKmh: 116,
    density: 1.32,
    sedanChance: 0.22,
    motoChance: 0.16,
    goatChance: 0.06,
    obstacleChance: 0.18,
    potholeChance: 0.1,
    doubleOvertakeChance: 0.42,
    fuelDrainMult: 1.12,
    clearBonus: 2350,
    palette: {
      skyTop: '#475569',
      skyMid: '#94A3B8',
      skyBottom: '#E2E8F0',
      hazeColor: 'rgba(226, 232, 240, 0.4)',
      grassTop: '#5F7739',
      grassMid: '#728342',
      grassBottom: '#4A5127',
      treeline: '#2B3E1C',
      dirtEven: '#B07040',
      dirtOdd: '#9C6134',
      roadEven: '#5B6168',
      roadOdd: '#51575E',
    },
  },
  {
    level: 8,
    name: 'Monsoon Squall',
    targetMeters: 2050,
    cruiseKmh: 194,
    maxKmh: 214,
    minKmh: 118,
    density: 1.36,
    sedanChance: 0.24,
    motoChance: 0.18,
    goatChance: 0.05,
    obstacleChance: 0.16,
    potholeChance: 0.14,
    doubleOvertakeChance: 0.44,
    fuelDrainMult: 1.14,
    clearBonus: 2700,
    palette: {
      skyTop: '#1E293B',
      skyMid: '#334155',
      skyBottom: '#64748B',
      hazeColor: 'rgba(100, 116, 139, 0.48)',
      grassTop: '#364A2B',
      grassMid: '#415734',
      grassBottom: '#26331F',
      treeline: '#192416',
      dirtEven: '#6E4831',
      dirtOdd: '#5D3C27',
      roadEven: '#2E3640',
      roadOdd: '#252C35',
      rain: true,
    },
  },
  {
    level: 9,
    name: 'Midnight Run',
    targetMeters: 2250,
    cruiseKmh: 197,
    maxKmh: 216,
    minKmh: 120,
    density: 1.42,
    sedanChance: 0.26,
    motoChance: 0.2,
    goatChance: 0.04,
    obstacleChance: 0.14,
    potholeChance: 0.1,
    doubleOvertakeChance: 0.46,
    fuelDrainMult: 1.18,
    clearBonus: 3100,
    palette: {
      skyTop: '#020617',
      skyMid: '#0F172A',
      skyBottom: '#1E293B',
      hazeColor: 'rgba(15, 23, 42, 0.56)',
      grassTop: '#16201A',
      grassMid: '#1C2820',
      grassBottom: '#0F1713',
      treeline: '#0B120E',
      dirtEven: '#3F2B1D',
      dirtOdd: '#342317',
      roadEven: '#1D242E',
      roadOdd: '#171D26',
      night: true,
    },
  },
  {
    level: 10,
    name: 'Dawn Gauntlet',
    targetMeters: 2500,
    cruiseKmh: 200,
    maxKmh: 220,
    minKmh: 124,
    density: 1.5,
    sedanChance: 0.26,
    motoChance: 0.2,
    goatChance: 0.06,
    obstacleChance: 0.16,
    potholeChance: 0.1,
    doubleOvertakeChance: 0.48,
    fuelDrainMult: 1.22,
    clearBonus: 4000,
    palette: {
      skyTop: '#1E1B4B',
      skyMid: '#BE185D',
      skyBottom: '#FDE68A',
      hazeColor: 'rgba(253, 230, 138, 0.36)',
      grassTop: '#4C522B',
      grassMid: '#665A30',
      grassBottom: '#39321C',
      treeline: '#242117',
      dirtEven: '#9E5631',
      dirtOdd: '#884726',
      roadEven: '#47424B',
      roadOdd: '#3D3841',
      sunGlow: 'rgba(254, 240, 138, 0.52)',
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
    label: 'Stages (10)',
    summary: '10 highway stages from Morning Savanna to Dawn Gauntlet · 3 lives',
    lives: 3,
    scoreMult: 1.25,
  },
  endless: {
    id: 'endless',
    label: 'Endless',
    summary: 'Nonstop oncoming traffic cycling through all 10 zones · 3 lives',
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
