import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createDesertTextures, type DesertTextureBundle } from './desertTextures';
import {
  createCanyonMesaGeometry,
  createCrescentMoon,
  createDesertTerrain,
  createSaguaroGroup,
  createSculptedSandstoneGeometry,
  createSkyDome,
  createStarfield,
  createSteadyBotHologram,
  groundHeightAt,
  type SteadyBotHologramRig,
} from './desertGeometry';

export type TimeMood = 'night' | 'sunset' | 'day';
export type WeatherMode = 'clear' | 'rain' | 'storm';

export interface DesertWorldState {
  isQuietMode: boolean;
  isSanctuaryHome: boolean;
  isCompanionView: boolean;
  mood: TimeMood;
  weather: WeatherMode;
}

export interface DesertWorldController {
  setState: (next: DesertWorldState) => void;
  addLookDelta: (deltaYaw: number, deltaPitch: number) => void;
  recenterView: () => void;
  handleTap: (ndcX: number, ndcY: number) => 'bot' | 'sky' | 'none';
  triggerBotFlyOut: () => void;
  triggerBotFlyIn: () => void;
  getLookOffsetMagnitude: () => number;
  dispose: () => void;
}

interface MoodPalette {
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunDir: THREE.Vector3;
  sunGlowColor: THREE.Color;
  sunGlowStrength: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  nightAmount: number;
  starOpacity: number;
  moonOpacity: number;
  moonDir: THREE.Vector3;
  botLightBase: number;
  fireflyOpacity: number;
  exposure: number;
  terrainTint: THREE.Color;
  rockTint: THREE.Color;
  rockWarmTint: THREE.Color;
  mesaTint: THREE.Color;
  pebbleTint: THREE.Color;
  envBase: number;
}

const MOOD_PALETTES: Record<TimeMood, MoodPalette> = {
  night: {
    zenith: new THREE.Color('#040b1c'),
    mid: new THREE.Color('#10264a'),
    horizon: new THREE.Color('#24416e'),
    fog: new THREE.Color('#193054'),
    fogDensity: 0.0074,
    sunDir: new THREE.Vector3(-0.46, 0.42, -0.78).normalize(),
    sunGlowColor: new THREE.Color('#8ec1ff'),
    sunGlowStrength: 0.44,
    keyColor: new THREE.Color('#9ac8ff'),
    keyIntensity: 1.78,
    hemiSky: new THREE.Color('#4a82cc'),
    hemiGround: new THREE.Color('#1c3052'),
    hemiIntensity: 0.84,
    nightAmount: 1.0,
    starOpacity: 1.0,
    moonOpacity: 1.0,
    moonDir: new THREE.Vector3(-0.42, 0.40, -0.81).normalize(),
    botLightBase: 3.1,
    fireflyOpacity: 0.92,
    exposure: 1.15,
    terrainTint: new THREE.Color('#8cb1e6'),
    rockTint: new THREE.Color('#7da5e0'),
    rockWarmTint: new THREE.Color('#6f96d4'),
    mesaTint: new THREE.Color('#6389c9'),
    pebbleTint: new THREE.Color('#688dc4'),
    envBase: 0.34,
  },
  sunset: {
    zenith: new THREE.Color('#161b3a'),
    mid: new THREE.Color('#7a3e4d'),
    horizon: new THREE.Color('#e3814f'),
    fog: new THREE.Color('#9c5749'),
    fogDensity: 0.0078,
    sunDir: new THREE.Vector3(-0.34, 0.14, -0.93).normalize(),
    sunGlowColor: new THREE.Color('#ffb26b'),
    sunGlowStrength: 1.15,
    keyColor: new THREE.Color('#ffad70'),
    keyIntensity: 2.6,
    hemiSky: new THREE.Color('#f0a67d'),
    hemiGround: new THREE.Color('#4a2d27'),
    hemiIntensity: 0.92,
    nightAmount: 0.25,
    starOpacity: 0.24,
    moonOpacity: 0.58,
    moonDir: new THREE.Vector3(0.42, 0.25, -0.87).normalize(),
    botLightBase: 1.85,
    fireflyOpacity: 0.45,
    exposure: 1.08,
    terrainTint: new THREE.Color('#fae2d0'),
    rockTint: new THREE.Color('#f2d6c2'),
    rockWarmTint: new THREE.Color('#e0b398'),
    mesaTint: new THREE.Color('#cf967d'),
    pebbleTint: new THREE.Color('#8e6e5c'),
    envBase: 0.44,
  },
  day: {
    zenith: new THREE.Color('#1c5ca1'),
    mid: new THREE.Color('#5a9cd6'),
    horizon: new THREE.Color('#ddd0be'),
    fog: new THREE.Color('#cbbba6'),
    fogDensity: 0.0062,
    sunDir: new THREE.Vector3(0.42, 0.72, -0.55).normalize(),
    sunGlowColor: new THREE.Color('#fff1d4'),
    sunGlowStrength: 0.85,
    keyColor: new THREE.Color('#fff2db'),
    keyIntensity: 3.05,
    hemiSky: new THREE.Color('#cbe3ff'),
    hemiGround: new THREE.Color('#b58b67'),
    hemiIntensity: 1.05,
    nightAmount: 0.0,
    starOpacity: 0.0,
    moonOpacity: 0.0,
    moonDir: new THREE.Vector3(0.66, -0.14, -0.74).normalize(),
    botLightBase: 0.75,
    fireflyOpacity: 0.0,
    exposure: 1.02,
    terrainTint: new THREE.Color('#ffffff'),
    rockTint: new THREE.Color('#ffffff'),
    rockWarmTint: new THREE.Color('#e0b79d'),
    mesaTint: new THREE.Color('#cf9b82'),
    pebbleTint: new THREE.Color('#8e6e5c'),
    envBase: 0.52,
  },
};

// Reusable scratch objects to keep render loop allocation-free
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = (probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl')) as WebGLRenderingContext | WebGL2RenderingContext | null;
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

interface ShootingStarSlot {
  active: boolean;
  age: number;
  duration: number;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  tailLength: number;
  line: THREE.Line;
  positions: Float32Array;
  material: THREE.LineBasicMaterial;
}

interface RippleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  puddleIndex: number;
  offsetX: number;
  offsetZ: number;
  maxScale: number;
}

