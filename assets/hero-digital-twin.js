/**
 * SyncBuild 4D — Autodesk Tandem Technical Digital Twin (Marcos 04 & 05 — Full Hybrid Real-GLB Scene)
 *
 * Protected Core (100% UNMODIFIED):
 * - `CLINIC_PROTECTED` preserves the federated IFC binary (`assets/data/clinica-4d.s4db`),
 *   all vertices, indices, colors, materials, UVs, transform, and 4D schedule 100% untouched.
 *
 * Marco 04 (Full External Scene — 29 Verified CC0 1.0 Real GLB Assets):
 * - Progressive Tier 1 -> Tier 2A -> Tier 2B streaming for fast First Paint & iPhone Safari VRAM safety
 * - All 9 exterior categories rebuilt with real CC0 CAD/BIM GLB geometry + Tandem Shaded-with-Edges
 * - True geographic solar alignment using `clinica-4d.s4db` georef (`lat -15.758209, lon -47.909161, rot -91.1°`)
 * - Continuous spatial validation (OBB SAT, swept envelopes, Clinic triangles, ground contact & Z-fighting separation)
 * - Full desktop & iPhone multi-touch support (1-finger 360° orbit + 2-finger pinch-to-zoom)
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import {
  createLegacyClinicPbr,
  assignBoxProjectedUVs,
  createSmoothPbrSurfaceSet,
  buildRoundedParcelSidewalk,
  buildUrbanRoadNetwork
} from './hero-geometry.js';

import {
  createTandemEdgeMaterial,
  loadPocOfficeBuilding,
  loadPocTowerCrane,
  buildTandemContextMassing,
  estimateSceneGpuMemory,
  disposeSceneResources
} from './hero-tandem-style.js';

import { buildTandemConstructionSite } from './hero-site-tandem.js';
import { createMarco04SceneController } from './hero-m04-scene.js';
import {
  runSnapshotSpatialAudit,
  auditSurfaceLayerSeparations,
  SPATIAL_ZONES
} from './hero-spatial-validator.js';

const MODEL_URL = new URL('./data/clinica-4d.s4db', import.meta.url).href;
const S4DB_WORKER_URL = new URL('./s4db-worker.js', import.meta.url).href;
const POC_BUILDING_URL = new URL('./models/poc/poc-office-building.glb', import.meta.url).href;
const POC_CRANE_URL = new URL('./models/poc/poc-tower-crane.glb', import.meta.url).href;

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

  // Geographic azimuth clockwise from True North (0°=N, 90°=E, 180°=S, 270°=W)
  const azGeo = (Math.atan2(sinAz, cosAz) + Math.PI * 2) % (Math.PI * 2);
  // Rotate into unrotated IFC local frame using georef.rot (-91.1° in clinica-4d.s4db) without touching CLINIC_PROTECTED
  const azScene = (azGeo + northOffsetDeg * D2R + Math.PI * 2) % (Math.PI * 2);

  return {
    alt,
    rawAltDeg: +(rawAlt * R2D).toFixed(2),
    altDeg: Math.round(Math.max(0, rawAlt * R2D)),
    azGeo,
    azGeoDeg: Math.round(azGeo * R2D) % 360,
    azScene,
    azSceneDeg: Math.round(azScene * R2D) % 360,
    declDeg: +(decl * R2D).toFixed(2),
    eotMin: +eot.toFixed(2),
    trueSolarHour: +(trueSolarTime / 60).toFixed(2),
    x: Math.sin(azScene) * cosAlt,
    y: Math.sin(alt),
    z: -Math.cos(azScene) * cosAlt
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

async function loadClinicModelPack(url) {
  if (typeof Worker !== 'undefined') {
    try {
      const result = await new Promise((resolve, reject) => {
        const w = new Worker(S4DB_WORKER_URL);
        const timer = window.setTimeout(() => { w.terminate(); reject(new Error('S4DB worker timeout')); }, 15000);
        w.onmessage = (e) => {
          window.clearTimeout(timer);
          w.terminate();
          if (e.data?.ok) resolve(e.data);
          else reject(new Error(e.data?.error || 'Worker decode failed'));
        };
        w.onerror = (err) => {
          window.clearTimeout(timer);
          w.terminate();
          reject(err);
        };
        w.postMessage({ url, uvScale: 0.25 });
      });
      return { ...result, usedWorker: true };
    } catch {
      /* graceful fallback to main-thread decoder */
    }
  }
  const t0 = performance.now();
  const rawPack = await fetchModelPack(url);
  return { rawPack, usedWorker: false, workerDecodeMs: Math.round(performance.now() - t0) };
}

/* ---------- Clean Autodesk Tandem Architectural Sky & Neutral Studio PMREM ---------- */

function createTandemSkyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith:  { value: new THREE.Color(0x7ca2cc) },
      uHorizon: { value: new THREE.Color(0xe2eaf3) },
      uGround:  { value: new THREE.Color(0xd5dde7) },
      uSunDir:  { value: new THREE.Vector3(0.6, 0.7, -0.3).normalize() },
      uSunCol:  { value: new THREE.Color(0xfffaf0) }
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
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.65))
          : mix(uHorizon, uGround, clamp(-h * 3.5, 0.0, 1.0));
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunDot, 28.0) * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(new THREE.SphereGeometry(780, 32, 20), mat);
}

function buildTandemPmrem(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(30, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xc8daf0, side: THREE.BackSide })
  ));
  const horizonRing = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 10, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xeef3f9, side: THREE.BackSide })
  );
  horizonRing.position.y = 1.6;
  envScene.add(horizonRing);
  const sunGlow = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfffaf0 })
  );
  sunGlow.position.set(16, 18, -10);
  envScene.add(sunGlow);
  const groundBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0x8e9aa8 })
  );
  groundBounce.rotation.x = -Math.PI / 2;
  groundBounce.position.y = -4;
  envScene.add(groundBounce);
  const tex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  return tex;
}

/* ---------- 5 Adaptive Graphic Quality Profiles (Marco 07) ---------- */

const QUALITY_PROFILES = {
  ultra:         { name: 'ultra',         maxDpr: 2.00, minDpr: 1.35, shadowSize: 2048, texSize: 256, aniso: 16, shadowIntervalMs: 65,  usePmrem: true },
  high:          { name: 'high',          maxDpr: 1.65, minDpr: 1.20, shadowSize: 2048, texSize: 256, aniso: 8,  shadowIntervalMs: 85,  usePmrem: true },
  balanced:      { name: 'balanced',      maxDpr: 1.35, minDpr: 1.05, shadowSize: 1536, texSize: 256, aniso: 8,  shadowIntervalMs: 120, usePmrem: true },
  mobile:        { name: 'mobile',        maxDpr: 1.35, minDpr: 1.00, shadowSize: 1024, texSize: 128, aniso: 4,  shadowIntervalMs: 150, usePmrem: true },
  compatibility: { name: 'compatibility', maxDpr: 1.00, minDpr: 0.90, shadowSize: 1024, texSize: 128, aniso: 4,  shadowIntervalMs: 220, usePmrem: false }
};

function selectInitialQualityProfile() {
  const nativeDpr = window.devicePixelRatio || 1;
  const isSmall = window.innerWidth <= 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let base;
  if (cores <= 2 && mem <= 2) base = QUALITY_PROFILES.compatibility;
  else if (isSmall) base = QUALITY_PROFILES.mobile;
  else if (window.innerWidth <= 1120 || cores <= 4 || mem <= 4) base = QUALITY_PROFILES.balanced;
  else if (cores >= 8 && mem >= 8) base = QUALITY_PROFILES.ultra;
  else base = QUALITY_PROFILES.high;

  const targetDpr = nativeDpr >= 1.5
    ? Math.min(nativeDpr, base.maxDpr)
    : Math.min(base.maxDpr, base.name === 'ultra' ? 1.5 : 1.35);

  return {
    ...base,
    nativeDpr,
    currentDpr: targetDpr,
    reduced
  };
}

