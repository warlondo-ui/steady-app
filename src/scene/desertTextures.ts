import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast integer bitwise 2D hash (avoids slow Math.sin inside tight pixel loops)
function hash2D(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileableValueNoise(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const x = u * periodX;
  const y = v * periodY;
  const x0 = x | 0;
  const y0 = y | 0;
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % periodX) + periodX) % periodX;
  const ix1 = (ix0 + 1) % periodX;
  const iy0 = ((y0 % periodY) + periodY) % periodY;
  const iy1 = (iy0 + 1) % periodY;

  const v00 = hash2D(ix0, iy0, seed);
  const v10 = hash2D(ix1, iy0, seed);
  const v01 = hash2D(ix0, iy1, seed);
  const v11 = hash2D(ix1, iy1, seed);

  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}

function tileableFbm(
  u: number,
  v: number,
  basePeriodX: number,
  basePeriodY: number,
  octaves: number,
  seed: number,
): number {
  let value = 0;
  let amp = 0.5;
  let norm = 0;
  let px = basePeriodX;
  let py = basePeriodY;
  for (let i = 0; i < octaves; i++) {
    value += amp * tileableValueNoise(u, v, px, py, seed + i * 19);
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return value / norm;
}

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface DesertTextureBundle {
  sand: MaterialTextureSet;
  sandstone: MaterialTextureSet;
  cactus: MaterialTextureSet;
  softGlow: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  puddleMask: THREE.CanvasTexture;
  botOpen: THREE.CanvasTexture;
  botBlink: THREE.CanvasTexture;
  holoRing: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options.repeatX !== undefined && options.repeatY !== undefined) {
    tex.repeat.set(options.repeatX, options.repeatY);
  }
  if (options.anisotropy) {
    tex.anisotropy = options.anisotropy;
  }
  tex.needsUpdate = true;
  return tex;
}

function createSandTextureSet(maxAnisotropy: number): MaterialTextureSet {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(size, size);

  const rand = mulberry32(104729);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const macro = tileableFbm(u, v, 4, 4, 3, 11);
      const warp = tileableValueNoise(u, v, 6, 6, 37) * 0.12;

      const phase = (v * 14 + u * 3 + warp * 8) * twoPi;
      const ripple = 0.5 + 0.5 * Math.sin(phase + 0.35 * Math.sin(phase));
      const fineRipple = 0.5 + 0.5 * Math.sin((v * 28 + u * 6 + warp * 12) * twoPi);
      const grain = (rand() - 0.5) * 0.14;
      const pebbleSpeck = rand() > 0.992 ? -0.22 : rand() > 0.985 ? 0.14 : 0;

      const tone = 0.78 + macro * 0.22 + (ripple - 0.5) * 0.13 + grain * 0.4 + pebbleSpeck;
      albedoImg.data[idx] = Math.max(0, Math.min(255, (182 * tone) | 0));
      albedoImg.data[idx + 1] = Math.max(0, Math.min(255, (145 * tone) | 0));
      albedoImg.data[idx + 2] = Math.max(0, Math.min(255, (115 * tone) | 0));
      albedoImg.data[idx + 3] = 255;

      const bumpVal = Math.max(
        0,
        Math.min(
          255,
          ((ripple * 0.62 + fineRipple * 0.14 + macro * 0.16 + 0.08 + grain * 0.5) * 255) | 0,
        ),
      );
      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;

      const roughVal = Math.max(
        175,
        Math.min(250, ((0.86 - ripple * 0.06 + grain * 0.2) * 255) | 0),
      );
      roughImg.data[idx] = roughVal;
      roughImg.data[idx + 1] = roughVal;
      roughImg.data[idx + 2] = roughVal;
      roughImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return {
    map: configureTexture(albedoCanvas, {
      srgb: true,
      repeatX: 20,
      repeatY: 20,
      anisotropy: maxAnisotropy,
    }),
    bumpMap: configureTexture(bumpCanvas, {
      srgb: false,
      repeatX: 20,
      repeatY: 20,
      anisotropy: maxAnisotropy,
    }),
    roughnessMap: configureTexture(roughCanvas, {
      srgb: false,
      repeatX: 20,
      repeatY: 20,
      anisotropy: maxAnisotropy,
    }),
  };
}

