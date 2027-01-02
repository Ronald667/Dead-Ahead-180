import * as THREE from 'three';
import { BikeConfig, TrafficKind } from '../types/game';

export interface SharedTrafficMaterials {
  woodPlankMat: THREE.MeshStandardMaterial;
  barkMat: THREE.MeshStandardMaterial;
  logEndMat: THREE.MeshStandardMaterial;
  barrierStripeMat: THREE.MeshStandardMaterial;
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  headLightMat: THREE.MeshStandardMaterial;
  headBeamMat: THREE.MeshBasicMaterial;
  contactShadowTex: THREE.CanvasTexture;
}

export interface PlayerBikeRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  steerGroup: THREE.Group;
  riderGroup: THREE.Group;
  handsGroup: THREE.Group;
  keyFob: THREE.Mesh;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  paintMat: THREE.MeshPhysicalMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  headlight: THREE.SpotLight;
  updateColors: (cfg: BikeConfig) => void;
}

export function createWheelAssembly(
  radius: number,
  width: number,
  tireMat: THREE.MeshStandardMaterial,
  rimMat: THREE.MeshStandardMaterial
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, width * 0.42, 12, 24), tireMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width * 0.6, 12), rimMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.025, 18), rimMat);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = width * 0.24;
  wheel.add(disc);

  // 5 alloy spokes
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, radius * 0.72, 0.045), rimMat);
    spoke.rotation.x = (i / 5) * Math.PI * 2;
    spoke.position.y = 0;
    wheel.add(spoke);
  }
  return wheel;
}

