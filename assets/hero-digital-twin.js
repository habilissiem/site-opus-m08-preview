/**
 * SyncBuild 4D — Interactive Architectural Digital Twin (Hero Showcase)
 * Real federated BIM IFC model (EX-CLINICA-3) enhanced with:
 * - Computational 3D geometry (BufferGeometry, ExtrudeGeometry with Shape holes & bevels,
 *   CatmullRomCurve3 + TubeGeometry, LatheGeometry, InstancedMesh & THREE.LOD)
 * - Progressive element-by-element 11-phase 4D executive construction sequence
 * - Astronomically calculated dynamic solar trajectory (NOAA/Spencer, seasonal declination + EoT)
 *   for Brasília, DF (-15.7582°, -47.9092°) with PBR Normal/Roughness maps, PMREM sky IBL & shadows
 * - Smooth cinematographic camera + full interactive orbit/zoom/presets
 * - Adaptive graphics quality tiering + automatic pause when out of viewport or tab hidden
 */

import {
  createPbrSurfaceSet,
  assignBoxProjectedUVs,
  buildExcavationTerrain,
  buildFoundationsSystem,
  buildUndergroundInfrastructure,
  buildDetailedTowerCrane,
  buildDetailedExcavator,
  createVehicleBlueprint,
  createTreeFactory,
  buildDetailedContextBuilding,
  createStreetFurnitureFactory,
  buildRoundedParcelSidewalk
} from './hero-geometry.js';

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

// Remap the 19 real federated IFC stages onto the 11 coherent executive construction phases
const IFC_STAGE_SCHEDULE = {
  0:  [50,  82],   // Fundações e muros de arrimo -> Fundações
  1:  [82,  114],  // Pilares de arranque e drenagem -> Infraestrutura
  2:  [114, 144],  // Laje do térreo e pilares 1º pav -> Superestrutura
  3:  [128, 162],  // Estrutura 1º pav Ala Norte -> Superestrutura
  4:  [144, 178],  // Estrutura 1º pav Ala Sul -> Superestrutura
  5:  [162, 192],  // Pilares e laje 2º pav -> Superestrutura
  6:  [178, 206],  // Vigas 2º pav Ala Norte -> Superestrutura
  7:  [192, 218],  // Vigas 2º pav Ala Sul -> Superestrutura
  9:  [218, 244],  // Vedações 1º pav Ala Norte -> Vedações
  10: [232, 256],  // Vedações 1º pav Ala Sul -> Vedações
  12: [246, 265],  // Vedações 2º pav Ala Norte -> Vedações
  13: [256, 273],  // Vedações 2º pav Ala Sul -> Vedações
  8:  [273, 304],  // Estrutura e cobertura principal -> Cobertura
  17: [292, 314],  // Platibanda, brises e cobertura -> Cobertura
  11: [314, 340],  // Instalações HVAC/hidr/elét 1º pav -> Instalações
  14: [330, 355],  // Instalações HVAC/hidr/elét 2º pav -> Instalações
  15: [355, 382],  // Fachada, pele de vidro 1º pav -> Acabamentos
  16: [370, 396],  // Fachada, pele de vidro 2º pav -> Acabamentos
  18: [386, 405]   // Forros, guarda-corpos e acabamentos -> Acabamentos
};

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

/**
 * Computes solar altitude, azimuth & Three.js directional vector (+X=East, -Z=North, +Y=Up)
 * using calendar date (seasonal declination + Equation of Time), local civil hour,
 * georeferenced coordinates (Brasília, DF), and model north orientation.
 */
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

/* ---------- S4DI Real Federated IFC Binary Loader ---------- */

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

/* ---------- Atmospheric Physical Sky Dome & PMREM Environment ---------- */

function createSkyDome(THREE) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith:  { value: new THREE.Color(0x4b8fd4) },
      uHorizon: { value: new THREE.Color(0xdce9f7) },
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
        col += uSunCol * pow(sunDot, 24.0) * 0.34;
        col += uSunCol * smoothstep(0.9985, 0.9996, sunDot) * 1.25;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(new THREE.SphereGeometry(940, 32, 20), mat);
}

function buildHdrLikePmrem(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(30, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xbad6f5, side: THREE.BackSide })
  );
  envScene.add(dome);
  // Warm solar highlight + bright horizon band for realistic glass & metallic reflections
  const horizonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 8, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf4f7fc, side: THREE.BackSide })
  );
  horizonRing.position.y = 1.5;
  envScene.add(horizonRing);
  const sunGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 12, 12),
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

