import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  createAsphaltTextures,
  createBarkTexture,
  createBarrierStripeTexture,
  createContactShadowTexture,
  createCurbTexture,
  createDashClusterTexture,
  createPedestrianSignTexture,
  createSkyTexture,
  createWoodPlankTexture,
} from '../three/bridgeTextures';
import { createPlayerMotorcycleRig, createTrafficMesh, SharedTrafficMaterials } from '../three/models';
import {
  BIKE_CONFIGS,
  BikeId,
  CameraMode,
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
  WeatherId,
} from '../types/game';

interface GameCanvasProps {
  gameState: GameState;
  difficulty: Difficulty;
  bike: BikeId;
  weather: WeatherId;
  cameraMode: CameraMode;
  runId: number;
  bestScore: number;
  touchControls: {
    left: boolean;
    right: boolean;
    throttle: boolean;
    brake: boolean;
    nitro: boolean;
    wheelie: boolean;
    slowMo: boolean;
    hornTrigger: number;
    stuntTrigger: number;
  };
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

const CAR_COLORS = ['#DC2626', '#2563EB', '#E2E8F0', '#D97706', '#0D9488', '#475569'];
const STAGE_DISTANCE = 500;
const ROAD_HALF_WORLD = 4.6; // Total asphalt width = 9.2m

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  difficulty,
  bike,
  weather,
  cameraMode,
  runId,
  bestScore,
  touchControls,
  onHudUpdate,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [calloutsView, setCalloutsView] = useState<FloatingCallout[]>([]);

  const gameStateRef = useRef(gameState);
  const difficultyRef = useRef(difficulty);
  const bikeRef = useRef(bike);
  const weatherRef = useRef(weather);
  const cameraModeRef = useRef(cameraMode);
  const bestScoreRef = useRef(bestScore);
  const touchRef = useRef(touchControls);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onGameOverRef = useRef(onGameOver);

  gameStateRef.current = gameState;
  difficultyRef.current = difficulty;
  bikeRef.current = bike;
  weatherRef.current = weather;
  cameraModeRef.current = cameraMode;
  bestScoreRef.current = bestScore;
  touchRef.current = touchControls;
  onHudUpdateRef.current = onHudUpdate;
  onGameOverRef.current = onGameOver;

  const simRef = useRef({
    playerX: -0.15,
    playerVx: 0,
    speedKmh: 63,
    height: 0,
    vy: 0,
    leanAngle: 0,
    pitchAngle: 0,
    suspDip: 0,
    wheelieAmount: 0,
    wheelieActive: false,
    wheelieScoreBuffer: 0,
    drafting: false,
    draftBuffer: 0,
    slowMoActive: false,
    slowMoEnergy: 100,
    nitro: 65,
    nitroActive: false,
    nitroWasActive: false,
    hornCooldown: 0,
    hornFlash: 0,
    lastHornTrigger: 0,
    distanceMeters: 0,
    stage: 1,
    score: 0,
    combo: 1,
    maxCombo: 1,
    closeCalls: 0,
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
    temptationLevel: 0.35,
    spawnTimer: 0.35,
    nextId: 1,
    traffic: [] as TrafficEntity[],
    callouts: [] as FloatingCallout[],
    lastHudSync: 0,
    lastDashSync: 0,
    ended: false,
    hitFlash: 0,
  });

  // Track which meshes exist in the 3D scene for active entities
  const meshMapRef = useRef<Map<number, THREE.Group>>(new Map());
  const sceneCleanupSignalRef = useRef(0);

