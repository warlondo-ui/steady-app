import * as THREE from 'three';
import type { DesertTextureBundle } from './desertTextures';

// Fast integer bitwise hashes for instant procedural terrain & sandstone generation
function hash2(ix: number, iz: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function fbm2D(x: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

function hash3(ix: number, iy: number, iz: number): number {
  let h =
    (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const sz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = n000 + (n100 - n000) * sx;
  const x10 = n010 + (n110 - n010) * sx;
  const x01 = n001 + (n101 - n001) * sx;
  const x11 = n011 + (n111 - n011) * sx;

  const y0 = x00 + (x10 - x00) * sy;
  const y1 = x01 + (x11 - x01) * sy;
  return y0 + (y1 - y0) * sz;
}

function fbm3D(x: number, y: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise3D(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Shared height function for the desert basin.
 * Keeps a calm flat sandy clearing around (0, -2) for the seated camera & SteadyBot,
 * then rises organically into sand dunes, rocky aprons, and outer canyon shelf.
 */
export function groundHeightAt(x: number, z: number): number {
  const dx = x;
  const dz = z + 2.2;
  const distFromClearing = Math.sqrt(dx * dx + dz * dz);

  const clearingBlend = smoothstep(5.5, 19.0, distFromClearing);
  const dunes = (fbm2D(x * 0.022 + 4.1, z * 0.022 - 2.3, 3) - 0.5) * 4.2;
  const mounds = (fbm2D(x * 0.075 - 1.7, z * 0.075 + 6.4, 2) - 0.5) * 0.85;
  const clearingMicro = (valueNoise2D(x * 0.14 + 9.2, z * 0.14 + 1.5) - 0.5) * 0.11;

  const rimRise = smoothstep(42, 130, distFromClearing) * 9.5;
  const frontCorridor = Math.exp(-Math.pow(x / 24, 2)) * smoothstep(10, 48, -z) * -1.4;

  return clearingMicro + (dunes + mounds) * clearingBlend + rimRise + frontCorridor;
}

export function createDesertTerrain(textures: DesertTextureBundle): THREE.Mesh {
  const size = 280;
  const segments = 76;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    const dist = Math.sqrt(x * x + (z + 2.2) * (z + 2.2));
    const n = fbm2D(x * 0.045 + 3.1, z * 0.045 - 5.2, 2);
    const warmth = smoothstep(8, 58, dist) * 0.55 + n * 0.25;
    c.setRGB(0.86 + warmth * 0.14, 0.82 + warmth * 0.04, 0.79 - warmth * 0.08);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.sand.map,
    bumpMap: textures.sand.bumpMap,
    bumpScale: 0.28,
    roughnessMap: textures.sand.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    vertexColors: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'desert-terrain';
  return mesh;
}

/**
 * Builds a realistic weathered sandstone rock formation with sedimentary horizontal
 * ledges, fractured angular faces, and a buried flared base.
 */
export function createSculptedSandstoneGeometry(
  seed: number,
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  detail = 2,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  const ox = seed * 17.31;
  const oy = seed * 31.17;
  const oz = seed * 11.73;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    if (y < -0.25) {
      y = -0.25 + (y + 0.25) * 0.32;
    }
    if (y > 0.52) {
      y = 0.52 + (y - 0.52) * 0.55;
    }

    const macro = fbm3D(x * 1.35 + ox, y * 1.45 + oy, z * 1.35 + oz, 3) - 0.5;
    const ridge =
      1.0 - Math.abs(fbm3D(x * 2.4 + oz, y * 1.8 + ox, z * 2.4 + oy, 2) - 0.5) * 2.0;

    const strataStep =
      Math.sin((y + macro * 0.22) * 14.0 + seed) * 0.065 +
      Math.sin((y + macro * 0.14) * 29.0 + seed * 2.1) * 0.028;

    const baseFlare = smoothstep(0.15, -0.45, y) * 0.24;
    const radialScale = 1.0 + macro * 0.44 + (ridge - 0.5) * 0.16 + strataStep + baseFlare;

    x *= radialScale * radiusX;
    y = (y + 0.42 + macro * 0.14) * radiusY;
    z *= radialScale * radiusZ;

    pos.setXYZ(i, x, y, z);

    const angle = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
    const uScale = Math.max(1, (radiusX + radiusZ) * 0.18);
    const vScale = Math.max(0.7, radiusY * 0.26);
    uv.setXY(i, angle * uScale, (y / Math.max(0.5, radiusY)) * vScale);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a dramatic layered desert canyon mesa / cliff monolith for the perimeter horizon.
 */
export function createCanyonMesaGeometry(
  seed: number,
  radiusBottom: number,
  radiusTop: number,
  height: number,
  radialSegments = 20,
  heightSegments = 7,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    radialSegments,
    heightSegments,
    false,
  );
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const t = Math.max(0, Math.min(1, y / height));
    const angle = Math.atan2(z, x);
    const r = Math.sqrt(x * x + z * z);

    if (r > 0.001) {
      const angularNoise =
        fbm2D(Math.cos(angle) * 1.8 + seed * 3.1, Math.sin(angle) * 1.8 - seed * 2.4, 2) - 0.5;
      const canyonRibs =
        Math.sin(angle * 7 + seed * 5.2) * 0.08 + Math.cos(angle * 13 + seed) * 0.04;

      const talusFlare = Math.pow(1 - t, 2.3) * 0.42;
      const ledgeStep = Math.sin(t * Math.PI * 5.0 + seed) * 0.045 * (1 - t * 0.4);
      const scale = 1.0 + angularNoise * 0.46 + canyonRibs + talusFlare + ledgeStep;

      x *= scale;
      z *= scale;
    }

    if (t > 0.94) {
      const capNoise = (valueNoise2D(x * 0.07 + seed, z * 0.07 - seed) - 0.5) * 1.4;
      y += capNoise;
    }

    pos.setXYZ(i, x, y, z);
    uv.setXY(i, (angle / (Math.PI * 2) + 0.5) * 3.2, t * 2.2);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a ribbed multi-part 3D Saguaro cactus (fluted trunk + curved arms + rounded crowns).
 */
export function createSaguaroGroup(
  seed: number,
  cactusMat: THREE.MeshStandardMaterial,
  shadowMat: THREE.MeshBasicMaterial,
  height = 4.6,
): THREE.Group {
  const group = new THREE.Group();
  const radius = 0.22 + (seed % 5) * 0.015;

  const trunkGeo = new THREE.CylinderGeometry(radius * 0.88, radius * 1.04, height, 22, 8, false);
  const tPos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    const a = Math.atan2(z, x);
    const rib = 1.0 + 0.095 * Math.cos(a * 14);
    const t = (y + height * 0.5) / height;
    const bulge = 1.0 + Math.sin(t * Math.PI) * 0.08;
    tPos.setXYZ(i, x * rib * bulge, y + height * 0.5, z * rib * bulge);
  }
  trunkGeo.computeVertexNormals();

  const trunk = new THREE.Mesh(trunkGeo, cactusMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const capGeo = new THREE.SphereGeometry(radius * 0.88, 12, 8);
  capGeo.scale(1, 0.72, 1);
  const cap = new THREE.Mesh(capGeo, cactusMat);
  cap.position.y = height;
  cap.castShadow = true;
  group.add(cap);

  const armConfigs = [
    {
      attachY: height * 0.44,
      reach: 0.72 + (seed % 3) * 0.14,
      rise: height * 0.34,
      rotY: (seed * 1.9) % (Math.PI * 2),
      armRad: radius * 0.72,
    },
    {
      attachY: height * 0.56,
      reach: 0.62 + ((seed + 1) % 3) * 0.12,
      rise: height * 0.28,
      rotY: (seed * 1.9 + Math.PI * 0.92) % (Math.PI * 2),
      armRad: radius * 0.66,
    },
  ];

  const armCount = seed % 4 === 0 ? 1 : 2;
  for (let i = 0; i < armCount; i++) {
    const cfg = armConfigs[i];
    const armHolder = new THREE.Group();
    armHolder.rotation.y = cfg.rotY;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, cfg.attachY, 0),
      new THREE.Vector3(cfg.reach * 0.65, cfg.attachY - 0.04, 0),
      new THREE.Vector3(cfg.reach, cfg.attachY + cfg.rise * 0.28, 0),
      new THREE.Vector3(cfg.reach * 0.98, cfg.attachY + cfg.rise, 0),
    ]);

    const tubeGeo = new THREE.TubeGeometry(curve, 10, cfg.armRad, 10, false);
    const armMesh = new THREE.Mesh(tubeGeo, cactusMat);
    armMesh.castShadow = true;
    armMesh.receiveShadow = true;
    armHolder.add(armMesh);

    const tipGeo = new THREE.SphereGeometry(cfg.armRad * 0.98, 10, 8);
    const tip = new THREE.Mesh(tipGeo, cactusMat);
    tip.position.set(cfg.reach * 0.98, cfg.attachY + cfg.rise, 0);
    armHolder.add(tip);

    group.add(armHolder);
  }

  const shadowGeo = new THREE.PlaneGeometry(radius * 7.5, radius * 7.5);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.04;
  group.add(shadow);

  return group;
}

export interface SteadyBotHologramRig {
  root: THREE.Group;
  holoPlane: THREE.Mesh;
  holoUniforms: {
    uMap: { value: THREE.Texture };
    uTime: { value: number };
    uCheerPulse: { value: number };
    uOpacity: { value: number };
  };
  groundRing: THREE.Mesh;
  groundRingMat: THREE.MeshBasicMaterial;
  auraLight: THREE.PointLight;
  hitProxy: THREE.Mesh;
}

/**
 * Floating 2D Holographic SteadyBot anchored in the 3D desert clearing.
 * Preserves the exact beloved 2D vector SteadyBot silhouette with gentle cyan
 * holographic scanlines, ethereal translucency, subtle hover bob, floor projection ring,
 * and live 3D PointLight casting teal light across the sand ripples & boulders.
 */
export function createSteadyBotHologram(textures: DesertTextureBundle): SteadyBotHologramRig {
  const root = new THREE.Group();
  root.name = 'steadybot-hologram-root';

  // Soft glowing holographic projection ring resting on the desert sand underneath him
  const ringGeo = new THREE.PlaneGeometry(1.75, 1.75);
  ringGeo.rotateX(-Math.PI / 2);
  const groundRingMat = new THREE.MeshBasicMaterial({
    map: textures.holoRing,
    color: new THREE.Color('#5eead4'),
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(ringGeo, groundRingMat);
  groundRing.position.set(0, 0.032, 0);
  root.add(groundRing);

  // Floating 2D Holographic SteadyBot shader plane
  const holoUniforms = {
    uMap: { value: textures.botOpen as THREE.Texture },
    uTime: { value: 0 },
    uCheerPulse: { value: 0 },
    uOpacity: { value: 0.92 },
  };

  const holoMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: holoUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uCheerPulse;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Gentle subtle holographic shimmer (calm, never jittery)
        float microDrift = sin(vUv.y * 42.0 - uTime * 2.2) * 0.0014;
        vec4 tex = texture2D(uMap, vec2(vUv.x + microDrift, vUv.y));
        if (tex.a < 0.01) discard;

        // Fine upward-drifting horizontal hologram scanlines
        float scan = 0.88 + 0.12 * sin(vUv.y * 135.0 - uTime * 4.2);
        // Slow soothing holographic sweep band traveling upward
        float sweepPos = fract(uTime * 0.19);
        float sweep = exp(-pow((vUv.y - sweepPos) * 7.5, 2.0)) * 0.28;

        // Luminous holographic cyan tint + cheerful brightness pulse when tapped
        vec3 holoCol = tex.rgb * scan;
        holoCol += vec3(0.28, 0.95, 0.88) * (sweep + uCheerPulse * 0.55);

        // Soft bottom projection fade so he floats like an airy hologram above the sand
        float bottomFade = smoothstep(0.02, 0.14, vUv.y);
        float alpha = tex.a * (0.86 + 0.14 * scan) * uOpacity * (0.65 + 0.35 * bottomFade);
        alpha = clamp(alpha + uCheerPulse * tex.a * 0.16, 0.0, 1.0);

        gl_FragColor = vec4(holoCol, alpha);
      }
    `,
  });

  const planeGeo = new THREE.PlaneGeometry(1.72, 1.98);
  const holoPlane = new THREE.Mesh(planeGeo, holoMat);
  holoPlane.position.set(0, 1.12, 0);
  holoPlane.name = 'steadybot-hologram-plane';
  root.add(holoPlane);

  // Real-time teal point light casting holographic reflections on the sand & nearby boulders
  const auraLight = new THREE.PointLight('#45e6d2', 2.8, 14, 1.6);
  auraLight.position.set(0, 1.05, 0.35);
  root.add(auraLight);

  // Invisible raycast hit sphere for reliable tapping from any angle
  const hitProxyGeo = new THREE.SphereGeometry(1.05, 10, 8);
  const hitProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.set(0, 1.08, 0);
  hitProxy.name = 'steadybot-hit-proxy';
  root.add(hitProxy);

  return {
    root,
    holoPlane,
    holoUniforms,
    groundRing,
    groundRingMat,
    auraLight,
    hitProxy,
  };
}

/**
 * Custom GLSL 3D Sky Dome Shader supporting smooth Night / Sunset / Day transitions,
 * Milky Way dust band at night, drifting desert cirrus wisps, and storm lightning glow.
 */
export function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunGlowColor: { value: THREE.Color };
    uSunGlowStrength: { value: number };
    uNightAmount: { value: number };
    uRainCloudiness: { value: number };
    uLightningFlash: { value: number };
    uLightningDir: { value: THREE.Vector3 };
    uTime: { value: number };
  };
} {
  const uniforms = {
    uZenithColor: { value: new THREE.Color('#040915') },
    uMidColor: { value: new THREE.Color('#0c1b33') },
    uHorizonColor: { value: new THREE.Color('#22324c') },
    uSunDir: { value: new THREE.Vector3(-0.42, 0.42, -0.8).normalize() },
    uSunGlowColor: { value: new THREE.Color('#7ca7d9') },
    uSunGlowStrength: { value: 0.35 },
    uNightAmount: { value: 1.0 },
    uRainCloudiness: { value: 0.0 },
    uLightningFlash: { value: 0.0 },
    uLightningDir: { value: new THREE.Vector3(0.45, 0.24, -0.86).normalize() },
    uTime: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      uniform float uNightAmount;
      uniform float uRainCloudiness;
      uniform float uLightningFlash;
      uniform vec3 uLightningDir;
      uniform float uTime;

      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        sky = mix(sky, uZenithColor, smoothstep(0.22, 0.85, h));

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float wideGlow = pow(sunDot, 4.0) * 0.45 + pow(sunDot, 22.0) * 0.65;
        sky += uSunGlowColor * wideGlow * uSunGlowStrength * (1.0 - uRainCloudiness * 0.72);

        if (uNightAmount > 0.02 && h > 0.05) {
          float bandCoord = dir.x * 0.68 + dir.z * 0.46 - dir.y * 0.35;
          float band = exp(-bandCoord * bandCoord * 14.0) * smoothstep(0.06, 0.35, h);
          vec2 mwUv = dir.xz / (dir.y + 0.6) * 2.6;
          float mwCloud = fbm(mwUv + vec2(3.1, -1.4));
          float mwRift = smoothstep(0.32, 0.72, mwCloud);
          vec3 mwColor = mix(vec3(0.14, 0.22, 0.38), vec3(0.28, 0.36, 0.52), mwRift);
          sky += mwColor * band * mwRift * 0.34 * uNightAmount * (1.0 - uRainCloudiness * 0.88);
        }

        if (h > 0.02) {
          vec2 cloudUv = dir.xz / (h + 0.24) * 1.15 + vec2(uTime * 0.009, uTime * 0.005);
          float c1 = fbm(cloudUv);
          float c2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.006, 0.0));
          float cloudDensity = smoothstep(0.54 - uRainCloudiness * 0.28, 0.86 - uRainCloudiness * 0.14, c1 * 0.7 + c2 * 0.3);
          float horizonFade = smoothstep(0.02, 0.18, h);

          // Keep night storm clouds deep brooding indigo-slate instead of brightening the zenith
          vec3 dayCloudTint = mix(uHorizonColor * 1.05, uMidColor * 0.68, uRainCloudiness);
          vec3 nightStormTint = mix(uMidColor * 0.46, uZenithColor * 0.72, smoothstep(0.08, 0.65, h));
          vec3 cloudTint = mix(dayCloudTint, nightStormTint, uNightAmount * (0.45 + 0.55 * uRainCloudiness));
          sky = mix(sky, cloudTint, cloudDensity * horizonFade * (0.22 + uRainCloudiness * 0.64));

          if (uLightningFlash > 0.005) {
            vec3 lDir = normalize(uLightningDir);
            float stormDot = max(dot(dir, lDir), 0.0);
            float stormSector = pow(stormDot, 3.2);
            float coreFlash = pow(stormDot, 16.0);
            vec3 flashColor = vec3(0.74, 0.85, 1.0);
            sky += flashColor * uLightningFlash * (0.14 + 0.86 * stormSector + 0.75 * coreFlash) * (0.3 + 0.7 * cloudDensity) * horizonFade;
          }
        }

        if (dir.y < 0.0) {
          sky = mix(uHorizonColor, uHorizonColor * 0.45, clamp(-dir.y * 4.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(210, 28, 20);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sky-dome';
  return { mesh, uniforms };
}

/**
 * Twinkling 3D Starfield dome using custom Points ShaderMaterial.
 */
export function createStarfield(count: number): {
  points: THREE.Points;
  uniforms: { uTime: { value: number }; uOpacity: { value: number } };
} {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#eef6ff'),
    new THREE.Color('#c8e4ff'),
    new THREE.Color('#fff2d6'),
    new THREE.Color('#b8f3eb'),
  ];

  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const radius = 188;
  for (let i = 0; i < count; i++) {
    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    const sinPhi = Math.pow(v, 0.72);
    const y = 0.05 + (1 - sinPhi) * 0.94;
    const horiz = Math.sqrt(Math.max(0, 1 - y * y));

    positions[i * 3] = Math.cos(theta) * horiz * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = Math.sin(theta) * horiz * radius;

    sizes[i] = rand() > 0.92 ? 2.6 + rand() * 1.9 : 1.0 + rand() * 1.5;
    phases[i] = rand() * Math.PI * 2;

    const col = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.58 + 0.42 * sin(uTime * (1.1 + fract(aPhase) * 1.4) + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (280.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float core = exp(-d * d * 24.0);
        float alpha = core * vTwinkle * uOpacity;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'starfield';
  return { points, uniforms };
}

/**
 * Sculpted luminous crescent moon + soft atmospheric halo.
 */
export function createCrescentMoon(glowTexture: THREE.CanvasTexture): {
  group: THREE.Group;
  discUniforms: { uOpacity: { value: number } };
  haloMat: THREE.SpriteMaterial;
} {
  const group = new THREE.Group();
  const discUniforms = { uOpacity: { value: 1.0 } };

  const discMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: discUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float disc = smoothstep(1.0, 0.92, r);
        float shadowDist = length(vUv - vec2(0.42, 0.14));
        float lit = smoothstep(0.72, 0.94, shadowDist);
        float maria = 0.92 + 0.08 * sin(vUv.x * 7.0 + vUv.y * 5.0);
        vec3 col = mix(vec3(0.24, 0.34, 0.50), vec3(0.98, 0.96, 0.89) * maria, lit);
        float alpha = disc * (0.14 + 0.86 * lit) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const disc = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), discMat);
  group.add(disc);

  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: new THREE.Color('#b8d6ff'),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(42, 42, 1);
  group.add(halo);

  return { group, discUniforms, haloMat };
}