/* ---------- Adaptive Device Graphics Tiering ---------- */

function detectQualityTier() {
  const isSmall = window.innerWidth <= 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isSmall || cores <= 2 || mem <= 2) {
    return { name: 'low', maxDpr: 1.15, shadowSize: 1024, usePmrem: false, reduced };
  }
  if (window.innerWidth <= 1120 || cores <= 4) {
    return { name: 'medium', maxDpr: 1.4, shadowSize: 1536, usePmrem: true, reduced };
  }
  return { name: 'high', maxDpr: 1.75, shadowSize: 2048, usePmrem: true, reduced };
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

  const tier = detectQualityTier();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: tier.name !== 'low',
      powerPreference: 'high-performance',
      alpha: false
    });
  } catch (err) {
    console.error('[OPUS Hero Digital Twin WebGL]', err);
    if (loadingTextEl) loadingTextEl.textContent = I18N.webglFallback;
    return;
  }

  const initW = Math.max(300, container.clientWidth || 720);
  const initH = Math.max(220, container.clientHeight || 420);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.maxDpr));
  renderer.setSize(initW, initH, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'hero-dt-canvas';
  renderer.domElement.setAttribute('aria-label', 'Simulação 4D interativa SyncBuild 4D Digital Twin');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(0xdbe7f4), 0.0020);

  if (tier.usePmrem) {
    try {
      scene.environment = buildHdrLikePmrem(THREE, renderer);
    } catch { /* graceful fallback without PMREM */ }
  }

  const skyDome = createSkyDome(THREE);
  scene.add(skyDome);

  const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.6, 1500);

  /* ---------- Lighting Rig ---------- */
  const hemi = new THREE.HemisphereLight(0xf2f7ff, 0x8d97a4, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5e4, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
  sun.shadow.camera.near = 12;
  sun.shadow.camera.far = 420;
  const sc = 114;
  sun.shadow.camera.left = -sc;
  sun.shadow.camera.right = sc;
  sun.shadow.camera.top = sc;
  sun.shadow.camera.bottom = -sc;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  const fillLight = new THREE.DirectionalLight(0xcfe2ff, 0.40);
  fillLight.position.set(-70, 55, 65);
  scene.add(fillLight);

  /* ---------- Load & Spatially Sort Real Federated IFC Model (EX-CLINICA-3) ---------- */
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
  clinicGroup.position.set(-cx, -groundY, -cz);
  scene.add(clinicGroup);

  const linPalette = H.palette.map(([r, g, b_]) => {
    const c = new THREE.Color().setRGB(r / 255, g / 255, b_ / 255, THREE.SRGBColorSpace);
    return [c.r, c.g, c.b];
  });

  // Architectural PBR Normal + Roughness micro-surface maps for real IFC concrete/plaster/metal
  const ifcSurfacePbr = createPbrSurfaceSet(THREE, {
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
     COMPUTATIONAL PBR URBAN CONTEXT + 11-PHASE SITE & CONSTRUCTION SYSTEMS
     ========================================================================== */
  const env = new THREE.Group();
  scene.add(env);

  const asphaltPbr = createPbrSurfaceSet(THREE, { baseHex: 0x556070, variance: 10, roughBase: 0.90, normalStrength: 2.0, size: 128, repeat: 32, seed: 11 });
  const paverPbr   = createPbrSurfaceSet(THREE, { baseHex: 0xdfe4eb, variance: 8,  roughBase: 0.82, normalStrength: 2.4, size: 128, repeat: 18, gridCells: 4, seed: 22 });
  const plazaPbr   = createPbrSurfaceSet(THREE, { baseHex: 0xe6e2da, variance: 9,  roughBase: 0.80, normalStrength: 2.1, size: 128, repeat: 14, gridCells: 4, seed: 33 });
  const grassPbr   = createPbrSurfaceSet(THREE, { baseHex: 0x729f58, variance: 13, roughBase: 0.92, normalStrength: 2.4, size: 128, repeat: 24, seed: 44 });
  const earthPbr   = createPbrSurfaceSet(THREE, { baseHex: 0xe5dfd6, variance: 14, roughBase: 0.95, normalStrength: 3.0, size: 128, repeat: 18, seed: 55 });
  const concPbr    = createPbrSurfaceSet(THREE, { baseHex: 0xcbd2db, variance: 9,  roughBase: 0.82, normalStrength: 1.8, size: 128, repeat: 8,  seed: 66 });
  const bldgConcPbr = createPbrSurfaceSet(THREE, { baseHex: 0xe4e8ef, variance: 7, roughBase: 0.78, normalStrength: 1.5, size: 128, repeat: 4,  seed: 77 });

  const asphaltMat  = new THREE.MeshStandardMaterial({ ...asphaltPbr, roughness: 0.90, metalness: 0.03 });
  const parkingMat  = new THREE.MeshStandardMaterial({ ...asphaltPbr, color: 0xadb5c2, roughness: 0.88, metalness: 0.03 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ ...paverPbr, roughness: 0.84, metalness: 0.05 });
  const plazaMat    = new THREE.MeshStandardMaterial({ ...plazaPbr, roughness: 0.82, metalness: 0.05 });
  const grassMat    = new THREE.MeshStandardMaterial({ ...grassPbr, roughness: 0.92 });
  const earthMat    = new THREE.MeshStandardMaterial({ ...earthPbr, roughness: 0.95 });
  const concreteMat = new THREE.MeshStandardMaterial({ ...concPbr, roughness: 0.84, metalness: 0.06 });
  const rebarMat    = new THREE.MeshStandardMaterial({ color: 0x6b4c3b, roughness: 0.65, metalness: 0.72 });
  const pipeMat     = new THREE.MeshStandardMaterial({ color: 0x7e8c9e, roughness: 0.62, metalness: 0.20 });
  const conduitMat  = new THREE.MeshStandardMaterial({ color: 0xe07b16, roughness: 0.50, metalness: 0.16 });
  const ironMat     = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.78 });
  const curbMat     = new THREE.MeshStandardMaterial({ color: 0xc9d1dc, roughness: 0.84 });
  const paintMat    = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 });

  function addBox(parent, w, h, d, x, y, z, mat, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // Wide seamless urban ground plane (positioned below foundation excavation pit so cut pit is never clipped)
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ color: 0xd4dce6, roughness: 0.96 })
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.82;
  baseGround.receiveShadow = true;
  env.add(baseGround);

  // Outer urban block slabs framing the 4 avenues cleanly at street level
  addBox(env, 600, 0.72, 600, 358, -0.58, 0, new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.95 }), false, true);
  addBox(env, 600, 0.72, 600, -352, -0.58, 0, new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.95 }), false, true);
  addBox(env, 120, 0.72, 600, 0, -0.58, -362, new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.95 }), false, true);
  addBox(env, 120, 0.72, 600, 0, -0.58, 366, new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.95 }), false, true);

  // Rounded-corner beveled urban parcel base (Phase 1 natural turf before earthwork)
  const rawParcel = buildRoundedParcelSidewalk(THREE, { w: 78, d: 98, radius: 4.5, thickness: 0.22, mat: grassMat });
  rawParcel.position.set(0.5, -0.22, 1);
  env.add(rawParcel);

  // --- Phase 1: Preparação do terreno (Hoarding, OPUS stripe, Beveled Site Containers, Survey Layout) ---
  const sitePrepGroup = new THREE.Group();
  env.add(sitePrepGroup);
  const hoardingMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62, metalness: 0.12 });
  const opusStripeMat = new THREE.MeshStandardMaterial({ color: 0x6c1fd6, roughness: 0.42, metalness: 0.18 });
  addBox(sitePrepGroup, 75, 2.2, 0.18, 0.5, 1.1, -47.6, hoardingMat, true, true);
  addBox(sitePrepGroup, 75, 0.26, 0.22, 0.5, 1.75, -47.6, opusStripeMat);
  addBox(sitePrepGroup, 75, 2.2, 0.18, 0.5, 1.1, 49.6, hoardingMat, true, true);
  addBox(sitePrepGroup, 75, 0.26, 0.22, 0.5, 1.75, 49.6, opusStripeMat);
  addBox(sitePrepGroup, 0.18, 2.2, 94, -38.1, 1.1, 1, hoardingMat, true, true);
  addBox(sitePrepGroup, 0.22, 0.26, 94, -38.1, 1.75, 1, opusStripeMat);
  addBox(sitePrepGroup, 0.18, 2.2, 36, 39.1, 1.1, 30.8, hoardingMat, true, true);
  addBox(sitePrepGroup, 0.22, 0.26, 36, 39.1, 1.75, 30.8, opusStripeMat);
  addBox(sitePrepGroup, 0.18, 2.2, 32, 39.1, 1.1, -30.8, hoardingMat, true, true);
  addBox(sitePrepGroup, 0.22, 0.26, 32, 39.1, 1.75, -30.8, opusStripeMat);

  // Corrugated modular engineering office containers with beveled roof eaves & glazed windows
  const contMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.42 });
  const contWinMat = new THREE.MeshPhysicalMaterial({ color: 0x8dbce6, roughness: 0.1, metalness: 0.2, reflectivity: 0.9 });
  for (const cxPos of [13.5, 22.0]) {
    addBox(sitePrepGroup, 6.4, 2.65, 2.55, cxPos, 1.325, 36, contMat, true, true);
    addBox(sitePrepGroup, 6.55, 0.22, 2.68, cxPos, 2.52, 36, opusStripeMat, true, false);
    addBox(sitePrepGroup, 1.5, 1.05, 2.60, cxPos - 1.2, 1.5, 36, contWinMat);
    addBox(sitePrepGroup, 1.5, 1.05, 2.60, cxPos + 1.2, 1.5, 36, contWinMat);
  }

  const layoutLinesGroup = new THREE.Group();
  env.add(layoutLinesGroup);
  addBox(layoutLinesGroup, 58, 0.04, 0.24, 0, 0.04, -38, yellowLineMat);
  addBox(layoutLinesGroup, 58, 0.04, 0.24, 0, 0.04, 24, yellowLineMat);
  addBox(layoutLinesGroup, 0.24, 0.04, 62, -29, 0.04, -7, yellowLineMat);
  addBox(layoutLinesGroup, 0.24, 0.04, 62, 29, 0.04, -7, yellowLineMat);

  // --- Phase 2: Displaced Cut/Fill Excavation Terrain + Articulated Hydraulic Excavator ---
  const earthworkGroup = buildExcavationTerrain(THREE, earthMat, curbMat);
  env.add(earthworkGroup);

  const excavator = buildDetailedExcavator(THREE);
  excavator.position.set(16, -0.02, 16);
  excavator.rotation.y = -2.35;
  env.add(excavator);

  // --- Phase 3: Parametric Concrete Pile Caps, Drilled Piles & Chamfered Grade Beams ---
  const foundations = buildFoundationsSystem(THREE, concreteMat, rebarMat);
  env.add(foundations.group);

  // --- Phase 4: Curved Underground Stormwater Pipes, Conduit Banks & Conical Manholes ---
  const infraGroup = buildUndergroundInfrastructure(THREE, pipeMat, conduitMat, concreteMat, ironMat);
  env.add(infraGroup);

  // --- Phase 5–8: Genuine 3D Warren-Truss Articulated Tower Crane ---
  const crane = buildDetailedTowerCrane(THREE);
  crane.group.position.set(27, 0, 22);
  env.add(crane.group);

  // --- Factories for Vehicles, Botanical Trees (LOD), Street Furniture & Context Buildings (LOD) ---
  const spawnCar = createVehicleBlueprint(THREE);
  const spawnTree = createTreeFactory(THREE);
  const furniture = createStreetFurnitureFactory(THREE);
  const lodObjects = [];

  // --- Phase 10: Progressive Urbanization (Rounded Plaza, Lawns, Trees, Benches, Bollards & Sculpted Cars) ---
  const urbanItems = [];
  const urbanGroup = new THREE.Group();
  env.add(urbanGroup);

  const finishedParcel = buildRoundedParcelSidewalk(THREE, { w: 78, d: 98, radius: 4.5, thickness: 0.24, mat: plazaMat });
  finishedParcel.position.set(0.5, -0.22, 1);
  urbanGroup.add(finishedParcel);
  urbanItems.push({ obj: finishedParcel, t: 0.0 });

  const lawns = [
    addBox(urbanGroup, 72, 0.09, 5.4, 0.5, 0.02, -44.6, grassMat),
    addBox(urbanGroup, 72, 0.09, 5.4, 0.5, 0.02, 46.6, grassMat),
    addBox(urbanGroup, 5.4, 0.09, 88, -35.0, 0.02, 1, grassMat),
    addBox(urbanGroup, 5.4, 0.09, 26, 36.0, 0.02, 32, grassMat),
    addBox(urbanGroup, 5.4, 0.09, 24, 36.0, 0.02, -33, grassMat)
  ];
  lawns.forEach((m, i) => urbanItems.push({ obj: m, t: 0.14 + i * 0.05 }));

  const entryPlaza = buildRoundedParcelSidewalk(THREE, { w: 16, d: 24, radius: 1.8, thickness: 0.06, mat: sidewalkMat });
  entryPlaza.position.set(33, 0.0, -3);
  urbanGroup.add(entryPlaza);
  urbanItems.push({ obj: entryPlaza, t: 0.34 });

  const parkingApron = buildRoundedParcelSidewalk(THREE, { w: 26, d: 16, radius: 1.5, thickness: 0.05, mat: parkingMat });
  parkingApron.position.set(18, 0.0, 32);
  urbanGroup.add(parkingApron);
  urbanItems.push({ obj: parkingApron, t: 0.44 });

  const parkingStripes = new THREE.Group();
  urbanGroup.add(parkingStripes);
  for (let i = 0; i < 6; i++) {
    addBox(parkingStripes, 0.14, 0.03, 5.2, 8 + i * 3.2, 0.06, 36, paintMat);
  }
  urbanItems.push({ obj: parkingStripes, t: 0.54 });

  // Architectural benches & illuminated bollards framing the Clinic entrance plaza
  const plazaFurn = new THREE.Group();
  urbanGroup.add(plazaFurn);
  plazaFurn.add(furniture.spawnBench(35.5, 7.5, Math.PI / 2));
  plazaFurn.add(furniture.spawnBench(35.5, -13.5, Math.PI / 2));
  for (const bz of [-11, -7, 1, 5]) {
    plazaFurn.add(furniture.spawnBollard(38.6, bz));
  }
  urbanItems.push({ obj: plazaFurn, t: 0.62 });

  // Clinic frontage botanical trees (planted during Urbanização)
  const siteTreeCoords = [[40.4, 35], [40.4, 17], [40.4, -23], [40.4, -39]];
  siteTreeCoords.forEach(([tx, tz], i) => {
    const t = spawnTree(tx, tz, 0.88 + (i % 2) * 0.09, i + 2);
    urbanGroup.add(t);
    lodObjects.push(t);
    urbanItems.push({ obj: t, t: 0.66 + i * 0.06 });
  });

  // Sculpted contemporary vehicles parked in Clinic bays
  [
    [9.6, 36, 0, 0xf1f5f9],
    [16.0, 36, 0, 0x334155],
    [22.4, 36, 0, 0xdbeafe]
  ].forEach(([cx_, cz_, rot, hex], i) => {
    const c = spawnCar(cx_, cz_, rot, hex);
    urbanGroup.add(c);
    urbanItems.push({ obj: c, t: 0.78 + i * 0.06 });
  });

  // --- Permanent Urban Streets, Beveled Curbs, Crosswalks, Signage, Gooseneck Lamps & Trees ---
  addBox(env, 13.6, 0.14, 720, 49.0, -0.17, 0, asphaltMat);
  addBox(env, 3.6, 0.22, 720, 40.7, -0.10, 0, sidewalkMat);
  addBox(env, 3.6, 0.22, 720, 57.3, -0.10, 0, sidewalkMat);
  addBox(env, 0.26, 0.26, 720, 42.45, -0.09, 0, curbMat);
  addBox(env, 0.26, 0.26, 720, 55.55, -0.09, 0, curbMat);

  addBox(env, 720, 0.14, 12.4, 0, -0.17, 59.0, asphaltMat);
  addBox(env, 720, 0.22, 3.4, 0, -0.10, 51.3, sidewalkMat);
  addBox(env, 720, 0.22, 3.4, 0, -0.10, 66.7, sidewalkMat);
  addBox(env, 720, 0.14, 11.4, 0, -0.17, -56.0, asphaltMat);
  addBox(env, 720, 0.22, 3.2, 0, -0.10, -49.0, sidewalkMat);
  addBox(env, 11.4, 0.14, 720, -46.0, -0.17, 0, asphaltMat);
  addBox(env, 3.2, 0.22, 720, -39.0, -0.10, 0, sidewalkMat);

  // InstancedMesh lane dashes & pedestrian crosswalk stripes (1 draw call!)
  const stripePositions = [];
  for (let z = -220; z <= 220; z += 9) {
    if (Math.abs(z - 59) < 12 || Math.abs(z + 56) < 12 || Math.abs(z + 3) < 6) continue;
    stripePositions.push([49.0, -0.08, z, 0.2, 0.03, 3.8]);
    stripePositions.push([-46.0, -0.08, z, 0.2, 0.03, 3.8]);
  }
  for (let x = -220; x <= 220; x += 9) {
    if (Math.abs(x - 49) < 12 || Math.abs(x + 46) < 12) continue;
    stripePositions.push([x, -0.08, 59.0, 3.8, 0.03, 0.2]);
    stripePositions.push([x, -0.08, -56.0, 3.8, 0.03, 0.2]);
  }
  for (let i = -4; i <= 4; i++) {
    stripePositions.push([49.0 + i * 1.15, -0.08, 48.0, 0.55, 0.03, 3.6]);
    stripePositions.push([38.0, -0.08, 59.0 + i * 1.15, 3.6, 0.03, 0.55]);
    stripePositions.push([49.0 + i * 1.15, -0.08, -3.0, 0.55, 0.03, 3.6]);
  }
  const stripeGeo = new THREE.BoxGeometry(1, 1, 1);
  const stripeInst = new THREE.InstancedMesh(stripeGeo, paintMat, stripePositions.length);
  const dummy = new THREE.Object3D();
  stripePositions.forEach(([x, y, z, sx, sy, sz], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    stripeInst.setMatrixAt(i, dummy.matrix);
  });
  env.add(stripeInst);

  // Boulevard sculpted vehicles
  env.add(spawnCar(45.8, 18, 0, 0xe2e8f0));
  env.add(spawnCar(52.2, -24, Math.PI, 0x334155));
  env.add(spawnCar(14, 56.0, Math.PI / 2, 0xf8fafc));

  // Boulevard botanical trees (LOD)
  [
    [57.8, 38], [57.8, 12], [57.8, -14], [57.8, -38],
    [-28, 51.2], [-10, 51.2], [10, 51.2], [28, 51.2],
    [-38.8, 32], [-38.8, 4], [-38.8, -24], [-38.8, -42],
    [-24, -49], [0, -49], [24, -49],
    [-18, 67.2], [12, 67.2], [36, 67.2]
  ].forEach(([tx, tz], i) => {
    const t = spawnTree(tx, tz, 0.90 + (i % 3) * 0.1, i);
    env.add(t);
    lodObjects.push(t);
  });

  // Curved gooseneck LED streetlamps + crosswalk urban signage
  [-34, -14, 14, 34].forEach((z) => env.add(furniture.spawnLamp(41.8, z, 0)));
  [-22, 4, 28].forEach((x) => env.add(furniture.spawnLamp(x, 52.4, -Math.PI / 2)));
  env.add(furniture.spawnCrosswalkSign(41.9, 1.8, Math.PI / 2));
  env.add(furniture.spawnCrosswalkSign(56.1, -7.8, -Math.PI / 2));
  env.add(furniture.spawnCrosswalkSign(41.9, 44.5, Math.PI / 2));

  // Detailed Architectural Context Buildings with Real Carved 3D Openings & LOD
  const bldgConcMat = new THREE.MeshStandardMaterial({ ...bldgConcPbr, roughness: 0.78, metalness: 0.08 });
  const bldgGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b6a88, roughness: 0.09, metalness: 0.25, reflectivity: 0.95, envMapIntensity: 1.45
  });
  const bldgMullionMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.55 });
  const bldgRoofMat = new THREE.MeshStandardMaterial({ color: 0xcad3df, roughness: 0.88 });

  [
    [42, 19, 24, -18, -84],
    [36, 25, 24, 24, -86],
    [34, 17, 26, 84, -84],
    [28, 22, 44, -80, -24],
    [30, 16, 42, -82, 28],
    [36, 23, 26, -78, -86],
    [40, 19, 28, -124, -66],
    [44, 27, 28, -126, 14],
    [38, 28, 24, -46, -138],
    [44, 22, 26, 12, -142],
    [40, 21, 28, 68, -140]
  ].forEach(([w, h, d, x, z]) => {
    const bldg = buildDetailedContextBuilding(THREE, {
      w, h, d, x, z,
      concreteMat: bldgConcMat,
      glassMat: bldgGlassMat,
      mullionMat: bldgMullionMat,
      roofMat: bldgRoofMat
    });
    env.add(bldg);
    lodObjects.push(bldg);
  });

  /* ==========================================================================
     SMOOTH CINEMATOGRAPHIC & INTERACTIVE SPHERICAL CAMERA CONTROLLER
     ========================================================================== */
  const CAM_PRESETS = {
    cine:   { theta: 0.97, phi: 1.20, radius: 105, target: [2, 4.2, 1],  drift: true },
    hero:   { theta: 0.98, phi: 1.21, radius: 101, target: [2, 4.2, 1],  drift: false },
    aerial: { theta: 0.78, phi: 0.76, radius: 122, target: [0, 2.0, 0],  drift: false },
    facade: { theta: 1.38, phi: 1.34, radius: 72,  target: [10, 4.8, -2], drift: false }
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
    camGoal.theta -= dx * 0.0065;
    camGoal.phi = Math.max(0.42, Math.min(1.44, camGoal.phi - dy * 0.0055));
    needsRender = true;
  });
  const endDrag = () => { isDragging = false; dom.classList.remove('is-dragging'); };
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);
  dom.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    userOverrodeCamera = true;
    camGoal.radius = Math.max(52, Math.min(165, camGoal.radius + e.deltaY * 0.06));
    needsRender = true;
  }, { passive: false });

  camButtons.forEach((btn) => btn.addEventListener('click', () => applyCameraPreset(btn.dataset.camPreset)));
  camResetBtn?.addEventListener('click', () => applyCameraPreset('cine'));

  /* ==========================================================================
     4D EXECUTIVE TIMELINE & DYNAMIC SOLAR SYNCHRONIZATION
     ========================================================================== */
  let currentDay = 185;
  let playing = !tier.reduced;
  const SPEEDS = [0.5, 1, 2, 4];
  let speedIdx = 1;
  let solarEnabled = true;
  let solarAuto = true;
  let solarHour = 9.75;

  function getPhaseForDay(day) {
    for (let i = I18N.phases.length - 1; i >= 0; i--) {
      if (day >= I18N.phases[i].start) return I18N.phases[i];
    }
    return I18N.phases[0];
  }

  function apply4DState(day) {
    currentDay = Math.max(0, Math.min(totalDays, day));
    const d = currentDay;
    const pct = Math.round((d / totalDays) * 100);

    // Phase 1: Site prep
    sitePrepGroup.visible = d >= 2 && d < 410;
    layoutLinesGroup.visible = d >= 6 && d < 58;
    rawParcel.visible = d < 24;

    // Phase 2: Displaced earthwork & excavator
    earthworkGroup.visible = d >= 22 && d < 408;
    excavator.visible = d >= 18 && d < 108;
    if (excavator.visible) {
      excavator.rotation.y = -2.35 + Math.sin(d * 0.14) * 0.55;
    }

    // Phase 3: Progressive concrete pile caps, drilled piles, rebar dowels & grade tie-beams
    foundations.group.visible = d >= 50 && d < 126;
    if (foundations.group.visible) {
      const fProg = Math.min(1, Math.max(0, (d - 50) / 32));
      const capsN = Math.max(1, Math.min(foundations.totalCaps, Math.ceil(fProg * foundations.totalCaps * 1.25)));
      foundations.pilesInst.count = Math.min(foundations.totalCaps * 2, capsN * 2);
      foundations.capsInst.count = capsN;
      foundations.dowelsInst.count = capsN * 4;
      const beamProg = Math.max(0, Math.min(1, (fProg - 0.35) / 0.65));
      foundations.beamsX.count = Math.round(beamProg * foundations.totalBeamsX);
      foundations.beamsZ.count = Math.round(beamProg * foundations.totalBeamsZ);
    }

    // Phase 4: Curved underground stormwater/utility pipes & manholes
    infraGroup.visible = d >= 82 && d < 142;

    // Phase 5–8: Genuine Warren-truss tower crane
    crane.group.visible = d >= 105 && d < 388;
    if (crane.group.visible) {
      const cn = (d - 105) / 283;
      crane.jibGroup.rotation.y = Math.sin(cn * Math.PI * 5.2) * 1.15 - 0.55;
      crane.trolley.position.x = -14 - (Math.sin(cn * Math.PI * 7.4) * 0.5 + 0.5) * 18;
    }

    // Real Federated BIM IFC Batches (Progressive Spatial Growth via setDrawRange)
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

    // Phase 10: Progressive Urbanization
    if (d < 405) {
      urbanGroup.visible = false;
    } else {
      urbanGroup.visible = true;
      const uProg = Math.min(1, (d - 405) / 36);
      for (const item of urbanItems) item.obj.visible = uProg >= item.t;
    }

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

  function applySolarLighting() {
    const dt = addDaysUTC(H.startDate, currentDay);
    if (!solarEnabled) {
      sun.position.set(78, 96, 52);
      sun.color.setHex(0xffffff);
      sun.intensity = 1.55;
      hemi.color.setHex(0xf8fafc);
      hemi.groundColor.setHex(0xa8b2be);
      hemi.intensity = 1.25;
      fillLight.intensity = 0.65;

      skyDome.material.uniforms.uZenith.value.setHex(0x88b4df);
      skyDome.material.uniforms.uHorizon.value.setHex(0xe6eff8);
      skyDome.material.uniforms.uGround.value.setHex(0xdbe3ec);
      skyDome.material.uniforms.uSunDir.value.set(0.6, 0.72, 0.4).normalize();
      skyDome.material.uniforms.uSunCol.value.setHex(0xffffff);
      scene.fog.color.setHex(0xe4edf6);

      if (solarTimeEl) solarTimeEl.textContent = I18N.solarOff;
      if (geoEl) geoEl.textContent = I18N.geoBadge;
      shadowDirty = true;
      needsRender = true;
      return;
    }

    const sp = computeSolarPosition(dt, solarHour, georef.lat, georef.lon, georef.tz, 0);
    sun.position.set(sp.x * 165, sp.y * 165, sp.z * 165);

    const altNorm = Math.max(0, Math.min(1, (Math.sin(sp.alt) - 0.11) / 0.76));
    const isAfternoon = solarHour >= 12.2;

    const lowSunCol = new THREE.Color(isAfternoon ? 0xffa65c : 0xffbe7a);
    const highSunCol = new THREE.Color(0xfffaf0);
    sun.color.copy(lowSunCol).lerp(highSunCol, Math.pow(altNorm, 0.7));
    sun.intensity = 1.35 + 1.25 * altNorm;

    const lowZenith = new THREE.Color(isAfternoon ? 0x3b669e : 0x5282ba);
    const highZenith = new THREE.Color(0x4b93db);
    const lowHorizon = new THREE.Color(isAfternoon ? 0xf6c59f : 0xf7dbc0);
    const highHorizon = new THREE.Color(0xdcebf8);

    const zenithCol = lowZenith.clone().lerp(highZenith, altNorm);
    const horizonCol = lowHorizon.clone().lerp(highHorizon, Math.pow(altNorm, 0.65));

    hemi.color.copy(zenithCol).lerp(new THREE.Color(0xffffff), 0.55);
    hemi.groundColor.setHex(isAfternoon ? 0x9b8e84 : 0x929aa4).lerp(new THREE.Color(0x9aa4ae), altNorm);
    hemi.intensity = 0.62 + 0.48 * altNorm;
    fillLight.intensity = 0.28 + 0.24 * altNorm;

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

  /* ---------- HUD Binding ---------- */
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
  });

  restartBtn?.addEventListener('click', () => {
    currentDay = 0;
    if (solarAuto) solarHour = 7.25;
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

  /* ---------- Viewport Pause & Render Loop ---------- */
  let isVisible = true;
  let rafId = null;
  let lastTs = 0;
  let lastShadowTs = 0;

  function renderFrame(ts) {
    if (!isVisible || document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    const dt = lastTs ? Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;

    if (playing) {
      const speed = SPEEDS[speedIdx];
      const nextDay = currentDay + dt * 20 * speed;
      currentDay = nextDay >= totalDays ? 0 : nextDay;
      apply4DState(currentDay);

      if (solarEnabled && solarAuto) {
        solarHour += dt * 0.72 * speed;
        if (solarHour > 17.35) solarHour = 6.65;
        applySolarLighting();
      } else if (solarEnabled) {
        applySolarLighting();
      }
    }

    const presetCfg = CAM_PRESETS[activePreset];
    if (presetCfg?.drift && !userOverrodeCamera && !tier.reduced) {
      cineClock += dt;
      camGoal.theta = presetCfg.theta + Math.sin(cineClock * 0.19) * 0.22;
      camGoal.phi = presetCfg.phi + Math.sin(cineClock * 0.13) * 0.045;
      camGoal.radius = presetCfg.radius + Math.sin(cineClock * 0.11) * 4.5;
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
      const sinP = Math.sin(camState.phi);
      camera.position.set(
        camState.target.x + camState.radius * sinP * Math.sin(camState.theta),
        camState.target.y + camState.radius * Math.cos(camState.phi),
        camState.target.z + camState.radius * sinP * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);
      for (const lod of lodObjects) lod.update(camera);

      if (shadowDirty && (!playing || ts - lastShadowTs >= 75)) {
        renderer.shadowMap.needsUpdate = true;
        shadowDirty = false;
        lastShadowTs = ts;
      }
      renderer.render(scene, camera);
      needsRender = false;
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
    renderer.setSize(w, h, false);
    needsRender = true;
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(handleResize).observe(container);
  } else {
    window.addEventListener('resize', handleResize);
  }

  applyCameraPreset('cine');
  apply4DState(currentDay);
  applySolarLighting();
  syncHudState();
  for (const lod of lodObjects) lod.update(camera);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);

  if (loadingEl) loadingEl.classList.add('is-hidden');
  startLoop();
}

document.addEventListener('DOMContentLoaded', () => {
  mountHeroDigitalTwin();
});
