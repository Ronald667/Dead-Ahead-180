export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'chill' | 'rush' | 'chaos';

export type BikeId = 'street' | 'cafe' | 'apex';

export type WeatherId = 'sunny' | 'sunset' | 'rain' | 'night';

export type CameraMode = 'fpv' | 'chase';

export type TrafficKind =
  | 'lumber_truck'
  | 'sedan'
  | 'van'
  | 'oncoming_car'
  | 'oncoming_moto'
  | 'barrier'
  | 'log'
  | 'cone'
  | 'wrench'
  | 'nitro';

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
  /** Optional horn-nudge deflection indicator */
  warned?: boolean;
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
  stageReached: number;
  rampsLaunched: number;
  stuntsLanded: number;
  closeCalls: number;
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
  stage: number;
  speedKmh: number;
  gear: number;
  combo: number;
  closeCalls: number;
  integrity: number;
  maxIntegrity: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  wheelieActive: boolean;
  drafting: boolean;
  slowMoActive: boolean;
  hornReady: boolean;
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

export interface BikeConfig {
  id: BikeId;
  label: string;
  summary: string;
  tankPrimary: string;
  tankSecondary: string;
  stripeColor: string;
  lcdStart: string;
  lcdEnd: string;
  lcdText: string;
  gloveColor: string;
  speedBonus: number;
  steerMult: number;
  nitroBurnRate: number;
  jumpBoost: number;
}

export interface WeatherConfig {
  id: WeatherId;
  label: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  hazeColor: string;
  cloudTop: string;
  cloudShadow: string;
  mountainFar: string;
  mountainNear: string;
  valleyColor: string;
  asphaltEven: string;
  asphaltOdd: string;
  curbLight: string;
  curbDark: string;
  railBright: string;
  railDark: string;
  sunGlow?: { x: number; y: number; color: string; inner: string };
  isNight?: boolean;
  isRain?: boolean;
  ambientDarkness: number;
}

export const BIKE_CONFIGS: Record<BikeId, BikeConfig> = {
  street: {
    id: 'street',
    label: 'Street 200',
    summary: 'Balanced bridge runner with classic blue LCD dash',
    tankPrimary: '#0F172A',
    tankSecondary: '#1E3A8A',
    stripeColor: '#0EA5E9',
    lcdStart: '#0284C7',
    lcdEnd: '#38BDF8',
    lcdText: '#082F49',
    gloveColor: '#D99B6C',
    speedBonus: 0,
    steerMult: 1,
    nitroBurnRate: 30,
    jumpBoost: 1,
  },
  cafe: {
    id: 'cafe',
    label: 'Cafe 650',
    summary: 'Crimson classic with longer nitro & steady grip',
    tankPrimary: '#450A0A',
    tankSecondary: '#991B1B',
    stripeColor: '#F59E0B',
    lcdStart: '#D97706',
    lcdEnd: '#FBBF24',
    lcdText: '#451A03',
    gloveColor: '#442618',
    speedBonus: 10,
    steerMult: 0.94,
    nitroBurnRate: 21,
    jumpBoost: 0.96,
  },
  apex: {
    id: 'apex',
    label: 'Apex RR',
    summary: 'Razor-fast carbon superbike built for huge air',
    tankPrimary: '#090D16',
    tankSecondary: '#064E3B',
    stripeColor: '#10B981',
    lcdStart: '#059669',
    lcdEnd: '#34D399',
    lcdText: '#022C22',
    gloveColor: '#1E293B',
    speedBonus: 22,
    steerMult: 1.16,
    nitroBurnRate: 34,
    jumpBoost: 1.1,
  },
};

export const WEATHER_CONFIGS: Record<WeatherId, WeatherConfig> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    skyTop: '#0369A1',
    skyMid: '#38BDF8',
    skyHorizon: '#E0F2FE',
    hazeColor: 'rgba(224, 242, 254, 0.58)',
    cloudTop: 'rgba(255, 255, 255, 0.94)',
    cloudShadow: 'rgba(148, 163, 184, 0.35)',
    mountainFar: '#475569',
    mountainNear: '#15803D',
    valleyColor: '#1E293B',
    asphaltEven: '#5B6675',
    asphaltOdd: '#505B6A',
    curbLight: '#F8FAFC',
    curbDark: '#0F172A',
    railBright: '#22C55E',
    railDark: '#15803D',
    sunGlow: { x: 0.22, y: 0.16, color: 'rgba(254, 249, 195, 0.45)', inner: 'rgba(255, 255, 255, 0.92)' },
    ambientDarkness: 0,
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    skyTop: '#312E81',
    skyMid: '#EA580C',
    skyHorizon: '#FDE68A',
    hazeColor: 'rgba(253, 186, 116, 0.52)',
    cloudTop: 'rgba(255, 237, 213, 0.92)',
    cloudShadow: 'rgba(154, 52, 18, 0.4)',
    mountainFar: '#4C1D95',
    mountainNear: '#365314',
    valleyColor: '#1C1917',
    asphaltEven: '#52494B',
    asphaltOdd: '#473E42',
    curbLight: '#FEF3C7',
    curbDark: '#1C1917',
    railBright: '#16A34A',
    railDark: '#14532D',
    sunGlow: { x: 0.56, y: 0.34, color: 'rgba(251, 146, 60, 0.65)', inner: 'rgba(254, 249, 195, 0.95)' },
    ambientDarkness: 0.12,
  },
  rain: {
    id: 'rain',
    label: 'Rain',
    skyTop: '#0F172A',
    skyMid: '#334155',
    skyHorizon: '#64748B',
    hazeColor: 'rgba(148, 163, 184, 0.58)',
    cloudTop: 'rgba(148, 163, 184, 0.72)',
    cloudShadow: 'rgba(30, 41, 59, 0.65)',
    mountainFar: '#334155',
    mountainNear: '#14532D',
    valleyColor: '#0F172A',
    asphaltEven: '#333C49',
    asphaltOdd: '#2A3340',
    curbLight: '#CBD5E1',
    curbDark: '#090D16',
    railBright: '#15803D',
    railDark: '#064E3B',
    isRain: true,
    ambientDarkness: 0.22,
  },
  night: {
    id: 'night',
    label: 'Night',
    skyTop: '#020617',
    skyMid: '#0F172A',
    skyHorizon: '#1E293B',
    hazeColor: 'rgba(30, 41, 59, 0.62)',
    cloudTop: 'rgba(51, 65, 85, 0.35)',
    cloudShadow: 'rgba(2, 6, 23, 0.6)',
    mountainFar: '#0F172A',
    mountainNear: '#052E16',
    valleyColor: '#020617',
    asphaltEven: '#1F2632',
    asphaltOdd: '#19202B',
    curbLight: '#94A3B8',
    curbDark: '#020617',
    railBright: '#16A34A',
    railDark: '#052E16',
    isNight: true,
    ambientDarkness: 0.42,
  },
};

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
    maxSpeedKmh: 195,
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
    maxSpeedKmh: 230,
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
  'Hit Shift for Nitro right before the planks.',
  'Hold Q to pop a wheelie across the bridge.',
  'Physics is more of a polite guideline.',
  'Chain two trucks. You know you want to.',
  'Tap H to honk oncoming riders out of your lane.',
];