function seededRandom(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createDesertWorld(
  container: HTMLElement,
  initialState: DesertWorldState,
  callbacks: {
    onLightningFlash?: (intensity: number) => void;
    onLookChanged?: (isTurnedAway: boolean) => void;
  } = {},
): DesertWorldController {
  const isSoftwareGl = detectSoftwareWebGL();

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOOD_PALETTES[initialState.mood].exposure;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(
    MOOD_PALETTES[initialState.mood].fog.getHex(),
    MOOD_PALETTES[initialState.mood].fogDensity,
  );
  scene.fog = fog;
  scene.background = MOOD_PALETTES[initialState.mood].fog.clone();

  // Studio neutral environment reflection map so SteadyBot's metallic visor/chassis & wet puddles reflect realistically
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = MOOD_PALETTES[initialState.mood].envBase;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Seated Camera overlooking the rippled sand clearing & SteadyBot
  const camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 320);
  const seatX = 0;
  const seatZ = 3.85;
  const seatBaseY = groundHeightAt(seatX, seatZ) + 1.62;
  camera.position.set(seatX, seatBaseY, seatZ);
  camera.rotation.order = 'YXZ';

  // Build procedural textures
  const textures: DesertTextureBundle = createDesertTextures(
    renderer.capabilities.getMaxAnisotropy(),
  );

  // ================= LIGHTING =================
  const initialPalette = MOOD_PALETTES[initialState.mood];

  const keyLight = new THREE.DirectionalLight(
    initialPalette.keyColor,
    initialPalette.keyIntensity,
  );
  keyLight.position.copy(initialPalette.sunDir).multiplyScalar(68);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 140;
  keyLight.shadow.camera.left = -28;
  keyLight.shadow.camera.right = 28;
  keyLight.shadow.camera.top = 28;
  keyLight.shadow.camera.bottom = -28;
  keyLight.shadow.bias = -0.0006;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(
    initialPalette.hemiSky,
    initialPalette.hemiGround,
    initialPalette.hemiIntensity,
  );
  scene.add(hemiLight);

  // Distant storm flash light (only active during rain lightning)
  const lightningLight = new THREE.DirectionalLight('#c4dcff', 0);
  lightningLight.position.set(38, 28, -72);
  scene.add(lightningLight);

  // ================= SKY DOME, STARS, CRESCENT MOON =================
  const skyDome = createSkyDome();
  scene.add(skyDome.mesh);

  const starfield = createStarfield(isSoftwareGl ? 620 : 1250);
  scene.add(starfield.points);

  const moon = createCrescentMoon(textures.softGlow);
  moon.group.position.copy(initialPalette.moonDir).multiplyScalar(170);
  moon.group.lookAt(camera.position);
  scene.add(moon.group);

  // ================= DESERT TERRAIN =================
  const terrainMesh = createDesertTerrain(textures);
  const terrainMat = terrainMesh.material as THREE.MeshStandardMaterial;
  terrainMat.color.copy(initialPalette.terrainTint);
  scene.add(terrainMesh);

  // ================= SCULPTED SANDSTONE BOULDERS & OUTCROPS (360°) =================
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: textures.sandstone.map,
    bumpMap: textures.sandstone.bumpMap,
    bumpScale: 0.48,
    color: initialPalette.rockTint.clone(),
    roughness: 0.88,
    metalness: 0.03,
  });

  const sandstoneWarmMat = new THREE.MeshStandardMaterial({
    map: textures.sandstone.map,
    bumpMap: textures.sandstone.bumpMap,
    bumpScale: 0.55,
    color: initialPalette.rockWarmTint.clone(),
    roughness: 0.85,
    metalness: 0.04,
  });

  const rockGeos = [
    createSculptedSandstoneGeometry(1.1, 1.45, 1.05, 1.25, 2),
    createSculptedSandstoneGeometry(2.7, 1.85, 1.32, 1.4, 2),
    createSculptedSandstoneGeometry(4.3, 1.25, 0.82, 1.65, 2),
    createSculptedSandstoneGeometry(6.8, 2.2, 1.65, 1.75, 2),
    createSculptedSandstoneGeometry(9.4, 1.5, 1.15, 1.15, 2),
  ];

  // Curated 360-degree sandstone outcrops framing the clearing without blocking SteadyBot
  const boulderSpecs: Array<{
    x: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
    geoIdx: number;
    warm?: boolean;
    sink?: number;
  }> = [
    // Left foreground & midground ridge (creates strong 3D parallax when turning left)
    { x: -6.4, z: -2.2, sx: 1.35, sy: 1.2, sz: 1.25, ry: 0.6, geoIdx: 0, sink: 0.35 },
    { x: -8.6, z: -5.4, sx: 2.15, sy: 1.95, sz: 1.85, ry: 1.3, geoIdx: 1, warm: true, sink: 0.55 },
    { x: -5.1, z: -6.8, sx: 0.95, sy: 0.72, sz: 1.05, ry: 2.4, geoIdx: 2, sink: 0.25 },
    { x: -11.5, z: 0.8, sx: 2.4, sy: 1.7, sz: 2.0, ry: 0.2, geoIdx: 3, sink: 0.6 },
    { x: -15.5, z: -13.0, sx: 3.1, sy: 2.8, sz: 2.6, ry: 2.1, geoIdx: 3, warm: true, sink: 0.85 },

    // Right foreground & midground sandstone outcrops (strong 3D parallax when turning right)
    { x: 6.2, z: -3.0, sx: 1.45, sy: 1.1, sz: 1.35, ry: -0.9, geoIdx: 2, warm: true, sink: 0.32 },
    { x: 8.9, z: -6.2, sx: 2.25, sy: 2.15, sz: 1.9, ry: 0.4, geoIdx: 1, sink: 0.6 },
    { x: 5.5, z: -7.9, sx: 1.15, sy: 0.85, sz: 1.15, ry: 1.7, geoIdx: 4, sink: 0.28 },
    { x: 11.8, z: 1.2, sx: 2.1, sy: 1.65, sz: 1.9, ry: 2.8, geoIdx: 0, warm: true, sink: 0.5 },
    { x: 16.5, z: -14.5, sx: 3.4, sy: 2.95, sz: 2.8, ry: -1.4, geoIdx: 3, sink: 0.9 },

    // Distant canyon floor stepping rocks along the front valley
    { x: -9.5, z: -19.5, sx: 2.4, sy: 1.8, sz: 2.1, ry: 1.1, geoIdx: 1, sink: 0.55 },
    { x: 10.2, z: -22.0, sx: 2.7, sy: 2.1, sz: 2.3, ry: -0.5, geoIdx: 3, warm: true, sink: 0.65 },
    { x: -2.8, z: -26.5, sx: 1.9, sy: 1.35, sz: 1.7, ry: 0.8, geoIdx: 4, sink: 0.45 },

    // Behind-the-seat natural sandstone amphitheater (rewarding 180° look-behind!)
    { x: -7.2, z: 9.8, sx: 2.0, sy: 1.65, sz: 1.8, ry: 0.9, geoIdx: 1, warm: true, sink: 0.48 },
    { x: 1.8, z: 12.6, sx: 2.3, sy: 1.55, sz: 1.9, ry: 2.2, geoIdx: 2, sink: 0.45 },
    { x: 8.6, z: 10.4, sx: 2.2, sy: 1.85, sz: 2.0, ry: -1.1, geoIdx: 3, sink: 0.55 },
    { x: -16.0, z: 14.2, sx: 3.4, sy: 2.7, sz: 2.9, ry: 1.5, geoIdx: 3, warm: true, sink: 0.8 },
    { x: 16.8, z: 15.0, sx: 3.1, sy: 2.5, sz: 2.7, ry: -2.0, geoIdx: 1, sink: 0.75 },
  ];

  for (const b of boulderSpecs) {
    const mesh = new THREE.Mesh(rockGeos[b.geoIdx], b.warm ? sandstoneWarmMat : sandstoneMat);
    const gy = groundHeightAt(b.x, b.z);
    mesh.position.set(b.x, gy - (b.sink ?? 0.35), b.z);
    mesh.scale.set(b.sx, b.sy, b.sz);
    mesh.rotation.y = b.ry;
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ================= 360° TIERED CANYON MESAS & BUTTES (NATURAL PERIMETER) =================
  const mesaMat = new THREE.MeshStandardMaterial({
    map: textures.sandstone.map,
    bumpMap: textures.sandstone.bumpMap,
    bumpScale: 0.65,
    color: initialPalette.mesaTint.clone(),
    roughness: 0.92,
    metalness: 0.02,
  });

  const mesaGeos = [
    createCanyonMesaGeometry(1.7, 16, 10, 18, 20, 7),
    createCanyonMesaGeometry(3.9, 22, 14, 24, 20, 7),
    createCanyonMesaGeometry(6.2, 13, 7.5, 16, 18, 6),
    createCanyonMesaGeometry(8.5, 26, 17, 21, 22, 7),
  ];

  // Ring the entire 360° desert horizon with dramatic staggered Southwest mesas
  const mesaRingCount = 16;
  const randMesa = seededRandom(44219);
  for (let i = 0; i < mesaRingCount; i++) {
    const baseAngle = (i / mesaRingCount) * Math.PI * 2;
    // Keep a slightly wider dramatic canyon gap straight ahead (-Z = -PI/2) for deep horizon vista
    const angle = baseAngle + (randMesa() - 0.5) * 0.16;
    const isFrontVista = Math.abs(Math.sin(angle) + 1) < 0.12;
    const dist = isFrontVista ? 88 + randMesa() * 22 : 62 + randMesa() * 34;

    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    const my = groundHeightAt(mx, mz) - 2.2;

    const geo = mesaGeos[i % mesaGeos.length];
    const mesa = new THREE.Mesh(geo, mesaMat);
    mesa.position.set(mx, my, mz);
    const sx = 0.85 + randMesa() * 0.72;
    const sy = isFrontVista ? 0.72 + randMesa() * 0.35 : 0.8 + randMesa() * 0.68;
    const sz = 0.85 + randMesa() * 0.72;
    mesa.scale.set(sx, sy, sz);
    mesa.rotation.y = randMesa() * Math.PI * 2;
    mesa.receiveShadow = true;
    scene.add(mesa);
  }

  // Hero iconic distant canyon spires flanking the front vista (-Z)
  const heroSpireSpecs = [
    { x: -29, z: -64, sx: 0.92, sy: 1.18, sz: 0.85, geoIdx: 0, ry: 0.7 },
    { x: 31, z: -68, sx: 1.05, sy: 1.24, sz: 0.95, geoIdx: 1, ry: 2.1 },
    { x: -6, z: -96, sx: 1.28, sy: 0.95, sz: 1.1, geoIdx: 3, ry: 1.3 },
  ];
  for (const h of heroSpireSpecs) {
    const mesh = new THREE.Mesh(mesaGeos[h.geoIdx], mesaMat);
    mesh.position.set(h.x, groundHeightAt(h.x, h.z) - 2.5, h.z);
    mesh.scale.set(h.sx, h.sy, h.sz);
    mesh.rotation.y = h.ry;
    scene.add(mesh);
  }

  // ================= RIBBED 3D SAGUARO CACTI =================
  const cactusMat = new THREE.MeshStandardMaterial({
    map: textures.cactus.map,
    bumpMap: textures.cactus.bumpMap,
    bumpScale: 0.35,
    roughness: 0.82,
    metalness: 0.04,
  });

  const cactusShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });

  const saguaroSpecs = [
    { x: -10.5, z: -9.8, h: 4.9, ry: 0.5, seed: 1 },
    { x: 11.4, z: -11.2, h: 5.3, ry: 2.3, seed: 2 },
    { x: -16.8, z: -3.2, h: 4.4, ry: 1.4, seed: 3 },
    { x: 17.2, z: -4.8, h: 4.7, ry: 3.1, seed: 4 },
    { x: -6.4, z: -17.5, h: 4.2, ry: 0.9, seed: 5 },
    { x: 7.8, z: -19.2, h: 5.0, ry: 2.7, seed: 6 },
    { x: -13.5, z: 7.4, h: 4.6, ry: 1.8, seed: 7 },
    { x: 13.8, z: 8.6, h: 4.3, ry: 0.2, seed: 8 },
    { x: -3.5, z: 15.8, h: 4.8, ry: 2.1, seed: 9 },
    { x: 22.0, z: -18.5, h: 5.1, ry: 1.1, seed: 10 },
  ];

  for (const s of saguaroSpecs) {
    const saguaro = createSaguaroGroup(s.seed, cactusMat, cactusShadowMat, s.h);
    saguaro.position.set(s.x, groundHeightAt(s.x, s.z) - 0.14, s.z);
    saguaro.rotation.y = s.ry;
    scene.add(saguaro);
  }

  // ================= INSTANCED DESERT SAGEBRUSH & PEBBLES =================
  const randScatter = seededRandom(88317);

  // Desert sagebrush tuft (crossed organic clusters in 1 draw call)
  const bushGeo = new THREE.DodecahedronGeometry(0.45, 1);
  const bPos = bushGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    const jitter = 0.72 + (Math.sin(x * 13 + y * 19 + z * 11) * 0.5 + 0.5) * 0.55;
    bPos.setXYZ(i, x * jitter * 1.25, Math.max(-0.1, (y + 0.35) * jitter * 0.85), z * jitter * 1.25);
  }
  bushGeo.computeVertexNormals();

  const bushMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a5c4a'),
    roughness: 0.94,
    metalness: 0.0,
  });

  const bushCount = 96;
  const bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  bushMesh.receiveShadow = true;
  let placedBushes = 0;
  for (let attempt = 0; attempt < 300 && placedBushes < bushCount; attempt++) {
    const ang = randScatter() * Math.PI * 2;
    const rad = 7.5 + Math.pow(randScatter(), 0.7) * 44;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad - 2.0;
    // Keep front seated sightline clearing open
    if (Math.hypot(x, z + 1.5) < 6.8) continue;

    const y = groundHeightAt(x, z) - 0.06;
    const sc = 0.65 + randScatter() * 1.25;
    _quat.setFromEuler(new THREE.Euler(0, randScatter() * Math.PI * 2, 0));
    _scale.set(sc * (0.9 + randScatter() * 0.35), sc * (0.65 + randScatter() * 0.45), sc);
    _vec3A.set(x, y, z);
    _mat4.compose(_vec3A, _quat, _scale);
    bushMesh.setMatrixAt(placedBushes, _mat4);
    _color.setHSL(0.28 + (randScatter() - 0.5) * 0.06, 0.18 + randScatter() * 0.1, 0.25 + randScatter() * 0.1);
    bushMesh.setColorAt(placedBushes, _color);
    placedBushes++;
  }
  bushMesh.count = placedBushes;
  bushMesh.instanceMatrix.needsUpdate = true;
  if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
  scene.add(bushMesh);

  // Scattered desert pebbles & stones (1 draw call)
  const pebbleGeo = new THREE.DodecahedronGeometry(0.16, 0);
  pebbleGeo.scale(1.35, 0.62, 1.05);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: initialPalette.pebbleTint.clone(),
    roughness: 0.9,
    metalness: 0.04,
  });
  const pebbleCount = 150;
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  let placedPebbles = 0;
  for (let i = 0; i < pebbleCount; i++) {
    const ang = randScatter() * Math.PI * 2;
    const rad = 2.6 + Math.pow(randScatter(), 0.85) * 26;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad - 2.0;
    // Leave SteadyBot's immediate seat clear
    if (Math.hypot(x, z + 2.55) < 1.55) continue;
    const y = groundHeightAt(x, z) - 0.02;
    const sc = 0.5 + randScatter() * 1.65;
    _quat.setFromEuler(
      new THREE.Euler(randScatter() * 0.5, randScatter() * Math.PI * 2, randScatter() * 0.5),
    );
    _scale.set(sc * (0.8 + randScatter() * 0.6), sc * (0.65 + randScatter() * 0.5), sc);
    _vec3A.set(x, y, z);
    _mat4.compose(_vec3A, _quat, _scale);
    pebbleMesh.setMatrixAt(placedPebbles, _mat4);
    _color.setHSL(0.06 + (randScatter() - 0.5) * 0.03, 0.22 + randScatter() * 0.14, 0.36 + randScatter() * 0.14);
    pebbleMesh.setColorAt(placedPebbles, _color);
    placedPebbles++;
  }
  pebbleMesh.count = placedPebbles;
  pebbleMesh.instanceMatrix.needsUpdate = true;
  if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
  scene.add(pebbleMesh);

  // ================= FLOATING 2D HOLOGRAPHIC STEADYBOT =================
  const botRig: SteadyBotHologramRig = createSteadyBotHologram(textures);
  const botX = 0;
  const botZ = -2.55;
  const botBaseY = groundHeightAt(botX, botZ);
  botRig.root.position.set(botX, botBaseY, botZ);
  scene.add(botRig.root);

  // ================= DESERT FIREFLIES / DUST MOTES =================
  const fireflyCount = 44;
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyPhase = new Float32Array(fireflyCount);
  const fireflyColors = new Float32Array(fireflyCount * 3);
  const randFly = seededRandom(55123);

  for (let i = 0; i < fireflyCount; i++) {
    const ang = randFly() * Math.PI * 2;
    const rad = 2.4 + randFly() * 16;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad - 2.2;
    const y = groundHeightAt(x, z) + 0.45 + randFly() * 2.4;
    fireflyBase[i * 3] = x;
    fireflyBase[i * 3 + 1] = y;
    fireflyBase[i * 3 + 2] = z;
    fireflyPos[i * 3] = x;
    fireflyPos[i * 3 + 1] = y;
    fireflyPos[i * 3 + 2] = z;
    fireflyPhase[i] = randFly() * Math.PI * 2;

    const col = randFly() > 0.35 ? _color.set('#6ee7d8') : _color.set('#fde68a');
    fireflyColors[i * 3] = col.r;
    fireflyColors[i * 3 + 1] = col.g;
    fireflyColors[i * 3 + 2] = col.b;
  }

  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  fireflyGeo.setAttribute('color', new THREE.BufferAttribute(fireflyColors, 3));

  const fireflyMat = new THREE.PointsMaterial({
    size: 0.28,
    map: textures.softGlow,
    vertexColors: true,
    transparent: true,
    opacity: initialPalette.fireflyOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  scene.add(fireflies);

  // ================= 3D SHOOTING STARS POOL =================
  const shootingStars: ShootingStarSlot[] = [];
  for (let i = 0; i < 6; i++) {
    const positions = new Float32Array(6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#d8fbf6'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.visible = false;
    line.frustumCulled = false;
    scene.add(line);
    shootingStars.push({
      active: false,
      age: 0,
      duration: 1.0,
      origin: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      tailLength: 14,
      line,
      positions,
      material: mat,
    });
  }

  const spawnShootingStarAtDirection = (dir: THREE.Vector3) => {
    const slot = shootingStars.find((s) => !s.active) ?? shootingStars[0];
    const normalized = _vec3A.copy(dir).normalize();
    // Ensure strictly above canyon rim
    if (normalized.y < 0.14) {
      normalized.y = 0.14;
      normalized.normalize();
    }

    const skyRadius = 175;
    slot.origin.copy(normalized).multiplyScalar(skyRadius);

    // Compute a tangent glide across the sky dome (slight downward arc)
    _vec3B.crossVectors(normalized, _up);
    if (_vec3B.lengthSq() < 0.001) {
      _vec3B.set(1, 0, 0);
    } else {
      _vec3B.normalize();
    }
    const dirSign = Math.random() > 0.5 ? 1 : -1;
    _vec3C.crossVectors(_vec3B, normalized).normalize(); // local "down" tangent
    slot.velocity
      .copy(_vec3B)
      .multiplyScalar(dirSign * (52 + Math.random() * 24))
      .addScaledVector(_vec3C, 12 + Math.random() * 14);

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.85 + Math.random() * 0.45;
    slot.tailLength = 15 + Math.random() * 10;
    slot.line.visible = true;
  };

  // ================= 3D RAIN SYSTEM, REFLECTIVE PUDDLES & RIPPLES =================
  const rainCount = isSoftwareGl ? 360 : 680;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSeeds = new Float32Array(rainCount * 4); // x, y, z, speed
  const randRain = seededRandom(77341);

  for (let i = 0; i < rainCount; i++) {
    const rx = (randRain() - 0.5) * 34;
    const ry = randRain() * 22;
    const rz = (randRain() - 0.5) * 34 - 1.5;
    const speed = 17 + randRain() * 8;
    rainSeeds[i * 4] = rx;
    rainSeeds[i * 4 + 1] = ry;
    rainSeeds[i * 4 + 2] = rz;
    rainSeeds[i * 4 + 3] = speed;
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#c8e2ff'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  // Reflective shallow rain puddles gathering in the sand clearing depressions
  const puddleCenters = [
    { x: -1.85, z: -0.6, sx: 2.3, sz: 1.75, rot: 0.4 },
    { x: 2.25, z: -1.1, sx: 2.55, sz: 1.85, rot: -0.5 },
    { x: 0.15, z: 0.95, sx: 2.0, sz: 1.45, rot: 0.2 },
    { x: -2.4, z: -4.2, sx: 2.1, sz: 1.65, rot: 1.1 },
  ];

  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#132236'),
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    alphaMap: textures.puddleMask,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const puddleMeshes: THREE.Mesh[] = [];
  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  puddleGeo.rotateX(-Math.PI / 2);

  for (const p of puddleCenters) {
    const m = new THREE.Mesh(puddleGeo, puddleMat);
    m.position.set(p.x, groundHeightAt(p.x, p.z) + 0.022, p.z);
    m.scale.set(p.sx, 1, p.sz);
    m.rotation.y = p.rot;
    m.visible = false;
    scene.add(m);
    puddleMeshes.push(m);
  }

  // Animated expanding raindrop ripples across the puddles
  const rippleGeo = new THREE.RingGeometry(0.84, 1.0, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const ripples: RippleSlot[] = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#b6dcff'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    const pIdx = i % puddleCenters.length;
    ripples.push({
      mesh,
      mat,
      age: (i / 14) * 1.4,
      duration: 0.95 + (i % 4) * 0.22,
      puddleIndex: pIdx,
      offsetX: (randRain() - 0.5) * 0.95,
      offsetZ: (randRain() - 0.5) * 0.72,
      maxScale: 0.24 + (i % 3) * 0.1,
    });
  }

  // ================= STATE & CAMERA DAMPING =================
  let state: DesertWorldState = { ...initialState };

  // Camera look angles (radians): yaw = 0 faces -Z (SteadyBot + canyon vista), pitch > 0 tilts UP into sky
  let targetYaw = 0;
  let targetPitch = 0.05;
  let currentYaw = 0;
  let currentPitch = 0.05;
  let lastReportedTurnedAway = false;

  // Weather & mood smooth blend state
  let wetness =
    initialState.weather === 'storm' ? 1 : initialState.weather === 'rain' ? 0.78 : 0;
  let storminess = initialState.weather === 'storm' ? 1 : 0;
  let nextLightningTimer = 1.6 + Math.random() * 1.4;
  let lightningPulse = 0;
  let lightningSecondary = 0;
  const lightningDir = new THREE.Vector3(0.42, 0.24, -0.87).normalize();

  // SteadyBot reaction & flight handoff state
  let botCheerTimer = 0;
  let botFlightMode: 'present' | 'flying-out' | 'away' | 'flying-in' =
    initialState.isQuietMode || initialState.isSanctuaryHome ? 'present' : 'away';
  let botFlightProgress = 0;
  let botHomeReturnDelay = 0;
  let blinkCooldown = 2.8;
  let blinkProgress = 0;
  let nextAutoStarTimer = 6.5;

  // Color blending targets
  const curZenith = initialPalette.zenith.clone();
  const curMid = initialPalette.mid.clone();
  const curHorizon = initialPalette.horizon.clone();
  const curFog = initialPalette.fog.clone();
  const curSunDir = initialPalette.sunDir.clone();
  const curMoonDir = initialPalette.moonDir.clone();
  const curSunGlow = initialPalette.sunGlowColor.clone();
  const curKeyColor = initialPalette.keyColor.clone();
  const curHemiSky = initialPalette.hemiSky.clone();
  const curHemiGround = initialPalette.hemiGround.clone();
  const curTerrainTint = initialPalette.terrainTint.clone();
  const curRockTint = initialPalette.rockTint.clone();
  const curRockWarmTint = initialPalette.rockWarmTint.clone();
  const curMesaTint = initialPalette.mesaTint.clone();
  const curPebbleTint = initialPalette.pebbleTint.clone();

  let curFogDensity = initialPalette.fogDensity;
  let curSunGlowStrength = initialPalette.sunGlowStrength;
  let curKeyIntensity = initialPalette.keyIntensity;
  let curHemiIntensity = initialPalette.hemiIntensity;
  let curNightAmount = initialPalette.nightAmount;
  let curStarOpacity = initialPalette.starOpacity;
  let curMoonOpacity = initialPalette.moonOpacity;
  let curBotLightBase = initialPalette.botLightBase;
  let curFireflyOpacity = initialPalette.fireflyOpacity;
  let curExposure = initialPalette.exposure;
  let curEnvBase = initialPalette.envBase;

  // ================= RESIZE HANDLING =================
  const handleResize = () => {
    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
  resizeObserver?.observe(container);
  window.addEventListener('resize', handleResize);

  // ================= SOFTWARE WEBGL PACING HELPER =================
  let disposed = false;
  let rafId: number | null = null;
  let timeoutId: number | null = null;

  const afterDraw = (onDone: () => void) => {
    const gl = renderer.getContext();
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (!isWebGL2) {
      timeoutId = window.setTimeout(onDone, 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      timeoutId = window.setTimeout(onDone, 90);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) {
        try {
          gl.deleteSync(sync);
        } catch {}
        return;
      }
      const status = gl.clientWaitSync(sync, 0, 0);
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        gl.deleteSync(sync);
        timeoutId = window.setTimeout(onDone, 80);
      } else if (status === gl.WAIT_FAILED) {
        gl.deleteSync(sync);
        timeoutId = window.setTimeout(onDone, 100);
      } else {
        rafId = window.requestAnimationFrame(poll);
      }
    };
    rafId = window.requestAnimationFrame(poll);
  };

  // ================= RENDER LOOP =================
  let prevNow = performance.now();
  let elapsed = 0;

  const tick = () => {
    if (disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
    prevNow = now;
    elapsed += dt;

    // 1. Smoothly blend mood, gentle rain, and storm atmosphere
    const targetPalette = MOOD_PALETTES[state.mood];
    const moodLambda = 2.6;
    const rainTarget = state.weather === 'storm' ? 1 : state.weather === 'rain' ? 0.78 : 0;
    const stormTarget = state.weather === 'storm' ? 1 : 0;
    wetness = THREE.MathUtils.damp(wetness, rainTarget, 1.8, dt);
    storminess = THREE.MathUtils.damp(storminess, stormTarget, 2.0, dt);

    const colorAlpha = 1 - Math.exp(-moodLambda * dt);
    curZenith.lerp(targetPalette.zenith, colorAlpha);
    curMid.lerp(targetPalette.mid, colorAlpha);
    curHorizon.lerp(targetPalette.horizon, colorAlpha);
    curFog.lerp(targetPalette.fog, colorAlpha);
    curSunDir.lerp(targetPalette.sunDir, colorAlpha).normalize();
    const moonMoveAlpha = 1 - Math.exp(-1.55 * dt);
    curMoonDir.lerp(targetPalette.moonDir, moonMoveAlpha).normalize();
    curSunGlow.lerp(targetPalette.sunGlowColor, colorAlpha);
    curKeyColor.lerp(targetPalette.keyColor, colorAlpha);
    curHemiSky.lerp(targetPalette.hemiSky, colorAlpha);
    curHemiGround.lerp(targetPalette.hemiGround, colorAlpha);
    curTerrainTint.lerp(targetPalette.terrainTint, colorAlpha);
    curRockTint.lerp(targetPalette.rockTint, colorAlpha);
    curRockWarmTint.lerp(targetPalette.rockWarmTint, colorAlpha);
    curMesaTint.lerp(targetPalette.mesaTint, colorAlpha);
    curPebbleTint.lerp(targetPalette.pebbleTint, colorAlpha);

    curFogDensity = THREE.MathUtils.damp(curFogDensity, targetPalette.fogDensity, moodLambda, dt);
    curSunGlowStrength = THREE.MathUtils.damp(
      curSunGlowStrength,
      targetPalette.sunGlowStrength,
      moodLambda,
      dt,
    );
    curKeyIntensity = THREE.MathUtils.damp(
      curKeyIntensity,
      targetPalette.keyIntensity,
      moodLambda,
      dt,
    );
    curHemiIntensity = THREE.MathUtils.damp(
      curHemiIntensity,
      targetPalette.hemiIntensity,
      moodLambda,
      dt,
    );
    curNightAmount = THREE.MathUtils.damp(curNightAmount, targetPalette.nightAmount, moodLambda, dt);
    curStarOpacity = THREE.MathUtils.damp(curStarOpacity, targetPalette.starOpacity, moodLambda, dt);
    curMoonOpacity = THREE.MathUtils.damp(curMoonOpacity, targetPalette.moonOpacity, moodLambda, dt);
    curBotLightBase = THREE.MathUtils.damp(
      curBotLightBase,
      targetPalette.botLightBase,
      moodLambda,
      dt,
    );
    curFireflyOpacity = THREE.MathUtils.damp(
      curFireflyOpacity,
      targetPalette.fireflyOpacity,
      moodLambda,
      dt,
    );
    curExposure = THREE.MathUtils.damp(curExposure, targetPalette.exposure, moodLambda, dt);
    curEnvBase = THREE.MathUtils.damp(curEnvBase, targetPalette.envBase, moodLambda, dt);

    // Storm lightning flashes + thunder callback (only active in Storm mode, never gentle Rain)
    if (state.weather === 'storm') {
      nextLightningTimer -= dt;
      if (nextLightningTimer <= 0) {
        const strikeIntensity = 0.62 + Math.random() * 0.38;
        // Shift storm flash direction organically across the distant horizon
        const strikeAngle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.85;
        const strikeElev = 0.18 + Math.random() * 0.22;
        lightningDir
          .set(
            Math.cos(strikeAngle) * Math.cos(strikeElev),
            Math.sin(strikeElev),
            Math.sin(strikeAngle) * Math.cos(strikeElev),
          )
          .normalize();
        lightningLight.position.copy(lightningDir).multiplyScalar(86);

        lightningPulse = strikeIntensity;
        lightningSecondary = 0.16 + Math.random() * 0.12; // natural double flicker
        nextLightningTimer = 5.5 + Math.random() * 7.0;
        callbacks.onLightningFlash?.(strikeIntensity);
      }
    } else {
      lightningSecondary = 0;
    }
    if (lightningSecondary > 0) {
      lightningSecondary -= dt;
      if (lightningSecondary <= 0) {
        lightningPulse = Math.max(lightningPulse, 0.68);
      }
    }
    lightningPulse = THREE.MathUtils.damp(lightningPulse, 0, 10.5, dt);

    // Apply sky, fog, and lighting values — keep Night genuinely dark & stormy when raining
    const overcastFactor = 1 - wetness * (0.34 + curNightAmount * 0.14);
    skyDome.uniforms.uZenithColor.value.copy(curZenith).multiplyScalar(1 - wetness * (0.22 + curNightAmount * 0.18));
    skyDome.uniforms.uMidColor.value.copy(curMid).multiplyScalar(1 - wetness * (0.24 + curNightAmount * 0.2));
    skyDome.uniforms.uHorizonColor.value.copy(curHorizon).multiplyScalar(1 - wetness * (0.26 + curNightAmount * 0.22));
    skyDome.uniforms.uSunDir.value.copy(curSunDir);
    skyDome.uniforms.uSunGlowColor.value.copy(curSunGlow);
    skyDome.uniforms.uSunGlowStrength.value = curSunGlowStrength;
    skyDome.uniforms.uNightAmount.value = curNightAmount;
    skyDome.uniforms.uRainCloudiness.value = wetness;
    skyDome.uniforms.uLightningFlash.value = lightningPulse;
    skyDome.uniforms.uLightningDir.value.copy(lightningDir);
    skyDome.uniforms.uTime.value = elapsed;

    fog.color.copy(curFog).multiplyScalar(1 - wetness * (0.26 + curNightAmount * 0.22));
    fog.density = curFogDensity + wetness * 0.0028;
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(fog.color);
    }

    keyLight.color.copy(curKeyColor);
    keyLight.position.copy(curSunDir).multiplyScalar(68);
    keyLight.intensity = curKeyIntensity * overcastFactor;
    hemiLight.color.copy(curHemiSky);
    hemiLight.groundColor.copy(curHemiGround);
    hemiLight.intensity = curHemiIntensity * (1 - wetness * (0.14 + curNightAmount * 0.22));

    lightningLight.intensity = lightningPulse * (3.6 + curNightAmount * 1.4);
    renderer.toneMappingExposure =
      curExposure * (1 - wetness * 0.08 * curNightAmount) + lightningPulse * 0.14;

    // Rain-soaked sand & sandstone darken realistically instead of brightening under RoomEnvironment
    const wetDarken = 1 - wetness * (0.14 + curNightAmount * 0.16);
    terrainMat.roughness = THREE.MathUtils.lerp(0.92, 0.64 + curNightAmount * 0.08, wetness);
    terrainMat.color.copy(curTerrainTint).multiplyScalar(wetDarken);
    sandstoneMat.roughness = THREE.MathUtils.lerp(0.88, 0.58 + curNightAmount * 0.08, wetness);
    sandstoneWarmMat.roughness = THREE.MathUtils.lerp(0.85, 0.56 + curNightAmount * 0.08, wetness);
    sandstoneMat.color.copy(curRockTint).multiplyScalar(wetDarken);
    sandstoneWarmMat.color.copy(curRockWarmTint).multiplyScalar(wetDarken);
    mesaMat.color.copy(curMesaTint).multiplyScalar(wetDarken);
    pebbleMat.color.copy(curPebbleTint).multiplyScalar(wetDarken);

    // Crucial: Never boost white RoomEnvironment during night rain (that washed out the night!)
    const envRainDelta = THREE.MathUtils.lerp(0.14, -0.16, curNightAmount);
    scene.environmentIntensity = Math.max(0.14, curEnvBase + envRainDelta * wetness);

    // Keep puddle & rain streak colors deeply atmospheric at night
    puddleMat.color.setHex(curNightAmount > 0.5 ? 0x060f1e : 0x132236);
    rainMat.color.setHex(curNightAmount > 0.5 ? 0x7ba4d9 : 0xc8e2ff);

    // Stars & Crescent Moon fade out gracefully during Day or heavy Rain clouds
    const clearSkyFactor = 1 - wetness * 0.85;
    starfield.uniforms.uTime.value = elapsed;
    starfield.uniforms.uOpacity.value = curStarOpacity * clearSkyFactor;
    starfield.points.visible = starfield.uniforms.uOpacity.value > 0.015;

    const moonAlpha = curMoonOpacity * (1 - wetness * 0.72);
    moon.discUniforms.uOpacity.value = moonAlpha;
    moon.haloMat.opacity = 0.42 * moonAlpha;
    moon.group.visible = moonAlpha > 0.015;
    if (moon.group.visible) {
      // Ride smoothly along the celestial sky dome arc with a gentle living drift
      _vec3A
        .copy(curMoonDir)
        .addScaledVector(_up, Math.sin(elapsed * 0.09) * 0.014)
        .normalize()
        .multiplyScalar(170);
      moon.group.position.copy(_vec3A);
      moon.group.lookAt(camera.position);
    }

    // 2. Smooth 3D Seated Camera Rotation
    if (!state.isQuietMode) {
      // Gentle living breathing horizon sway on Home / Sub-views
      targetYaw = Math.sin(elapsed * 0.18) * 0.032;
      targetPitch = (state.isSanctuaryHome ? 0.08 : 0.14) + Math.sin(elapsed * 0.24) * 0.012;
    }

    const camLambda = state.isQuietMode ? 8.2 : 3.2;
    currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, camLambda, dt);
    currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, camLambda, dt);

    // Subtle seated breathing height oscillation
    camera.position.set(
      seatX,
      seatBaseY + Math.sin(elapsed * 0.65) * 0.025,
      seatZ,
    );
    camera.rotation.set(currentPitch, currentYaw, 0);

    // Notify React UI only when crossing the "turned away" threshold (for Center button)
    const turnedAway = Math.abs(targetYaw) > 0.24 || Math.abs(targetPitch - 0.05) > 0.22;
    if (turnedAway !== lastReportedTurnedAway) {
      lastReportedTurnedAway = turnedAway;
      callbacks.onLookChanged?.(turnedAway);
    }

    // 3. Floating 2D Holographic SteadyBot: serene hover, flight handoffs, blinking & tap cheer
    if (botHomeReturnDelay > 0) {
      botHomeReturnDelay = Math.max(0, botHomeReturnDelay - dt);
      if (botHomeReturnDelay === 0 && state.isSanctuaryHome && !state.isQuietMode && botFlightMode === 'away') {
        botFlightMode = 'flying-in';
        botFlightProgress = 0;
      }
    }

    const botVisible = botFlightMode !== 'away';
    botRig.root.visible = botVisible;
    if (botVisible) {
      const hoverOffset = Math.sin(elapsed * 1.45) * 0.085;
      let cheerLift = 0;
      let cheerPulse = 0;
      let cheerTilt = 0;

      if (botCheerTimer > 0) {
        botCheerTimer = Math.max(0, botCheerTimer - dt);
        const progress = 1 - botCheerTimer / 1.35;
        cheerLift = Math.sin(Math.min(1, progress * 2.0) * Math.PI) * 0.24 * (1 - progress * 0.45);
        cheerPulse = Math.sin(progress * Math.PI);
        cheerTilt = Math.sin(progress * Math.PI * 4.0) * 0.09 * (1 - progress);
      }

      let flightX = 0;
      let flightY = 1.12 + hoverOffset + cheerLift;
      let flightScale = 1.0 + cheerPulse * 0.065;
      let flightTilt = Math.sin(elapsed * 0.72) * 0.032 + cheerTilt;
      let flightOpacityMul = 1.0;
      let flightGlowBoost = 0;
      let ringMul = 1.0;

      if (botFlightMode === 'flying-out') {
        botFlightProgress = Math.min(1, botFlightProgress + dt / 0.44);
        const t = botFlightProgress;
        // Brief anticipation dip before zooming upward & shrinking off-screen
        const dip = t < 0.16 ? -Math.sin((t / 0.16) * Math.PI) * 0.16 : 0;
        const climb = Math.max(0, (t - 0.1) / 0.9);
        const climbQuad = climb * climb;
        const climbCubic = climbQuad * climb;

        flightX = climbQuad * 1.55;
        flightY = 1.12 + dip + climbCubic * 5.8;
        flightScale = Math.max(0.16, 1.0 - climbQuad * 0.82);
        flightTilt = -0.32 * climb;
        flightOpacityMul = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1.0;
        flightGlowBoost = Math.sin(t * Math.PI) * 2.6;
        ringMul = Math.max(0, 1 - t * 2.2);

        if (botFlightProgress >= 1) {
          botFlightMode = 'away';
          botRig.root.visible = false;
        }
      } else if (botFlightMode === 'flying-in') {
        botFlightProgress = Math.min(1, botFlightProgress + dt / 0.62);
        const t = botFlightProgress;
        const inv = 1 - t;
        const easeOutCubic = 1 - inv * inv * inv;
        // Gentle settling bob as he glides into his clearing
        const settle = Math.sin(t * Math.PI * 1.5) * 0.14 * (1 - t);

        flightX = -1.35 * (1 - easeOutCubic);
        flightY = 1.12 + (1 - easeOutCubic) * 5.2 + settle + hoverOffset * easeOutCubic;
        flightScale = 0.24 + 0.76 * easeOutCubic + Math.sin(t * Math.PI) * 0.06;
        flightTilt = 0.28 * (1 - easeOutCubic);
        flightOpacityMul = Math.min(1, t * 2.8);
        flightGlowBoost = Math.sin(t * Math.PI) * 1.8;
        ringMul = Math.max(0, (t - 0.25) / 0.75);

        if (botFlightProgress >= 1) {
          botFlightMode = 'present';
        }
      }

      botRig.holoPlane.position.set(flightX, flightY, 0);
      botRig.holoPlane.rotation.z = flightTilt;
      botRig.holoPlane.scale.set(flightScale, flightScale, 1);

      // Periodic natural eye blink via canvas texture swap
      blinkCooldown -= dt;
      if (blinkCooldown <= 0) {
        blinkProgress += dt;
        if (blinkProgress < 0.16) {
          botRig.holoUniforms.uMap.value = textures.botBlink;
        } else {
          botRig.holoUniforms.uMap.value = textures.botOpen;
          blinkProgress = 0;
          blinkCooldown = 3.2 + Math.random() * 3.4;
        }
      }

      // Hologram shader uniforms + glowing projection ring on the sand
      botRig.holoUniforms.uTime.value = elapsed;
      botRig.holoUniforms.uCheerPulse.value = Math.min(1.4, cheerPulse + flightGlowBoost * 0.35);
      botRig.holoUniforms.uOpacity.value = (state.mood === 'day' ? 0.86 : 0.95) * flightOpacityMul;

      const ringScale = 0.94 + Math.sin(elapsed * 1.45) * 0.06 + cheerPulse * 0.22;
      botRig.groundRing.scale.set(ringScale, ringScale, 1);
      botRig.groundRingMat.opacity =
        ((state.mood === 'day' ? 0.34 : 0.56) + Math.sin(elapsed * 2.1) * 0.08 + cheerPulse * 0.26) *
        ringMul;

      // Live teal point light casting holographic reflections across sand ripples & boulders
      botRig.auraLight.position.set(flightX, Math.max(0.4, flightY), 0.35);
      botRig.auraLight.intensity =
        (curBotLightBase + Math.sin(elapsed * 2.1) * 0.32 + cheerPulse * 2.4 + flightGlowBoost) *
        flightOpacityMul;
    }

    // 4. Drifting desert fireflies
    const flyAlpha = curFireflyOpacity * (1 - wetness * 0.88);
    fireflies.visible = flyAlpha > 0.02;
    if (fireflies.visible) {
      fireflyMat.opacity = flyAlpha * (0.72 + Math.sin(elapsed * 1.6) * 0.18);
      const posAttr = fireflyGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        const ph = fireflyPhase[i];
        posAttr.setXYZ(
          i,
          fireflyBase[i * 3] + Math.sin(elapsed * 0.42 + ph) * 0.65,
          fireflyBase[i * 3 + 1] + Math.sin(elapsed * 0.78 + ph * 1.7) * 0.35,
          fireflyBase[i * 3 + 2] + Math.cos(elapsed * 0.38 + ph * 0.8) * 0.65,
        );
      }
      posAttr.needsUpdate = true;
    }

    // 5. Automatic + tap-spawned 3D shooting stars
    if (curStarOpacity * clearSkyFactor > 0.25) {
      nextAutoStarTimer -= dt;
      if (nextAutoStarTimer <= 0) {
        nextAutoStarTimer = 8.5 + Math.random() * 9.0;
        const autoAng = (Math.random() - 0.5) * Math.PI * 1.4 - Math.PI * 0.5;
        const autoElev = 0.28 + Math.random() * 0.42;
        _vec3A.set(
          Math.cos(autoAng) * Math.cos(autoElev),
          Math.sin(autoElev),
          Math.sin(autoAng) * Math.cos(autoElev),
        );
        spawnShootingStarAtDirection(_vec3A);
      }
    }

    for (const s of shootingStars) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.duration) {
        s.active = false;
        s.line.visible = false;
        continue;
      }
      const p = s.age / s.duration;
      const headDist = s.age;
      const tailDist = Math.max(0, headDist - 0.18);

      s.positions[0] = s.origin.x + s.velocity.x * tailDist;
      s.positions[1] = s.origin.y + s.velocity.y * tailDist;
      s.positions[2] = s.origin.z + s.velocity.z * tailDist;
      s.positions[3] = s.origin.x + s.velocity.x * headDist;
      s.positions[4] = s.origin.y + s.velocity.y * headDist;
      s.positions[5] = s.origin.z + s.velocity.z * headDist;

      (s.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      s.material.opacity = Math.sin(p * Math.PI) * 0.92;
    }

    // 6. 3D Falling Rain + Shimmering Sand Puddles + Expanding Ripples
    const showRain = wetness > 0.02;
    rainLines.visible = showRain;
    puddleMat.opacity = wetness * 0.84;
    for (const pm of puddleMeshes) {
      pm.visible = showRain;
    }

    if (showRain) {
      const baseRainOpacity = state.mood === 'day' ? 0.28 : 0.27;
      rainMat.opacity = wetness * (baseRainOpacity + storminess * 0.13);
      const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
      const windX = 1.15 + storminess * 2.45;
      const windZ = 0.45 + storminess * 0.85;
      const speedMul = 0.86 + storminess * 0.36;
      const streakLen = 0.46 + storminess * 0.28;
      // Show ~68% of streaks during calm Rain and 100% during full Storm
      const activeCount = Math.floor(rainCount * (0.68 + storminess * 0.32));

      for (let i = 0; i < rainCount; i++) {
        const base = i * 6;
        if (i >= activeCount) {
          rainPositions[base] = 0;
          rainPositions[base + 1] = -20;
          rainPositions[base + 2] = 0;
          rainPositions[base + 3] = 0;
          rainPositions[base + 4] = -20;
          rainPositions[base + 5] = 0;
          continue;
        }

        let rx = rainSeeds[i * 4];
        let ry = rainSeeds[i * 4 + 1];
        let rz = rainSeeds[i * 4 + 2];
        const spd = rainSeeds[i * 4 + 3] * speedMul;

        ry -= spd * dt;
        rx += windX * dt;
        rz += windZ * dt;

        if (ry < -1.0) {
          ry = 18 + (i % 7) * 0.8;
          rx = ((i * 73.13) % 34) - 17;
          rz = ((i * 41.77) % 34) - 18.5;
        }

        rainSeeds[i * 4] = rx;
        rainSeeds[i * 4 + 1] = ry;
        rainSeeds[i * 4 + 2] = rz;

        rainPositions[base] = rx;
        rainPositions[base + 1] = ry;
        rainPositions[base + 2] = rz;
        rainPositions[base + 3] = rx - windX * 0.032;
        rainPositions[base + 4] = ry + streakLen;
        rainPositions[base + 5] = rz - windZ * 0.032;
      }
      rAttr.needsUpdate = true;

      // Update puddle ripples
      for (const r of ripples) {
        r.mesh.visible = true;
        r.age += dt;
        if (r.age >= r.duration) {
          r.age = 0;
          r.offsetX = (Math.random() - 0.5) * 0.85;
          r.offsetZ = (Math.random() - 0.5) * 0.62;
        }
        const t = r.age / r.duration;
        const pCenter = puddleCenters[r.puddleIndex];
        const wx = pCenter.x + r.offsetX * pCenter.sx * 0.55;
        const wz = pCenter.z + r.offsetZ * pCenter.sz * 0.55;
        r.mesh.position.set(wx, groundHeightAt(wx, wz) + 0.028, wz);
        const sc = 0.03 + t * r.maxScale;
        r.mesh.scale.set(sc, 1, sc);
        r.mat.opacity = (1 - t) * (1 - t) * 0.52 * wetness;
      }
    } else {
      for (const r of ripples) {
        r.mesh.visible = false;
      }
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  rafId = window.requestAnimationFrame(tick);

  return {
    setState(next: DesertWorldState) {
      const wasQuiet = state.isQuietMode;
      const wasHome = state.isSanctuaryHome;
      const prevWeather = state.weather;
      state = { ...next };

      if (prevWeather !== 'storm' && next.weather === 'storm') {
        // Trigger an early rolling thunderclap ~1.3s after entering Storm mode
        nextLightningTimer = 1.1 + Math.random() * 0.8;
      }

      if (!wasQuiet && next.isQuietMode) {
        // Heading into Outside view: SteadyBot swoops smoothly into the desert clearing
        botHomeReturnDelay = 0;
        botFlightMode = 'flying-in';
        botFlightProgress = 0;
      } else if (wasQuiet && !next.isQuietMode) {
        // Leaving Outside view: recenter camera and gently glide back onto Home after fly-out
        targetYaw = 0;
        targetPitch = 0.08;
        if (next.isSanctuaryHome) {
          botHomeReturnDelay = 0.32;
        } else if (botFlightMode === 'present') {
          botFlightMode = 'flying-out';
          botFlightProgress = 0;
        }
      } else if (!next.isQuietMode && wasHome && !next.isSanctuaryHome) {
        // Leaving Home into a text/check-in page: SteadyBot zips off to work on the page
        botHomeReturnDelay = 0;
        if (botFlightMode !== 'away') {
          botFlightMode = 'flying-out';
          botFlightProgress = 0;
        }
      } else if (!next.isQuietMode && !wasHome && next.isSanctuaryHome) {
        // Returning from a text page back to Home: SteadyBot swoops quietly back to the clearing
        botHomeReturnDelay = 0;
        botFlightMode = 'flying-in';
        botFlightProgress = 0;
      }
    },

    addLookDelta(deltaYaw: number, deltaPitch: number) {
      targetYaw += deltaYaw;
      targetPitch = Math.max(-0.26, Math.min(1.32, targetPitch + deltaPitch));
    },

    recenterView() {
      // Shortest angular path back to yaw = 0
      const wrapped = Math.atan2(Math.sin(targetYaw), Math.cos(targetYaw));
      currentYaw = Math.atan2(Math.sin(currentYaw), Math.cos(currentYaw));
      targetYaw = wrapped * 0;
      targetPitch = 0.05;
    },

    triggerBotFlyOut() {
      botHomeReturnDelay = 0;
      if (botFlightMode !== 'away' && botFlightMode !== 'flying-out') {
        botFlightMode = 'flying-out';
        botFlightProgress = 0;
      }
    },

    triggerBotFlyIn() {
      botHomeReturnDelay = 0;
      botFlightMode = 'flying-in';
      botFlightProgress = 0;
    },

    handleTap(ndcX: number, ndcY: number): 'bot' | 'sky' | 'none' {
      _ndc.set(ndcX, ndcY);
      _raycaster.setFromCamera(_ndc, camera);

      // 1. Check SteadyBot tap first
      if (botRig.root.visible && botFlightMode === 'present') {
        const hits = _raycaster.intersectObject(botRig.hitProxy, false);
        if (hits.length > 0) {
          botCheerTimer = 1.35;
          return 'bot';
        }
      }

      // 2. If user tapped above the canyon horizon in the sky dome, launch a 3D shooting star
      if (_raycaster.ray.direction.y > 0.1) {
        spawnShootingStarAtDirection(_raycaster.ray.direction);
        return 'sky';
      }

      return 'none';
    },

    getLookOffsetMagnitude() {
      return Math.abs(targetYaw) + Math.abs(targetPitch - 0.05);
    },

    dispose() {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);

      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points ||
          obj instanceof THREE.Sprite
        ) {
          if ('geometry' in obj && obj.geometry) {
            obj.geometry.dispose();
          }
          const mat = obj.material;
          if (Array.isArray(mat)) {
            for (const m of mat) m.dispose();
          } else if (mat) {
            mat.dispose();
          }
        }
      });

      textures.dispose();
      envRT.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    },
  };
}
