/**
 * SyncBuild 4D — Advanced Architectural Digital Twin (Hero Showcase)
 *
 * Protected Core:
 * - `CLINIC_PROTECTED` preserves the federated IFC binary (`assets/data/clinica-4d.s4db`),
 *   all vertices, indices, colors, materials, UVs, transform, and 4D schedule 100% untouched.
 *
 * Exterior Scene Architecture (10 Logical Groups):
 * - CLINIC_PROTECTED, URBAN_ENVIRONMENT, CONSTRUCTION_SITE, CONSTRUCTION_EQUIPMENT,
 *   VEHICLES, WORKERS, VEGETATION, LIGHTING, SOLAR_SYSTEM, ANIMATIONS
 *
 * Image Quality & Performance Pipeline:
 * - Native MSAA always enabled + adaptive DPR (1.5–2.0) with FPS hysteresis
 * - Multi-octave smooth fBM PBR textures with anisotropic mipmap filtering (zero pixel grain)
 * - Z-fighting-free road network, camera near/far depth precision (1.8–920m)
 * - NOAA/Spencer astronomical solar simulation with Shadow Texel-Snapping
 */

import {
  createLegacyClinicPbr,
  assignBoxProjectedUVs,
  createSmoothPbrSurfaceSet,
  buildUrbanBuilding,
  buildRoundedParcelSidewalk,
  buildUrbanRoadNetwork,
  createVegetationFactory
} from './hero-geometry.js';

import {
  buildConstructionSite,
  buildConstructionEquipment,
  createUrbanVehicleSystem,
  createWorkersSystem
} from './hero-site-assets.js';

const THREE_ESM = 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
const THREE_ESM_FALLBACK = 'https://unpkg.com/three@0.169.0/build/three.module.js';
const MODEL_URL = new URL('./data/clinica-4d.s4db', import.meta.url).href;

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

const htmlLang = (document.documentElement.lang || 'pt-BR').toLowerCase();
const LOCALE = htmlLang.startsWith('en') ? 'en' : htmlLang.startsWith('es') ? 'es' : 'pt';

const I18N = {
  pt: {
    dateLocale: 'pt-BR',
    play: 'Reproduzir simulação 4D',
    pause: 'Pausar simulação 4D',
    solarOn: 'Solar',
    solarOff: 'Estúdio',
    auto: 'Auto',
    manual: 'Manual',
    geoBadge: 'Brasília · 15,76°S',
    loading: 'Carregando Digital Twin 4D…',
    webglFallback: 'Visualização 3D interativa requer WebGL ativo no navegador.',
    phases: [
      { id: 1,  start: 0,   end: 22,  name: 'Preparação do terreno' },
      { id: 2,  start: 22,  end: 50,  name: 'Terraplenagem' },
      { id: 3,  start: 50,  end: 82,  name: 'Fundações' },
      { id: 4,  start: 82,  end: 114, name: 'Infraestrutura' },
      { id: 5,  start: 114, end: 218, name: 'Superestrutura' },
      { id: 6,  start: 218, end: 273, name: 'Vedações' },
      { id: 7,  start: 273, end: 314, name: 'Cobertura' },
      { id: 8,  start: 314, end: 355, name: 'Instalações' },
      { id: 9,  start: 355, end: 405, name: 'Acabamentos' },
      { id: 10, start: 405, end: 441, name: 'Urbanização' },
      { id: 11, start: 441, end: 455, name: 'Conclusão da obra' }
    ]
  },
  en: {
    dateLocale: 'en-US',
    play: 'Play 4D simulation',
    pause: 'Pause 4D simulation',
    solarOn: 'Solar',
    solarOff: 'Studio',
    auto: 'Auto',
    manual: 'Manual',
    geoBadge: 'Brasília · 15.76°S',
    loading: 'Loading 4D Digital Twin…',
    webglFallback: 'Interactive 3D view requires WebGL enabled in your browser.',
    phases: [
      { id: 1,  start: 0,   end: 22,  name: 'Site preparation' },
      { id: 2,  start: 22,  end: 50,  name: 'Earthworks & grading' },
      { id: 3,  start: 50,  end: 82,  name: 'Foundations' },
      { id: 4,  start: 82,  end: 114, name: 'Infrastructure' },
      { id: 5,  start: 114, end: 218, name: 'Superstructure' },
      { id: 6,  start: 218, end: 273, name: 'Enclosures & masonry' },
      { id: 7,  start: 273, end: 314, name: 'Roofing & vaults' },
      { id: 8,  start: 314, end: 355, name: 'MEP installations' },
      { id: 9,  start: 355, end: 405, name: 'Finishes & facades' },
      { id: 10, start: 405, end: 441, name: 'Site urbanization' },
      { id: 11, start: 441, end: 455, name: 'Project completion' }
    ]
  },
  es: {
    dateLocale: 'es-ES',
    play: 'Reproducir simulación 4D',
    pause: 'Pausar simulación 4D',
    solarOn: 'Solar',
    solarOff: 'Estudio',
    auto: 'Auto',
    manual: 'Manual',
    geoBadge: 'Brasília · 15,76°S',
    loading: 'Cargando Gemelo Digital 4D…',
    webglFallback: 'La visualización 3D interactiva requiere WebGL activo en el navegador.',
    phases: [
      { id: 1,  start: 0,   end: 22,  name: 'Preparación del terreno' },
      { id: 2,  start: 22,  end: 50,  name: 'Movimiento de tierras' },
      { id: 3,  start: 50,  end: 82,  name: 'Cimentaciones' },
      { id: 4,  start: 82,  end: 114, name: 'Infraestructura' },
      { id: 5,  start: 114, end: 218, name: 'Superestructura' },
      { id: 6,  start: 218, end: 273, name: 'Cerramientos' },
      { id: 7,  start: 273, end: 314, name: 'Cubierta' },
      { id: 8,  start: 314, end: 355, name: 'Instalaciones MEP' },
      { id: 9,  start: 355, end: 405, name: 'Acabados y fachadas' },
      { id: 10, start: 405, end: 441, name: 'Urbanización' },
      { id: 11, start: 441, end: 455, name: 'Conclusión de obra' }
    ]
  }
}[LOCALE];

// PROTECTED: Original Clinic 4D schedule links — DO NOT MODIFY
const IFC_STAGE_SCHEDULE = Object.freeze({
  0:  [50,  82],
  1:  [82,  114],
  2:  [114, 144],
  3:  [128, 162],
  4:  [144, 178],
  5:  [162, 192],
  6:  [178, 206],
  7:  [192, 218],
  9:  [218, 244],
  10: [232, 256],
  12: [246, 265],
  13: [256, 273],
  8:  [273, 304],
  17: [292, 314],
  11: [314, 340],
  14: [330, 355],
  15: [355, 382],
  16: [370, 396],
  18: [386, 405]
});

const PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
const PAUSE_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

/* ---------- Date & Astronomical Solar Position (NOAA / Spencer Algorithm) ---------- */

function addDaysUTC(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + Math.round(days)));
}

function dayOfYearUTC(dt) {
  const start = Date.UTC(dt.getUTCFullYear(), 0, 0);
  return Math.floor((dt.getTime() - start) / 86400000);
}

function formatDate(dt) {
  return new Intl.DateTimeFormat(I18N.dateLocale, {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
  }).format(dt);
}

function formatHour(h) {
  const clamped = Math.max(0, Math.min(23.99, h));
  const hh = Math.floor(clamped);
  const mm = Math.round((clamped - hh) * 60);
  const adjH = mm === 60 ? hh + 1 : hh;
  const adjM = mm === 60 ? 0 : mm;
  return `${String(adjH).padStart(2, '0')}:${String(adjM).padStart(2, '0')}`;
}

function computeSolarPosition(dateObj, localHour, latDeg, lonDeg, tzOffset = -3, northOffsetDeg = 0) {
  const n = dayOfYearUTC(dateObj);
  const gamma = (2 * Math.PI / 365) * (n - 1 + (localHour - 12) / 24);
  const eot = 229.18 * (
    0.000075 +
    0.001868 * Math.cos(gamma) -
    0.032077 * Math.sin(gamma) -
    0.014615 * Math.cos(2 * gamma) -
    0.040849 * Math.sin(2 * gamma)
  );
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const timeOffset = eot + 4 * lonDeg - 60 * tzOffset;
  const trueSolarTime = localHour * 60 + timeOffset;
  const haRad = ((trueSolarTime / 4) - 180) * D2R;
  const latRad = latDeg * D2R;
  const sinAlt = Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(haRad);
  const rawAlt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const alt = Math.max(5.5 * D2R, rawAlt);
  const cosAlt = Math.cos(alt);
  const sinAz = (-Math.cos(decl) * Math.sin(haRad)) / Math.max(0.0001, cosAlt);
  const cosAz = (Math.sin(decl) - Math.sin(latRad) * Math.sin(alt)) / Math.max(0.0001, Math.cos(latRad) * cosAlt);
  const az = (Math.atan2(sinAz, cosAz) + Math.PI * 2 + northOffsetDeg * D2R) % (Math.PI * 2);

  return {
    alt,
    altDeg: Math.round(Math.max(0, rawAlt * R2D)),
    az,
    azDeg: Math.round(az * R2D),
    x: Math.sin(az) * cosAlt,
    y: Math.sin(alt),
    z: -Math.cos(az) * cosAlt
  };
}