async function probeWebGpuCapability() {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
    return { supported: false, reason: 'navigator.gpu unavailable', activeBackend: 'WebGL2' };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return { supported: false, reason: 'no GPU adapter returned', activeBackend: 'WebGL2' };
    return {
      supported: true,
      adapterInfo: adapter.info ? { vendor: adapter.info.vendor || '', architecture: adapter.info.architecture || '' } : null,
      activeBackend: 'WebGL2',
      decision: 'Retained WebGL2 in production for 100% Three.js r169 ShaderMaterial/PCFSoftShadowMap/Safari compatibility'
    };
  } catch (err) {
    return { supported: false, reason: String(err?.message || err), activeBackend: 'WebGL2' };
  }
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

  const profile = selectInitialQualityProfile();
  let renderer;
  try {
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
  renderer.toneMappingExposure = 0.93;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'hero-dt-canvas';
  renderer.domElement.setAttribute('aria-label', 'Simulação 4D interativa SyncBuild 4D Digital Twin');
  container.appendChild(renderer.domElement);

  // Marco 08: Stronger, crisper Autodesk Tandem architectural dihedral edge materials
  const heroEdgeMat = createTandemEdgeMaterial(THREE, { color: 0x1b2636, opacity: 0.44, nearFade: 72, farFade: 235, minOpacity: 0.14 });
  const siteEdgeMat = createTandemEdgeMaterial(THREE, { color: 0x243244, opacity: 0.36, nearFade: 62, farFade: 205, minOpacity: 0.11 });
  const ctxEdgeMat  = createTandemEdgeMaterial(THREE, { color: 0x475569, opacity: 0.30, nearFade: 85, farFade: 250, minOpacity: 0.08 });

  const webgpuProbePromise = probeWebGpuCapability();
  let webgpuProbeResult = { supported: false, activeBackend: 'WebGL2', pending: true };
  webgpuProbePromise.then((res) => { webgpuProbeResult = res; });

  const tMountStart = performance.now();
  let clinicPayload, pocBuilding, pocCrane;
  try {
    [clinicPayload, pocBuilding, pocCrane] = await Promise.all([
      loadClinicModelPack(MODEL_URL),
      loadPocOfficeBuilding(THREE, GLTFLoader, POC_BUILDING_URL, { maxAniso, edgeMaterial: heroEdgeMat }),
      loadPocTowerCrane(THREE, GLTFLoader, mergeGeometries, POC_CRANE_URL, { maxAniso, edgeMaterial: heroEdgeMat })
    ]);
  } catch (err) {
    console.error('[OPUS Hero Digital Twin Load]', err);
    if (loadingTextEl) loadingTextEl.textContent = I18N.webglFallback;
    return;
  }
  const tier1Ms = Math.round(performance.now() - tMountStart);
  const clinicUsedWorker = !!clinicPayload.usedWorker;
  const clinicWorkerDecodeMs = clinicPayload.workerDecodeMs ?? 0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(0xe2eaf3), 0.00112);
  const camera = new THREE.PerspectiveCamera(34, initW / initH, 1.8, 920);

  /* ==========================================================================
     LIGHTING & SOLAR SYSTEM (Marco 08 Calibrated Autodesk Tandem Daylight Contrast)
     ========================================================================== */
  const lightingGroup = new THREE.Group();
  lightingGroup.name = 'LIGHTING';
  scene.add(lightingGroup);

  const solarSystemGroup = new THREE.Group();
  solarSystemGroup.name = 'SOLAR_SYSTEM';
  scene.add(solarSystemGroup);

  if (profile.usePmrem) {
    try { scene.environment = buildTandemPmrem(renderer); } catch { /* fallback */ }
  }

  const skyDome = createTandemSkyDome();
  solarSystemGroup.add(skyDome);

  // Stronger directional sun vs cooler lower-fill hemisphere -> crisp horizontal/vertical tonal depth (no washed-out glare!)
  const hemi = new THREE.HemisphereLight(0xeef5fc, 0x7d8a9a, 0.80);
  lightingGroup.add(hemi);

  const fillLight = new THREE.DirectionalLight(0xcfe0f5, 0.30);
  fillLight.position.set(-70, 58, 65);
  lightingGroup.add(fillLight);

  const SHADOW_EXTENT = 108;
  const sun = new THREE.DirectionalLight(0xfff9f0, 2.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
  sun.shadow.camera.near = 18;
  sun.shadow.camera.far = 350;
  sun.shadow.camera.left = -SHADOW_EXTENT;
  sun.shadow.camera.right = SHADOW_EXTENT;
  sun.shadow.camera.top = SHADOW_EXTENT;
  sun.shadow.camera.bottom = -SHADOW_EXTENT;
  sun.shadow.bias = -0.00030;
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = 2.2;
  solarSystemGroup.add(sun);
  solarSystemGroup.add(sun.target);

  /* ==========================================================================
     GROUP 1: CLINIC_PROTECTED — 100% PRESERVED VERBATIM (DO NOT ALTER!)
     ========================================================================== */
  const H = clinicUsedWorker ? clinicPayload.header : clinicPayload.rawPack.header;
  const totalDays = H.totalDays;
  const georef = {
    lat: H.georef?.lat ?? -15.758209,
    lon: H.georef?.lon ?? -47.909161,
    rot: H.georef?.rot ?? -91.1,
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

  const ifcBatches = [];
  let clinicVertSum = 0, clinicIdxTotal = 0, clinicVertTotal = 0;

  if (clinicUsedWorker) {
    // Zero-copy Web Worker path (produces 100% bit-identical CLINIC_PROTECTED geometry!)
    clinicVertTotal = clinicPayload.clinicVertTotal;
    clinicIdxTotal = clinicPayload.clinicIdxTotal;
    clinicVertSum = clinicPayload.clinicVertSum;

    for (const bt of clinicPayload.batches) {
      const doneGeo = new THREE.BufferGeometry();
      doneGeo.setAttribute('position', new THREE.BufferAttribute(bt.outPos, 3));
      doneGeo.setAttribute('color', new THREE.BufferAttribute(bt.outCol, 3));
      doneGeo.setAttribute('normal', new THREE.BufferAttribute(bt.outNorm, 3));
      doneGeo.setAttribute('uv', new THREE.BufferAttribute(bt.outUv, 2));
      doneGeo.setIndex(new THREE.BufferAttribute(bt.outIdx, 1));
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
        instCount: bt.instCount, totalIdx: bt.totalIdx, instEndIdx: bt.instEndIdx,
        doneMesh, doneGeo, activeMesh, activeGeo
      });
    }
  } else {
    // Main-thread fallback path (bit-identical)
    const pack = clinicPayload.rawPack;
    const linPalette = H.palette.map(([r, g, b_]) => {
      const c = new THREE.Color().setRGB(r / 255, g / 255, b_ / 255, THREE.SRGBColorSpace);
      return [c.r, c.g, c.b];
    });
    const { geoms, pos, idx } = pack;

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
  }

  /* ==========================================================================
     MARCO 08 CALIBRATED AUTODESK TANDEM PBR MATERIALS (RICH ARCHITECTURAL DIFFERENTIATION)
     ========================================================================== */
  const tSz = profile.texSize;
  const asphaltPbr = createSmoothPbrSurfaceSet(THREE, { baseHex: 0x525c6a, variance: 7, roughBase: 0.92, normalStrength: 0.55, size: tSz, repeat: 24, anisotropy: maxAniso, seed: 11 });
  const paverPbr   = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xcfd6df, variance: 8, roughBase: 0.88, normalStrength: 0.78, size: tSz, repeat: 14, gridCells: 4, anisotropy: maxAniso, seed: 22 });
  const plazaPbr   = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xd9d4cb, variance: 7, roughBase: 0.86, normalStrength: 0.65, size: tSz, repeat: 10, gridCells: 4, anisotropy: maxAniso, seed: 33 });
  const grassPbr   = createSmoothPbrSurfaceSet(THREE, { baseHex: 0x769166, variance: 9, roughBase: 0.95, normalStrength: 0.52, size: tSz, repeat: 16, anisotropy: maxAniso, seed: 44 });
  const earthPbr   = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xd6cdc0, variance: 9, roughBase: 0.96, normalStrength: 0.72, size: tSz, repeat: 12, anisotropy: maxAniso, seed: 55 });
  const gravelPbr  = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xa4acb6, variance: 8, roughBase: 0.95, normalStrength: 0.72, size: tSz, repeat: 8,  anisotropy: maxAniso, seed: 61 });
  const concPbr    = createSmoothPbrSurfaceSet(THREE, { baseHex: 0xc5cdd7, variance: 6, roughBase: 0.86, normalStrength: 0.48, size: tSz, repeat: 4,  anisotropy: maxAniso, seed: 66 });

  const extMats = {
    asphaltMat:   new THREE.MeshStandardMaterial({ ...asphaltPbr, roughness: 0.92, metalness: 0.02 }),
    parkingMat:   new THREE.MeshStandardMaterial({ ...asphaltPbr, color: 0xa9b3c0, roughness: 0.90, metalness: 0.02 }),
    sidewalkMat:  new THREE.MeshStandardMaterial({ ...paverPbr, roughness: 0.88, metalness: 0.03 }),
    plazaMat:     new THREE.MeshStandardMaterial({ ...plazaPbr, roughness: 0.86, metalness: 0.03 }),
    grassMat:     new THREE.MeshStandardMaterial({ ...grassPbr, roughness: 0.95, metalness: 0.0 }),
    earthMat:     new THREE.MeshStandardMaterial({ ...earthPbr, roughness: 0.96, metalness: 0.0 }),
    gravelMat:    new THREE.MeshStandardMaterial({ ...gravelPbr, roughness: 0.95, metalness: 0.02 }),
    concreteMat:  new THREE.MeshStandardMaterial({ ...concPbr, roughness: 0.86, metalness: 0.04 }),
    curbMat:      new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.84 }),
    paintMat:     new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.72 }),
    adaBlueMat:   new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.68, metalness: 0.04 }),
    rebarMat:     new THREE.MeshStandardMaterial({ color: 0x6b5344, roughness: 0.68, metalness: 0.64 }),
    pipeMat:      new THREE.MeshStandardMaterial({ color: 0x7e8a99, roughness: 0.65, metalness: 0.18 }),
    conduitMat:   new THREE.MeshStandardMaterial({ color: 0xb86f35, roughness: 0.56, metalness: 0.14 }),
    ironMat:      new THREE.MeshStandardMaterial({ color: 0x3b4758, roughness: 0.52, metalness: 0.72 }),
    woodMat:      new THREE.MeshStandardMaterial({ color: 0x9c7b5c, roughness: 0.84 }),
    darkSteelMat: new THREE.MeshStandardMaterial({ color: 0x384556, roughness: 0.54, metalness: 0.46 }),
    glassMat:     new THREE.MeshStandardMaterial({ color: 0x567794, roughness: 0.12, metalness: 0.28, envMapIntensity: 1.25, transparent: true, opacity: 0.64 })
  };

  const lodObjects = [];
  const auditEntities = [];
  const sweptEnvelopes = [];
  const isMobile = window.innerWidth <= 768;

  /* ==========================================================================
     GROUP 2: URBAN_ENVIRONMENT (Z-Fighting-Free Road Grid + Real CC0 GLB Context)
     ========================================================================== */
  const urbanEnvGroup = new THREE.Group();
  urbanEnvGroup.name = 'URBAN_ENVIRONMENT';
  scene.add(urbanEnvGroup);

  const horizonGround = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ color: 0xe3e8ef, roughness: 0.96 })
  );
  horizonGround.rotation.x = -Math.PI / 2;
  horizonGround.position.y = -0.35;
  horizonGround.receiveShadow = true;
  urbanEnvGroup.add(horizonGround);

  // Real CC0 GLB traffic & pedestrian signals are mounted by Marco 04 controller (omit procedural tube signals)
  const roadNet = buildUrbanRoadNetwork(THREE, extMats, { includeProceduralSignals: false });
  urbanEnvGroup.add(roadNet.group);

  // Raw parcel green turf (visible before Terraplenagem d < 22)
  const rawParcel = buildRoundedParcelSidewalk(THREE, { w: 76, d: 96, radius: 4.5, thickness: 0.16, mat: extMats.grassMat });
  rawParcel.position.set(0.5, -0.16, 1.0);
  urbanEnvGroup.add(rawParcel);

  // --- TIER 1 REAL CC0 GLB #1: 3-Storey Neighboring Office Building ---
  // Strictly positioned in Z11 North urban block facing South across North Avenue (+3.83 m sidewalk setback)
  pocBuilding.group.position.set(-16.0, 0.04, -76.0);
  pocBuilding.group.rotation.y = 0;
  urbanEnvGroup.add(pocBuilding.group);
  auditEntities.push({
    id: 'POC_NeighborOffice_GLB',
    category: 'building',
    obj: pocBuilding.group,
    expectedGroundY: 0.04
  });

  // Distant pale Autodesk Tandem / Forma architectural context massing ONLY on outer background horizon lots
  // (strictly zero overlap with the 6 real CC0 GLB neighboring buildings on inner blocks!)
  const contextMassing = buildTandemContextMassing(THREE, [
    { name: 'Ctx_FarNorthA', w: 36, h: 21.6, d: 22, x: -24, z: -124 },
    { name: 'Ctx_FarNorthB', w: 34, h: 18.0, d: 22, x:  22, z: -124 },
    { name: 'Ctx_FarEastN',  w: 28, h: 14.4, d: 28, x: 110, z: -32 },
    { name: 'Ctx_FarWestS',  w: 26, h: 18.0, d: 28, x: -112, z:  16 }
  ], ctxEdgeMat);
  urbanEnvGroup.add(contextMassing);
  contextMassing.children.forEach((ch) => {
    auditEntities.push({ id: ch.name, category: 'context_mass', obj: ch, expectedGroundY: 0.04 });
  });

  /* ==========================================================================
     GROUP 3: CONSTRUCTION_SITE (Neutral Site Logistics — Real GLB Facilities Mount)
     ========================================================================== */
  const site = buildTandemConstructionSite(THREE, extMats, siteEdgeMat, { useRealGlbs: true });
  scene.add(site.root);
  auditEntities.push(...site.auditEntities);

  /* ==========================================================================
     GROUP 4: CONSTRUCTION_EQUIPMENT — TIER 1 REAL CC0 GLB #2 (Flat-Top Tower Crane)
     ========================================================================== */
  const equipGroup = new THREE.Group();
  equipGroup.name = 'CONSTRUCTION_EQUIPMENT';
  scene.add(equipGroup);

  // Positioned strictly in Clinic-free SE zone (24.0, 0.0, 20.0):
  // hook lowest point at Y = 15.80 m (+2.00 m strictly above Clinic max roof 13.80 m!)
  pocCrane.group.position.set(24.0, 0.0, 20.0);
  equipGroup.add(pocCrane.group);

  auditEntities.push({
    id: 'POC_TowerCrane_Plinth',
    category: 'equipment',
    obj: pocCrane.plinthMesh,
    expectedGroundY: 0.0,
    allowOverlapWith: ['POC_TowerCrane_Mast']
  });
  auditEntities.push({
    id: 'POC_TowerCrane_Mast',
    category: 'equipment',
    obj: pocCrane.mastGroup,
    expectedGroundY: 0.55,
    allowOverlapWith: ['POC_TowerCrane_Plinth', 'POC_TowerCrane_Slew']
  });
  auditEntities.push({
    id: 'POC_TowerCrane_Slew',
    category: 'hoist',
    obj: pocCrane.slewGroup,
    skipGroundCheck: true, // Elevated >= 15.80 m strictly above Clinic roof (13.80 m)
    allowOverlapWith: ['POC_TowerCrane_Mast']
  });

  // Formal 360° swept cylindrical hoist clearance envelope above CLINIC_PROTECTED roof (15.80..28.5 m > 13.80 m!)
  sweptEnvelopes.push({
    id: 'Env_TowerCraneHoist360',
    type: 'cylinder',
    center: [24.0, 20.0],
    radius: 27.5,
    minY: 15.80,
    maxY: 28.50,
    isActive: (d) => d >= 50 && d < 395,
    allowOverlapWith: ['POC_TowerCrane_Mast', 'POC_TowerCrane_Slew']
  });

  /* ==========================================================================
     GROUP 5: VEGETATION (100% Real CC0 Botanical GLBs Mounted by Marco 04)
     ========================================================================== */
  const vegetationGroup = new THREE.Group();
  vegetationGroup.name = 'VEGETATION';
  scene.add(vegetationGroup);

  /* ==========================================================================
     PHASE 10–11 URBANIZATION & HANDOVER (Strictly AFTER Site Demobilization d >= 405)
     ========================================================================== */
  const urbanItems = [];
  const urbanFinishGroup = new THREE.Group();
  urbanFinishGroup.name = 'FinishedSiteUrbanization';
  urbanEnvGroup.add(urbanFinishGroup);

  const finishedParcel = buildRoundedParcelSidewalk(THREE, { w: 76, d: 96, radius: 4.5, thickness: 0.14, mat: extMats.plazaMat });
  finishedParcel.position.set(0.5, -0.16, 1.0); // topY = +0.02
  urbanFinishGroup.add(finishedParcel);
  urbanItems.push({ obj: finishedParcel, t: 0.0 });

  function addFinishBox(name, w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.name = name;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    urbanFinishGroup.add(m);
    return m;
  }

  // Lawns strictly outside CLINIC_PROTECTED actual binary slice footprint (topY = +0.08)
  const lawns = [
    addFinishBox('Lawn_North', 68, 0.06, 4.8, 0.5, 0.05, -44.2, extMats.grassMat),
    addFinishBox('Lawn_South', 68, 0.06, 4.8, 0.5, 0.05,  46.2, extMats.grassMat),
    addFinishBox('Lawn_West',  4.6, 0.06, 82, -34.8, 0.05, 1.0, extMats.grassMat)
  ];
  lawns.forEach((m, i) => urbanItems.push({ obj: m, t: 0.12 + i * 0.06 }));

  // East Entry Plaza strictly outside Clinic maxX = 28.27 (X in [29.4, 37.4], topY = +0.08)
  const entryPlaza = buildRoundedParcelSidewalk(THREE, { w: 8.0, d: 22.0, radius: 1.4, thickness: 0.04, mat: extMats.sidewalkMat });
  entryPlaza.position.set(33.4, 0.01, -3.0);
  urbanFinishGroup.add(entryPlaza);
  urbanItems.push({ obj: entryPlaza, t: 0.34 });

  // Marco 08: Integrated Southeast Clinic Parking Lot (Connected directly to East Ave X=42.2 via Driveway Apron!)
  // Main asphalt parking court strictly in Clinic-free SE zone (X in [4.5, 31.2], Z in [25.2, 41.2], topY = +0.07)
  const parkingApron = buildRoundedParcelSidewalk(THREE, { w: 26.7, d: 16.0, radius: 1.2, thickness: 0.04, mat: extMats.parkingMat });
  parkingApron.position.set(17.85, 0.0, 33.2);
  urbanFinishGroup.add(parkingApron);
  urbanItems.push({ obj: parkingApron, t: 0.42 });

  // Direct Asphalt + Concrete Driveway Curb-Cut connecting East Ave (X=42.2) into Parking Circulation Aisle (Z=33.1)!
  const drivewayGroup = new THREE.Group();
  drivewayGroup.name = 'SEParkingDriveway';
  const drivewayRoad = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.05, 6.2), extMats.parkingMat);
  drivewayRoad.position.set(37.0, 0.045, 33.1); // topY = +0.07 matching parkingApron seamlessly!
  drivewayRoad.receiveShadow = true;
  drivewayGroup.add(drivewayRoad);
  // Concrete entrance ramp transition sloping cleanly down to East Ave curb (X=42.2)
  const drivewayApron = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 6.6), extMats.concreteMat);
  drivewayApron.position.set(42.2, 0.005, 33.1);
  drivewayApron.rotation.z = -0.07;
  drivewayApron.receiveShadow = true;
  drivewayGroup.add(drivewayApron);
  // Connecting pedestrian sidewalk walkway linking ADA bays directly up to East Entry Plaza (Z in [8.0, 25.4])
  const plazaWalkLink = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 17.6), extMats.sidewalkMat);
  plazaWalkLink.position.set(31.8, 0.055, 16.6); // topY = +0.08 matching EastEntryPlaza!
  plazaWalkLink.receiveShadow = true;
  drivewayGroup.add(plazaWalkLink);
  urbanFinishGroup.add(drivewayGroup);
  urbanItems.push({ obj: drivewayGroup, t: 0.45 });

  // Instanced Parking Details: Crisp White Stall Lines, Center Divider, Arrows, Blue ADA Bays, Concrete Wheel Stops & Perimeter Curbs!
  const parkingDetails = new THREE.Group();
  parkingDetails.name = 'SEParkingMarkingsAndFurniture';
  urbanFinishGroup.add(parkingDetails);
  const _pd = new THREE.Object3D();

  // 1) Painted white lines: 7 opposing bays per row (8 dividers X=7.6..30.0) framing ALL stalls + both blue ADA bays!
  const lineSpecs = [];
  for (let i = 0; i < 8; i++) {
    const bx = 7.6 + i * 3.2;
    lineSpecs.push([bx, 0.11, 37.8, 0.13, 0.018, 5.2]); // South row bays (Z in [35.2, 40.4])
    lineSpecs.push([bx, 0.11, 28.4, 0.13, 0.018, 5.2]); // North row bays (Z in [25.8, 31.0])
  }
  // Row end-caps (7 bays x 3.2m = 22.4m centered at X=18.8) & circulation centerline dashes
  lineSpecs.push([18.8, 0.11, 40.42, 22.54, 0.018, 0.14]);
  lineSpecs.push([18.8, 0.11, 25.78, 22.54, 0.018, 0.14]);
  for (const ax of [10.0, 16.0, 22.0, 28.0, 34.5, 38.5]) {
    lineSpecs.push([ax, 0.11, 33.1, 2.2, 0.018, 0.14]);
  }
  // Pedestrian crosswalk bar across parking driveway near sidewalk
  for (let k = -2; k <= 2; k++) {
    lineSpecs.push([39.6, 0.11, 33.1 + k * 1.05, 1.4, 0.018, 0.42]);
  }
  const pLineInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), extMats.paintMat, lineSpecs.length);
  lineSpecs.forEach(([x, y, z, sx, sy, sz], i) => {
    _pd.position.set(x, y, z); _pd.rotation.set(0, 0, 0); _pd.scale.set(sx, sy, sz); _pd.updateMatrix();
    pLineInst.setMatrixAt(i, _pd.matrix);
  });
  parkingDetails.add(pLineInst);

  // 2) Two Blue ADA Accessible Parking Stalls closest to Clinic Entry Plaza (North-East bays X=25.2 & X=28.4, Z=28.4)
  const adaPadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.85, 0.016, 4.9), extMats.adaBlueMat, 2);
  [25.2, 28.4].forEach((ax, i) => {
    _pd.position.set(ax, 0.095, 28.4); _pd.rotation.set(0, 0, 0); _pd.scale.set(1, 1, 1); _pd.updateMatrix();
    adaPadInst.setMatrixAt(i, _pd.matrix);
  });
  parkingDetails.add(adaPadInst);

  // 3) Precast Concrete Wheel Stops (bate-rodas) inside all 14 stalls (1 InstancedMesh!)
  const stopSpecs = [];
  for (let i = 0; i < 7; i++) {
    const sx = 9.2 + i * 3.2;
    stopSpecs.push([sx, 0.15, 39.8]); // South bays rear stop
    stopSpecs.push([sx, 0.15, 26.4]); // North bays rear stop
  }
  const stopInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.85, 0.12, 0.22), extMats.concreteMat, stopSpecs.length);
  stopInst.castShadow = true;
  stopInst.receiveShadow = true;
  stopSpecs.forEach(([x, y, z], i) => {
    _pd.position.set(x, y, z); _pd.rotation.set(0, 0, 0); _pd.scale.set(1, 1, 1); _pd.updateMatrix();
    stopInst.setMatrixAt(i, _pd.matrix);
  });
  parkingDetails.add(stopInst);

  // 4) Perimeter Granite Curbs & Landscaped Planter Strips framing the Parking Lot cleanly
  const pCurbSpecs = [
    [17.85, 0.13, 41.25, 26.8, 0.14, 0.24], // South parking curb
    [17.85, 0.13, 25.15, 26.8, 0.14, 0.24], // North parking curb
    [ 4.45, 0.13, 33.20,  0.24, 0.14, 16.3], // West parking curb
    [35.20, 0.13, 29.85,  8.2, 0.14, 0.24], // Driveway North curb
    [35.20, 0.13, 36.35,  8.2, 0.14, 0.24]  // Driveway South curb
  ];
  const pCurbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), extMats.curbMat, pCurbSpecs.length);
  pCurbInst.receiveShadow = true;
  pCurbSpecs.forEach(([x, y, z, sx, sy, sz], i) => {
    _pd.position.set(x, y, z); _pd.rotation.set(0, 0, 0); _pd.scale.set(sx, sy, sz); _pd.updateMatrix();
    pCurbInst.setMatrixAt(i, _pd.matrix);
  });
  parkingDetails.add(pCurbInst);

  // Subtle green planter bed buffer along South edge of parking court
  const parkingPlanter = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.08, 1.4), extMats.grassMat);
  parkingPlanter.position.set(17.85, 0.08, 42.15);
  parkingPlanter.receiveShadow = true;
  parkingDetails.add(parkingPlanter);

  urbanItems.push({ obj: parkingDetails, t: 0.52 });

  // Surface elevation layer registry for automated Z-fighting separation validation
  const surfaceLayers = [
    { id: 'HorizonGround',      topY: -0.35,  minX: -1200, maxX: 1200, minZ: -1200, maxZ: 1200 },
    { id: 'AsphaltRoadPlane',   topY: -0.10,  minX: -380,  maxX: 380,  minZ: -380,  maxZ: 380 },
    { id: 'RoadMarkings',       topY: -0.065, minX: -220,  maxX: 220,  minZ: -220,  maxZ: 220 },
    { id: 'RawParcelTurf',      topY:  0.05,  minX: -37.5, maxX: 38.5, minZ: -47.0, maxZ: 49.0, isActive: (d) => d < 22 },
    { id: 'SiteEarthwork',      topY:  0.015, minX: -37.4, maxX: 38.2, minZ: -46.9, maxZ: 48.7, isActive: (d) => d >= 22 && d < 404 },
    { id: 'SiteGravelApron',    topY:  0.04,  minX:  24.2, maxX: 38.2, minZ:  28.0, maxZ: 38.0, isActive: (d) => d >= 22 && d < 404 },
    { id: 'SiteFacilitySlabs',  topY:  0.08,  minX: -28.6, maxX: 29.6, minZ:  42.8, maxZ: 46.4, isActive: (d) => d >= 3 && d < 404 },
    { id: 'FinishedParcelBase', topY:  0.02,  minX: -37.5, maxX: 38.5, minZ: -47.0, maxZ: 49.0, isActive: (d) => d >= 405 },
    { id: 'FinishedLawns',      topY:  0.08,  minX: -37.1, maxX: 34.5, minZ: -46.6, maxZ: -41.8, isActive: (d) => d >= 412 },
    { id: 'EastEntryPlaza',     topY:  0.08,  minX:  29.4, maxX: 37.4, minZ: -14.0, maxZ:  8.0,  isActive: (d) => d >= 418 },
    { id: 'SEParkingApron',     topY:  0.07,  minX:   4.5, maxX: 31.2, minZ:  25.2, maxZ: 41.2,  isActive: (d) => d >= 421 },
    { id: 'SEParkingAdaPads',   topY:  0.103, minX:  23.7, maxX: 29.9, minZ:  25.9, maxZ: 30.9,  isActive: (d) => d >= 424 },
    { id: 'SEParkingStripes',   topY:  0.119, minX:   7.5, maxX: 28.0, minZ:  25.7, maxZ: 40.5,  isActive: (d) => d >= 424 }
  ];

  /* ==========================================================================
     CAMERA CONTROLLER (Marco 08 Tight Clinic Framing + Full Mouse/Touch Support)
     ========================================================================== */
  const CAM_PRESETS = {
    cine:   { theta: 0.94, phi: 1.17, radius: 100, target: [3, 4.5, 2],  drift: true },
    hero:   { theta: 0.96, phi: 1.18, radius: 98,  target: [3, 4.5, 2],  drift: false },
    aerial: { theta: 0.78, phi: 0.74, radius: 124, target: [2, 2.0, 4],  drift: false },
    facade: { theta: 1.34, phi: 1.26, radius: 64,  target: [10, 4.8, 2], drift: false }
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

  const activePointers = new Map();
  let lastPinchDist = 0;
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
    userOverrodeCamera = true;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dom.setPointerCapture?.(e.pointerId);
    dom.classList.add('is-dragging');
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });

  dom.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    const prev = activePointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      camGoal.theta -= dx * 0.0062;
      camGoal.phi = Math.max(0.24, Math.min(1.36, camGoal.phi - dy * 0.0052));
      needsRender = true;
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDist > 0 && dist > 0) {
        const delta = lastPinchDist - dist;
        camGoal.radius = Math.max(24, Math.min(185, camGoal.radius + delta * 0.28));
        needsRender = true;
      }
      lastPinchDist = dist;
    }
  });

  const endPointer = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = 0;
    if (activePointers.size === 0) dom.classList.remove('is-dragging');
  };
  dom.addEventListener('pointerup', endPointer);
  dom.addEventListener('pointercancel', endPointer);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    userOverrodeCamera = true;
    camGoal.radius = Math.max(24, Math.min(185, camGoal.radius + e.deltaY * 0.07));
    needsRender = true;
  }, { passive: false });

  camButtons.forEach((btn) => btn.addEventListener('click', () => applyCameraPreset(btn.dataset.camPreset)));
  camResetBtn?.addEventListener('click', () => {
    cineClock = 0;
    applyCameraPreset(activePreset);
  });

  /* ==========================================================================
     LIVE TRUE NORTH COMPASS + GEOGRAPHIC SOLAR READOUT INSIDE HUD
     ========================================================================== */
  let compassSvgEl = null;
  let geoTextEl = null;
  if (geoEl) {
    geoEl.innerHTML =
      '<span class="hero-dt-compass" title="Norte Verdadeiro (georef -91,1°)" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24"><polygon points="12,2 16,13 12,10.5 8,13" fill="#f87171"/><polygon points="12,22 16,11 12,13.5 8,11" fill="#cbd5e1"/></svg>' +
      '</span><span class="hero-dt-geo-txt"></span>';
    compassSvgEl = geoEl.querySelector('.hero-dt-compass svg');
    geoTextEl = geoEl.querySelector('.hero-dt-geo-txt');
  }

  function updateCompassNeedle() {
    if (!compassSvgEl) return;
    // Screen rotation of True North needle relative to live camera orbit theta + model georef.rot
    const deg = georef.rot + camState.theta * R2D;
    compassSvgEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  }

  /* ==========================================================================
     MARCO 04 PROGRESSIVE REAL-GLB SCENE CONTROLLER (Tier 2A -> Tier 2B)
     ========================================================================== */
  let allAssetsMs = tier1Ms;
  const m04Controller = createMarco04SceneController({
    THREE,
    GLTFLoader,
    scene,
    urbanEnvGroup,
    equipGroup,
    vegetationGroup,
    urbanFinishGroup,
    site,
    auditEntities,
    sweptEnvelopes,
    maxAniso,
    isMobile,
    onProgressUpdate: (tier) => {
      if (tier === 'tier2B') {
        allAssetsMs = Math.round(performance.now() - tMountStart);
      }
      apply4DState(currentDay);
      shadowDirty = true;
      needsRender = true;
    }
  });

  /* ==========================================================================
     4D SYNCHRONIZATION ENGINE (Strictly Non-Overlapping Phase Handoffs)
     ========================================================================== */
  const SPEEDS = [0.5, 1, 2, 4];
  let speedIdx = 1;
  let playing = true;
  let currentDay = 185;
  let solarEnabled = true;
  let solarAuto = true;
  let solarHour = 10.25;
  let simTime = 0;

  function getPhaseForDay(day) {
    for (let i = I18N.phases.length - 1; i >= 0; i--) {
      if (day >= I18N.phases[i].start) return I18N.phases[i];
    }
    return I18N.phases[0];
  }

  function updateCraneArticulation(t, d) {
    if (!pocCrane.group.visible) return;
    const cn = Math.max(0, (d - 50) / 345);
    pocCrane.slewGroup.rotation.y = Math.PI * 0.78 + Math.sin(cn * Math.PI * 3.2 + t * 0.18) * 0.52;
  }

  function apply4DState(day) {
    currentDay = Math.max(0, Math.min(totalDays, day));
    const d = currentDay;
    const pct = Math.round((d / totalDays) * 100);

    // 1. Site Mobilization & Clean Demobilization (Strictly < 404 BEFORE Urbanization >= 405!)
    rawParcel.visible = d < 22;
    site.earthworkGroup.visible = d >= 22 && d < 404;
    site.mobGroup.visible = d >= 3 && d < 404;

    // 2. Non-Overlapping Material Bays
    site.aggregatesGroup.visible     = d >= 22 && d < 390;
    site.rebarYardGroup.visible      = d >= 44 && d < 214;
    site.formworkGroup.visible       = d >= 106 && d < 236;
    site.masonryMepGroup.visible     = d >= 215 && d < 344;
    site.finishingYardGroup.visible  = d >= 345 && d < 400;
    site.perimeterInfraGroup.visible = d >= 80 && d < 145;

    // 3. Tier 1 Real CC0 GLB Tower Crane (Foundations -> Finishes)
    pocCrane.group.visible = d >= 50 && d < 395;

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

    // 5. Phase 10–11 Progressive Urbanization & Clean Handover (Strictly d >= 405)
    if (d < 405) {
      urbanFinishGroup.visible = false;
      for (const item of urbanItems) item.obj.visible = false;
    } else {
      urbanFinishGroup.visible = true;
      const uProg = Math.min(1, (d - 405) / 36);
      for (const item of urbanItems) item.obj.visible = uProg >= item.t;
    }

    // 6. Marco 04 Dynamic Real-GLB Machinery, Signal-Locked Traffic & Urbanization Props
    updateCraneArticulation(simTime, d);
    m04Controller.updateDynamicState(d, simTime, profile.reduced);

    const phase = getPhaseForDay(d);
    const dt = addDaysUTC(H.startDate, d);
    if (phaseEl) phaseEl.textContent = `${String(phase.id).padStart(2, '0')} · ${phase.name}`;
    if (dateEl) dateEl.textContent = formatDate(dt);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (timelineRange) {
      timelineRange.value = String(Math.round(d));
      timelineRange.style.setProperty('--dt-fill', `${pct}%`);
    }

    if (Math.abs(d - lastShadowDay) >= 0.35) {
      shadowDirty = true;
      lastShadowDay = d;
    }
    needsRender = true;
  }

  /* ---------- Georeferenced Astronomical Solar Engine (Aligned to H.georef.rot = -91.1°) ---------- */
  const _sunDir = new THREE.Vector3();
  const _sunRight = new THREE.Vector3();
  const _sunUp = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  let lastSolarSample = null;
  let lastShadowDay = -999;
  let lastShadowHour = -999;
  let contextLostCount = 0;

  function snapSunShadowOrigin(dirVec, dist = 165) {
    _sunDir.copy(dirVec).normalize();
    _sunRight.crossVectors(_worldUp, _sunDir);
    if (_sunRight.lengthSq() < 1e-4) _sunRight.set(1, 0, 0);
    else _sunRight.normalize();
    _sunUp.crossVectors(_sunDir, _sunRight).normalize();

    const texelWorld = (SHADOW_EXTENT * 2) / profile.shadowSize;
    const focusX = 4.0, focusZ = -10.0;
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
      snapSunShadowOrigin(new THREE.Vector3(0.56, 0.74, 0.36), 165);
      sun.color.setHex(0xffffff);
      sun.intensity = 1.95;
      hemi.color.setHex(0xf0f6fc);
      hemi.groundColor.setHex(0x8996a6);
      hemi.intensity = 0.92;
      fillLight.intensity = 0.38;

      skyDome.material.uniforms.uZenith.value.setHex(0x88acd4);
      skyDome.material.uniforms.uHorizon.value.setHex(0xe5ecf4);
      skyDome.material.uniforms.uGround.value.setHex(0xd6dfe8);
      skyDome.material.uniforms.uSunDir.value.set(0.56, 0.74, 0.36).normalize();
      skyDome.material.uniforms.uSunCol.value.setHex(0xffffff);
      scene.fog.color.setHex(0xe4ebf3);

      if (solarTimeEl) solarTimeEl.textContent = I18N.solarOff;
      if (geoTextEl) geoTextEl.textContent = I18N.geoBadge;
      shadowDirty = true;
      lastShadowHour = -999;
      needsRender = true;
      return;
    }

    // Apply exact IFC georeferencing azimuth offset (georef.rot = -91.1°) so True North matches clinica-4d.s4db!
    const sp = computeSolarPosition(dt, solarHour, georef.lat, georef.lon, georef.tz, georef.rot);
    lastSolarSample = { date: dt.toISOString().slice(0, 10), localHour: +solarHour.toFixed(2), ...sp };
    snapSunShadowOrigin(new THREE.Vector3(sp.x, sp.y, sp.z), 165);

    const altNorm = Math.max(0, Math.min(1, (Math.sin(sp.alt) - 0.11) / 0.76));
    const isAfternoon = solarHour >= 12.2;

    // Marco 08: Stronger directional key vs cooler ambient bounce for architectural relief & depth!
    const lowSunCol = new THREE.Color(isAfternoon ? 0xffc796 : 0xffd5ad);
    const highSunCol = new THREE.Color(0xfffbf4);
    sun.color.copy(lowSunCol).lerp(highSunCol, Math.pow(altNorm, 0.65));
    sun.intensity = 1.65 + 0.95 * altNorm;

    const lowZenith = new THREE.Color(isAfternoon ? 0x5c7fa8 : 0x678cb8);
    const highZenith = new THREE.Color(0x78a1cc);
    const lowHorizon = new THREE.Color(isAfternoon ? 0xead5c4 : 0xede0d3);
    const highHorizon = new THREE.Color(0xe1e9f2);

    const zenithCol = lowZenith.clone().lerp(highZenith, altNorm);
    const horizonCol = lowHorizon.clone().lerp(highHorizon, Math.pow(altNorm, 0.65));

    hemi.color.copy(zenithCol).lerp(new THREE.Color(0xffffff), 0.52);
    hemi.groundColor.setHex(0x7d8a9a);
    hemi.intensity = 0.62 + 0.26 * altNorm;
    fillLight.intensity = 0.22 + 0.14 * altNorm;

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
    if (geoTextEl) geoTextEl.textContent = `Brasília · Az ${sp.azGeoDeg}° · El ${sp.altDeg}°`;

    if (Math.abs(solarHour - lastShadowHour) >= 0.04) {
      shadowDirty = true;
      lastShadowHour = solarHour;
    }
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
    if (solarAuto) solarHour = 7.25;
    shadowDirty = true;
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
    shadowDirty = true;
    apply4DState(Number(timelineRange.value));
    applySolarLighting();
    syncHudState();
  });

  solarToggleBtn?.addEventListener('click', () => {
    solarEnabled = !solarEnabled;
    shadowDirty = true;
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
    shadowDirty = true;
    applySolarLighting();
    syncHudState();
  });

  /* ---------- Adaptive Resolution Hysteresis & Main Render Loop ---------- */
  let isVisible = true;
  let auditFrozen = false;
  let contextLost = false;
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
        if (profile.shadowIntervalMs < 200) {
          profile.shadowIntervalMs = Math.min(220, profile.shadowIntervalMs + 45);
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
    if (!isVisible || document.hidden || auditFrozen || contextLost) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    const dt = lastTs ? Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    evaluateAdaptiveHysteresis(dt);

    const speed = SPEEDS[speedIdx];

    if (!profile.reduced) {
      simTime += dt * (playing ? Math.min(2.2, Math.max(0.6, speed)) : 0.85);
      m04Controller.updateDynamicState(currentDay, simTime, profile.reduced);
      updateCraneArticulation(simTime, currentDay);
      needsRender = true;
    }

    if (playing) {
      const nextDay = currentDay + dt * 18 * speed;
      currentDay = nextDay >= totalDays ? 0 : nextDay;
      apply4DState(currentDay);

      if (solarEnabled && solarAuto) {
        solarHour += dt * 0.65 * speed;
        if (solarHour > 17.35) solarHour = 6.65;
        applySolarLighting();
      }
    }

    const presetCfg = CAM_PRESETS[activePreset];
    if (presetCfg?.drift && !userOverrodeCamera && !profile.reduced) {
      // Marco 08: Refined gentle drift keeping the Clinic tightly framed (never drifting onto empty street corners!)
      cineClock += dt;
      camGoal.theta = presetCfg.theta + Math.sin(cineClock * 0.16) * 0.10;
      camGoal.phi = presetCfg.phi + Math.sin(cineClock * 0.11) * 0.024;
      camGoal.radius = presetCfg.radius + Math.sin(cineClock * 0.09) * 2.4;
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
      const camY = Math.max(3.5, camState.target.y + camState.radius * Math.cos(camState.phi));
      camera.position.set(
        camState.target.x + camState.radius * sinP * Math.sin(camState.theta),
        camY,
        camState.target.z + camState.radius * sinP * Math.cos(camState.theta)
      );
      camera.lookAt(camState.target);
      updateCompassNeedle();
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

  function stopLoop() {
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      rafId = null;
    }
  }

  function startLoop() {
    if (rafId == null && isVisible && !document.hidden && !auditFrozen && !contextLost) {
      lastTs = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  // WebGL context loss & restoration resilience
  dom.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    contextLostCount++;
    stopLoop();
  }, false);

  dom.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    shadowDirty = true;
    needsRender = true;
    apply4DState(currentDay);
    applySolarLighting();
    renderImmediate();
    startLoop();
  }, false);

  // Coordinate Hero WebGL lifecycle centrally (priority 1 above-the-fold, zero contention when scrolling to Map 4D!)
  if (window.__OPUS_COORDINATOR__) {
    window.__OPUS_COORDINATOR__.register('hero', {
      element: rootEl,
      priority: 1,
      onActiveChange: (active) => {
        isVisible = active;
        if (active) startLoop();
        else stopLoop();
      },
      dispose: () => {
        stopLoop();
        disposeSceneResources(scene);
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch { /* ignore */ }
      }
    });
  } else {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) startLoop();
          else stopLoop();
        },
        { rootMargin: '120px 0px', threshold: 0.01 }
      );
      io.observe(rootEl);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && isVisible) startLoop();
      else stopLoop();
    });
  }

  const handleResize = () => {
    const w = Math.max(280, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(profile.currentDpr);
    renderer.setSize(w, h, false);
    needsRender = true;
  };
  if ('ResizeObserver' in window) new ResizeObserver(handleResize).observe(container);
  else window.addEventListener('resize', handleResize);

  function renderImmediate() {
    const sinP = Math.sin(camState.phi);
    camera.position.set(
      camState.target.x + camState.radius * sinP * Math.sin(camState.theta),
      Math.max(3.5, camState.target.y + camState.radius * Math.cos(camState.phi)),
      camState.target.z + camState.radius * sinP * Math.cos(camState.theta)
    );
    camera.lookAt(camState.target);
    updateCompassNeedle();
    for (const lod of lodObjects) lod.update(camera);
    renderer.shadowMap.needsUpdate = true;
    shadowDirty = false;
    renderer.render(scene, camera);
    needsRender = false;
  }

  /* ---------- Diagnostic, Clinic Integrity, Solar & Marco 04 Continuous Spatial Audit ---------- */
  window.__OPUS_DT_AUDIT__ = {
    async waitForAllAssets() {
      await m04Controller.readyPromise;
      apply4DState(currentDay);
      renderImmediate();
      return {
        tierStatus: m04Controller.tierStatus,
        tier1Ms,
        allAssetsMs,
        loadedCount: m04Controller.loadedAssetsMeta.length + 2
      };
    },
    setPaused(p) {
      playing = !p ? true : false;
      auditFrozen = !!p;
      if (!auditFrozen) startLoop();
      syncHudState();
    },
    setDay(day, tVal = 0, hourVal = 10.25) {
      playing = false;
      auditFrozen = true;
      simTime = tVal;
      solarHour = hourVal;
      solarAuto = false;
      solarEnabled = true;
      apply4DState(day);
      applySolarLighting();
      syncHudState();
      renderImmediate();
    },
    snapCamera(presetName) {
      applyCameraPreset(presetName);
      camState.theta = camGoal.theta;
      camState.phi = camGoal.phi;
      camState.radius = camGoal.radius;
      camState.target.copy(camGoal.target);
      renderImmediate();
    },
    snapCameraCustom(theta, phi, radius, targetArr) {
      userOverrodeCamera = true;
      camState.theta = camGoal.theta = theta;
      camState.phi = camGoal.phi = phi;
      camState.radius = camGoal.radius = radius;
      camState.target.set(...targetArr);
      camGoal.target.set(...targetArr);
      renderImmediate();
    },
    getSolarAudit() {
      const sampleDates = ['2025-09-01', '2025-12-21', '2026-03-20', '2026-06-21', '2026-11-30'];
      const sampleHours = [8.0, 10.25, 12.25, 15.5];
      const matrix = [];
      for (const iso of sampleDates) {
        const dt = addDaysUTC(iso, 0);
        for (const hr of sampleHours) {
          const sp = computeSolarPosition(dt, hr, georef.lat, georef.lon, georef.tz, georef.rot);
          matrix.push({
            date: iso,
            localHour: formatHour(hr),
            azGeoDeg: sp.azGeoDeg,
            altDeg: sp.altDeg,
            rawAltDeg: sp.rawAltDeg,
            azSceneDeg: sp.azSceneDeg,
            declDeg: sp.declDeg,
            eotMin: sp.eotMin,
            sunVec: [+sp.x.toFixed(3), +sp.y.toFixed(3), +sp.z.toFixed(3)]
          });
        }
      }
      return {
        georef,
        scheduleRange: [H.startDate, H.finishDate],
        currentSample: lastSolarSample,
        matrix
      };
    },
    runFullSpatialAudit() {
      const savedDay = currentDay;
      const savedT = simTime;
      const savedPlaying = playing;
      playing = false;

      // Dense phase & handoff coverage across all 11 phases (24 key days!)
      const testDays = [0, 5, 15, 22, 35, 49, 50, 66, 79, 80, 98, 114, 145, 146, 185, 214, 215, 236, 273, 314, 344, 345, 394, 395, 404, 405, 435, 455];
      const minClearanceRules = [
        { catA: 'traffic', catB: 'entourage', minM: 0.75 },
        { catA: 'equipment', catB: 'hoarding', minM: 0.45 }
      ];

      const uniqueCollisions = new Map();
      const uniqueClearanceViolations = new Map();
      const uniqueSweptIssues = new Map();
      const uniqueClinicHits = new Map();
      const uniqueGroundIssues = new Map();
      const uniqueSurfaceIssues = new Map();
      let snapshotsEvaluated = 0;

      // 1. Multi-phase spatial + handoff audit (28 days x 8 signal/articulation phases = 224 snapshots)
      for (const d of testDays) {
        // Check surface elevation separation (zero Z-fighting)
        const surfIssues = auditSurfaceLayerSeparations(surfaceLayers, d, 0.008);
        for (const si of surfIssues) {
          const sk = `${si.layerA} <-> ${si.layerB}`;
          if (!uniqueSurfaceIssues.has(sk)) uniqueSurfaceIssues.set(sk, si);
        }

        const timeSamples = d === 35 || d === 185 || d === 455
          ? Array.from({ length: 64 }, (_, i) => i * 0.5) // Dense continuous 0.5s full 32s traffic + articulation sweep!
          : [0, 4, 8, 12, 16, 20, 24, 28];

        for (const t of timeSamples) {
          simTime = t;
          apply4DState(d);
          snapshotsEvaluated++;
          const rep = runSnapshotSpatialAudit(THREE, auditEntities, clinicGroup, {
            day: d,
            t,
            tolerance: 0.06,
            sweptEnvelopes,
            minClearanceRules
          });
          for (const c of rep.collisions) {
            const key = `${c.entityA} <-> ${c.entityB}`;
            if (!uniqueCollisions.has(key) || c.penetrationM > uniqueCollisions.get(key).penetrationM) {
              uniqueCollisions.set(key, c);
            }
          }
          for (const cv of rep.clearanceViolations) {
            const key = `${cv.entityA} <-> ${cv.entityB}`;
            if (!uniqueClearanceViolations.has(key) || cv.distanceM < uniqueClearanceViolations.get(key).distanceM) {
              uniqueClearanceViolations.set(key, cv);
            }
          }
          for (const sw of rep.sweptIssues) {
            const key = `${sw.envelope} <-> ${sw.against}`;
            if (!uniqueSweptIssues.has(key)) uniqueSweptIssues.set(key, sw);
          }
          for (const ch of rep.clinicHits) {
            if (!uniqueClinicHits.has(ch.entity)) uniqueClinicHits.set(ch.entity, ch);
          }
          for (const g of rep.groundingIssues) {
            if (!uniqueGroundIssues.has(g.entity)) uniqueGroundIssues.set(g.entity, g);
          }
        }
      }

      simTime = savedT;
      playing = savedPlaying;
      apply4DState(savedDay);
      renderImmediate();

      return {
        testedDays: testDays,
        snapshotsEvaluated,
        registeredEntities: auditEntities.length,
        sweptEnvelopesChecked: sweptEnvelopes.length,
        surfaceLayersChecked: surfaceLayers.length,
        spatialZonesCount: Object.keys(SPATIAL_ZONES).length,
        totalUniqueCollisions: uniqueCollisions.size,
        totalClearanceViolations: uniqueClearanceViolations.size,
        totalSweptIssues: uniqueSweptIssues.size,
        totalClinicHits: uniqueClinicHits.size,
        totalGroundIssues: uniqueGroundIssues.size,
        totalSurfaceIssues: uniqueSurfaceIssues.size,
        collisions: Array.from(uniqueCollisions.values()),
        clearanceViolations: Array.from(uniqueClearanceViolations.values()),
        sweptIssues: Array.from(uniqueSweptIssues.values()),
        clinicHits: Array.from(uniqueClinicHits.values()),
        groundingIssues: Array.from(uniqueGroundIssues.values()),
        surfaceIssues: Array.from(uniqueSurfaceIssues.values())
      };
    },
    getStats() {
      return {
        threeRevision: THREE.REVISION,
        mode: 'AUTODESK_TANDEM_MARCO07_08_INSTANCED_MESHOPT',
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
        gpuMemory: estimateSceneGpuMemory(scene, renderer, profile.shadowSize),
        loadTiming: { tier1Ms, allAssetsMs, clinicWorkerDecodeMs, clinicUsedWorker },
        tierStatus: m04Controller.tierStatus,
        webgpuProbe: webgpuProbeResult,
        coordinatorState: window.__OPUS_COORDINATOR__?.getDiagnostics?.() || null,
        contextLostCount,
        measuredFps,
        groups: scene.children.map((c) => c.name).filter(Boolean),
        realGlbAssetsCount: m04Controller.loadedAssetsMeta.length + 2,
        pocAssets: {
          neighborBuilding: pocBuilding.meta,
          towerCrane: pocCrane.meta
        },
        m04Assets: m04Controller.loadedAssetsMeta,
        solarGeoref: georef,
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
  apply4DState(currentDay);
  applySolarLighting();
  syncHudState();

  // Marco 07: Pre-compile Tier 1 shaders asynchronously on parallel-compile GPUs (avoids sync stall on software renderers)
  if (typeof renderer.compileAsync === 'function' && renderer.extensions?.has?.('KHR_parallel_shader_compile')) {
    try { await renderer.compileAsync(scene, camera); } catch { /* fallback to standard first-frame compile */ }
  }
  renderImmediate();

  if (loadingEl) loadingEl.classList.add('is-hidden');
  window.setTimeout(startLoop, 40);
}

document.addEventListener('DOMContentLoaded', () => {
  mountHeroDigitalTwin();
});