export function createPlayerMotorcycleRig(
  bikeCfg: BikeConfig,
  dashTexture: THREE.CanvasTexture,
  isSoftwareGl: boolean
): PlayerBikeRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.75 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.96 });

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(bikeCfg.tankSecondary),
    metalness: 0.68,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const stripeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bikeCfg.stripeColor),
    roughness: 0.28,
    metalness: 0.35,
    emissive: new THREE.Color(bikeCfg.stripeColor),
    emissiveIntensity: 0.18,
  });

  const gloveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bikeCfg.gloveColor),
    roughness: 0.72,
    metalness: 0.05,
  });

  // Wheels (grounded so bottom touches y = 0)
  const rearWheel = createWheelAssembly(0.36, 0.24, tireMat, rimMat);
  rearWheel.position.set(0, 0.36, 0.74);
  bodyGroup.add(rearWheel);

  const frontWheel = createWheelAssembly(0.34, 0.18, tireMat, rimMat);
  frontWheel.position.set(0, 0.34, -0.76);
  bodyGroup.add(frontWheel);

  // Rear swingarm & engine block
  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.85), darkMetal);
  swingarm.position.set(0, 0.38, 0.4);
  swingarm.castShadow = true;
  bodyGroup.add(swingarm);

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.62), frameMat);
  engine.position.set(0, 0.56, 0.05);
  engine.castShadow = true;
  bodyGroup.add(engine);

  // Sculpted Fuel Tank
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), paintMat);
  tank.scale.set(0.95, 0.74, 1.55);
  tank.position.set(0, 0.94, -0.14);
  tank.castShadow = true;
  bodyGroup.add(tank);

  // Tank racing accent stripes
  [-0.22, 0.22].forEach((side) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.56), stripeMat);
    strip.position.set(side, 0.98, -0.16);
    strip.rotation.y = side > 0 ? 0.18 : -0.18;
    bodyGroup.add(strip);
  });

  // Tail cowl & saddle seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.56), new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.92 }));
  seat.position.set(0, 0.84, 0.34);
  bodyGroup.add(seat);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.48), paintMat);
  tail.position.set(0, 0.93, 0.76);
  tail.rotation.x = 0.26;
  tail.castShadow = true;
  bodyGroup.add(tail);

  const tailLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.055, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 })
  );
  tailLed.position.set(0, 0.96, 0.99);
  bodyGroup.add(tailLed);

  // Dual Exhaust Pipes + Nitro Flame Cones
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const flameLeft = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 10), flameMat);
  const flameRight = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 10), flameMat);
  flameLeft.rotation.x = Math.PI / 2;
  flameRight.rotation.x = Math.PI / 2;
  flameLeft.visible = false;
  flameRight.visible = false;

  [-0.22, 0.22].forEach((side, idx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.78, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2 + 0.16;
    pipe.position.set(side, 0.46, 0.56);
    bodyGroup.add(pipe);

    const flame = idx === 0 ? flameLeft : flameRight;
    flame.position.set(side, 0.54, 1.12);
    bodyGroup.add(flame);
  });

  // Steering / Cockpit Assembly (pivots slightly on steer + barspin stunt!)
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0, 0.98, -0.44);
  bodyGroup.add(steerGroup);

  // Twin front forks
  [-0.12, 0.12].forEach((fx) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.76, 10), chromeMat);
    fork.position.set(fx, -0.34, -0.18);
    fork.rotation.x = 0.4;
    steerGroup.add(fork);
  });

  // Front nose cowl & headlight lens
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), paintMat);
  cowl.position.set(0, 0.02, -0.22);
  steerGroup.add(cowl);

  const windscreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.22),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    })
  );
  windscreen.position.set(0, 0.2, -0.21);
  windscreen.rotation.x = -0.58;
  steerGroup.add(windscreen);

  // Real bike headlight beam
  const headlight = new THREE.SpotLight(0xfff7ed, 0, 58, Math.PI / 5, 0.55, 1.4);
  headlight.position.set(0, 0.02, -0.36);
  headlight.target.position.set(0, -1.6, -24);
  steerGroup.add(headlight);
  steerGroup.add(headlight.target);

  // Triple clamp + ignition cylinder + swaying key fob
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.032, 0.12), rimMat);
  clamp.position.set(0, 0.06, -0.02);
  steerGroup.add(clamp);

  const ignition = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 14), darkMetal);
  ignition.position.set(0, 0.08, -0.01);
  steerGroup.add(ignition);

  const keyFob = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.012), stripeMat);
  keyFob.position.set(0, 0.045, 0.03);
  steerGroup.add(keyFob);

  // Handlebars + Grips + Switch Housings + Red Kill Switch + Levers
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.78, 12), darkMetal);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.1, 0.02);
  steerGroup.add(bar);

  [-1, 1].forEach((side) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 12), tireMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.34, 0.1, 0.025);
    steerGroup.add(grip);

    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.068, 0.068), frameMat);
    sw.position.set(side * 0.23, 0.1, 0.02);
    steerGroup.add(sw);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.014, 0.018), rimMat);
    lever.position.set(side * 0.31, 0.1, -0.035);
    steerGroup.add(lever);

    // Mirrors on stalks
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), darkMetal);
    stalk.position.set(side * 0.21, 0.19, -0.01);
    stalk.rotation.z = side * -0.4;
    steerGroup.add(stalk);

    const mirrorBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.058, 0.025), darkMetal);
    mirrorBody.position.set(side * 0.26, 0.26, -0.02);
    mirrorBody.rotation.z = side * -0.14;
    steerGroup.add(mirrorBody);

    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.095, 0.044),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, metalness: 0.96, roughness: 0.05 })
    );
    mirrorGlass.position.set(side * 0.26, 0.26, -0.006);
    mirrorGlass.rotation.z = side * -0.14;
    steerGroup.add(mirrorGlass);
  });

  // Iconic Red Kill Switch (from photo!)
  const killSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.03, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, emissive: 0x7f1d1d, emissiveIntensity: 0.4 })
  );
  killSwitch.position.set(0.228, 0.112, 0.052);
  steerGroup.add(killSwitch);

  // Live 3D Instrument Cluster (CanvasTexture updated per frame)
  const dashHousing = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.115, 0.06), frameMat);
  dashHousing.position.set(0, 0.145, -0.125);
  dashHousing.rotation.x = -0.38;
  steerGroup.add(dashHousing);

  const dashFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.27, 0.102),
    new THREE.MeshBasicMaterial({ map: dashTexture })
  );
  dashFace.position.set(0, 0.148, -0.093);
  dashFace.rotation.x = -0.38;
  steerGroup.add(dashFace);

  // Rider Hands on Grips (hidden during NO_HANDER / SUPERMAN stunts)
  const handsGroup = new THREE.Group();
  [-1, 1].forEach((side) => {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), gloveMat);
    hand.scale.set(1.25, 0.85, 1.0);
    hand.position.set(side * 0.34, 0.11, 0.035);
    handsGroup.add(hand);
  });
  steerGroup.add(handsGroup);

  // Articulated Rider Body & Helmet (shown in Third-Person Chase view, hidden in FPV)
  const riderGroup = new THREE.Group();
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.08 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), jacketMat);
  torso.position.set(0, 1.24, 0.22);
  torso.rotation.x = -0.36;
  torso.castShadow = !isSoftwareGl;
  riderGroup.add(torso);

  // Reflective stripe on rider jacket back
  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.02), stripeMat);
  backStripe.position.set(0, 1.32, 0.34);
  backStripe.rotation.x = -0.36;
  riderGroup.add(backStripe);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 16, 14),
    new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.16, metalness: 0.12, clearcoat: 1.0 })
  );
  helmet.position.set(0, 1.62, 0.06);
  helmet.castShadow = !isSoftwareGl;
  riderGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.09, 0.14),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, metalness: 0.92 })
  );
  visor.position.set(0, 1.62, -0.06);
  riderGroup.add(visor);

  // Rider arms reaching toward handlebars
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.56, 10), jacketMat);
    arm.position.set(side * 0.26, 1.22, -0.1);
    arm.rotation.x = Math.PI / 2 - 0.32;
    arm.rotation.z = side * 0.18;
    riderGroup.add(arm);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.24), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
    leg.position.set(side * 0.22, 0.72, 0.18);
    leg.rotation.x = -0.25;
    riderGroup.add(leg);
  });

  bodyGroup.add(riderGroup);

  const updateColors = (cfg: BikeConfig) => {
    paintMat.color.set(cfg.tankSecondary);
    stripeMat.color.set(cfg.stripeColor);
    stripeMat.emissive.set(cfg.stripeColor);
    gloveMat.color.set(cfg.gloveColor);
  };

  return {
    root,
    bodyGroup,
    steerGroup,
    riderGroup,
    handsGroup,
    keyFob,
    frontWheel,
    rearWheel,
    flameLeft,
    flameRight,
    paintMat,
    stripeMat,
    gloveMat,
    headlight,
    updateColors,
  };
}