/* ---------- S4DI Real Federated IFC Binary Loader (Protected Clinic) ---------- */

async function fetchModelPack(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Model HTTP ' + res.status);
  let buf = await res.arrayBuffer();
  const u8 = new Uint8Array(buf);
  if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
    const ds = new DecompressionStream('gzip');
    buf = await new Response(new Response(buf).body.pipeThrough(ds)).arrayBuffer();
  }
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'S4DI') throw new Error('Unexpected model format: ' + magic);
  const jlen = dv.getUint32(4, true);
  const header = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf, 8, jlen)));
  let off = 8 + jlen;
  const geoms = new Uint32Array(buf, off, header.geomsCount * 4); off += header.geomsCount * 16;
  const pos = new Float32Array(buf, off, header.posCount); off += header.posCount * 4;
  const idx = new Uint32Array(buf, off, header.idxCount); off += header.idxCount * 4;
  const batches = header.batches.map((b) => {
    const meta = new Uint32Array(buf, off, b.instCount * 2); off += b.instCount * 8;
    const mats = new Float32Array(buf, off, b.instCount * 12); off += b.instCount * 48;
    return { ...b, meta, mats };
  });
  return { header, geoms, pos, idx, batches };
}

/* ---------- Atmospheric Physical Sky Dome & HDR-like PMREM Environment ---------- */

function createSkyDome(THREE) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith:  { value: new THREE.Color(0x4a8fd6) },
      uHorizon: { value: new THREE.Color(0xdceaf8) },
      uGround:  { value: new THREE.Color(0xd4dde7) },
      uSunDir:  { value: new THREE.Vector3(0.6, 0.7, -0.3).normalize() },
      uSunCol:  { value: new THREE.Color(0xfff4d6) }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.56))
          : mix(uHorizon, uGround, clamp(-h * 3.5, 0.0, 1.0));
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunDot, 22.0) * 0.30;
        col += uSunCol * smoothstep(0.9985, 0.9996, sunDot) * 1.15;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(new THREE.SphereGeometry(780, 32, 20), mat);
}

function buildHdrLikePmrem(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(30, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xb4d4f6, side: THREE.BackSide })
  ));
  const horizonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 9, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf4f8fd, side: THREE.BackSide })
  );
  horizonRing.position.y = 1.6;
  envScene.add(horizonRing);
  const sunGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff8e6 })
  );
  sunGlow.position.set(16, 18, -10);
  envScene.add(sunGlow);
  const groundBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0x9aa4b0 })
  );
  groundBounce.rotation.x = -Math.PI / 2;
  groundBounce.position.y = -4;
  envScene.add(groundBounce);
  const tex = pmrem.fromScene(envScene, 0.035).texture;
  pmrem.dispose();
  return tex;
}

/* ---------- Adaptive Quality Profiles (Econômico / Equilibrado / Alta Qualidade) ---------- */

const QUALITY_PROFILES = {
  economico:   { name: 'economico',   maxDpr: 1.50, minDpr: 1.25, shadowSize: 1536, texSize: 128, aniso: 4,  shadowIntervalMs: 110, usePmrem: true },
  equilibrado: { name: 'equilibrado', maxDpr: 1.75, minDpr: 1.40, shadowSize: 2048, texSize: 256, aniso: 8,  shadowIntervalMs: 75,  usePmrem: true },
  alta:        { name: 'alta',        maxDpr: 2.00, minDpr: 1.50, shadowSize: 2048, texSize: 256, aniso: 16, shadowIntervalMs: 55,  usePmrem: true }
};

function selectInitialQualityProfile() {
  const nativeDpr = window.devicePixelRatio || 1;
  const isSmall = window.innerWidth <= 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let base;
  if (isSmall && (cores <= 2 || mem <= 2)) {
    base = QUALITY_PROFILES.economico;
  } else if (isSmall || window.innerWidth <= 1120 || cores <= 4 || mem <= 4) {
    base = QUALITY_PROFILES.equilibrado;
  } else {
    base = QUALITY_PROFILES.alta;
  }

  // Respect native Retina DPR (1.5–2.0) and apply light supersampling (1.35x) on 1x high-end desktops for razor-sharp edges
  const targetDpr = nativeDpr >= 1.5
    ? Math.min(nativeDpr, base.maxDpr)
    : (base.name === 'alta' ? 1.5 : 1.35);

  return { ...base, nativeDpr, currentDpr: targetDpr, reduced };
}

/* ---------- Main Hero Digital Twin Controller ---------- */

