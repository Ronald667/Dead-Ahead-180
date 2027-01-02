import * as THREE from 'three';
import { BikeConfig, WeatherId } from '../types/game';

export interface AsphaltTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createAsphaltTextures(maxAnisotropy: number, isWet: boolean): AsphaltTextureSet {
  const size = 512;

  // Color albedo canvas (full 3-lane bridge width across X, repeating segment along Y)
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  ctx.fillStyle = isWet ? '#2c3440' : '#586270';
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral aggregate noise
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const bright = Math.random() > 0.48;
    const alpha = bright ? 0.06 + Math.random() * 0.07 : 0.08 + Math.random() * 0.1;
    ctx.fillStyle = bright ? `rgba(226,232,240,${alpha})` : `rgba(15,23,42,${alpha})`;
    ctx.fillRect(x, y, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
  }

  // Dark tire wear tracks in 3 lanes
  const wearPositions = [0.14, 0.23, 0.45, 0.55, 0.77, 0.86];
  wearPositions.forEach((p) => {
    const gx = p * size;
    const g = ctx.createLinearGradient(gx - 18, 0, gx + 18, 0);
    g.addColorStop(0, 'rgba(15,23,42,0)');
    g.addColorStop(0.5, isWet ? 'rgba(9,13,22,0.42)' : 'rgba(15,23,42,0.22)');
    g.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - 18, 0, 36, size);
  });

  // Subtle tar crack / expansion joint across top
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(size, 12);
  ctx.stroke();

  // Solid yellow right shoulder line (matches photo)
  ctx.fillStyle = isWet ? '#eab308' : '#facc15';
  ctx.fillRect(size * 0.945, 0, size * 0.016, size);

  // Subtle white left shoulder line
  ctx.fillStyle = 'rgba(248,250,252,0.72)';
  ctx.fillRect(size * 0.038, 0, size * 0.012, size);

  // Dashed white 3-lane dividers
  ctx.fillStyle = isWet ? 'rgba(226,232,240,0.75)' : 'rgba(248,250,252,0.92)';
  [0.335, 0.665].forEach((div) => {
    const dx = size * div - size * 0.009;
    ctx.fillRect(dx, 32, size * 0.018, 175);
    ctx.fillRect(dx, 288, size * 0.018, 175);
  });

  // Iconic red stripe in left lane (from origin bridge photo)
  ctx.fillStyle = 'rgba(239,68,68,0.85)';
  ctx.fillRect(size * 0.195, 110, size * 0.022, 95);

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 90 + Math.floor(Math.random() * 85);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 28);
  bumpMap.anisotropy = maxAnisotropy;

  // Roughness map (puddles are dark/glossy in rain)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = isWet ? '#626262' : '#d8d8d8';
  rctx.fillRect(0, 0, 256, 256);
  if (isWet) {
    for (let i = 0; i < 18; i++) {
      const px = Math.random() * 256;
      const py = Math.random() * 256;
      const rx = 18 + Math.random() * 38;
      const ry = 28 + Math.random() * 55;
      const g = rctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      g.addColorStop(0, '#181818');
      g.addColorStop(1, 'rgba(98,98,98,0)');
      rctx.fillStyle = g;
      rctx.beginPath();
      rctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      rctx.fill();
    }
  } else {
    for (let i = 0; i < 4000; i++) {
      const v = 175 + Math.floor(Math.random() * 65);
      rctx.fillStyle = `rgb(${v},${v},${v})`;
      rctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 14);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

export function createCurbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const stripes = 8;
  const sh = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#0f172a';
    ctx.fillRect(0, i * sh, c.width, sh);
  }
  // Light grime along bottom edge
  const grime = ctx.createLinearGradient(0, 0, c.width, 0);
  grime.addColorStop(0, 'rgba(15,23,42,0.28)');
  grime.addColorStop(0.25, 'rgba(15,23,42,0)');
  grime.addColorStop(0.75, 'rgba(15,23,42,0)');
  grime.addColorStop(1, 'rgba(15,23,42,0.22)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, c.width, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodPlankTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, c.width, 0);
  g.addColorStop(0, '#c68937');
  g.addColorStop(0.3, '#e5aa4b');
  g.addColorStop(0.55, '#d1923d');
  g.addColorStop(0.85, '#e8b257');
  g.addColorStop(1, '#b6782d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // Longitudinal pine wood grain fibers
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * c.width;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(120,53,15,0.24)' : 'rgba(254,243,199,0.2)';
    ctx.lineWidth = 0.8 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + (Math.random() - 0.5) * 14,
      c.height * 0.33,
      x + (Math.random() - 0.5) * 14,
      c.height * 0.66,
      x + (Math.random() - 0.5) * 8,
      c.height
    );
    ctx.stroke();
  }

  // Subtle knots
  for (let k = 0; k < 3; k++) {
    const kx = 35 + Math.random() * (c.width - 70);
    const ky = 60 + Math.random() * (c.height - 120);
    ctx.fillStyle = 'rgba(92,45,10,0.45)';
    ctx.beginPath();
    ctx.ellipse(kx, ky, 6, 12, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBarkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c3317';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256;
    ctx.strokeStyle = Math.random() > 0.5 ? '#3b1e0a' : '#7c4824';
    ctx.lineWidth = 2 + Math.random() * 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (Math.random() - 0.5) * 12);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBarrierStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#dc2626';
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 6, 64);
    ctx.lineTo(x - 26, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPedestrianSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 116);

  // Walking pedestrian silhouette oriented for diamond sign (-45 deg)
  ctx.save();
  ctx.translate(64, 64);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -24, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 8);
  ctx.moveTo(-12, -2);
  ctx.lineTo(12, 2);
  ctx.moveTo(0, 8);
  ctx.lineTo(-10, 28);
  ctx.moveTo(0, 8);
  ctx.lineTo(12, 26);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  g.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  g.addColorStop(0.65, 'rgba(2, 6, 23, 0.28)');
  g.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createSkyTexture(weather: WeatherId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  if (weather === 'sunset') {
    g.addColorStop(0, '#1e1b4b');
    g.addColorStop(0.32, '#7c2d12');
    g.addColorStop(0.48, '#ea580c');
    g.addColorStop(0.56, '#fde68a');
    g.addColorStop(1, '#1c1917');
  } else if (weather === 'rain') {
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.35, '#334155');
    g.addColorStop(0.55, '#64748b');
    g.addColorStop(1, '#0f172a');
  } else if (weather === 'night') {
    g.addColorStop(0, '#020617');
    g.addColorStop(0.42, '#0f172a');
    g.addColorStop(0.55, '#1e293b');
    g.addColorStop(1, '#020617');
  } else {
    g.addColorStop(0, '#0369a1');
    g.addColorStop(0.3, '#0ea5e9');
    g.addColorStop(0.48, '#7dd3fc');
    g.addColorStop(0.55, '#e0f2fe');
    g.addColorStop(1, '#1e293b');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // Clouds
  if (weather !== 'night') {
    const cloudCount = weather === 'rain' ? 28 : 18;
    for (let i = 0; i < cloudCount; i++) {
      const cx = Math.random() * c.width;
      const cy = 65 + Math.random() * 180;
      const rw = 55 + Math.random() * 90;
      const rh = 18 + Math.random() * 28;
      ctx.fillStyle =
        weather === 'sunset'
          ? 'rgba(255,237,213,0.45)'
          : weather === 'rain'
            ? 'rgba(148,163,184,0.34)'
            : 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle =
        weather === 'sunset'
          ? 'rgba(154,52,18,0.22)'
          : weather === 'rain'
            ? 'rgba(30,41,59,0.45)'
            : 'rgba(148,163,184,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + rh * 0.42, rw * 0.85, rh * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Stars
    for (let i = 0; i < 220; i++) {
      const sx = Math.random() * c.width;
      const sy = Math.random() * 250;
      const sr = 0.6 + Math.random() * 1.4;
      ctx.fillStyle = `rgba(248,250,252,${0.35 + Math.random() * 0.65})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun disc bloom
  if (weather === 'sunny' || weather === 'sunset') {
    const sx = weather === 'sunset' ? c.width * 0.52 : c.width * 0.35;
    const sy = weather === 'sunset' ? 235 : 135;
    const r = weather === 'sunset' ? 140 : 100;
    const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, r);
    sg.addColorStop(0, 'rgba(255,255,240,0.95)');
    sg.addColorStop(0.22, weather === 'sunset' ? 'rgba(251,146,60,0.68)' : 'rgba(254,249,195,0.52)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

export interface DashClusterTexture {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  update: (
    bikeCfg: BikeConfig,
    speedKmh: number,
    gear: number,
    nitro: number,
    temptation: number,
    nitroActive: boolean
  ) => void;
}

export function createDashClusterTexture(maxAnisotropy: number): DashClusterTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const update = (
    bikeCfg: BikeConfig,
    speedKmh: number,
    gear: number,
    nitro: number,
    temptation: number,
    nitroActive: boolean
  ) => {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 192);

    // Subtle bezel ring
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 184);

    // Left Analog Tachometer
    const tx = 118;
    const ty = 98;
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(tx, ty, 78, 0, Math.PI * 2);
    ctx.fill();

    // Ticks
    for (let i = 0; i <= 12; i++) {
      const ang = Math.PI * 0.78 + (i / 12) * Math.PI * 1.44;
      const isRed = i >= 10;
      ctx.strokeStyle = isRed ? '#ef4444' : '#e2e8f0';
      ctx.lineWidth = i % 2 === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(ang) * 58, ty + Math.sin(ang) * 58);
      ctx.lineTo(tx + Math.cos(ang) * 70, ty + Math.sin(ang) * 70);
      ctx.stroke();
    }

    const rpmNorm = Math.min(1, Math.max(0.08, (speedKmh - 20) / 195));
    ctx.strokeStyle = bikeCfg.stripeColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(tx, ty, 52, Math.PI * 0.78, Math.PI * 0.78 + rpmNorm * Math.PI * 1.44);
    ctx.stroke();

    const nAng = Math.PI * 0.78 + rpmNorm * Math.PI * 1.44;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + Math.cos(nAng) * 62, ty + Math.sin(nAng) * 62);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(tx, ty, 9, 0, Math.PI * 2);
    ctx.fill();

    // Right Backlit LCD Screen
    const lx = 224;
    const ly = 24;
    const lw = 264;
    const lh = 144;
    const lg = ctx.createLinearGradient(lx, ly, lx + lw, ly + lh);
    lg.addColorStop(0, bikeCfg.lcdStart);
    lg.addColorStop(1, bikeCfg.lcdEnd);
    ctx.fillStyle = lg;
    ctx.fillRect(lx, ly, lw, lh);

    // Temptation bar (top)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(lx + 14, ly + 12, lw - 28, 12);
    ctx.fillStyle = temptation > 0.7 ? '#f59e0b' : bikeCfg.lcdText;
    ctx.fillRect(lx + 14, ly + 12, (lw - 28) * Math.min(1, temptation), 12);

    // Speed Digits
    ctx.fillStyle = bikeCfg.lcdText;
    ctx.textAlign = 'right';
    ctx.font = '800 84px "JetBrains Mono", monospace';
    ctx.fillText(String(Math.round(speedKmh)), lx + 178, ly + 102);

    ctx.textAlign = 'left';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('KM/H', lx + 186, ly + 66);
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.fillText(`G${gear}`, lx + 190, ly + 100);

    // Nitro bar (bottom)
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(lx + 14, ly + lh - 26, lw - 28, 14);
    ctx.fillStyle = nitroActive ? '#ffffff' : '#0284c7';
    ctx.fillRect(lx + 14, ly + lh - 26, (lw - 28) * Math.min(1, nitro / 100), 14);

    // Diagonal glass sheen
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(240, 0);
    ctx.lineTo(130, 192);
    ctx.lineTo(0, 192);
    ctx.closePath();
    ctx.fill();

    texture.needsUpdate = true;
  };

  return { canvas, ctx, texture, update };
}