  // Reset simulation whenever a new run starts
  useEffect(() => {
    const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
    const bikeCfg = BIKE_CONFIGS[bikeRef.current];
    const s = simRef.current;
    s.playerX = -0.15;
    s.playerVx = 0;
    s.speedKmh = cfg.baseSpeedKmh + Math.round(bikeCfg.speedBonus * 0.4);
    s.height = 0;
    s.vy = 0;
    s.leanAngle = 0;
    s.pitchAngle = 0;
    s.suspDip = 0;
    s.wheelieAmount = 0;
    s.wheelieActive = false;
    s.wheelieScoreBuffer = 0;
    s.drafting = false;
    s.draftBuffer = 0;
    s.slowMoActive = false;
    s.slowMoEnergy = 100;
    s.nitro = 65;
    s.nitroActive = false;
    s.nitroWasActive = false;
    s.hornCooldown = 0;
    s.hornFlash = 0;
    s.lastHornTrigger = touchRef.current.hornTrigger;
    s.distanceMeters = 0;
    s.stage = 1;
    s.score = 0;
    s.combo = 1;
    s.maxCombo = 1;
    s.closeCalls = 0;
    s.rampsLaunched = 0;
    s.stuntsLanded = 0;
    s.bestAirTime = 0;
    s.topSpeedKmh = s.speedKmh;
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
    s.hitFlash = 0;
    s.traffic = [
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
        kind: 'nitro',
        x: -0.22,
        targetX: -0.22,
        z: 92,
        speed: 0,
        halfWidth: 0.12,
        length: 1.4,
        color: '#38BDF8',
        used: false,
        nearMissScored: false,
        wobblePhase: 0.7,
      },
      {
        id: s.nextId++,
        kind: 'lumber_truck',
        x: 0.56,
        targetX: 0.56,
        z: 112,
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
        subtext: 'C: Camera · Shift: Nitro · F: Slow-Mo',
        tone: 'amber',
        age: 0,
        duration: 3.1,
        xOffset: 0,
        yOffset: 0,
      },
    ];
    s.ended = false;
    sceneCleanupSignalRef.current += 1;
  }, [runId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'block h-full w-full touch-none select-none';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(68, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.1, 420);

    // Studio IBL reflections so chrome, clearcoat paint, and wet asphalt gleam realistically
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x334155, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    sunLight.position.set(18, 28, -16);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 110;
      sunLight.shadow.camera.left = -22;
      sunLight.shadow.camera.right = 22;
      sunLight.shadow.camera.top = 28;
      sunLight.shadow.camera.bottom = -28;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.03;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    rimLight.position.set(-14, 12, 22);
    scene.add(rimLight);

    // Weather-aware sky dome + fog
    let appliedWeather: WeatherId | null = null;
    let skyTex = createSkyTexture(weatherRef.current);
    scene.background = skyTex;
    scene.fog = new THREE.FogExp2(0xbae6fd, 0.0072);

    // Shared procedural PBR textures & materials
    const asphaltDry = createAsphaltTextures(maxAnisotropy, false);
    const asphaltWet = createAsphaltTextures(maxAnisotropy, true);
    const curbTex = createCurbTexture(maxAnisotropy);
    const woodPlankTex = createWoodPlankTexture(maxAnisotropy);
    const barkTex = createBarkTexture(maxAnisotropy);
    const barrierStripeTex = createBarrierStripeTexture(maxAnisotropy);
    const signTex = createPedestrianSignTexture(maxAnisotropy);
    const contactShadowTex = createContactShadowTexture();
    const dashCluster = createDashClusterTexture(maxAnisotropy);

    const sharedMats: SharedTrafficMaterials = {
      woodPlankMat: new THREE.MeshStandardMaterial({ map: woodPlankTex, roughness: 0.78, metalness: 0.04 }),
      barkMat: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94, metalness: 0.02 }),
      logEndMat: new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.82 }),
      barrierStripeMat: new THREE.MeshStandardMaterial({ map: barrierStripeTex, roughness: 0.42, metalness: 0.18 }),
      tireMat: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, metalness: 0.05 }),
      rimMat: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 }),
      chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.96 }),
      glassMat: new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, metalness: 0.88, clearcoat: 1.0 }),
      tailLightMat: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.4 }),
      headLightMat: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 3.0 }),
      headBeamMat: new THREE.MeshBasicMaterial({
        color: 0xfef9c3,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      contactShadowTex,
    };

    // Bridge Road Deck (3-lane asphalt with repeating PBR maps)
    const roadLen = 260;
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltDry.map,
      bumpMap: asphaltDry.bumpMap,
      bumpScale: 0.035,
      roughnessMap: asphaltDry.roughnessMap,
      roughness: 0.86,
      metalness: 0.08,
    });
    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WORLD * 2, roadLen), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -roadLen * 0.42);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    // Extruded Black-and-White Bridge Curbs
    const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.72, metalness: 0.08 });
    [-ROAD_HALF_WORLD - 0.35, ROAD_HALF_WORLD + 0.35].forEach((cx) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, roadLen), curbMat);
      curb.position.set(cx, 0.12, -roadLen * 0.42);
      curb.receiveShadow = true;
      scene.add(curb);
    });

    // Iconic Continuous Green Bridge Steel Railings
    const railMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.38, metalness: 0.62 });
    const railTopMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.32, metalness: 0.68 });
    [-ROAD_HALF_WORLD - 0.68, ROAD_HALF_WORLD + 0.68].forEach((rx) => {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, roadLen), railTopMat);
      topRail.position.set(rx, 1.15, -roadLen * 0.42);
      scene.add(topRail);
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, roadLen), railMat);
      midRail.position.set(rx, 0.62, -roadLen * 0.42);
      scene.add(midRail);
    });

    // Repeating bridge posts, cantilevered streetlights, lamp halos, and yellow pedestrian diamond signs
    const propSpacing = 16;
    const propCount = 14;
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xfef08a,
      emissiveIntensity: 0.2,
    });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45, metalness: 0.1 });
    const postGroupList: THREE.Group[] = [];

    for (let i = 0; i < propCount; i++) {
      const seg = new THREE.Group();
      seg.position.z = 22 - i * propSpacing;

      [-ROAD_HALF_WORLD - 0.68, ROAD_HALF_WORLD + 0.68].forEach((px, sideIdx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.3, 0.16), railTopMat);
        post.position.set(px, 0.65, 0);
        seg.add(post);

        if (i % 2 === 0) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.8, 8), railMat);
          pole.position.set(px, 2.9, 0);
          seg.add(pole);

          const armDir = sideIdx === 0 ? 1 : -1;
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.8, 8), railMat);
          arm.rotation.z = Math.PI / 2 - armDir * 0.12;
          arm.position.set(px + armDir * 0.85, 5.75, 0);
          seg.add(arm);

          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.26), lampMat);
          bulb.position.set(px + armDir * 1.65, 5.7, 0);
          seg.add(bulb);
        }
      });

      // Iconic yellow pedestrian warning diamond sign on left side
      if (i % 4 === 1) {
        const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), sharedMats.rimMat);
        sPost.position.set(-ROAD_HALF_WORLD - 0.72, 1.3, -2.5);
        seg.add(sPost);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.06), signMat);
        sign.position.set(-ROAD_HALF_WORLD - 0.72, 2.65, -2.5);
        sign.rotation.z = Math.PI / 4;
        seg.add(sign);
      }

      scene.add(seg);
      postGroupList.push(seg);
    }

    // Distant River Valley, Lush Green Mountain Ridges & Hillside Town (matches photo!)
    const valley = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 420),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
    );
    valley.rotation.x = -Math.PI / 2;
    valley.position.set(0, -14, -150);
    scene.add(valley);

    const mountainFarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 });
    const mountainNearMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.92 });
    const hillPositions: Array<[number, number, number, number, number, THREE.Material]> = [
      [68, -2, -165, 78, 34, mountainNearMat],
      [115, 6, -210, 95, 52, mountainFarMat],
      [-85, 2, -195, 88, 38, mountainFarMat],
      [25, -4, -230, 120, 44, mountainFarMat],
      [-32, -6, -160, 62, 22, mountainNearMat],
    ];
    hillPositions.forEach(([x, y, z, r, h, mat]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat);
      m.position.set(x, y + h * 0.2, z);
      scene.add(m);
    });

    // Hillside town buildings on the right slope
    const townMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
    for (let i = 0; i < 16; i++) {
      const hx = 28 + i * 3.8;
      const hz = -128 - (i % 4) * 9;
      const hy = -4 + (i % 3) * 2.2;
      const house = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 2.6), townMat);
      house.position.set(hx, hy, hz);
      scene.add(house);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.3, 4), roofMat);
      roof.position.set(hx, hy + 1.7, hz);
      roof.rotation.y = Math.PI / 4;
      scene.add(roof);
    }

    // Rain particle system
    const rainCount = 420;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 34;
      rainPos[i * 3 + 1] = Math.random() * 18;
      rainPos[i * 3 + 2] = 6 - Math.random() * 54;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    // Player 3D Motorcycle Rig
    const bikeRig = createPlayerMotorcycleRig(BIKE_CONFIGS[bikeRef.current], dashCluster.texture, isSoftwareGl);
    scene.add(bikeRig.root);
    let lastBikeId: BikeId = bikeRef.current;

    // Pre-compile shaders on real GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Apply weather lighting & textures dynamically
    const applyWeather = (wId: WeatherId) => {
      if (appliedWeather === wId) return;
      appliedWeather = wId;
      const oldSky = skyTex;
      skyTex = createSkyTexture(wId);
      scene.background = skyTex;
      oldSky.dispose();

      const isNight = wId === 'night';
      const isRain = wId === 'rain';
      const isSunset = wId === 'sunset';

      roadMat.map = isRain || isNight ? asphaltWet.map : asphaltDry.map;
      roadMat.bumpMap = isRain || isNight ? asphaltWet.bumpMap : asphaltDry.bumpMap;
      roadMat.roughnessMap = isRain || isNight ? asphaltWet.roughnessMap : asphaltDry.roughnessMap;
      roadMat.roughness = isRain ? 0.34 : isNight ? 0.52 : 0.88;
      roadMat.metalness = isRain ? 0.25 : 0.08;
      roadMat.needsUpdate = true;

      rainPoints.visible = isRain;
      lampMat.emissiveIntensity = isNight ? 3.2 : isRain ? 1.8 : 0.1;
      bikeRig.headlight.intensity = isNight ? 18 : isRain ? 9 : 0;
      sharedMats.headBeamMat.opacity = isNight ? 0.22 : isRain ? 0.14 : 0.06;

      if (isNight) {
        hemiLight.color.setHex(0x334155);
        hemiLight.groundColor.setHex(0x020617);
        hemiLight.intensity = 0.45;
        sunLight.color.setHex(0x64748b);
        sunLight.intensity = 0.65;
        sunLight.position.set(-12, 24, -18);
        (scene.fog as THREE.FogExp2).color.setHex(0x0f172a);
        (scene.fog as THREE.FogExp2).density = 0.0095;
        renderer.toneMappingExposure = 1.0;
      } else if (isSunset) {
        hemiLight.color.setHex(0xfdba74);
        hemiLight.groundColor.setHex(0x431407);
        hemiLight.intensity = 0.88;
        sunLight.color.setHex(0xfb923c);
        sunLight.intensity = 2.6;
        sunLight.position.set(16, 9, -32);
        (scene.fog as THREE.FogExp2).color.setHex(0xfb923c);
        (scene.fog as THREE.FogExp2).density = 0.008;
        renderer.toneMappingExposure = 1.08;
      } else if (isRain) {
        hemiLight.color.setHex(0x94a3b8);
        hemiLight.groundColor.setHex(0x1e293b);
        hemiLight.intensity = 0.72;
        sunLight.color.setHex(0xcbd5e1);
        sunLight.intensity = 1.1;
        sunLight.position.set(12, 26, -12);
        (scene.fog as THREE.FogExp2).color.setHex(0x475569);
        (scene.fog as THREE.FogExp2).density = 0.0115;
        renderer.toneMappingExposure = 0.98;
      } else {
        hemiLight.color.setHex(0xbae6fd);
        hemiLight.groundColor.setHex(0x334155);
        hemiLight.intensity = 0.92;
        sunLight.color.setHex(0xfff7ed);
        sunLight.intensity = 2.3;
        sunLight.position.set(18, 28, -16);
        (scene.fog as THREE.FogExp2).color.setHex(0xbae6fd);
        (scene.fog as THREE.FogExp2).density = 0.0068;
        renderer.toneMappingExposure = 1.1;
      }
    };
    applyWeather(weatherRef.current);

    // Input handling
    const keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      nitro: false,
      wheelie: false,
      slowMo: false,
      hornPressed: false,
      stuntPressed: false,
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current !== 'PLAYING') return;
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
      else if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
      else if (code === 'ArrowUp' || code === 'KeyW') keys.up = true;
      else if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') keys.nitro = true;
      else if (code === 'KeyQ' || code === 'KeyZ') keys.wheelie = true;
      else if (code === 'KeyF') keys.slowMo = true;
      else if (code === 'KeyH') {
        if (!e.repeat) keys.hornPressed = true;
      } else if (code === 'Space' || code === 'KeyJ' || code === 'KeyK' || code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) keys.stuntPressed = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
      else if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
      else if (code === 'ArrowUp' || code === 'KeyW') keys.up = false;
      else if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') keys.nitro = false;
      else if (code === 'KeyQ' || code === 'KeyZ') keys.wheelie = false;
      else if (code === 'KeyF') keys.slowMo = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const addCallout = (text: string, tone: FloatingCallout['tone'], subtext?: string) => {
      const s = simRef.current;
      s.callouts.push({
        id: s.nextId++,
        text,
        subtext,
        tone,
        age: 0,
        duration: 1.75,
        xOffset: (Math.random() - 0.5) * 32,
        yOffset: 0,
      });
      if (s.callouts.length > 4) s.callouts.shift();
    };

    const clearAllTrafficMeshes = () => {
      const map = meshMapRef.current;
      map.forEach((g) => scene.remove(g));
      map.clear();
    };

    const spawnTrafficRow = () => {
      const s = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
      const progression = Math.min(1, s.distanceMeters / 2500);
      const lanes = [-0.62, 0, 0.62];
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }

      const count = Math.random() < 0.34 + progression * 0.28 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const laneX = lanes[i] + (Math.random() - 0.5) * 0.14;
        const roll = Math.random();
        let kind: TrafficKind = 'sedan';

        if (roll < cfg.lumberRatio) kind = 'lumber_truck';
        else if (roll < cfg.lumberRatio + 0.12) kind = 'oncoming_car';
        else if (roll < cfg.lumberRatio + 0.24) kind = 'oncoming_moto';
        else if (roll < cfg.lumberRatio + 0.36) kind = 'sedan';
        else if (roll < cfg.lumberRatio + 0.44) kind = 'van';
        else if (roll < cfg.lumberRatio + 0.51) kind = 'barrier';
        else if (roll < cfg.lumberRatio + 0.58) kind = 'log';
        else if (roll < cfg.lumberRatio + 0.64) kind = 'cone';
        else if (roll < cfg.lumberRatio + 0.74) kind = 'nitro';
        else if (s.integrity < s.maxIntegrity && roll > 0.9) kind = 'wrench';
        else kind = 'oncoming_car';

        if (
          i === 1 &&
          count === 2 &&
          kind !== 'lumber_truck' &&
          kind !== 'wrench' &&
          kind !== 'nitro' &&
          kind !== 'oncoming_moto' &&
          Math.random() < 0.55
        ) {
          kind = 'lumber_truck';
        }

        const speedMps =
          kind === 'cone' || kind === 'wrench' || kind === 'nitro' || kind === 'barrier' || kind === 'log'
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
        stageReached: s.stage,
        rampsLaunched: s.rampsLaunched,
        stuntsLanded: s.stuntsLanded,
        closeCalls: s.closeCalls,
        bestAirTime: Number(s.bestAirTime.toFixed(2)),
        topSpeedKmh: Math.round(s.topSpeedKmh),
        maxCombo: s.maxCombo,
        integrity: 0,
        maxIntegrity: s.maxIntegrity,
        wipeoutReason: reason,
        isNewBest: finalScore > prevBest,
      });
    };

    const triggerHorn = () => {
      const s = simRef.current;
      if (s.hornCooldown > 0) return;
      s.hornCooldown = 2.8;
      s.hornFlash = 0.32;
      soundEngine.playHorn();

      let nudged = 0;
      for (const ent of s.traffic) {
        if (
          !ent.warned &&
          (ent.kind === 'oncoming_moto' || ent.kind === 'oncoming_car') &&
          ent.z > 8 &&
          ent.z < 92 &&
          Math.abs(ent.x - s.playerX) < 0.45
        ) {
          ent.warned = true;
          const pushDir = ent.x >= s.playerX ? 1 : -1;
          ent.targetX = Math.max(-0.78, Math.min(0.78, ent.x + pushDir * 0.42));
          nudged += 1;
        }
      }
      if (nudged > 0) {
        const bonus = Math.round(110 * nudged * s.combo);
        s.score += bonus;
        s.nitro = Math.min(100, s.nitro + 8 * nudged);
        addCallout('LANE CLEARED!', 'sky', `Horn nudge · +${bonus}`);
      }
    };

    const stepSimulation = (rawDt: number) => {
      const s = simRef.current;
      const cfg = DIFFICULTY_CONFIGS[difficultyRef.current];
      const bikeCfg = BIKE_CONFIGS[bikeRef.current];

      // Slow-motion stunt focus (manual F or touch toggle)
      const wantSlowMo = keys.slowMo || touchRef.current.slowMo;
      s.slowMoActive = wantSlowMo && s.slowMoEnergy > 4;
      if (s.slowMoActive) {
        s.slowMoEnergy = Math.max(0, s.slowMoEnergy - 42 * rawDt);
      } else {
        s.slowMoEnergy = Math.min(100, s.slowMoEnergy + 18 * rawDt);
      }
      const timeScale = s.slowMoActive ? 0.52 : 1.0;
      const dt = rawDt * timeScale;

      if (touchRef.current.stuntTrigger !== s.lastStuntTrigger) {
        s.lastStuntTrigger = touchRef.current.stuntTrigger;
        keys.stuntPressed = true;
      }
      if (touchRef.current.hornTrigger !== s.lastHornTrigger) {
        s.lastHornTrigger = touchRef.current.hornTrigger;
        keys.hornPressed = true;
      }

      if (s.hornCooldown > 0) s.hornCooldown = Math.max(0, s.hornCooldown - rawDt);
      if (s.hornFlash > 0) s.hornFlash = Math.max(0, s.hornFlash - rawDt);
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - rawDt);
      if (keys.hornPressed) {
        keys.hornPressed = false;
        triggerHorn();
      }

      const steerInput =
        (keys.right || touchRef.current.right ? 1 : 0) - (keys.left || touchRef.current.left ? 1 : 0);
      const throttleOn = keys.up || touchRef.current.throttle;
      const brakeOn = keys.down || touchRef.current.brake;
      const wantNitro = keys.nitro || touchRef.current.nitro;
      const wantWheelie = keys.wheelie || touchRef.current.wheelie;

      const isAirborne = s.height > 0.02 || s.vy > 0;
      const maxAllowedSpeed = cfg.maxSpeedKmh + bikeCfg.speedBonus;

      // Nitro Boost
      s.nitroActive = wantNitro && s.nitro > 1 && !brakeOn;
      if (s.nitroActive) {
        if (!s.nitroWasActive) soundEngine.playNitroBurst();
        s.nitro = Math.max(0, s.nitro - bikeCfg.nitroBurnRate * dt);
      } else if (!isAirborne) {
        s.nitro = Math.min(100, s.nitro + 2.2 * dt);
      }
      s.nitroWasActive = s.nitroActive;

      // Wheelie
      s.wheelieActive = wantWheelie && !isAirborne && !brakeOn && s.speedKmh > 46;
      s.wheelieAmount = THREE.MathUtils.damp(s.wheelieAmount, s.wheelieActive ? 1 : 0, 8, rawDt);
      if (s.wheelieActive) {
        const gain = 135 * s.combo * cfg.scoreMultiplier * dt;
        s.score += gain;
        s.wheelieScoreBuffer += gain;
        s.nitro = Math.min(100, s.nitro + 6 * dt);
        if (s.wheelieScoreBuffer >= 180) {
          s.wheelieScoreBuffer = 0;
          addCallout('WHEELIE!', 'sky', '+180 · +Nitro');
        }
      } else {
        s.wheelieScoreBuffer = 0;
      }

      // Slipstream Drafting behind same-direction vehicles
      let isDrafting = false;
      if (!isAirborne && s.speedKmh > 65) {
        for (const ent of s.traffic) {
          if (
            (ent.kind === 'lumber_truck' || ent.kind === 'sedan' || ent.kind === 'van') &&
            !ent.used &&
            ent.z > 5.5 &&
            ent.z < 22 &&
            Math.abs(s.playerX - ent.x) < ent.halfWidth * 0.9
          ) {
            isDrafting = true;
            break;
          }
        }
      }
      s.drafting = isDrafting;
      if (isDrafting) {
        s.nitro = Math.min(100, s.nitro + 11 * dt);
        s.speedKmh += 18 * dt;
        s.draftBuffer += dt;
        if (s.draftBuffer > 1.25) {
          s.draftBuffer = 0;
          s.score += Math.round(120 * s.combo * cfg.scoreMultiplier);
          addCallout('SLIPSTREAM!', 'emerald', '+120 · +Nitro');
        }
      } else {
        s.draftBuffer = 0;
      }

      // Speed physics
      const progressionBoost = Math.min(34, s.distanceMeters * 0.0085);
      const cruiseTarget = cfg.baseSpeedKmh + bikeCfg.speedBonus * 0.45 + progressionBoost;
      const boostCap = s.nitroActive ? maxAllowedSpeed + 55 : maxAllowedSpeed;

      if (!isAirborne) {
        if (s.nitroActive) s.speedKmh += 145 * dt;
        else if (throttleOn) s.speedKmh += (66 + bikeCfg.speedBonus * 0.6) * dt;
        else if (brakeOn) s.speedKmh -= 96 * dt;
        else s.speedKmh += (cruiseTarget - s.speedKmh) * 1.45 * dt;
      } else {
        s.speedKmh -= (s.nitroActive ? -14 : 4.2) * dt;
      }

      s.speedKmh = Math.max(38, Math.min(boostCap, s.speedKmh));
      if (s.speedKmh > s.topSpeedKmh) s.topSpeedKmh = s.speedKmh;
      const playerMps = s.speedKmh / 3.6;

      // Steering
      const steerAccel = (isAirborne ? 2.4 : s.wheelieActive ? 4.8 : 6.9) * bikeCfg.steerMult;
      const maxVx = (isAirborne ? 0.85 : s.wheelieActive ? 1.18 : 1.52) * bikeCfg.steerMult;
      s.playerVx = THREE.MathUtils.damp(s.playerVx, steerInput * maxVx, steerAccel * 1.8, dt);
      s.playerX += s.playerVx * dt;
      s.leanAngle = THREE.MathUtils.damp(s.leanAngle, -s.playerVx * 0.28, 10, dt);
      s.suspDip *= Math.max(0, 1 - 11 * rawDt);

      // Bridge railing check
      if (s.playerX < -0.94 || s.playerX > 0.94) {
        s.playerX = Math.max(-0.92, Math.min(0.92, s.playerX));
        s.playerVx *= -0.35;
        if (!isAirborne && s.invulnTimer <= 0) {
          s.integrity -= 1;
          s.invulnTimer = 1.1;
          s.hitFlash = 0.4;
          s.combo = 1;
          s.shakeTimer = 0.3;
          s.shakeIntensity = 0.35;
          s.speedKmh = Math.max(46, s.speedKmh * 0.72);
          if (s.integrity <= 0) {
            triggerWipeout('Scraped too hard against the green bridge railing');
            return;
          }
          soundEngine.playCrash();
          addCallout('RAIL SCRAPE!', 'red', 'Keep it off the green steel');
        }
      }

      const dz = playerMps * dt;
      s.distanceMeters += dz;
      s.score += dz * 1.65 * cfg.scoreMultiplier * (isAirborne ? 1.55 : s.nitroActive ? 1.4 : 1);

      const newStage = Math.floor(s.distanceMeters / STAGE_DISTANCE) + 1;
      if (newStage > s.stage) {
        s.stage = newStage;
        soundEngine.playStageUp();
        s.nitro = Math.min(100, s.nitro + 35);
        const bonus = Math.round(350 * s.stage * cfg.scoreMultiplier);
        s.score += bonus;
        if (s.stage % 2 === 0 && s.integrity < s.maxIntegrity) {
          s.integrity += 1;
          addCallout(`STAGE ${s.stage}!`, 'emerald', `+${bonus} · +1 Integrity · +Nitro`);
        } else {
          addCallout(`STAGE ${s.stage}!`, 'amber', `+${bonus} · +35% Nitro`);
        }
      }

      // Airborne physics & stunts
      if (isAirborne) {
        s.airTime += dt;
        if (s.airTime > s.bestAirTime) s.bestAirTime = s.airTime;
        s.height += s.vy * dt;
        s.vy -= 14.0 * dt;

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
            s.nitro = Math.min(100, s.nitro + 12);
            s.combo = Math.min(12, s.combo + 1);
            if (s.combo > s.maxCombo) s.maxCombo = s.combo;
            addCallout(`${s.activeStunt.label.toUpperCase()}!`, 'sky', `+${pts} · x${s.combo} · +Nitro`);
            s.activeStunt = null;
            s.stuntTimer = 0;
          }
        }

        if (s.height <= 0) {
          s.height = 0;
          s.vy = 0;
          s.suspDip = 0.28;
          const unfinished = s.activeStunt ? s.stuntTimer / s.activeStunt.duration : 0;
          const badLanding = s.activeStunt !== null && unfinished > 0.3;
          if (badLanding) {
            s.activeStunt = null;
            s.stuntTimer = 0;
            s.integrity -= 1;
            s.invulnTimer = 1.2;
            s.hitFlash = 0.45;
            s.combo = 1;
            s.rampChain = 0;
            s.shakeTimer = 0.38;
            s.shakeIntensity = 0.45;
            if (s.integrity <= 0) {
              triggerWipeout('Botched the mid-air stunt right before touchdown');
              return;
            }
            soundEngine.playLanding(false);
            addCallout('SLOPPY LANDING!', 'red', 'Finish your trick before touching asphalt');
          } else {
            s.activeStunt = null;
            s.stuntTimer = 0;
            const airBonus = Math.round(s.airTime * 225 * s.combo * cfg.scoreMultiplier);
            s.score += airBonus;
            soundEngine.playLanding(true);
            s.shakeTimer = 0.14;
            s.shakeIntensity = 0.12;
            if (s.stuntsQueuedInAir > 0 || s.airTime > 0.85) {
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

      const targetPitch = isAirborne
        ? Math.min(0.38, s.vy * 0.025 + s.height * 0.024)
        : s.wheelieAmount * 0.32 + (s.nitroActive ? 0.05 : throttleOn ? 0.02 : brakeOn ? -0.045 : 0);
      s.pitchAngle = THREE.MathUtils.damp(s.pitchAngle, targetPitch, 8, rawDt);

      if (s.invulnTimer > 0) s.invulnTimer -= rawDt;
      if (s.shakeTimer > 0) s.shakeTimer -= rawDt;

      s.thoughtTimer += rawDt;
      if (s.thoughtTimer > 5.5) {
        s.thoughtTimer = 0;
        s.thoughtIndex = (s.thoughtIndex + 1) % INTRUSIVE_THOUGHTS.length;
      }

      s.spawnTimer -= dt * (playerMps / 19) * cfg.trafficDensity;
      if (s.spawnTimer <= 0) {
        spawnTrafficRow();
        s.spawnTimer = 0.86 + Math.random() * 0.52;
      }

      let closestRampDist = 999;
      const remaining: TrafficEntity[] = [];

      for (const ent of s.traffic) {
        if (ent.warned) {
          ent.x = THREE.MathUtils.damp(ent.x, ent.targetX, 5, dt);
        } else if (difficultyRef.current !== 'chill' && ent.kind === 'sedan' && ent.z > 28 && ent.z < 90) {
          ent.x = THREE.MathUtils.damp(ent.x, ent.targetX, 1.5, dt);
        }

        const relSpeed = playerMps - ent.speed;
        ent.z -= relSpeed * dt;
        ent.wobblePhase += dt * 4.5;

        if (ent.kind === 'lumber_truck' && !ent.used && ent.z > 0) {
          closestRampDist = Math.min(closestRampDist, ent.z);
        }

        const dx = Math.abs(s.playerX - ent.x);
        const hitWidth = ent.halfWidth + 0.095;

        if (
          !ent.nearMissScored &&
          ent.kind !== 'lumber_truck' &&
          ent.kind !== 'wrench' &&
          ent.kind !== 'nitro' &&
          ent.z < 1.6 &&
          ent.z > -1.6 &&
          s.height < 0.85 &&
          dx >= hitWidth &&
          dx < hitWidth + 0.17 &&
          s.speedKmh > 88
        ) {
          ent.nearMissScored = true;
          s.closeCalls += 1;
          s.nitro = Math.min(100, s.nitro + 16);
          const bonus = Math.round(90 * s.combo * cfg.scoreMultiplier);
          s.score += bonus;
          soundEngine.playNearMiss();
          addCallout('CLOSE CALL', 'amber', `+${bonus} · +16% Nitro`);
        }

        if (ent.z <= 2.4 && ent.z >= -ent.length * 0.55 && dx < hitWidth) {
          if (ent.kind === 'wrench') {
            ent.used = true;
            s.integrity = Math.min(s.maxIntegrity, s.integrity + 1);
            s.score += 200;
            soundEngine.playPickup();
            addCallout('BIKE REPAIRED', 'emerald', '+1 Integrity · +200');
          } else if (ent.kind === 'nitro') {
            ent.used = true;
            s.nitro = Math.min(100, s.nitro + 45);
            s.score += 150;
            soundEngine.playPickup();
            addCallout('NITRO REFILL!', 'sky', '+45% Nitro · +150');
          } else if (ent.kind === 'lumber_truck' && !ent.used) {
            if (s.height <= 3.9) {
              ent.used = true;
              const perfectCenter = dx < ent.halfWidth * 0.56;
              const speedFactor = Math.max(0.85, s.speedKmh / 75);
              const nitroLaunchBonus = s.nitroActive ? 1.18 : 1.0;
              s.vy =
                (perfectCenter ? 10.6 : 8.5) * Math.min(1.48, speedFactor) * bikeCfg.jumpBoost * nitroLaunchBonus;
              s.height = Math.max(s.height, 0.3);
              s.speedKmh = Math.min(boostCap, s.speedKmh + (perfectCenter ? 22 : 12));
              s.rampsLaunched += 1;
              s.rampChain += 1;
              s.nitro = Math.min(100, s.nitro + (perfectCenter ? 22 : 12));
              s.combo = Math.min(12, s.combo + (perfectCenter ? 1 : 0));
              if (s.combo > s.maxCombo) s.maxCombo = s.combo;

              const launchPts = Math.round(
                (perfectCenter ? 360 : 210) * s.rampChain * cfg.scoreMultiplier * (s.nitroActive ? 1.3 : 1)
              );
              s.score += launchPts;
              soundEngine.playPlankLaunch(perfectCenter);
              s.shakeTimer = 0.2;
              s.shakeIntensity = 0.2;

              if (s.rampChain > 1) {
                addCallout(`RAMP CHAIN x${s.rampChain}!`, 'amber', `+${launchPts} · Pull a trick!`);
              } else {
                addCallout(
                  perfectCenter ? (s.nitroActive ? 'NITRO PLANK LAUNCH!' : 'PERFECT PLANK LAUNCH!') : 'WOBBLE LAUNCH!',
                  perfectCenter ? 'amber' : 'sky',
                  `+${launchPts} · Space for stunts`
                );
              }
            }
          } else if (ent.kind !== 'lumber_truck') {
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
              s.hitFlash = 0.55;
              s.combo = 1;
              s.rampChain = 0;
              s.speedKmh = Math.max(44, s.speedKmh * 0.6);
              s.shakeTimer = 0.36;
              s.shakeIntensity = 0.5;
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
                  nitro: 'Nitro pickup',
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
          remaining.push(ent);
        } else if (ent.used && ent.kind === 'lumber_truck' && ent.z > -8) {
          remaining.push(ent);
        }
      }
      s.traffic = remaining;

      const targetTemptation = closestRampDist < 62 ? Math.max(0.25, 1 - closestRampDist / 62) : 0.15;
      s.temptationLevel = THREE.MathUtils.damp(s.temptationLevel, targetTemptation, 4, rawDt);

      s.callouts = s.callouts.filter((c) => {
        c.age += rawDt;
        c.yOffset -= 26 * rawDt;
        return c.age < c.duration;
      });

      soundEngine.updateEngine(s.speedKmh, throttleOn, isAirborne, s.nitroActive, s.wheelieActive);
    };

    const syncScene = (nowSec: number, rawDt: number) => {
      const s = simRef.current;
      const bikeCfg = BIKE_CONFIGS[bikeRef.current];

      // Update bike colors & weather when user changes menu selectors
      if (lastBikeId !== bikeRef.current) {
        lastBikeId = bikeRef.current;
        bikeRig.updateColors(bikeCfg);
      }
      applyWeather(weatherRef.current);

      // Scroll asphalt & curbs seamlessly
      const scrollTexOffset = (s.distanceMeters / roadLen) * 14;
      asphaltDry.map.offset.y = -scrollTexOffset;
      asphaltDry.bumpMap.offset.y = -scrollTexOffset * 2;
      asphaltDry.roughnessMap.offset.y = -scrollTexOffset;
      asphaltWet.map.offset.y = -scrollTexOffset;
      asphaltWet.bumpMap.offset.y = -scrollTexOffset * 2;
      asphaltWet.roughnessMap.offset.y = -scrollTexOffset;
      curbTex.offset.y = -(s.distanceMeters / roadLen) * 18;

      // Scroll bridge railing posts & lampposts
      const totalSpan = propCount * propSpacing;
      const scrollDist = s.distanceMeters % totalSpan;
      for (let i = 0; i < propCount; i++) {
        let pz = 22 - i * propSpacing + scrollDist;
        while (pz > 24) pz -= totalSpan;
        postGroupList[i].position.z = pz;
      }

      // Rain particles fall
      if (rainPoints.visible) {
        const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const moveZ = (s.speedKmh / 3.6) * rawDt * 1.4;
        for (let i = 0; i < rainCount; i++) {
          arr[i * 3 + 1] -= 24 * rawDt;
          arr[i * 3 + 2] += moveZ;
          if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 17;
          if (arr[i * 3 + 2] > 6) arr[i * 3 + 2] = -46;
        }
        attr.needsUpdate = true;
      }

      // Update player bike 3D transform & stunts
      const isFpv = cameraModeRef.current === 'fpv';
      bikeRig.riderGroup.visible = !isFpv;

      let stuntRoll = 0;
      let stuntBarSpin = 0;
      let handsOff = false;
      if (s.activeStunt) {
        const p = Math.min(1, s.stuntTimer / s.activeStunt.duration);
        if (s.activeStunt.type === 'NO_HANDER') handsOff = true;
        else if (s.activeStunt.type === 'SUPERMAN') handsOff = true;
        else if (s.activeStunt.type === 'BARSPIN') stuntBarSpin = p * Math.PI * 2;
        else if (s.activeStunt.type === 'TWIST_360') stuntRoll = p * Math.PI * 2;
      }
      bikeRig.handsGroup.visible = !handsOff;

      const worldX = s.playerX * ROAD_HALF_WORLD * 0.88;
      bikeRig.root.position.set(worldX, s.height - s.suspDip * 0.5, 0);
      bikeRig.bodyGroup.rotation.z = s.leanAngle + stuntRoll;
      bikeRig.bodyGroup.rotation.x = s.pitchAngle;
      bikeRig.steerGroup.rotation.y = -s.playerVx * 0.14 + stuntBarSpin;
      bikeRig.keyFob.rotation.z = s.playerVx * -0.45 + Math.sin(nowSec * 12) * 0.08;

      const spinRate = (s.speedKmh / 3.6) * rawDt * 2.8;
      bikeRig.frontWheel.rotation.x -= spinRate;
      bikeRig.rearWheel.rotation.x -= spinRate;

      // Nitro exhaust flames
      bikeRig.flameLeft.visible = s.nitroActive;
      bikeRig.flameRight.visible = s.nitroActive;
      if (s.nitroActive) {
        const flick = 0.8 + Math.random() * 0.65;
        bikeRig.flameLeft.scale.set(1, flick, 1);
        bikeRig.flameRight.scale.set(1, flick, 1);
      }

      // Live digital LCD dash texture (~15fps)
      if (nowSec - s.lastDashSync > 0.065) {
        s.lastDashSync = nowSec;
        const gear = Math.min(6, Math.max(1, Math.floor((s.speedKmh - 22) / 30) + 1));
        dashCluster.update(bikeCfg, s.speedKmh, gear, s.nitro, s.temptationLevel, s.nitroActive);
      }

      // Camera positioning (smooth damped FPV cockpit vs Third-Person Chase Cam!)
      const shakeX = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeIntensity : 0;
      const shakeY = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeIntensity : 0;
      const targetFov = s.nitroActive ? 80 : 66 + Math.min(10, (s.speedKmh - 60) / 16);
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, rawDt);
      camera.updateProjectionMatrix();

      if (isFpv) {
        _camPosTarget.set(
          worldX + shakeX * 0.35,
          1.46 + s.height + s.wheelieAmount * 0.16 - s.suspDip * 0.3 + shakeY * 0.35,
          0.12
        );
        _camLookTarget.set(
          worldX - s.playerVx * 0.6,
          1.12 + s.height + s.pitchAngle * 2.2,
          -22
        );
        camera.position.lerp(_camPosTarget, Math.min(1, 18 * rawDt));
        camera.lookAt(_camLookTarget);
        camera.rotation.z = s.leanAngle * 0.38;
      } else {
        _camPosTarget.set(
          worldX * 0.92 + shakeX,
          2.65 + s.height * 0.92 + shakeY,
          5.35 + (s.nitroActive ? 0.55 : 0)
        );
        _camLookTarget.set(worldX, 1.15 + s.height * 0.88, -14);
        camera.position.lerp(_camPosTarget, Math.min(1, 10 * rawDt));
        camera.lookAt(_camLookTarget);
        camera.rotation.z = s.leanAngle * 0.15;
      }

      // Sync traffic entity meshes
      const map = meshMapRef.current;
      const activeIds = new Set<number>();
      for (const ent of s.traffic) {
        activeIds.add(ent.id);
        let mesh = map.get(ent.id);
        if (!mesh) {
          mesh = createTrafficMesh(ent.kind, ent.color, sharedMats);
          scene.add(mesh);
          map.set(ent.id, mesh);
        }
        mesh.position.set(ent.x * ROAD_HALF_WORLD * 0.92, 0, -ent.z);

        const spinner = mesh.getObjectByName('spinner');
        if (spinner) {
          spinner.rotation.y = nowSec * 2.8;
          spinner.position.y = 0.82 + Math.sin(nowSec * 5) * 0.12;
        }
        const chev = mesh.getObjectByName('rampChevron') as THREE.Mesh | undefined;
        if (chev) {
          chev.visible = !ent.used && ent.z < 58 && ent.z > 2;
          const m = chev.material as THREE.MeshBasicMaterial;
          m.opacity = 0.45 + Math.sin(nowSec * 9) * 0.4;
        }
      }
      map.forEach((mesh, id) => {
        if (!activeIds.has(id)) {
          scene.remove(mesh);
          map.delete(id);
        }
      });
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastCleanupSig = sceneCleanupSignalRef.current;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (lastCleanupSig !== sceneCleanupSignalRef.current) {
        lastCleanupSig = sceneCleanupSignalRef.current;
        clearAllTrafficMeshes();
      }

      if (gameStateRef.current === 'PLAYING' && !simRef.current.ended) {
        stepSimulation(rawDt);
      }

      syncScene(now / 1000, rawDt);
      renderer.render(scene, camera);

      if (now - simRef.current.lastHudSync > 65) {
        simRef.current.lastHudSync = now;
        const s = simRef.current;
        const gear = Math.min(6, Math.max(1, Math.floor((s.speedKmh - 22) / 30) + 1));
        setCalloutsView([...s.callouts]);
        onHudUpdateRef.current({
          score: Math.round(s.score),
          bestScore: Math.max(bestScoreRef.current, Math.round(s.score)),
          distanceMeters: Math.round(s.distanceMeters),
          stage: s.stage,
          speedKmh: Math.round(s.speedKmh),
          gear,
          combo: s.combo,
          closeCalls: s.closeCalls,
          integrity: s.integrity,
          maxIntegrity: s.maxIntegrity,
          nitro: Math.round(s.nitro),
          nitroActive: s.nitroActive,
          wheelieActive: s.wheelieActive,
          drafting: s.drafting,
          slowMoActive: s.slowMoActive,
          hornReady: s.hornCooldown <= 0,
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

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      clearAllTrafficMeshes();
      envTex.dispose();
      skyTex.dispose();
      asphaltDry.map.dispose();
      asphaltDry.bumpMap.dispose();
      asphaltDry.roughnessMap.dispose();
      asphaltWet.map.dispose();
      asphaltWet.bumpMap.dispose();
      asphaltWet.roughnessMap.dispose();
      curbTex.dispose();
      woodPlankTex.dispose();
      barkTex.dispose();
      barrierStripeTex.dispose();
      signTex.dispose();
      contactShadowTex.dispose();
      dashCluster.texture.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const hitFlashOpacity = Math.min(0.45, simRef.current.hitFlash);

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      <div ref={mountRef} className="h-full w-full" />

      {/* Semantic floating callouts */}
      <div className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex flex-col items-center gap-1 px-4">
        {calloutsView.map((c) => {
          const p = c.age / c.duration;
          const opacity = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
          const color =
            c.tone === 'amber'
              ? 'text-amber-300'
              : c.tone === 'sky'
                ? 'text-sky-300'
                : c.tone === 'emerald'
                  ? 'text-emerald-300'
                  : 'text-red-400';
          return (
            <div
              key={c.id}
              style={{ opacity, transform: `translate3d(${c.xOffset}px, ${c.yOffset * 0.45}px, 0)` }}
              className="text-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            >
              <div className={`font-display text-xl font-extrabold tracking-tight sm:text-2xl ${color}`}>
                {c.text}
              </div>
              {c.subtext && <div className="text-xs font-semibold text-white">{c.subtext}</div>}
            </div>
          );
        })}
      </div>

      {/* Hit vignette flash */}
      {hitFlashOpacity > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 bg-red-600 transition-opacity duration-75"
          style={{ opacity: hitFlashOpacity }}
        />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/95 p-6 text-center">
          <div>
            <p className="font-display text-xl font-bold text-white">3D graphics paused</p>
            <p className="mt-2 text-sm text-slate-400">
              Restoring WebGL context. Please wait a moment or reload the page.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