async function mountHeroDigitalTwin() {
  const container = document.getElementById('hero-dt-canvas-wrap');
  const rootEl = document.getElementById('hero-digital-twin');
  if (!container || !rootEl) return;

  const loadingEl = document.getElementById('hero-dt-loading');
  const loadingTextEl = document.getElementById('hero-dt-loading-text');
  const playBtn = document.getElementById('hero-dt-play');
  const restartBtn = document.getElementById('hero-dt-restart');
  const speedBtn = document.getElementById('hero-dt-speed');
  const timelineRange = document.getElementById('hero-dt-progress');
  const phaseEl = document.getElementById('hero-dt-phase');
  const dateEl = document.getElementById('hero-dt-date');
  const pctEl = document.getElementById('hero-dt-pct');
  const solarToggleBtn = document.getElementById('hero-dt-solar-toggle');
  const solarModeBtn = document.getElementById('hero-dt-solar-mode');
  const solarRange = document.getElementById('hero-dt-solar-range');
  const solarTimeEl = document.getElementById('hero-dt-solar-time');
  const geoEl = document.getElementById('hero-dt-geo');
  const camButtons = Array.from(rootEl.querySelectorAll('[data-cam-preset]'));
  const camResetBtn = document.getElementById('hero-dt-cam-reset');

  if (loadingTextEl) loadingTextEl.textContent = I18N.loading;

  let THREE, pack;
  try {
    [THREE, pack] = await Promise.all([
      import(THREE_ESM).catch(() => import(THREE_ESM_FALLBACK)),
      fetchModelPack(MODEL_URL)
    ]);
  } catch (err) {
    console.error('[OPUS Hero Digital Twin]', err);
    if (loadingTextEl) loadingTextEl.textContent = I18N.webglFallback;
    return;
  }

  const profile = selectInitialQualityProfile();
  let renderer;
  try {
    // Always keep hardware MSAA active to eliminate jagged edges & pixelation across desktop & mobile
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
  } catch (err) {
    console.error('[OPUS Hero Digital Twin WebGL]', err);
    if (loadingTextEl) loadingTextEl.textContent = I18N.webglFallback;
    return;
  }

  const maxAniso = Math.min(profile.aniso, renderer.capabilities.getMaxAnisotropy() || 4);
  const initW = Math.max(300, container.clientWidth || 720);
  const initH = Math.max(220, container.clientHeight || 420);
  renderer.setPixelRatio(profile.currentDpr);
  renderer.setSize(initW, initH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'hero-dt-canvas';
  renderer.domElement.setAttribute('aria-label', 'Simulação 4D interativa SyncBuild 4D Digital Twin');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(0xdce8f4), 0.0017);

  // Improved depth-buffer precision (near=1.8, far=920) eliminates distant z-fighting
  const camera = new THREE.PerspectiveCamera(34, initW / initH, 1.8, 920);

  /* ==========================================================================
     GROUP 8 & 9: LIGHTING & SOLAR_SYSTEM
     ========================================================================== */
  const lightingGroup = new THREE.Group();
  lightingGroup.name = 'LIGHTING';
  scene.add(lightingGroup);

  const solarSystemGroup = new THREE.Group();
  solarSystemGroup.name = 'SOLAR_SYSTEM';
  scene.add(solarSystemGroup);

  if (profile.usePmrem) {
    try {
      scene.environment = buildHdrLikePmrem(THREE, renderer);
    } catch { /* fallback */ }
  }

  const skyDome = createSkyDome(THREE);
  solarSystemGroup.add(skyDome);

  const hemi = new THREE.HemisphereLight(0xf2f7ff, 0x909aa8, 0.90);
  lightingGroup.add(hemi);

  const fillLight = new THREE.DirectionalLight(0xcfe2ff, 0.36);
  fillLight.position.set(-70, 58, 65);
  lightingGroup.add(fillLight);

  const SHADOW_EXTENT = 104;
  const sun = new THREE.DirectionalLight(0xfff5e4, 2.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
  sun.shadow.camera.near = 18;
  sun.shadow.camera.far = 360;
  sun.shadow.camera.left = -SHADOW_EXTENT;
  sun.shadow.camera.right = SHADOW_EXTENT;
  sun.shadow.camera.top = SHADOW_EXTENT;
  sun.shadow.camera.bottom = -SHADOW_EXTENT;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.026;
  sun.shadow.radius = 2.2;
  solarSystemGroup.add(sun);
  solarSystemGroup.add(sun.target);

  /* ==========================================================================
     GROUP 1: CLINIC_PROTECTED — 100% PRESERVED VERBATIM (DO NOT ALTER!)
     ========================================================================== */
  const H = pack.header;
  const totalDays = H.totalDays;
  const georef = {
    lat: H.georef?.lat ?? -15.758209,
    lon: H.georef?.lon ?? -47.909161,
    tz: -3
  };
  const b = H.bbox;
  const cx = (b[0] + b[3]) * 0.5;
  const cz = (b[2] + b[5]) * 0.5;
  const groundY = b[1] + (H.floorOff || 2.215);

  const clinicGroup = new THREE.Group();
  clinicGroup.name = 'CLINIC_PROTECTED';
  clinicGroup.position.set(-cx, -groundY, -cz);
  scene.add(clinicGroup);

  const linPalette = H.palette.map(([r, g, b_]) => {
    const c = new THREE.Color().setRGB(r / 255, g / 255, b_ / 255, THREE.SRGBColorSpace);
    return [c.r, c.g, c.b];
  });

  // Protected original Clinic materials & micro-surface PBR (unchanged from commit 14fe77a)
  const ifcSurfacePbr = createLegacyClinicPbr(THREE, {
    baseHex: 0xffffff, variance: 8, roughBase: 0.72, roughVar: 0.12, normalStrength: 1.35, size: 128, repeat: 1, seed: 303
  });
  const doneOpaqueMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: ifcSurfacePbr.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: ifcSurfacePbr.roughnessMap,
    roughness: 0.74,
    metalness: 0.14,
    envMapIntensity: 0.85,
    side: THREE.DoubleSide
  });
  const doneGlassMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.08,
    metalness: 0.12,
    reflectivity: 0.92,
    clearcoat: 0.8,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.50,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const activeOpaqueMat = new THREE.MeshStandardMaterial({
    color: 0xe3a600,
    emissive: 0x6b4500,
    emissiveIntensity: 0.28,
    roughness: 0.42,
    metalness: 0.24,
    side: THREE.DoubleSide
  });
  const activeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5b800,
    emissive: 0x6b4500,
    emissiveIntensity: 0.22,
    roughness: 0.15,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const { geoms, pos, idx } = pack;
  const ifcBatches = [];
  let clinicVertSum = 0, clinicIdxTotal = 0, clinicVertTotal = 0;

  for (const bt of pack.batches) {
    const order = new Array(bt.instCount);
    for (let k = 0; k < bt.instCount; k++) {
      const mo = k * 12;
      const ix = bt.mats[mo + 9];
      const iy = bt.mats[mo + 10];
      const iz = bt.mats[mo + 11];
      const sortKey = Math.floor((iy - b[1]) / 2.5) * 10000 + iz * 10 + ix * 0.4;
      order[k] = { k, sortKey };
    }
    order.sort((a, bItem) => a.sortKey - bItem.sortKey);

    const outPos = new Float32Array(bt.totalVerts * 3);
    const outCol = new Float32Array(bt.totalVerts * 3);
    const outIdx = bt.totalVerts <= 65535 ? new Uint16Array(bt.totalIdx) : new Uint32Array(bt.totalIdx);
    const instEndIdx = new Uint32Array(bt.instCount);
    let vo = 0, io = 0;

    for (let s = 0; s < order.length; s++) {
      const k = order[s].k;
      const gi = bt.meta[k * 2];
      const ci = bt.meta[k * 2 + 1];
      const gOff = gi * 4;
      const v0 = geoms[gOff], vc = geoms[gOff + 1], i0 = geoms[gOff + 2], ic = geoms[gOff + 3];
      const mo = k * 12;
      const m0 = bt.mats[mo], m1 = bt.mats[mo + 1], m2 = bt.mats[mo + 2];
      const m4 = bt.mats[mo + 3], m5 = bt.mats[mo + 4], m6 = bt.mats[mo + 5];
      const m8 = bt.mats[mo + 6], m9 = bt.mats[mo + 7], m10 = bt.mats[mo + 8];
      const m12 = bt.mats[mo + 9], m13 = bt.mats[mo + 10], m14 = bt.mats[mo + 11];
      const col = linPalette[ci];
      let pSrc = v0 * 3, pDst = vo * 3;
      for (let j = 0; j < vc; j++) {
        const x = pos[pSrc], y = pos[pSrc + 1], z = pos[pSrc + 2];
        outPos[pDst]     = m0 * x + m4 * y + m8 * z + m12;
        outPos[pDst + 1] = m1 * x + m5 * y + m9 * z + m13;
        outPos[pDst + 2] = m2 * x + m6 * y + m10 * z + m14;
        outCol[pDst] = col[0]; outCol[pDst + 1] = col[1]; outCol[pDst + 2] = col[2];
        pSrc += 3; pDst += 3;
      }
      for (let j = 0; j < ic; j++) outIdx[io + j] = idx[i0 + j] + vo;
      vo += vc; io += ic;
      instEndIdx[s] = io;
    }

    clinicVertTotal += bt.totalVerts;
    clinicIdxTotal += bt.totalIdx;
    for (let i = 0; i < outPos.length; i += 97) clinicVertSum += outPos[i];

    const doneGeo = new THREE.BufferGeometry();
    doneGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
    doneGeo.setAttribute('color', new THREE.BufferAttribute(outCol, 3));
    doneGeo.setIndex(new THREE.BufferAttribute(outIdx, 1));
    doneGeo.computeVertexNormals();
    assignBoxProjectedUVs(THREE, doneGeo, 0.25);
    doneGeo.setDrawRange(0, 0);

    const activeGeo = new THREE.BufferGeometry();
    activeGeo.setAttribute('position', doneGeo.getAttribute('position'));
    activeGeo.setAttribute('color', doneGeo.getAttribute('color'));
    activeGeo.setAttribute('normal', doneGeo.getAttribute('normal'));
    activeGeo.setAttribute('uv', doneGeo.getAttribute('uv'));
    activeGeo.setIndex(doneGeo.getIndex());
    activeGeo.setDrawRange(0, 0);

    const doneMesh = new THREE.Mesh(doneGeo, bt.glass ? doneGlassMat : doneOpaqueMat);
    doneMesh.castShadow = !bt.glass;
    doneMesh.receiveShadow = true;
    doneMesh.visible = false;
    clinicGroup.add(doneMesh);

    const activeMesh = new THREE.Mesh(activeGeo, bt.glass ? activeGlassMat : activeOpaqueMat);
    activeMesh.castShadow = !bt.glass;
    activeMesh.receiveShadow = true;
    activeMesh.visible = false;
    clinicGroup.add(activeMesh);

    const [startDay, endDay] = IFC_STAGE_SCHEDULE[bt.stage] || [
      H.stages[bt.stage].start, H.stages[bt.stage].finish
    ];
    ifcBatches.push({
      stage: bt.stage, glass: !!bt.glass, startDay, endDay,
      instCount: bt.instCount, totalIdx: bt.totalIdx, instEndIdx,
      doneMesh, doneGeo, activeMesh, activeGeo
    });
  }

  /* ==========================================================================
     SHARED ANTI-GRAIN SMOOTH PBR MATERIALS (EXTERIOR SCENE ONLY)
     ========================================================================== */
  const tSz = profile.texSize;
  const asphaltPbr  = createSmoothPbrSurfaceSet(THREE, { baseHex: 0x525d6d, variance: 7,  roughBase: 0.90, normalStrength: 0.62, size: tSz, repeat: 24, anisotropy: maxAniso, seed: 11 });
  const paverPbr    = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xdfe4eb, variance: 6,  roughBase: 0.84, normalStrength: 0.78, size: tSz, repeat: 14, gridCells: 4, anisotropy: maxAniso, seed: 22 });
  const plazaPbr    = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xe7e2d9, variance: 6,  roughBase: 0.82, normalStrength: 0.65, size: tSz, repeat: 10, gridCells: 4, anisotropy: maxAniso, seed: 33 });
  const grassPbr    = createSmoothPbrSurfaceSet(THREE, { baseHex: 0x6f9b57, variance: 10, roughBase: 0.94, normalStrength: 0.65, size: tSz, repeat: 16, anisotropy: maxAniso, seed: 44 });
  const earthPbr    = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xe8e2da, variance: 10, roughBase: 0.96, normalStrength: 0.88, size: tSz, repeat: 12, anisotropy: maxAniso, seed: 55 });
  const gravelPbr   = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xaab0b8, variance: 9,  roughBase: 0.94, normalStrength: 0.85, size: tSz, repeat: 8,  anisotropy: maxAniso, seed: 61 });
  const concPbr     = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xd4dae2, variance: 6,  roughBase: 0.84, normalStrength: 0.55, size: tSz, repeat: 4,  anisotropy: maxAniso, seed: 66 });
  const warmStonePbr = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xe3dcd1, variance: 6, roughBase: 0.82, normalStrength: 0.50, size: tSz, repeat: 4,  anisotropy: maxAniso, seed: 73 });
  const terraPbr    = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xc28a70, variance: 7,  roughBase: 0.84, normalStrength: 0.55, size: tSz, repeat: 4,  anisotropy: maxAniso, seed: 79 });

  const extMats = {
    asphaltMat:     new THREE.MeshStandardMaterial({ ...asphaltPbr, roughness: 0.90, metalness: 0.02 }),
    parkingMat:     new THREE.MeshStandardMaterial({ ...asphaltPbr, color: 0xb2bac6, roughness: 0.88, metalness: 0.02 }),
    sidewalkMat:    new THREE.MeshStandardMaterial({ ...paverPbr, roughness: 0.84, metalness: 0.04 }),
    plazaMat:       new THREE.MeshStandardMaterial({ ...plazaPbr, roughness: 0.82, metalness: 0.04 }),
    grassMat:       new THREE.MeshStandardMaterial({ ...grassPbr, roughness: 0.94, metalness: 0.0 }),
    earthMat:       new THREE.MeshStandardMaterial({ ...earthPbr, roughness: 0.96, metalness: 0.0 }),
    gravelMat:      new THREE.MeshStandardMaterial({ ...gravelPbr, roughness: 0.94, metalness: 0.02 }),
    concreteMat:    new THREE.MeshStandardMaterial({ ...concPbr, roughness: 0.84, metalness: 0.05 }),
    warmStoneMat:   new THREE.MeshStandardMaterial({ ...warmStonePbr, roughness: 0.82, metalness: 0.04 }),
    terracottaMat:  new THREE.MeshStandardMaterial({ ...terraPbr, roughness: 0.84, metalness: 0.04 }),
    offWhiteMat:    new THREE.MeshStandardMaterial({ color: 0xedf0f4, roughness: 0.80, metalness: 0.04 }),
    darkGlassMat:   new THREE.MeshStandardMaterial({ color: 0x2b4057, roughness: 0.10, metalness: 0.36, envMapIntensity: 1.40 }),
    blueGlassMat:   new THREE.MeshStandardMaterial({ color: 0x3f6485, roughness: 0.08, metalness: 0.38, envMapIntensity: 1.50 }),
    railingGlassMat: new THREE.MeshStandardMaterial({ color: 0x7aa4c8, roughness: 0.10, metalness: 0.18, transparent: true, opacity: 0.44 }),
    mullionMat:     new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.40, metalness: 0.55 }),
    darkMetalMat:   new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.46, metalness: 0.52 }),
    darkSteelMat:   new THREE.MeshStandardMaterial({ color: 0x283344, roughness: 0.50, metalness: 0.55 }),
    roofMat:        new THREE.MeshStandardMaterial({ color: 0xc8d0db, roughness: 0.86, metalness: 0.06 }),
    curbMat:        new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.84 }),
    paintMat:       new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 }),
    rebarMat:       new THREE.MeshStandardMaterial({ color: 0x6b4c3b, roughness: 0.66, metalness: 0.70 }),
    pipeMat:        new THREE.MeshStandardMaterial({ color: 0x7d8b9c, roughness: 0.62, metalness: 0.18 }),
    conduitMat:     new THREE.MeshStandardMaterial({ color: 0xe07b16, roughness: 0.52, metalness: 0.14 }),
    ironMat:        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.78 }),
    woodMat:        new THREE.MeshStandardMaterial({ color: 0x9b6e4a, roughness: 0.80 }),
    hoardingMat:    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62, metalness: 0.10 }),
    opusStripeMat:  new THREE.MeshStandardMaterial({ color: 0x6c1fd6, roughness: 0.42, metalness: 0.18 }),
    glassMat:       new THREE.MeshStandardMaterial({ color: 0x6aa3d4, roughness: 0.09, metalness: 0.34, envMapIntensity: 1.40 }),
    yellowMat:      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.22 })
  };

  const lodObjects = [];

  /* ==========================================================================
     GROUP 2: URBAN_ENVIRONMENT (Road Network + 5 Diverse Building Typologies)
     ========================================================================== */
  const urbanEnvGroup = new THREE.Group();
  urbanEnvGroup.name = 'URBAN_ENVIRONMENT';
  scene.add(urbanEnvGroup);

  const horizonGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ color: 0xd5dde7, roughness: 0.96 })
  );
  horizonGround.rotation.x = -Math.PI / 2;
  horizonGround.position.y = -0.35;
  horizonGround.receiveShadow = true;
  urbanEnvGroup.add(horizonGround);

  const roadNet = buildUrbanRoadNetwork(THREE, extMats);
  urbanEnvGroup.add(roadNet.group);

  // Raw parcel green turf (visible before Terraplenagem)
  const rawParcel = buildRoundedParcelSidewalk(THREE, { w: 76, d: 96, radius: 4.5, thickness: 0.16, mat: extMats.grassMat });
  rawParcel.position.set(0.5, -0.16, 1.0);
  urbanEnvGroup.add(rawParcel);

  // 13 Architecturally Diverse Urban Buildings across 5 Distinct Typologies (Asa Norte / Brasília context)
  const urbanBuildingSpecs = [
    { style: 'corporate_glass',       w: 38, h: 28, d: 24, x: 24,   z: -86 },
    { style: 'residential_balconies', w: 42, h: 20, d: 22, x: -20,  z: -86 },
    { style: 'commercial_terracotta', w: 34, h: 18, d: 26, x: 84,   z: -84 },
    { style: 'modernist_pilotis',     w: 28, h: 21, d: 44, x: -78,  z: -24 },
    { style: 'residential_balconies', w: 30, h: 17, d: 40, x: -80,  z: 28 },
    { style: 'stepped_midrise',       w: 34, h: 24, d: 26, x: -78,  z: -86 },
    { style: 'corporate_glass',       w: 36, h: 30, d: 26, x: -46,  z: -138 },
    { style: 'commercial_terracotta', w: 42, h: 22, d: 26, x: 14,   z: -142 },
    { style: 'modernist_pilotis',     w: 38, h: 20, d: 26, x: 70,   z: -140 },
    { style: 'stepped_midrise',       w: 38, h: 20, d: 28, x: -124, z: -66 },
    { style: 'residential_balconies', w: 42, h: 26, d: 28, x: -126, z: 14 },
    { style: 'modernist_pilotis',     w: 32, h: 18, d: 34, x: 96,   z: -42 },
    { style: 'commercial_terracotta', w: 34, h: 16, d: 30, x: 102,  z: 48 }
  ];
  for (const spec of urbanBuildingSpecs) {
    const bldg = buildUrbanBuilding(THREE, { ...spec, materials: extMats });
    urbanEnvGroup.add(bldg);
    lodObjects.push(bldg);
  }

  /* ==========================================================================
     GROUP 3: CONSTRUCTION_SITE (100% Exterior to CLINIC_PROTECTED)
     ========================================================================== */
  const site = buildConstructionSite(THREE, extMats, maxAniso);
  scene.add(site.root);

  /* ==========================================================================
     GROUP 4: CONSTRUCTION_EQUIPMENT (8 Articulated Machines)
     ========================================================================== */
  const equip = buildConstructionEquipment(THREE, extMats);
  scene.add(equip.root);

  /* ==========================================================================
     GROUP 5: VEHICLES (Dynamic Traffic + Parked Delivery Fleet)
     ========================================================================== */
  const vehicleSys = createUrbanVehicleSystem(THREE);
  scene.add(vehicleSys.root);

  /* ==========================================================================
     GROUP 6: WORKERS (Animated Scale-Human Crew)
     ========================================================================== */
  const workerSys = createWorkersSystem(THREE);
  scene.add(workerSys.root);

  /* ==========================================================================
     GROUP 7: VEGETATION (3 Botanical Species + Shrub Planters + Subtle Wind)
     ========================================================================== */
  const vegetationGroup = new THREE.Group();
  vegetationGroup.name = 'VEGETATION';
  scene.add(vegetationGroup);

  const vegFactory = createVegetationFactory(THREE, maxAniso);

  // Permanent Boulevard Trees (diverse species: broadleaf, olive, iconic Brasília Ipê, Imperial Palms)
  const boulevardTreeSpecs = [
    [57.8,  38, 'broadleaf', 0.96], [57.8,  12, 'olive',     0.92],
    [57.8, -14, 'ipe',       0.94], [57.8, -38, 'broadleaf', 0.98],
    [-28,  51.4, 'broadleaf', 0.95], [-10, 51.4, 'olive',    0.90],
    [10,   51.4, 'broadleaf', 0.96], [28,  51.4, 'palm',     0.95],
    [-39.2, 32, 'olive',      0.92], [-39.2,  4, 'broadleaf', 0.96],
    [-39.2,-24, 'ipe',        0.92], [-39.2,-42, 'broadleaf', 0.94],
    [-24,  -49.2, 'broadleaf', 0.94], [0,  -49.2, 'olive',    0.92],
    [24,   -49.2, 'broadleaf', 0.95],
    [-18,   67.2, 'broadleaf', 0.96], [12, 67.2, 'palm',     0.96], [36, 67.2, 'olive', 0.92]
  ];
  boulevardTreeSpecs.forEach(([tx, tz, species, scale], i) => {
    const t = vegFactory.spawnTree(tx, tz, { species, scale, variant: i });
    vegetationGroup.add(t);
    lodObjects.push(t);
  });

  // --- Phase 10–11 Progressive Urbanization & Clinic Landscaping ---
  const urbanItems = [];
  const urbanFinishGroup = new THREE.Group();
  urbanFinishGroup.name = 'FinishedSiteUrbanization';
  urbanEnvGroup.add(urbanFinishGroup);

  const finishedParcel = buildRoundedParcelSidewalk(THREE, { w: 76, d: 96, radius: 4.5, thickness: 0.18, mat: extMats.plazaMat });
  finishedParcel.position.set(0.5, -0.16, 1.0);
  urbanFinishGroup.add(finishedParcel);
  urbanItems.push({ obj: finishedParcel, t: 0.0 });

  function addFinishBox(w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    urbanFinishGroup.add(m);
    return m;
  }

  const lawns = [
    addFinishBox(70, 0.08, 5.4, 0.5, 0.04, -44.2, extMats.grassMat),
    addFinishBox(70, 0.08, 5.4, 0.5, 0.04, 46.2, extMats.grassMat),
    addFinishBox(5.2, 0.08, 86, -34.8, 0.04, 1.0, extMats.grassMat),
    addFinishBox(5.2, 0.08, 25, 35.8, 0.04, 32.0, extMats.grassMat),
    addFinishBox(5.2, 0.08, 23, 35.8, 0.04, -33.0, extMats.grassMat)
  ];
  lawns.forEach((m, i) => urbanItems.push({ obj: m, t: 0.14 + i * 0.05 }));

  const entryPlaza = buildRoundedParcelSidewalk(THREE, { w: 14, d: 24, radius: 1.8, thickness: 0.06, mat: extMats.sidewalkMat });
  entryPlaza.position.set(32.8, 0.02, -3.0);
  urbanFinishGroup.add(entryPlaza);
  urbanItems.push({ obj: entryPlaza, t: 0.34 });

  const parkingApron = buildRoundedParcelSidewalk(THREE, { w: 26, d: 16, radius: 1.5, thickness: 0.05, mat: extMats.parkingMat });
  parkingApron.position.set(17.5, 0.02, 33.5);
  urbanFinishGroup.add(parkingApron);
  urbanItems.push({ obj: parkingApron, t: 0.44 });

  const parkingStripes = new THREE.Group();
  urbanFinishGroup.add(parkingStripes);
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 5.2), extMats.paintMat);
    st.position.set(7.8 + i * 3.2, 0.09, 36.2);
    parkingStripes.add(st);
  }
  urbanItems.push({ obj: parkingStripes, t: 0.54 });

  // Architectural benches, illuminated bollards & sculpted shrub planter beds framing Clinic entrance
  const plazaFurn = new THREE.Group();
  urbanFinishGroup.add(plazaFurn);
  plazaFurn.add(roadNet.furniture.spawnBench(35.2, 7.2, Math.PI / 2));
  plazaFurn.add(roadNet.furniture.spawnBench(35.2, -13.2, Math.PI / 2));
  for (const bz of [-11, -7, 1, 5]) plazaFurn.add(roadNet.furniture.spawnBollard(38.2, bz));
  plazaFurn.add(vegFactory.spawnPlanterBed(32.5, 11.2, 5.2, 1.5));
  plazaFurn.add(vegFactory.spawnPlanterBed(32.5, -17.2, 5.2, 1.5));
  plazaFurn.add(vegFactory.spawnPlanterBed(-33.5, 16.0, 1.6, 6.2));
  urbanItems.push({ obj: plazaFurn, t: 0.60 });

  // Clinic frontage palms & ornamental trees (planted during Urbanização)
  const siteTrees = [
    [39.4,  34, 'broadleaf', 0.90],
    [39.4,  15, 'palm',      0.92],
    [39.4, -21, 'palm',      0.92],
    [39.4, -38, 'ipe',       0.88]
  ];
  siteTrees.forEach(([tx, tz, species, scale], i) => {
    const t = vegFactory.spawnTree(tx, tz, { species, scale, variant: i + 21 });
    vegetationGroup.add(t);
    lodObjects.push(t);
    urbanItems.push({ obj: t, t: 0.66 + i * 0.05 });
  });
  vehicleSys.parkedList.forEach((car, i) => urbanItems.push({ obj: car, t: 0.78 + i * 0.05 }));

  const animationsNode = new THREE.Group();
  animationsNode.name = 'ANIMATIONS';
  scene.add(animationsNode);

  /* ==========================================================================
     SMOOTH CINEMATOGRAPHIC & INTERACTIVE CAMERA CONTROLLER (Anti-Clipping)
     ========================================================================== */
  const CAM_PRESETS = {
    cine:   { theta: 0.96, phi: 1.19, radius: 108, target: [3, 4.2, 4],   drift: true },
    hero:   { theta: 0.98, phi: 1.20, radius: 104, target: [3, 4.2, 4],   drift: false },
    aerial: { theta: 0.78, phi: 0.74, radius: 128, target: [2, 2.0, 4],   drift: false },
    facade: { theta: 1.38, phi: 1.28, radius: 68,  target: [10, 4.8, 2],  drift: false }
  };

  let activePreset = 'cine';
  const camState = {
    theta: CAM_PRESETS.cine.theta, phi: CAM_PRESETS.cine.phi, radius: CAM_PRESETS.cine.radius,
    target: new THREE.Vector3(...CAM_PRESETS.cine.target)
  };
  const camGoal = {
    theta: CAM_PRESETS.cine.theta, phi: CAM_PRESETS.cine.phi, radius: CAM_PRESETS.cine.radius,
    target: new THREE.Vector3(...CAM_PRESETS.cine.target)
  };

  let isDragging = false, lastPtrX = 0, lastPtrY = 0;
  let userOverrodeCamera = false;
  let cineClock = 0;
  let needsRender = true;
  let shadowDirty = true;

  function applyCameraPreset(name) {
    const p = CAM_PRESETS[name] || CAM_PRESETS.cine;
    activePreset = name;
    userOverrodeCamera = false;
    camGoal.theta = p.theta;
    camGoal.phi = p.phi;
    camGoal.radius = p.radius;
    camGoal.target.set(...p.target);
    camButtons.forEach((btn) => {
      const match = btn.dataset.camPreset === name;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-pressed', String(match));
    });
    needsRender = true;
  }

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', (e) => {
    isDragging = true;
    userOverrodeCamera = true;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    dom.setPointerCapture?.(e.pointerId);
    dom.classList.add('is-dragging');
  });
  dom.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPtrX;
    const dy = e.clientY - lastPtrY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    camGoal.theta -= dx * 0.0062;
    camGoal.phi = Math.max(0.24, Math.min(1.36, camGoal.phi - dy * 0.0052));
    needsRender = true;
  });
  const endDrag = () => { isDragging = false; dom.classList.remove('is-dragging'); };
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    userOverrodeCamera = true;
    camGoal.radius = Math.max(44, Math.min(175, camGoal.radius + e.deltaY * 0.07));
    needsRender = true;
  }, { passive: false });

  camButtons.forEach((btn) => btn.addEventListener('click', () => applyCameraPreset(btn.dataset.camPreset)));
  camResetBtn?.addEventListener('click', () => {
    cineClock = 0;
    applyCameraPreset(activePreset);
  });

  /* ==========================================================================
     GROUP 10: ANIMATIONS & 4D SYNCHRONIZATION ENGINE
     ========================================================================== */
  const SPEEDS = [0.5, 1, 2, 4];
  let speedIdx = 1;
  let playing = true;
  let currentDay = 185;
  let solarEnabled = true;
  let solarAuto = true;
  let solarHour = 9.75;
  let simTime = 0;
  let trafficClock = 0;

  // Dump truck cycle path entering East gate (39.1, 18.0) -> Earthworks staging (32.8, 4.0)
  const dumpPathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(44.0, 0, 18.4),
    new THREE.Vector3(38.0, 0, 18.4),
    new THREE.Vector3(33.5, 0, 16.5),
    new THREE.Vector3(32.8, 0, 8.5),
    new THREE.Vector3(32.8, 0, 3.5)
  ]);

  function getPhaseForDay(day) {
    for (let i = I18N.phases.length - 1; i >= 0; i--) {
      if (day >= I18N.phases[i].start) return I18N.phases[i];
    }
    return I18N.phases[0];
  }

  function updateMachineryArticulation(t, d) {
    // 1. Hydraulic Excavator digging cycle (Terraplenagem & Infraestrutura)
    if (equip.excavator.group.visible) {
      const cyc = t * 1.45;
      equip.excavator.house.rotation.y = Math.sin(cyc * 0.55) * 0.62;
      equip.excavator.boom.rotation.z = Math.sin(cyc) * 0.16 - 0.05;
      equip.excavator.stick.rotation.z = 0.25 + Math.cos(cyc) * 0.24;
      equip.excavator.bucket.rotation.z = -0.35 + Math.sin(cyc + 0.8) * 0.42;
    }

    // 2. Dump Truck entering gate, halting, tilting dump bed, departing (Terraplenagem)
    if (equip.dumpTruck.group.visible) {
      const phase = (t * 0.11) % 1.0;
      let u = 0, tilt = 0, speedSign = 0;
      if (phase < 0.35) {
        u = phase / 0.35; speedSign = 1;
      } else if (phase < 0.65) {
        u = 1.0;
        const dumpP = (phase - 0.35) / 0.30;
        tilt = Math.sin(dumpP * Math.PI) * 0.56;
      } else {
        u = 1.0 - (phase - 0.65) / 0.35; speedSign = -1;
      }
      const pt = dumpPathCurve.getPointAt(Math.max(0, Math.min(1, u)));
      const tan = dumpPathCurve.getTangentAt(Math.max(0, Math.min(1, u)));
      equip.dumpTruck.group.position.copy(pt);
      equip.dumpTruck.group.rotation.y = Math.atan2(tan.x, tan.z);
      equip.dumpTruck.bedPivot.rotation.x = -tilt;
      if (speedSign !== 0) {
        for (const w of equip.dumpTruck.wheels) w.rotation.x += speedSign * 0.12;
      }
      // Guardhouse boom barrier raises smoothly when dump truck approaches East gate
      site.barrierPivot.rotation.x = u < 0.38 ? 1.18 : 0.0;
    } else {
      site.barrierPivot.rotation.x = d >= 45 && d < 395 ? 1.12 : 0.0;
    }

    // 3. Concrete Mixer Truck continuous helical drum rotation (Fundações & Superestrutura)
    if (equip.mixerTruck.group.visible) {
      equip.mixerTruck.drumPivot.rotation.z = t * 1.85;
    }

    // 4. Concrete Boom Pump articulated 3-section pouring sweep (Fundações & Superestrutura)
    if (equip.concretePump.group.visible) {
      equip.concretePump.turret.rotation.y = Math.PI * 0.48 + Math.sin(t * 0.52) * 0.32;
      equip.concretePump.boom1.rotation.z = 0.52 + Math.sin(t * 0.38) * 0.06;
      equip.concretePump.boom2.rotation.z = 1.08 + Math.cos(t * 0.45) * 0.09;
      equip.concretePump.boom3.rotation.z = 0.85 + Math.sin(t * 0.62) * 0.10;
    }

    // 5. Warren-Truss Tower Crane smooth slewing, trolley travel & load hoisting (Estrutura–Cobertura)
    if (equip.towerCrane.group.visible) {
      const cn = (d - 105) / 285;
      equip.towerCrane.jibGroup.rotation.y = Math.sin(cn * Math.PI * 4.2 + t * 0.22) * 0.95 - 0.58;
      equip.towerCrane.trolley.position.x = -14 - (Math.sin(t * 0.34) * 0.5 + 0.5) * 18;
      const hoistDepth = 7.5 + (Math.sin(t * 0.58) * 0.5 + 0.5) * 7.2;
      equip.towerCrane.loadGroup.position.y = -hoistDepth;
      equip.towerCrane.ropeL.scale.y = hoistDepth;
      equip.towerCrane.ropeR.scale.y = hoistDepth;
    }

    // 6. Scissor Lifts raising & lowering smoothly along East facade (Vedações–Acabamentos)
    if (equip.scissorLiftA.group.visible) {
      const liftA = 0.48 + (Math.sin(t * 0.65) * 0.5 + 0.5) * 0.72;
      equip.scissorLiftA.scissorArmGroup.scale.y = liftA;
      equip.scissorLiftA.deck.position.y = 0.62 + 3.45 * liftA;

      const liftB = 0.48 + (Math.cos(t * 0.55 + 1.0) * 0.5 + 0.5) * 0.72;
      equip.scissorLiftB.scissorArmGroup.scale.y = liftB;
      equip.scissorLiftB.deck.position.y = 0.62 + 3.45 * liftB;
    }

    // 7. Vibratory Road Compactor rolling back & forth (Terraplenagem & early Urbanização)
    if (equip.compactor.group.visible) {
      const cxPos = 15.0 + Math.sin(t * 0.55) * 7.5;
      equip.compactor.group.position.x = cxPos;
      const dir = Math.cos(t * 0.55) >= 0 ? 1 : -1;
      for (const w of equip.compactor.wheels) w.rotation.x += dir * 0.08;
    }
  }

  function apply4DState(day) {
    currentDay = Math.max(0, Math.min(totalDays, day));
    const d = currentDay;
    const pct = Math.round((d / totalDays) * 100);

    // 1. Site Mobilization & Demobilization
    rawParcel.visible = d < 22;
    site.earthworkGroup.visible = d >= 22 && d < 406;
    site.mobGroup.visible = d >= 3 && d < 414;

    // 2. Material Stockpiles synchronized strictly by phase
    site.aggregatesGroup.visible = d >= 22 && d < 392;
    site.rebarYardGroup.visible = d >= 44 && d < 226;
    site.formworkGroup.visible = d >= 106 && d < 236;
    site.masonryMepGroup.visible = d >= 210 && d < 366;
    site.finishingYardGroup.visible = d >= 346 && d < 406;
    site.perimeterInfraGroup.visible = d >= 80 && d < 146;

    // 3. Heavy Construction Machinery synchronized strictly by phase
    equip.excavator.group.visible = d >= 18 && d < 116;
    equip.dumpTruck.group.visible = d >= 22 && d < 54;
    equip.compactor.group.visible = (d >= 26 && d < 52) || (d >= 404 && d < 424);
    equip.mixerTruck.group.visible = d >= 48 && d < 224;
    equip.concretePump.group.visible = d >= 50 && d < 222;
    equip.towerCrane.group.visible = d >= 106 && d < 352;
    equip.scissorLiftA.group.visible = d >= 216 && d < 404;
    equip.scissorLiftB.group.visible = d >= 224 && d < 402;
    equip.forklift.visible = d >= 112 && d < 402;

    // 4. PROTECTED CLINIC 4D SEQUENCE — 100% UNCHANGED FROM BASELINE!
    for (const bt of ifcBatches) {
      if (d < bt.startDay) {
        bt.doneMesh.visible = false;
        bt.activeMesh.visible = false;
      } else if (d >= bt.endDay || d >= totalDays) {
        bt.doneGeo.setDrawRange(0, bt.totalIdx);
        bt.doneMesh.visible = true;
        bt.activeMesh.visible = false;
      } else {
        const span = Math.max(1, bt.endDay - bt.startDay);
        const progress = (d - bt.startDay) / span;
        const activeCount = Math.max(1, Math.min(bt.instCount, Math.ceil(progress * bt.instCount)));
        const frontWindow = Math.max(1, Math.round(bt.instCount * 0.22));
        const doneCount = Math.max(0, activeCount - frontWindow);

        const doneIdxEnd = doneCount > 0 ? bt.instEndIdx[doneCount - 1] : 0;
        const activeIdxEnd = bt.instEndIdx[activeCount - 1];

        if (doneIdxEnd > 0) {
          bt.doneGeo.setDrawRange(0, doneIdxEnd);
          bt.doneMesh.visible = true;
        } else {
          bt.doneMesh.visible = false;
        }
        const activeLen = activeIdxEnd - doneIdxEnd;
        if (activeLen > 0) {
          bt.activeGeo.setDrawRange(doneIdxEnd, activeLen);
          bt.activeMesh.visible = true;
        } else {
          bt.activeMesh.visible = false;
        }
      }
    }

    // 5. Phase 10–11 Progressive Urbanization & Clean Handover
    if (d < 405) {
      urbanFinishGroup.visible = false;
      for (const item of urbanItems) item.obj.visible = false;
    } else {
      urbanFinishGroup.visible = true;
      const uProg = Math.min(1, (d - 405) / 36);
      for (const item of urbanItems) item.obj.visible = uProg >= item.t;
    }

    // Immediate deterministic positioning of machinery & workers on manual timeline scrub
    updateMachineryArticulation(simTime, d);
    workerSys.updateWorkers(0, simTime, d, !playing);

    const phase = getPhaseForDay(d);
    const dt = addDaysUTC(H.startDate, d);
    if (phaseEl) phaseEl.textContent = `${String(phase.id).padStart(2, '0')} · ${phase.name}`;
    if (dateEl) dateEl.textContent = formatDate(dt);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (timelineRange) {
      timelineRange.value = String(Math.round(d));
      timelineRange.style.setProperty('--dt-fill', `${pct}%`);
    }

    shadowDirty = true;
    needsRender = true;
  }

  /* ---------- Stabilized Astronomical Solar Engine with Shadow Texel-Snapping ---------- */
  const _sunDir = new THREE.Vector3();
  const _sunRight = new THREE.Vector3();
  const _sunUp = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);

  function snapSunShadowOrigin(dirVec, dist = 165) {
    _sunDir.copy(dirVec).normalize();
    _sunRight.crossVectors(_worldUp, _sunDir);
    if (_sunRight.lengthSq() < 1e-4) _sunRight.set(1, 0, 0);
    else _sunRight.normalize();
    _sunUp.crossVectors(_sunDir, _sunRight).normalize();

    // Snap orthographic shadow frustum center to exact shadow-map texel grid to eliminate shimmering
    const texelWorld = (SHADOW_EXTENT * 2) / profile.shadowSize;
    const focusX = 2.0, focusZ = 2.0;
    const projR = focusX * _sunRight.x + focusZ * _sunRight.z;
    const projU = focusX * _sunUp.x + focusZ * _sunUp.z;
    const snapR = Math.round(projR / texelWorld) * texelWorld;
    const snapU = Math.round(projU / texelWorld) * texelWorld;

    const tx = _sunRight.x * snapR + _sunUp.x * snapU;
    const ty = _sunRight.y * snapR + _sunUp.y * snapU;
    const tz = _sunRight.z * snapR + _sunUp.z * snapU;

    sun.target.position.set(tx, ty, tz);
    sun.position.set(tx + _sunDir.x * dist, ty + _sunDir.y * dist, tz + _sunDir.z * dist);
    sun.target.updateMatrixWorld();
  }

  function applySolarLighting() {
    const dt = addDaysUTC(H.startDate, currentDay);
    if (!solarEnabled) {
      snapSunShadowOrigin(new THREE.Vector3(0.58, 0.72, 0.38), 160);
      sun.color.setHex(0xffffff);
      sun.intensity = 1.55;
      hemi.color.setHex(0xf8fafc);
      hemi.groundColor.setHex(0xa8b2be);
      hemi.intensity = 1.22;
      fillLight.intensity = 0.62;

      skyDome.material.uniforms.uZenith.value.setHex(0x88b4df);
      skyDome.material.uniforms.uHorizon.value.setHex(0xe6eff8);
      skyDome.material.uniforms.uGround.value.setHex(0xdbe3ec);
      skyDome.material.uniforms.uSunDir.value.set(0.58, 0.72, 0.38).normalize();
      skyDome.material.uniforms.uSunCol.value.setHex(0xffffff);
      scene.fog.color.setHex(0xe4edf6);

      if (solarTimeEl) solarTimeEl.textContent = I18N.solarOff;
      if (geoEl) geoEl.textContent = I18N.geoBadge;
      shadowDirty = true;
      needsRender = true;
      return;
    }

    const sp = computeSolarPosition(dt, solarHour, georef.lat, georef.lon, georef.tz, 0);
    snapSunShadowOrigin(new THREE.Vector3(sp.x, sp.y, sp.z), 165);

    const altNorm = Math.max(0, Math.min(1, (Math.sin(sp.alt) - 0.11) / 0.76));
    const isAfternoon = solarHour >= 12.2;

    const lowSunCol = new THREE.Color(isAfternoon ? 0xffa65c : 0xffbe7a);
    const highSunCol = new THREE.Color(0xfffaf0);
    sun.color.copy(lowSunCol).lerp(highSunCol, Math.pow(altNorm, 0.7));
    sun.intensity = 1.35 + 1.20 * altNorm;

    const lowZenith = new THREE.Color(isAfternoon ? 0x3b669e : 0x5282ba);
    const highZenith = new THREE.Color(0x4b93db);
    const lowHorizon = new THREE.Color(isAfternoon ? 0xf6c59f : 0xf7dbc0);
    const highHorizon = new THREE.Color(0xdcebf8);

    const zenithCol = lowZenith.clone().lerp(highZenith, altNorm);
    const horizonCol = lowHorizon.clone().lerp(highHorizon, Math.pow(altNorm, 0.65));

    hemi.color.copy(zenithCol).lerp(new THREE.Color(0xffffff), 0.55);
    hemi.groundColor.setHex(isAfternoon ? 0x9b8e84 : 0x929aa4).lerp(new THREE.Color(0x9aa4ae), altNorm);
    hemi.intensity = 0.64 + 0.46 * altNorm;
    fillLight.intensity = 0.28 + 0.22 * altNorm;

    skyDome.material.uniforms.uZenith.value.copy(zenithCol);
    skyDome.material.uniforms.uHorizon.value.copy(horizonCol);
    skyDome.material.uniforms.uGround.value.copy(horizonCol).multiplyScalar(0.92);
    skyDome.material.uniforms.uSunDir.value.set(sp.x, sp.y, sp.z).normalize();
    skyDome.material.uniforms.uSunCol.value.copy(sun.color);
    scene.fog.color.copy(horizonCol);

    if (solarRange) {
      const sunPct = ((solarHour - 6.25) / 11.5) * 100;
      solarRange.value = String(solarHour.toFixed(2));
      solarRange.style.setProperty('--dt-sun-fill', `${Math.max(0, Math.min(100, sunPct)).toFixed(1)}%`);
    }
    if (solarTimeEl) solarTimeEl.textContent = `${formatHour(solarHour)} · ${sp.altDeg}°`;
    if (geoEl) geoEl.textContent = `${I18N.geoBadge} · ${sp.altDeg}°`;

    shadowDirty = true;
    needsRender = true;
  }

  /* ---------- HUD Binding (Preserved 100% Identical Controls) ---------- */
  function syncHudState() {
    if (playBtn) {
      playBtn.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.setAttribute('aria-label', playing ? I18N.pause : I18N.play);
    }
    if (speedBtn) speedBtn.textContent = `${SPEEDS[speedIdx]}×`;
    if (solarToggleBtn) {
      solarToggleBtn.classList.toggle('is-active', solarEnabled);
      solarToggleBtn.setAttribute('aria-pressed', String(solarEnabled));
      const lbl = solarToggleBtn.querySelector('span');
      if (lbl) lbl.textContent = solarEnabled ? I18N.solarOn : I18N.solarOff;
    }
    if (solarModeBtn) {
      solarModeBtn.classList.toggle('is-active', solarAuto && solarEnabled);
      solarModeBtn.disabled = !solarEnabled;
      solarModeBtn.setAttribute('aria-pressed', String(solarAuto));
      solarModeBtn.textContent = solarAuto ? I18N.auto : I18N.manual;
    }
    if (solarRange) solarRange.disabled = !solarEnabled;
  }

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    if (playing && currentDay >= totalDays) {
      currentDay = 0;
      apply4DState(currentDay);
    }
    syncHudState();
    needsRender = true;
  });

  restartBtn?.addEventListener('click', () => {
    currentDay = 0;
    simTime = 0;
    trafficClock = 0;
    if (solarAuto) solarHour = 7.25;
    vehicleSys.resetTraffic();
    workerSys.resetWorkers();
    apply4DState(0);
    applySolarLighting();
    playing = true;
    syncHudState();
  });

  speedBtn?.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    syncHudState();
  });

  timelineRange?.addEventListener('input', () => {
    playing = false;
    apply4DState(Number(timelineRange.value));
    applySolarLighting();
    syncHudState();
  });

  solarToggleBtn?.addEventListener('click', () => {
    solarEnabled = !solarEnabled;
    applySolarLighting();
    syncHudState();
  });

  solarModeBtn?.addEventListener('click', () => {
    solarAuto = !solarAuto;
    applySolarLighting();
    syncHudState();
  });

  solarRange?.addEventListener('input', () => {
    solarEnabled = true;
    solarAuto = false;
    solarHour = Number(solarRange.value);
    applySolarLighting();
    syncHudState();
  });

  /* ---------- Adaptive Resolution Hysteresis & Main Render Loop ---------- */
  let isVisible = true;
  let rafId = null;
  let lastTs = 0;
  let lastShadowTs = 0;
  let lastRenderMs = 16;
  let fpsWinFrames = 0;
  let fpsWinTime = 0;
  let lowFpsStreak = 0;
  let highFpsStreak = 0;
  let measuredFps = 60;

  function evaluateAdaptiveHysteresis(dt) {
    fpsWinFrames++;
    fpsWinTime += dt;
    if (fpsWinTime < 1.8) return;
    measuredFps = Math.round(fpsWinFrames / fpsWinTime);
    fpsWinFrames = 0;
    fpsWinTime = 0;

    if (measuredFps < 26) {
      lowFpsStreak++;
      highFpsStreak = 0;
      if (lowFpsStreak >= 2) {
        lowFpsStreak = 0;
        // First throttle shadow refresh frequency before ever touching pixel ratio
        if (profile.shadowIntervalMs < 180) {
          profile.shadowIntervalMs = Math.min(200, profile.shadowIntervalMs + 45);
        } else if (profile.currentDpr > profile.minDpr) {
          profile.currentDpr = Math.max(profile.minDpr, +(profile.currentDpr - 0.15).toFixed(2));
          renderer.setPixelRatio(profile.currentDpr);
          needsRender = true;
        }
      }
    } else if (measuredFps >= 52) {
      highFpsStreak++;
      lowFpsStreak = 0;
      if (highFpsStreak >= 3) {
        highFpsStreak = 0;
        const maxAllowed = Math.min(profile.nativeDpr >= 1.5 ? profile.nativeDpr : 1.5, profile.maxDpr);
        if (profile.currentDpr < maxAllowed) {
          profile.currentDpr = Math.min(maxAllowed, +(profile.currentDpr + 0.15).toFixed(2));
          renderer.setPixelRatio(profile.currentDpr);
          needsRender = true;
        }
      }
    } else {
      lowFpsStreak = 0;
      highFpsStreak = 0;
    }
  }

  function renderFrame(ts) {
    if (!isVisible || document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    const dt = lastTs ? Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    evaluateAdaptiveHysteresis(dt);

    const speed = SPEEDS[speedIdx];

    // 1. Live Urban Traffic & Traffic-Light Signal Controller (16s full cycle: NS green -> amber -> EW green -> amber)
    if (!profile.reduced && playing) {
      trafficClock = (trafficClock + dt) % 16.0;
      const nsState = trafficClock < 6.5 ? 'green' : trafficClock < 8.0 ? 'amber' : 'red';
      const ewState = trafficClock >= 8.0 && trafficClock < 14.5 ? 'green' : trafficClock >= 14.5 ? 'amber' : 'red';
      roadNet.setTrafficSignals(nsState, ewState);
      vehicleSys.updateTraffic(dt, nsState, ewState);

      simTime += dt * Math.min(2.2, Math.max(0.6, speed));
      vegFactory.updateWind(simTime, profile.reduced);
      needsRender = true;
    }

    // 2. 4D Construction Timeline, Machinery & Workers
    if (playing) {
      const nextDay = currentDay + dt * 18 * speed;
      currentDay = nextDay >= totalDays ? 0 : nextDay;
      apply4DState(currentDay);
      workerSys.updateWorkers(dt * Math.min(2.0, speed), simTime, currentDay, false);

      if (solarEnabled && solarAuto) {
        solarHour += dt * 0.65 * speed;
        if (solarHour > 17.35) solarHour = 6.65;
        applySolarLighting();
      } else if (solarEnabled) {
        applySolarLighting();
      }
    }

    // 3. Smooth Cinematographic Camera Drift & Exponential Damping
    const presetCfg = CAM_PRESETS[activePreset];
    if (presetCfg?.drift && !userOverrodeCamera && !profile.reduced) {
      cineClock += dt;
      camGoal.theta = presetCfg.theta + Math.sin(cineClock * 0.17) * 0.20;
      camGoal.phi = presetCfg.phi + Math.sin(cineClock * 0.12) * 0.04;
      camGoal.radius = presetCfg.radius + Math.sin(cineClock * 0.10) * 4.0;
      needsRender = true;
    }

    const damp = 1 - Math.exp(-dt * 6.5);
    const dTheta = camGoal.theta - camState.theta;
    const dPhi = camGoal.phi - camState.phi;
    const dRad = camGoal.radius - camState.radius;
    const dTarget = camGoal.target.distanceToSquared(camState.target);

    if (Math.abs(dTheta) > 0.0002 || Math.abs(dPhi) > 0.0002 || Math.abs(dRad) > 0.005 || dTarget > 0.0004) {
      camState.theta += dTheta * damp;
      camState.phi += dPhi * damp;
      camState.radius += dRad * damp;
      camState.target.lerp(camGoal.target, damp);
      needsRender = true;
    }

    if (needsRender) {
      const tStart = performance.now();
      const sinP = Math.sin(camState.phi);
      const camY = Math.max(4.5, camState.target.y + camState.radius * Math.cos(camState.phi));
      camera.position.set(
        camState.target.x + camState.radius * sinP * Math.sin(camState.theta),
        camY,
        camState.target.z + camState.radius * sinP * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);
      for (const lod of lodObjects) lod.update(camera);

      const dynamicShadowPace = Math.max(profile.shadowIntervalMs, lastRenderMs * 3.5);
      if (shadowDirty && (!playing || ts - lastShadowTs >= dynamicShadowPace)) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirty = false;
        lastShadowTs = ts;
      }
      renderer.render(scene, camera);
      lastRenderMs = performance.now() - tStart;
      needsRender = false;
    }

    if (lastRenderMs > 120) {
      cancelAnimationFrame(rafId);
      rafId = window.setTimeout(() => {
        rafId = null;
        startLoop();
      }, 36);
    }
  }

  function startLoop() {
    if (rafId == null && isVisible && !document.hidden) {
      lastTs = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible) startLoop();
      },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );
    io.observe(rootEl);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible) startLoop();
  });

  const handleResize = () => {
    const w = Math.max(280, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(profile.currentDpr);
    renderer.setSize(w, h, false);
    needsRender = true;
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(handleResize).observe(container);
  } else {
    window.addEventListener('resize', handleResize);
  }

  /* ---------- Diagnostic & Clinic Integrity Audit Handle (Read-Only) ---------- */
  window.__OPUS_DT_AUDIT__ = {
    snapCamera(presetName) {
      applyCameraPreset(presetName);
      camState.theta = camGoal.theta;
      camState.phi = camGoal.phi;
      camState.radius = camGoal.radius;
      camState.target.copy(camGoal.target);
      const sinP = Math.sin(camState.phi);
      camera.position.set(
        camState.target.x + camState.radius * sinP * Math.sin(camState.theta),
        Math.max(4.5, camState.target.y + camState.radius * Math.cos(camState.phi)),
        camState.target.z + camState.radius * sinP * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);
      for (const lod of lodObjects) lod.update(camera);
      renderer.shadowMap.needsUpdate = true;
      shadowDirty = false;
      renderer.render(scene, camera);
      needsRender = false;
    },
    getStats() {
      return {
        threeRevision: THREE.REVISION,
        profile: profile.name,
        dpr: profile.currentDpr,
        nativeDpr: profile.nativeDpr,
        antialias: renderer.getContextAttributes()?.antialias,
        maxAnisotropy: maxAniso,
        shadowMapSize: profile.shadowSize,
        cameraNear: camera.near,
        cameraFar: camera.far,
        canvasCss: [container.clientWidth, container.clientHeight],
        canvasBuffer: [renderer.domElement.width, renderer.domElement.height],
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        measuredFps,
        groups: scene.children.map((c) => c.name).filter(Boolean),
        clinicProtected: {
          name: clinicGroup.name,
          position: clinicGroup.position.toArray().map((v) => +v.toFixed(4)),
          scale: clinicGroup.scale.toArray(),
          rotation: [clinicGroup.rotation.x, clinicGroup.rotation.y, clinicGroup.rotation.z],
          batches: ifcBatches.length,
          totalVerts: clinicVertTotal,
          totalTris: clinicIdxTotal / 3,
          vertexChecksum: +clinicVertSum.toFixed(3),
          scheduleHash: JSON.stringify(IFC_STAGE_SCHEDULE)
        }
      };
    }
  };

  applyCameraPreset('cine');
  const sinP0 = Math.sin(camState.phi);
  camera.position.set(
    camState.target.x + camState.radius * sinP0 * Math.sin(camState.theta),
    Math.max(4.5, camState.target.y + camState.radius * Math.cos(camState.phi)),
    camState.target.z + camState.radius * sinP0 * Math.cos(camState.theta)
  );
  camera.lookAt(camState.target);
  apply4DState(currentDay);
  applySolarLighting();
  syncHudState();
  for (const lod of lodObjects) lod.update(camera);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);

  if (loadingEl) loadingEl.classList.add('is-hidden');
  window.setTimeout(startLoop, 40);
}

document.addEventListener('DOMContentLoaded', () => {
  mountHeroDigitalTwin();
});