export function createTrafficMesh(
  kind: TrafficKind,
  colorHex: string,
  mats: SharedTrafficMaterials
): THREE.Group {
  const group = new THREE.Group();

  const addShadow = (w: number, l: number) => {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, l),
      new THREE.MeshBasicMaterial({
        map: mats.contactShadowTex,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    group.add(sh);
  };

  if (kind === 'lumber_truck') {
    addShadow(2.7, 6.8);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.45,
      roughness: 0.28,
      clearcoat: 0.8,
    });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.35, roughness: 0.5 });

    // 4 wheels
    [
      [-0.95, 1.9],
      [0.95, 1.9],
      [-0.95, -1.8],
      [0.95, -1.8],
    ].forEach(([wx, wz]) => {
      const w = createWheelAssembly(0.42, 0.28, mats.tireMat, mats.rimMat);
      w.position.set(wx, 0.42, wz);
      group.add(w);
    });

    // Lower pickup body & cargo bed
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.72, 3.2), bedMat);
    bed.position.set(0, 0.92, 1.1);
    bed.castShadow = true;
    bed.receiveShadow = true;
    group.add(bed);

    const tailgate = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.68, 0.14), bodyMat);
    tailgate.position.set(0, 0.9, 2.66);
    tailgate.castShadow = true;
    group.add(tailgate);

    // Cab + rear window
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.28, 2.45), bodyMat);
    cab.position.set(0, 1.22, -1.4);
    cab.castShadow = true;
    group.add(cab);

    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.52), mats.glassMat);
    rearGlass.position.set(0, 1.48, -0.16);
    group.add(rearGlass);

    // Chrome bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.2, 0.22), mats.chromeMat);
    bumper.position.set(0, 0.48, 2.75);
    group.add(bumper);

    // Red LED taillights
    [-0.86, 0.86].forEach((lx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.08), mats.tailLightMat);
      tl.position.set(lx, 0.96, 2.73);
      group.add(tl);
    });

    // ICONIC 7 WOODEN PLANK RAMP leaning off tailgate down to asphalt!
    const rampGroup = new THREE.Group();
    const plankCount = 7;
    const totalW = 1.62;
    const plankW = totalW / plankCount - 0.025;
    for (let i = 0; i < plankCount; i++) {
      const px = (i - (plankCount - 1) / 2) * (totalW / plankCount);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(plankW, 0.11, 4.9), mats.woodPlankMat);
      plank.position.set(px, 0, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      rampGroup.add(plank);
    }

    // Dark hemp cross-tie straps binding the lumber bundle
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.95 });
    const strap1 = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.08, 0.16, 0.12), ropeMat);
    strap1.position.set(0, 0.02, -0.7);
    const strap2 = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.08, 0.16, 0.12), ropeMat);
    strap2.position.set(0, 0.02, 0.4);
    strap2.rotation.y = 0.09;
    rampGroup.add(strap1, strap2);

    // Angle ramp from asphalt (z ≈ +4.4) up onto truck roof/tailgate (z ≈ +0.4)
    rampGroup.position.set(0, 1.38, 2.45);
    rampGroup.rotation.x = 0.54;
    group.add(rampGroup);

    // Subtle amber guide chevron plane lying on the planks
    const chev = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.3, 3),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
      })
    );
    chev.rotation.x = -Math.PI / 2 + 0.54;
    chev.rotation.z = Math.PI / 2;
    chev.position.set(0, 0.92, 3.35);
    chev.name = 'rampChevron';
    group.add(chev);
  } else if (kind === 'sedan' || kind === 'van') {
    const isVan = kind === 'van';
    addShadow(isVan ? 2.5 : 2.2, isVan ? 5.6 : 4.6);
    const paint = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      metalness: 0.62,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const w = isVan ? 2.05 : 1.88;
    const h = isVan ? 1.85 : 0.72;
    const l = isVan ? 5.1 : 4.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), paint);
    body.position.set(0, 0.34 + h / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    if (!isVan) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 2.15), paint);
      cabin.position.set(0, 1.32, 0.15);
      cabin.castShadow = true;
      group.add(cabin);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.44), mats.glassMat);
      glass.position.set(0, 1.32, 1.24);
      group.add(glass);
    } else {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.56), mats.glassMat);
      glass.position.set(0, 1.62, l / 2 + 0.01);
      group.add(glass);
    }

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    plate.position.set(0, 0.56, l / 2 + 0.015);
    group.add(plate);

    [
      [-w * 0.46, l * 0.32],
      [w * 0.46, l * 0.32],
      [-w * 0.46, -l * 0.32],
      [w * 0.46, -l * 0.32],
    ].forEach(([wx, wz]) => {
      const wh = createWheelAssembly(0.35, 0.22, mats.tireMat, mats.rimMat);
      wh.position.set(wx, 0.35, wz);
      group.add(wh);
    });

    [-w * 0.36, w * 0.36].forEach((lx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.06), mats.tailLightMat);
      tl.position.set(lx, 0.78, l / 2 + 0.01);
      group.add(tl);
    });
  } else if (kind === 'oncoming_car') {
    addShadow(2.2, 4.6);
    const paint = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      metalness: 0.65,
      roughness: 0.2,
      clearcoat: 1.0,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 4.2), paint);
    body.position.set(0, 0.7, 0);
    body.castShadow = true;
    group.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 2.1), paint);
    cabin.position.set(0, 1.32, -0.1);
    cabin.castShadow = true;
    group.add(cabin);

    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.48), mats.glassMat);
    windshield.position.set(0, 1.32, 0.96);
    group.add(windshield);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.06), mats.chromeMat);
    grille.position.set(0, 0.62, 2.12);
    group.add(grille);

    [
      [-0.86, 1.3],
      [0.86, 1.3],
      [-0.86, -1.3],
      [0.86, -1.3],
    ].forEach(([wx, wz]) => {
      const wh = createWheelAssembly(0.35, 0.22, mats.tireMat, mats.rimMat);
      wh.position.set(wx, 0.35, wz);
      group.add(wh);
    });

    // Dual oncoming headlights + volumetric beam cones
    [-0.68, 0.68].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.07), mats.headLightMat);
      hl.position.set(lx, 0.72, 2.12);
      group.add(hl);

      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.65, 5.5, 12, 1, true), mats.headBeamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(lx, 0.62, 4.8);
      group.add(beam);
    });
  } else if (kind === 'oncoming_moto') {
    addShadow(0.95, 2.3);
    const front = createWheelAssembly(0.32, 0.16, mats.tireMat, mats.rimMat);
    front.position.set(0, 0.32, 0.65);
    const rear = createWheelAssembly(0.32, 0.18, mats.tireMat, mats.rimMat);
    rear.position.set(0, 0.32, -0.65);
    group.add(front, rear);

    const fairing = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.44, 0.85),
      new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colorHex), metalness: 0.6, roughness: 0.22, clearcoat: 1 })
    );
    fairing.position.set(0, 0.78, 0.38);
    fairing.castShadow = true;
    group.add(fairing);

    const rider = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.62, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 })
    );
    rider.position.set(0, 1.15, -0.05);
    group.add(rider);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.15, clearcoat: 1 })
    );
    helmet.position.set(0, 1.56, 0.05);
    group.add(helmet);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mats.headLightMat);
    hl.position.set(0, 0.84, 0.82);
    group.add(hl);

    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.55, 5.2, 12, 1, true), mats.headBeamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(0, 0.72, 3.4);
    group.add(beam);
  } else if (kind === 'barrier') {
    addShadow(2.2, 0.85);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.42 });
    [-0.78, 0.78].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.1, 0.45), legMat);
      leg.position.set(lx, 0.55, 0);
      leg.castShadow = true;
      group.add(leg);
    });
    [0.52, 0.9].forEach((py) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, 0.08), mats.barrierStripeMat);
      plank.position.set(0, py, 0);
      plank.castShadow = true;
      group.add(plank);
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
    });
    [-0.78, 0.78].forEach((bx) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), beaconMat);
      b.position.set(bx, 1.16, 0);
      b.name = 'beacon';
      group.add(b);
    });
  } else if (kind === 'log') {
    addShadow(2.3, 0.95);
    const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 2.25, 16), [
      mats.barkMat,
      mats.logEndMat,
      mats.logEndMat,
    ]);
    logMesh.rotation.z = Math.PI / 2;
    logMesh.position.y = 0.27;
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;
    group.add(logMesh);
  } else if (kind === 'cone') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), mats.tireMat);
    base.position.y = 0.04;
    group.add(base);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.72, 14),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48 })
    );
    cone.position.y = 0.4;
    cone.castShadow = true;
    group.add(cone);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.14, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xf8fafc, emissiveIntensity: 0.25 })
    );
    band.position.y = 0.48;
    group.add(band);
  } else if (kind === 'wrench') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.08, 12, 24),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.2 })
    );
    ring.position.y = 0.78;
    ring.name = 'spinner';
    group.add(ring);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.12), new THREE.MeshBasicMaterial({ color: 0xecfdf5 }));
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.12), new THREE.MeshBasicMaterial({ color: 0xecfdf5 }));
    bar1.position.y = 0.78;
    bar2.position.y = 0.78;
    group.add(bar1, bar2);
  } else if (kind === 'nitro') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.85, 16),
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        metalness: 0.75,
        roughness: 0.16,
        clearcoat: 1,
      })
    );
    body.position.y = 0.82;
    body.name = 'spinner';
    group.add(body);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 })
    );
    cap.position.y = 1.32;
    group.add(cap);
  }

  return group;
}