function createSandstoneTextureSet(maxAnisotropy: number): MaterialTextureSet {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(size, size);

  const rand = mulberry32(492871);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const warp = (tileableFbm(u, v, 4, 8, 2, 53) - 0.5) * 0.075;
      const strataCoord = v + warp;

      const band1 = Math.sin(strataCoord * Math.PI * 10) * 0.5 + 0.5;
      const band2 = Math.sin(strataCoord * Math.PI * 26 + 1.3) * 0.5 + 0.5;
      const band3 = Math.sin(strataCoord * Math.PI * 52 + 2.7) * 0.5 + 0.5;
      const strata = band1 * 0.52 + band2 * 0.32 + band3 * 0.16;

      const streak = tileableFbm(u, v, 12, 3, 2, 91);
      const microRock = tileableFbm(u, v, 14, 14, 2, 143);
      const crackNoise = Math.abs(tileableValueNoise(u, v, 8, 12, 211) - 0.5);
      const crack = crackNoise < 0.028 ? -0.3 : 0;
      const grit = (rand() - 0.5) * 0.08;

      const ironShift = band2 * 0.18 - band1 * 0.08;
      const lum =
        0.62 + strata * 0.32 + (microRock - 0.5) * 0.22 + (streak - 0.5) * 0.14 + crack + grit;

      albedoImg.data[idx] = Math.max(0, Math.min(255, ((168 + ironShift * 45) * lum) | 0));
      albedoImg.data[idx + 1] = Math.max(0, Math.min(255, ((112 + ironShift * 14) * lum) | 0));
      albedoImg.data[idx + 2] = Math.max(0, Math.min(255, ((86 - ironShift * 10) * lum) | 0));
      albedoImg.data[idx + 3] = 255;

      const bumpHeight = Math.max(
        0,
        Math.min(
          255,
          ((strata * 0.5 + microRock * 0.32 + streak * 0.18 + crack * 0.8 + grit) * 255) | 0,
        ),
      );
      bumpImg.data[idx] = bumpHeight;
      bumpImg.data[idx + 1] = bumpHeight;
      bumpImg.data[idx + 2] = bumpHeight;
      bumpImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: configureTexture(albedoCanvas, {
      srgb: true,
      repeatX: 2,
      repeatY: 2,
      anisotropy: maxAnisotropy,
    }),
    bumpMap: configureTexture(bumpCanvas, {
      srgb: false,
      repeatX: 2,
      repeatY: 2,
      anisotropy: maxAnisotropy,
    }),
  };
}

function createCactusTextureSet(maxAnisotropy: number): MaterialTextureSet {
  const size = 128;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const rib = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 14);
      const ridgeCrest = rib * rib * rib * rib;
      const spineDot = ridgeCrest > 0.72 && Math.sin(v * Math.PI * 2 * 22) > 0.85 ? 0.25 : 0;
      const barkNoise = tileableFbm(u, v, 8, 8, 2, 307);

      const shade = 0.68 + rib * 0.24 + (barkNoise - 0.5) * 0.14;
      albedoImg.data[idx] = Math.max(0, Math.min(255, ((56 + spineDot * 95) * shade) | 0));
      albedoImg.data[idx + 1] = Math.max(0, Math.min(255, ((92 + spineDot * 80) * shade) | 0));
      albedoImg.data[idx + 2] = Math.max(0, Math.min(255, ((62 + spineDot * 65) * shade) | 0));
      albedoImg.data[idx + 3] = 255;

      const bumpVal = Math.max(
        0,
        Math.min(255, ((rib * 0.7 + barkNoise * 0.2 + spineDot) * 255) | 0),
      );
      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: configureTexture(albedoCanvas, {
      srgb: true,
      repeatX: 1,
      repeatY: 3,
      anisotropy: maxAnisotropy,
    }),
    bumpMap: configureTexture(bumpCanvas, {
      srgb: false,
      repeatX: 1,
      repeatY: 3,
      anisotropy: maxAnisotropy,
    }),
  };
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.24, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(canvas, { srgb: true, clamp: true });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(6,10,18,0.68)');
  grad.addColorStop(0.45, 'rgba(6,10,18,0.34)');
  grad.addColorStop(0.8, 'rgba(6,10,18,0.08)');
  grad.addColorStop(1, 'rgba(6,10,18,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTexture(canvas, { srgb: true, clamp: true });
}

function createPuddleMaskTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const idx = (y * size + x) * 4;
      const dist = Math.sqrt(nx * nx + ny * ny);
      const edgeNoise = (tileableFbm(x / size, y / size, 4, 4, 2, 521) - 0.5) * 0.42;
      const alpha = Math.max(0, Math.min(1, (0.78 - (dist + edgeNoise)) * 3.1));
      const smooth = alpha * alpha * (3 - 2 * alpha);

      img.data[idx] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = (smooth * 255) | 0;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTexture(canvas, { srgb: false, clamp: true });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draws the exact same SteadyBot design used across the app pages (single center antenna,
 * ear pods, rounded head with white eye-glints, friendly smile, pulsing chest core,
 * waving right arm, and cyan hover thruster) onto a crisp transparent canvas for the 3D hologram.
 */
function createSteadyBotCanvasTexture(blinking: boolean): THREE.CanvasTexture {
  const w = 384;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Subtle holographic outer aura centered on SteadyBot
  const aura = ctx.createRadialGradient(w * 0.5, h * 0.48, 16, w * 0.5, h * 0.48, w * 0.44);
  aura.addColorStop(0, 'rgba(94, 234, 212, 0.26)');
  aura.addColorStop(0.5, 'rgba(45, 212, 191, 0.08)');
  aura.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  // Scale coordinate space to match SteadyBot.tsx viewBox="0 0 28 32"
  ctx.save();
  const scale = 10.6;
  const offsetX = (w - 28 * scale) * 0.5;
  const offsetY = (h - 32 * scale) * 0.5 + 4;
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const headFill = ctx.createLinearGradient(6, 5, 22, 15);
  headFill.addColorStop(0, 'rgba(15, 42, 62, 0.72)');
  headFill.addColorStop(0.55, 'rgba(8, 22, 38, 0.80)');
  headFill.addColorStop(1, 'rgba(4, 12, 24, 0.86)');

  const bodyFill = ctx.createLinearGradient(8, 16, 20, 26);
  bodyFill.addColorStop(0, 'rgba(15, 42, 62, 0.68)');
  bodyFill.addColorStop(0.6, 'rgba(8, 22, 38, 0.78)');
  bodyFill.addColorStop(1, 'rgba(4, 12, 24, 0.84)');

  // Outer cyan hologram glow
  ctx.shadowColor = 'rgba(94, 234, 212, 0.88)';
  ctx.shadowBlur = 14;

  // Single center antenna (matches SteadyBot.tsx exactly)
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(14, 5.0);
  ctx.lineTo(14, 1.4);
  ctx.stroke();

  ctx.fillStyle = '#a5f3fc';
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(14, 1.1, 1.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Side ear pods
  ctx.fillStyle = 'rgba(45, 212, 191, 0.68)';
  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 1.2;
  drawRoundedRectPath(ctx, 4.0, 7.8, 2.3, 4.4, 1.1);
  ctx.fill();
  ctx.stroke();
  drawRoundedRectPath(ctx, 21.7, 7.8, 2.3, 4.4, 1.1);
  ctx.fill();
  ctx.stroke();

  // Head shell (rounded pill matching x=6.2 y=4.8 w=15.6 h=10.4 rx=4.8)
  ctx.fillStyle = headFill;
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 1.65;
  drawRoundedRectPath(ctx, 6.2, 4.8, 15.6, 10.4, 4.8);
  ctx.fill();
  ctx.stroke();

  // Bright cyan eyes with iconic white sparkle glint dots
  ctx.shadowColor = 'rgba(165, 243, 252, 0.95)';
  ctx.shadowBlur = 10;
  if (blinking) {
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(9.3, 9.6);
    ctx.quadraticCurveTo(10.8, 10.4, 12.3, 9.6);
    ctx.moveTo(15.7, 9.6);
    ctx.quadraticCurveTo(17.2, 10.4, 18.7, 9.6);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#cffafe';
    ctx.beginPath();
    ctx.arc(10.8, 9.5, 1.68, 0, Math.PI * 2);
    ctx.arc(17.2, 9.5, 1.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(11.3, 9.0, 0.56, 0, Math.PI * 2);
    ctx.arc(17.7, 9.0, 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Friendly smile matching SteadyBot.tsx
  ctx.shadowColor = 'rgba(153, 246, 228, 0.85)';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(11.4, 12.6);
  ctx.quadraticCurveTo(14.0, 14.3, 16.6, 12.6);
  ctx.stroke();

  // Torso (x=8.2 y=16 w=11.6 h=9.2 rx=3.8)
  ctx.shadowColor = 'rgba(94, 234, 212, 0.82)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 1.65;
  drawRoundedRectPath(ctx, 8.2, 16.0, 11.6, 9.2, 3.8);
  ctx.fill();
  ctx.stroke();

  // Glowing chest heart core
  ctx.shadowColor = 'rgba(94, 234, 212, 1.0)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(94, 234, 212, 0.92)';
  ctx.beginPath();
  ctx.arc(14.0, 20.6, 2.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ecfeff';
  ctx.beginPath();
  ctx.arc(14.0, 20.6, 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Left relaxed arm + right friendly raised waving arm (matching SteadyBot.tsx)
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(8.0, 17.5);
  ctx.bezierCurveTo(5.0, 18.0, 4.4, 21.2, 6.2, 22.8);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(20.0, 17.5);
  ctx.bezierCurveTo(23.0, 16.2, 24.4, 13.4, 23.2, 11.4);
  ctx.stroke();

  // Bottom hover base bar
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10.2, 25.6);
  ctx.lineTo(17.8, 25.6);
  ctx.stroke();

  // Glowing cyan hover thruster jet underneath!
  const thrusterGrad = ctx.createLinearGradient(14, 26.2, 14, 32.4);
  thrusterGrad.addColorStop(0, 'rgba(207, 250, 254, 0.98)');
  thrusterGrad.addColorStop(0.45, 'rgba(103, 232, 249, 0.85)');
  thrusterGrad.addColorStop(1, 'rgba(45, 212, 191, 0.12)');
  ctx.shadowColor = 'rgba(103, 232, 249, 0.95)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = thrusterGrad;
  ctx.beginPath();
  ctx.moveTo(11.4, 26.4);
  ctx.lineTo(14.0, 32.4);
  ctx.lineTo(16.6, 26.4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  return configureTexture(canvas, { srgb: true, clamp: true });
}

function createHologramRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(94, 234, 212, 0.34)');
  grad.addColorStop(0.45, 'rgba(45, 212, 191, 0.16)');
  grad.addColorStop(0.68, 'rgba(94, 234, 212, 0.38)');
  grad.addColorStop(0.75, 'rgba(94, 234, 212, 0.06)');
  grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(canvas, { srgb: true, clamp: true });
}

export function createDesertTextures(maxAnisotropy: number): DesertTextureBundle {
  const clampedAniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const sand = createSandTextureSet(clampedAniso);
  const sandstone = createSandstoneTextureSet(clampedAniso);
  const cactus = createCactusTextureSet(clampedAniso);
  const softGlow = createSoftGlowTexture();
  const contactShadow = createContactShadowTexture();
  const puddleMask = createPuddleMaskTexture();
  const botOpen = createSteadyBotCanvasTexture(false);
  const botBlink = createSteadyBotCanvasTexture(true);
  const holoRing = createHologramRingTexture();

  return {
    sand,
    sandstone,
    cactus,
    softGlow,
    contactShadow,
    puddleMask,
    botOpen,
    botBlink,
    holoRing,
    dispose() {
      sand.map.dispose();
      sand.bumpMap.dispose();
      sand.roughnessMap?.dispose();
      sandstone.map.dispose();
      sandstone.bumpMap.dispose();
      cactus.map.dispose();
      cactus.bumpMap.dispose();
      softGlow.dispose();
      contactShadow.dispose();
      puddleMask.dispose();
      botOpen.dispose();
      botBlink.dispose();
      holoRing.dispose();
    },
  };
}
