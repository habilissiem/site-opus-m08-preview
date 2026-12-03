/**
 * SyncBuild 4D — Clean Interactive Mirror for OPUS Ecosystem (Marco 06 Hardened)
 * Real federated IFC model of the Medical-Dental Clinic (EX-CLINICA-3)
 * georeferenced on real 3D terrain + hybrid satellite / cartographic map in Brasília, DF
 * with Play/Pause, 4D schedule progress bar, and real-time solar study.
 *
 * Marco 06 Fixes:
 * - Eliminates disappearing-IFC bug (persistent terrain elevation anchor + strict matrix guard)
 * - Eliminates translucent floating OSM fill-extrusion volumes & harsh white road overlays
 * - Eliminates white tile voids (dark terrain-neutral fallback background, clamped overzoom, auto fallback)
 * - Strict WebGL2 state save/restore around Three.js customLayer render + webglcontextlost recovery
 * - Removes duplicate DEM source, infinite terrain repaint storm, shadow material leak, & console warnings
 * - Adds compact compliant attribution control & clean Satellite / Map basemap toggle
 * - Coordinates with OPUS Render Lifecycle Coordinator to avoid Hero/Map WebGL contention
 */

const MAPLIBRE_CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.11.2/dist/maplibre-gl.css';
const MAPLIBRE_ESM = 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.11.2/dist/maplibre-gl.mjs';
const MAPLIBRE_ESM_FALLBACK = 'https://unpkg.com/maplibre-gl@6.11.2/dist/maplibre-gl.mjs';
const THREE_ESM = 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
const THREE_ESM_FALLBACK = 'https://unpkg.com/three@0.169.0/build/three.module.js';

const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const SAT_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const DEM_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const MODEL_URL = new URL('./data/clinica-4d.s4db', import.meta.url).href;

const R2D = 180 / Math.PI;
const D2R = Math.PI / 180;

const htmlLang = (document.documentElement.lang || 'pt-BR').toLowerCase();
const LOCALE = htmlLang.startsWith('en') ? 'en' : htmlLang.startsWith('es') ? 'es' : 'pt';

const COPY = {
  pt: {
    loadingModel: 'Carregando modelo IFC no mapa…',
    loadingError: 'Não foi possível carregar o modelo 4D no momento.',
    contextLost: 'Restaurando contexto gráfico 3D…',
    playLabel: 'Reproduzir simulação 4D',
    pauseLabel: 'Pausar simulação 4D',
    preStart: 'Implantação do terreno — início da obra',
    completed: 'Clínica Médico-Odontológica concluída · As-Built',
    modeSat: 'Satélite',
    modeMap: 'Mapa',
    modeAria: 'Alternar camada base do mapa',
    dateLocale: 'pt-BR'
  },
  en: {
    loadingModel: 'Loading real IFC model onto terrain map…',
    loadingError: 'Unable to load the 4D model right now.',
    contextLost: 'Restoring 3D graphics context…',
    playLabel: 'Play 4D simulation',
    pauseLabel: 'Pause 4D simulation',
    preStart: 'Site mobilization — start of construction',
    completed: 'Medical-Dental Clinic completed · As-Built',
    modeSat: 'Satellite',
    modeMap: 'Map',
    modeAria: 'Switch basemap layer',
    dateLocale: 'en-US'
  },
  es: {
    loadingModel: 'Cargando modelo IFC real sobre el mapa con terreno…',
    loadingError: 'No se pudo cargar el modelo 4D en este momento.',
    contextLost: 'Restaurando contexto gráfico 3D…',
    playLabel: 'Reproducir simulación 4D',
    pauseLabel: 'Pausar simulación 4D',
    preStart: 'Implantación del terreno — inicio de obra',
    completed: 'Clínica Médico-Odontológica concluida · As-Built',
    modeSat: 'Satélite',
    modeMap: 'Mapa',
    modeAria: 'Cambiar capa base del mapa',
    dateLocale: 'es-ES'
  }
}[LOCALE];

/* ---------- Georeferencing & DEM Elevation Helpers (aligned with SyncBuild 4D) ---------- */

function localMatrix(coord, placement) {
  const m = coord && coord.length === 16
    ? coord
    : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const R = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]];
  const t = [m[12], m[13], m[14]];
  const S = [R[0], R[2].map((x) => -x), R[1]];
  const tr = S.map((row) => -(row[0] * t[0] + row[1] * t[1] + row[2] * t[2]));
  const th = (placement.rot || 0) * D2R;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const a = placement.anchor || [0, 0, 0];
  const rows = [
    [
      c * S[0][0] - s * S[1][0],
      c * S[0][1] - s * S[1][1],
      c * S[0][2] - s * S[1][2],
      c * (tr[0] - a[0]) - s * (tr[1] - a[1])
    ],
    [
      s * S[0][0] + c * S[1][0],
      s * S[0][1] + c * S[1][1],
      s * S[0][2] + c * S[1][2],
      s * (tr[0] - a[0]) + c * (tr[1] - a[1])
    ],
    [S[2][0], S[2][1], S[2][2], tr[2] - a[2]]
  ];
  return [
    rows[0][0], rows[1][0], rows[2][0], 0,
    rows[0][1], rows[1][1], rows[2][1], 0,
    rows[0][2], rows[1][2], rows[2][2], 0,
    rows[0][3], rows[1][3], rows[2][3], 1
  ];
}

function offsetLngLat(lon, lat, dE, dN) {
  const R = 6378137;
  return [
    lon + (dE / (R * Math.cos(lat * D2R))) * R2D,
    lat + (dN / R) * R2D
  ];
}

function tileXY(lon, lat, z) {
  const n = 2 ** z;
  const lr = lat * D2R;
  return [
    ((lon + 180) / 360) * n,
    ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * n
  ];
}

async function loadDemGrid(lon, lat, radius = 260, z = 15) {
  const mpp = (156543.03392 * Math.cos(lat * D2R)) / 2 ** z;
  const [cx, cy] = tileXY(lon, lat, z);
  const d = radius / (mpp * 256);
  const x0 = Math.floor(cx - d);
  const x1 = Math.floor(cx + d);
  const y0 = Math.floor(cy - d);
  const y1 = Math.floor(cy + d);

  const coords = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) coords.push([x, y]);
  }

  const tiles = await Promise.all(
    coords.map(async ([x, y]) => {
      const url = DEM_TILES.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      const res = await fetch(url);
      if (!res.ok) throw new Error('DEM HTTP ' + res.status);
      const bmp = await createImageBitmap(await res.blob());
      const c = document.createElement('canvas');
      c.width = bmp.width;
      c.height = bmp.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0);
      const im = g.getImageData(0, 0, bmp.width, bmp.height);
      bmp.close?.();
      return { x, y, im };
    })
  );

  const S = tiles[0].im.width;
  const w = (x1 - x0 + 1) * S;
  const h = (y1 - y0 + 1) * S;
  const data = new Float32Array(w * h);

  for (const { x, y, im } of tiles) {
    const ox = (x - x0) * S;
    const oy = (y - y0) * S;
    const px = im.data;
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const k = (j * S + i) * 4;
        data[(oy + j) * w + ox + i] = px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768;
      }
    }
  }

  const at = (i, j) => data[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))];
  const elev = (lo, la) => {
    const [tx, ty] = tileXY(lo, la, z);
    const x = (tx - x0) * S - 0.5;
    const y = (ty - y0) * S - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    return (
      at(i, j) * (1 - fx) * (1 - fy) +
      at(i + 1, j) * fx * (1 - fy) +
      at(i, j + 1) * (1 - fx) * fy +
      at(i + 1, j + 1) * fx * fy
    );
  };
  return { elev };
}

function groundUnder(dem, poly, samples = 6) {
  const zs = [];
  const n = poly.length;
  for (let k = 0; k < n; k++) {
    const [a, b] = [poly[k], poly[(k + 1) % n]];
    for (let s = 0; s < samples; s++) {
      const t = s / samples;
      zs.push(dem.elev(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
    }
  }
  const c = poly.reduce((acc, p) => [acc[0] + p[0] / n, acc[1] + p[1] / n], [0, 0]);
  for (const p of poly) {
    for (const t of [0.33, 0.66]) {
      zs.push(dem.elev(c[0] + (p[0] - c[0]) * t, c[1] + (p[1] - c[1]) * t));
    }
  }
  zs.push(dem.elev(c[0], c[1]));
  const min = Math.min(...zs);
  const max = Math.max(...zs);
  const mean = zs.reduce((s, v) => s + v, 0) / zs.length;
  return { min, max, mean, range: max - min };
}

/* ---------- External Runtime Loaders ---------- */

function loadStylesheet(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

async function loadLibraries() {
  loadStylesheet(MAPLIBRE_CSS);
  const [THREE, ml] = await Promise.all([
    import(THREE_ESM).catch(() => import(THREE_ESM_FALLBACK)),
    import(MAPLIBRE_ESM).catch(() => import(MAPLIBRE_ESM_FALLBACK))
  ]);
  return { THREE, ml };
}

/* ---------- Compact S4DI Binary Model Loader (Reuses shared buffer if available) ---------- */

async function fetchModelPack(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Model HTTP ' + res.status);
  let buf = await res.arrayBuffer();
  const u8 = new Uint8Array(buf);
  if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
    const ds = new DecompressionStream('gzip');
    const stream = new Response(buf).body.pipeThrough(ds);
    buf = await new Response(stream).arrayBuffer();
  }

  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'S4DI') throw new Error('Unexpected model format: ' + magic);

  const jlen = dv.getUint32(4, true);
  const header = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buf, 8, jlen)));
  let off = 8 + jlen;

  const geoms = new Uint32Array(buf, off, header.geomsCount * 4);
  off += header.geomsCount * 16;

  const pos = new Float32Array(buf, off, header.posCount);
  off += header.posCount * 4;

  const idx = new Uint32Array(buf, off, header.idxCount);
  off += header.idxCount * 4;

  const batches = header.batches.map((b) => {
    const meta = new Uint32Array(buf, off, b.instCount * 2);
    off += b.instCount * 8;
    const mats = new Float32Array(buf, off, b.instCount * 12);
    off += b.instCount * 48;
    return { ...b, meta, mats };
  });

  return { header, geoms, pos, idx, batches };
}

/* ---------- Date Formatting & Play Icons ---------- */

function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + Math.round(days)));
}

function formatDate(dt) {
  return new Intl.DateTimeFormat(COPY.dateLocale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(dt);
}

const PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
const PAUSE_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

/* ---------- Main SyncBuild 4D Map Mirror Controller ---------- */

async function mountSyncBuildMirror() {
  const hostSection = document.getElementById('demo-syncbuild');
  const mapEl = document.getElementById('sb-map');
  const mapStage = mapEl?.closest('.sb-map-stage');
  const loadingEl = document.getElementById('sb-map-loading');
  const loadingTextEl = document.getElementById('sb-map-loading-text');
  const playBtn = document.getElementById('sb-play');
  const progressRange = document.getElementById('sb-progress');
  const stageNameEl = document.getElementById('sb-stage-name');
  const datePctEl = document.getElementById('sb-date-pct');
  const solarRange = document.getElementById('sb-solar');
  const solarReadoutEl = document.getElementById('sb-solar-readout');

  if (!mapEl || !playBtn || !progressRange) return;

  playBtn.innerHTML = PLAY_SVG;
  playBtn.setAttribute('aria-label', COPY.playLabel);
  if (loadingTextEl) loadingTextEl.textContent = COPY.loadingModel;

  let THREE, ml, pack;
  try {
    [{ THREE, ml }, pack] = await Promise.all([loadLibraries(), fetchModelPack(MODEL_URL)]);
  } catch (err) {
    console.error('[SyncBuild 4D Mirror]', err);
    if (loadingEl) {
      loadingEl.innerHTML = `<span class="sb-map-error">${COPY.loadingError}</span>`;
    }
    return;
  }

  const H = pack.header;
  // Georeferencing placement strictly isolated to the Map viewer (CLINIC_PROTECTED Hero transform untouched)
  const P = {
    ...H.georef,
    lon: -47.909142,
    lat: -15.758029,
    rot: -86.5
  };
  const L_ARR = localMatrix(H.coord, P);
  const L_MAT = new THREE.Matrix4().fromArray(L_ARR);

  // Convert sRGB palette to linear RGB once for Three.js vertexColors
  const linPalette = H.palette.map(([r, g, b]) => {
    const c = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    return [c.r, c.g, c.b];
  });

  // Shared materials matching SyncBuild 4D appearance & active 4D state highlight (#E3A600)
  const doneOpaqueMat = new THREE.MeshPhongMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
    shininess: 16,
    specular: new THREE.Color(0x28303b),
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  });
  const doneGlassMat = new THREE.MeshPhongMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    shininess: 42,
    depthWrite: false
  });
  const progOpaqueMat = new THREE.MeshPhongMaterial({
    color: 0xe3a600,
    emissive: 0x5c3e00,
    emissiveIntensity: 0.24,
    flatShading: true,
    side: THREE.DoubleSide,
    shininess: 18,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  });
  const progGlassMat = new THREE.MeshPhongMaterial({
    color: 0xe3a600,
    emissive: 0x5c3e00,
    emissiveIntensity: 0.22,
    flatShading: true,
    transparent: true,
    opacity: 0.60,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const padMat = new THREE.MeshLambertMaterial({
    color: 0xb4aa9a,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2
  });

  // Build 1 BufferGeometry Mesh per (stage, glass) batch from authentic clinica-4d.s4db
  const { geoms, pos, idx } = pack;
  const meshes = [];
  for (const b of pack.batches) {
    const outPos = new Float32Array(b.totalVerts * 3);
    const outCol = new Float32Array(b.totalVerts * 3);
    const outIdx = b.totalVerts <= 65535 ? new Uint16Array(b.totalIdx) : new Uint32Array(b.totalIdx);
    const meta = b.meta;
    const mats = b.mats;
    let vo = 0;
    let io = 0;

    for (let k = 0; k < b.instCount; k++) {
      const gi = meta[k * 2];
      const ci = meta[k * 2 + 1];
      const gOff = gi * 4;
      const v0 = geoms[gOff];
      const vc = geoms[gOff + 1];
      const i0 = geoms[gOff + 2];
      const ic = geoms[gOff + 3];

      const mo = k * 12;
      const m0 = mats[mo],     m1 = mats[mo + 1],  m2 = mats[mo + 2];
      const m4 = mats[mo + 3], m5 = mats[mo + 4],  m6 = mats[mo + 5];
      const m8 = mats[mo + 6], m9 = mats[mo + 7],  m10 = mats[mo + 8];
      const m12 = mats[mo + 9], m13 = mats[mo + 10], m14 = mats[mo + 11];

      const col = linPalette[ci];
      const cr = col[0], cg = col[1], cb = col[2];

      let pSrc = v0 * 3;
      let pDst = vo * 3;
      for (let j = 0; j < vc; j++) {
        const x = pos[pSrc];
        const y = pos[pSrc + 1];
        const z = pos[pSrc + 2];
        outPos[pDst] = m0 * x + m4 * y + m8 * z + m12;
        outPos[pDst + 1] = m1 * x + m5 * y + m9 * z + m13;
        outPos[pDst + 2] = m2 * x + m6 * y + m10 * z + m14;
        outCol[pDst] = cr;
        outCol[pDst + 1] = cg;
        outCol[pDst + 2] = cb;
        pSrc += 3;
        pDst += 3;
      }

      for (let j = 0; j < ic; j++) {
        outIdx[io + j] = idx[i0 + j] + vo;
      }
      vo += vc;
      io += ic;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(outCol, 3));
    geo.setIndex(new THREE.BufferAttribute(outIdx, 1));
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, b.glass ? doneGlassMat : doneOpaqueMat);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.userData = { stage: b.stage, glass: !!b.glass };
    meshes.push(mesh);
  }

  // Footprint & urban lot helpers in ENU / LngLat
  const hullEnu = (grow = 0) => {
    const y = H.bbox[1];
    const pts = H.hull.map(([x, z]) => [
      L_ARR[0] * x + L_ARR[4] * y + L_ARR[8] * z + L_ARR[12],
      L_ARR[1] * x + L_ARR[5] * y + L_ARR[9] * z + L_ARR[13]
    ]);
    if (!grow) return pts;
    const c = pts.reduce((acc, p) => [acc[0] + p[0] / pts.length, acc[1] + p[1] / pts.length], [0, 0]);
    return pts.map((p) => {
      const d = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
      return [p[0] + ((p[0] - c[0]) / d) * grow, p[1] + ((p[1] - c[1]) / d) * grow];
    });
  };

  const hullLngLat = hullEnu().map(([e, n]) => offsetLngLat(P.lon, P.lat, e, n));

  const bboxBounds = () => {
    const pts = hullEnu(5).map(([e, n]) => offsetLngLat(P.lon, P.lat, e, n));
    return [
      [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))],
      [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
    ];
  };

  // Load OpenFreeMap Liberty style with clean fallback & sanitize filter warnings BEFORE map init
  const fallbackStyle = {
    version: 8,
    sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#3f474f' } }]
  };
  let baseStyle = fallbackStyle;
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 8000);
    const r = await fetch(BASE_STYLE_URL, { signal: ac.signal });
    clearTimeout(timer);
    if (r.ok) {
      const parsed = await r.json();
      if (Array.isArray(parsed.layers)) {
        // Strip non-essential highway shield layers that emit MapLibre filter type warnings in Brazil
        parsed.layers = parsed.layers.filter((l) =>
          !l.id.includes('highway-shield') &&
          !l.id.includes('road_shield') &&
          l.type !== 'fill-extrusion'
        );
      }
      baseStyle = parsed;
    }
  } catch {
    baseStyle = fallbackStyle;
  }

  // Initialize MapLibre GL 3D Map — full pan, zoom, pitch, 360° rotation, compliant compact attribution
  const map = new ml.Map({
    container: mapEl,
    style: baseStyle,
    center: [P.lon, P.lat],
    zoom: 17.9,
    minZoom: 14.2,
    maxZoom: 18.6, // Prevents Esri tile overzoom white voids beyond z18 native resolution
    pitch: 52,
    bearing: 14,
    maxPitch: 75,
    fadeDuration: 0,
    attributionControl: false,
    dragPan: true,
    dragRotate: true,
    scrollZoom: true,
    touchZoomRotate: true,
    touchPitch: true,
    pitchWithRotate: true,
    canvasContextAttributes: { antialias: true },
    cooperativeGestures: false
  });

  map.addControl(new ml.NavigationControl({ visualizePitch: true, showCompass: true }), 'top-right');
  map.addControl(new ml.AttributionControl({
    compact: true,
    customAttribution: '© Esri World Imagery · AWS Open Data Terrain'
  }), 'bottom-right');

  // Resolve any missing sprite icons cleanly (MapLibre v6 resolver + v5 event fallback -> 0 console warnings)
  const emptySprite = { width: 1, height: 1, data: new Uint8Array([0, 0, 0, 0]) };
  if (typeof map.setMissingStyleImageResolver === 'function') {
    map.setMissingStyleImageResolver(() => emptySprite);
  }
  map.on('styleimagemissing', (e) => {
    if (!e?.id || map.hasImage(e.id)) return;
    map.addImage(e.id, emptySprite);
  });

  // Three.js scene mounted inside MapLibre's WebGL context with strict state hygiene
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const hemi = new THREE.HemisphereLight(0xf6f9fd, 0x8e99a6, 1.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffaf0, 1.95);
  sun.position.set(-0.45, 1.0, 0.55);
  scene.add(sun);

  meshes.forEach((m) => scene.add(m));

  const enuG = new THREE.Group();
  enuG.matrixAutoUpdate = false;
  scene.add(enuG);

  const floorOff = H.floorOff || 2.215;
  // Exact AWS Terrarium elevation baseline under the Clinic footprint (tile 15/12023/17836)
  let ground = { min: 1103.59, max: 1108.46, mean: 1104.75, range: 4.87 };
  let lastValidTerrainElev = null;
  let padMesh = null;
  let shadowMesh = null;
  let lastRenderDiag = { errBefore: 0, errAfter: 0, terrainElev: null, elev: null, renderedFrames: 0 };

  function buildFoundationSkirt() {
    if (padMesh) {
      enuG.remove(padMesh);
      padMesh.geometry.dispose();
      padMesh = null;
    }
    if (!ground) return;
    // Tight foundation skirt dropping below lowest slope point so building sits flush with terrain on all 4 sides
    const drop = Math.max(1.2, (ground.max - ground.min) * 0.75 + 0.9);
    const ring = hullEnu(0.25);
    const n = ring.length;
    const zt = floorOff - 0.08;
    const zb = floorOff - drop - 0.6;
    const verts = [];
    for (let k = 0; k < n; k++) {
      const p = ring[k];
      const q = ring[(k + 1) % n];
      verts.push(
        p[0], p[1], zt, q[0], q[1], zt, q[0], q[1], zb,
        p[0], p[1], zt, q[0], q[1], zb, p[0], p[1], zb
      );
    }
    const c = ring.reduce((acc, p) => [acc[0] + p[0] / n, acc[1] + p[1] / n], [0, 0]);
    for (let k = 0; k < n; k++) {
      const p = ring[k];
      const q = ring[(k + 1) % n];
      verts.push(c[0], c[1], zt, p[0], p[1], zt, q[0], q[1], zt);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    padMesh = new THREE.Mesh(g, padMat);
    padMesh.visible = true;
    enuG.add(padMesh);
  }

  buildFoundationSkirt();

  const customLayer = {
    id: 'opus-clinica-4d',
    type: 'custom',
    renderingMode: '3d',
    onAdd(m, gl) {
      this.map = m;
      this.renderer = new THREE.WebGLRenderer({
        canvas: m.getCanvas(),
        context: gl,
        antialias: true
      });
      this.renderer.autoClear = false;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    },
    onRemove() {
      this.renderer?.dispose?.();
      this.renderer = null;
    },
    render(gl, args) {
      if (!this.renderer) return;
      const hasTerrain = !!map.getTerrain();
      const q = hasTerrain ? map.queryTerrainElevation([P.lon, P.lat]) : null;
      if (hasTerrain && Number.isFinite(q) && Math.abs(q) > 100) {
        lastValidTerrainElev = q;
      }

      // CRITICAL FIX: Never let a transient null/0 terrain query drop the IFC 1.1 km underground!
      const seatedTerrainZ = hasTerrain
        ? (lastValidTerrainElev != null ? lastValidTerrainElev : (ground ? ground.mean : 1104.75))
        : 0;
      const elev = seatedTerrainZ + (P.alt || 0) - floorOff + (hasTerrain ? 0.04 : 0.06);

      if (padMesh) padMesh.visible = hasTerrain;
      if (shadowMesh) shadowMesh.visible = true;

      const mc = ml.MercatorCoordinate.fromLngLat([P.lon, P.lat], elev);
      const s = mc.meterInMercatorCoordinateUnits();
      const T = new THREE.Matrix4()
        .makeTranslation(mc.x, mc.y, mc.z)
        .scale(new THREE.Vector3(s, -s, s));

      const projArr = args?.defaultProjectionData?.mainMatrix || args?.modelViewProjectionMatrix || args;
      if (!projArr || projArr.length < 16 || !Number.isFinite(projArr[0])) return;

      const MVP = new THREE.Matrix4().fromArray(projArr).multiply(T).multiply(L_MAT);
      camera.projectionMatrix.copy(MVP);
      camera.projectionMatrixInverse.copy(MVP).invert();
      enuG.matrix.copy(L_MAT).invert();
      enuG.matrixWorldNeedsUpdate = true;

      // Preserve MapLibre's active depthRange (e.g. [0, 0.976]) & restore WebGL2 VAO/program cleanly after render
      const prevVao = gl.getParameter ? gl.getParameter(gl.VERTEX_ARRAY_BINDING) : null;
      const prevProg = gl.getParameter(gl.CURRENT_PROGRAM);
      const prevDepthRange = gl.getParameter(gl.DEPTH_RANGE);
      const prevDepthTest = gl.isEnabled(gl.DEPTH_TEST);
      const prevStencilTest = gl.isEnabled(gl.STENCIL_TEST);
      const prevScissorTest = gl.isEnabled(gl.SCISSOR_TEST);
      const prevBlend = gl.isEnabled(gl.BLEND);
      const prevCull = gl.isEnabled(gl.CULL_FACE);

      const errBefore = gl.getError();
      this.renderer.resetState();
      this.renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      this.renderer.render(scene, camera);
      const errAfter = gl.getError();

      // Restore clean WebGL2 state so MapLibre labels & terrain tiles never inherit dirty Three.js VAO/program state
      this.renderer.resetState();
      if (gl.bindVertexArray) gl.bindVertexArray(prevVao);
      gl.useProgram(prevProg);
      if (prevDepthRange) gl.depthRange(prevDepthRange[0], prevDepthRange[1]);
      if (prevDepthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
      if (prevStencilTest) gl.enable(gl.STENCIL_TEST); else gl.disable(gl.STENCIL_TEST);
      if (prevScissorTest) gl.enable(gl.SCISSOR_TEST); else gl.disable(gl.SCISSOR_TEST);
      if (prevBlend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
      if (prevCull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE);
      gl.colorMask(true, true, true, true);
      gl.depthMask(true);

      lastRenderDiag = {
        errBefore,
        errAfter,
        terrainElev: q != null ? +q.toFixed(2) : null,
        anchoredTerrainZ: +seatedTerrainZ.toFixed(2),
        elev: +elev.toFixed(2),
        drawCalls: this.renderer.info.render.calls,
        tris: this.renderer.info.render.triangles,
        renderedFrames: lastRenderDiag.renderedFrames + 1
      };
    }
  };

  /* ---------- 4D Schedule State & Real-Time Solar Study (Estudo Solar · Brasília, DF) ---------- */

  const totalDays = H.totalDays;
  let currentDay = H.refDay; // 20/03/2026 (44%)
  let playing = false;
  let isVisible = true;
  let lastFrame = 0;
  let rafId = null;
  let basemapMode = 'satellite'; // 'satellite' | 'map'
  let satTileErrorCount = 0;
  const speedDaysPerSec = 30;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  progressRange.min = '0';
  progressRange.max = String(totalDays);
  progressRange.value = String(currentDay);

  let solarHour = solarRange ? Number(solarRange.value) || 10.0 : 10.0;
  const L_INV = L_MAT.clone().invert();
  const baseHullPts = hullEnu(0);

  function computeSunENU(hour) {
    const latRad = P.lat * D2R;
    const decRad = 8 * D2R;
    const haRad = (hour - 12) * 15 * D2R;
    const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
    const alt = Math.max(8 * D2R, Math.asin(Math.max(-1, Math.min(1, sinAlt))));
    const cosAlt = Math.cos(alt);
    const sinAz = (-Math.cos(decRad) * Math.sin(haRad)) / Math.max(0.001, cosAlt);
    const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(alt)) / Math.max(0.001, Math.cos(latRad) * cosAlt);
    const az = (Math.atan2(sinAz, cosAz) + Math.PI * 2) % (Math.PI * 2);
    return {
      alt,
      az,
      e: Math.sin(az) * cosAlt,
      n: Math.cos(az) * cosAlt,
      u: Math.sin(alt)
    };
  }

  function updateShadowMesh(sunVec) {
    const progressRatio = Math.max(0, Math.min(1, currentDay / totalDays));
    if (progressRatio < 0.04) {
      if (shadowMesh) shadowMesh.visible = false;
      return;
    }

    const hEff = 2.5 + 11.5 * Math.min(1, progressRatio * 1.35);
    const cot = Math.min(3.2, 1 / Math.max(0.18, Math.tan(sunVec.alt)));
    const dx = -sunVec.e * cot * hEff;
    const dy = -sunVec.n * cot * hEff;

    const allPts = [
      ...baseHullPts,
      ...baseHullPts.map(([e, n]) => [e + dx, n + dy])
    ];
    allPts.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [];
    for (const p of allPts) {
      while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
      lo.push(p);
    }
    const hi = [];
    for (let i = allPts.length - 1; i >= 0; i--) {
      const p = allPts[i];
      while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop();
      hi.push(p);
    }
    lo.pop();
    hi.pop();
    const poly = lo.concat(hi);
    if (poly.length < 3) return;

    const zSh = floorOff - 0.02;
    const c = poly.reduce((acc, p) => [acc[0] + p[0] / poly.length, acc[1] + p[1] / poly.length], [0, 0]);
    const verts = [];
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k];
      const q = poly[(k + 1) % poly.length];
      verts.push(c[0], c[1], zSh, p[0], p[1], zSh, q[0], q[1], zSh);
    }

    const newGeo = new THREE.BufferGeometry();
    newGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    if (shadowMesh) {
      shadowMesh.geometry.dispose();
      shadowMesh.geometry = newGeo;
      shadowMesh.visible = true;
    } else {
      // Reuse a single shared shadowMat (zero GPU material leak across 4D frames)
      shadowMesh = new THREE.Mesh(newGeo, shadowMat);
      enuG.add(shadowMesh);
    }
  }

  function applySolar(hour) {
    solarHour = Math.max(6.5, Math.min(17.5, hour));
    const sunVec = computeSunENU(solarHour);

    const dirModel = new THREE.Vector3(sunVec.e, sunVec.n, sunVec.u).transformDirection(L_INV).normalize();
    sun.position.copy(dirModel).multiplyScalar(120);

    const dayFactor = Math.max(0, Math.min(1, (Math.sin(sunVec.alt) - 0.14) / 0.72));
    sun.color.setRGB(1.0, 0.74 + 0.24 * dayFactor, 0.48 + 0.46 * dayFactor);
    sun.intensity = 1.35 + 0.85 * dayFactor;
    hemi.intensity = 1.05 + 0.55 * dayFactor;

    updateShadowMesh(sunVec);

    if (solarRange) {
      const pct = ((solarHour - 6.5) / 11) * 100;
      solarRange.value = String(solarHour);
      solarRange.style.setProperty('--sb-sun-fill', `${pct.toFixed(1)}%`);
    }
    if (solarReadoutEl) {
      const hh = Math.floor(solarHour);
      const mm = Math.round((solarHour - hh) * 60);
      const deg = Math.round(sunVec.alt * R2D);
      solarReadoutEl.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${deg}°`;
    }

    map.triggerRepaint();
  }

  function apply4D(day) {
    const d = Math.max(0, Math.min(totalDays, day));
    currentDay = d;
    for (const mesh of meshes) {
      const st = H.stages[mesh.userData.stage];
      if (d < st.start) {
        mesh.visible = false;
      } else if (d <= st.finish && d < totalDays) {
        mesh.visible = true;
        mesh.material = mesh.userData.glass ? progGlassMat : progOpaqueMat;
      } else {
        mesh.visible = true;
        mesh.material = mesh.userData.glass ? doneGlassMat : doneOpaqueMat;
      }
    }

    const pct = Math.round((d / totalDays) * 100);
    progressRange.value = String(Math.round(d));
    progressRange.style.setProperty('--sb-fill', `${pct}%`);

    if (datePctEl) {
      datePctEl.textContent = `${formatDate(addDays(H.startDate, d))} · ${pct}%`;
    }

    if (stageNameEl) {
      if (d <= 0) {
        stageNameEl.textContent = COPY.preStart;
      } else if (d >= totalDays) {
        stageNameEl.textContent = COPY.completed;
      } else {
        const active = H.stages.filter((s) => d >= s.start && d <= s.finish);
        const pick = active.length ? active[active.length - 1] : H.stages.findLast?.((s) => d > s.finish) || H.stages[0];
        stageNameEl.textContent = pick.name[LOCALE] || pick.name.pt;
      }
    }

    updateShadowMesh(computeSunENU(solarHour));
    map.triggerRepaint();
  }

  function syncPlayButton() {
    playBtn.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.setAttribute('aria-label', playing ? COPY.pauseLabel : COPY.playLabel);
  }

  function cancelTick() {
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      rafId = null;
    }
  }

  function scheduleNextTick(fn) {
    if (!playing || !isVisible || document.hidden) return;
    if (reduceMotion.matches) {
      rafId = window.setTimeout(() => { rafId = null; fn(performance.now()); }, 650);
    } else {
      rafId = requestAnimationFrame((now) => { rafId = null; fn(now); });
    }
  }

  function tick(now) {
    if (!playing || !isVisible || document.hidden) return;
    const dt = Math.min(0.25, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    currentDay = Math.min(totalDays, currentDay + (reduceMotion.matches ? 15 : dt * speedDaysPerSec));
    apply4D(currentDay);
    if (currentDay >= totalDays) {
      playing = false;
      syncPlayButton();
    } else {
      scheduleNextTick(tick);
    }
  }

  playBtn.addEventListener('click', () => {
    playing = !playing;
    if (playing && currentDay >= totalDays) {
      currentDay = 0;
      apply4D(currentDay);
    }
    syncPlayButton();
    if (playing) {
      lastFrame = performance.now();
      scheduleNextTick(tick);
    } else {
      cancelTick();
    }
  });

  progressRange.addEventListener('input', () => {
    if (playing) {
      playing = false;
      cancelTick();
      syncPlayButton();
    }
    apply4D(Number(progressRange.value));
  });

  if (solarRange) {
    solarRange.addEventListener('input', () => {
      applySolar(Number(solarRange.value));
    });
  }

  /* ---------- Basemap Layer Configuration (Zero Translucent Volumes, Zero White Road Clutter) ---------- */

  const styleLayerInventory = { vectorBase: [], roadMinor: [], symbols: [], bgId: null };
  let basemapToggleBtn = null;

  function applyBasemapMode(mode) {
    basemapMode = mode === 'map' ? 'map' : 'satellite';
    const isSat = basemapMode === 'satellite';

    if (map.getLayer('sat')) {
      map.setLayoutProperty('sat', 'visibility', isSat ? 'visible' : 'none');
    }
    if (styleLayerInventory.bgId) {
      try {
        map.setPaintProperty(styleLayerInventory.bgId, 'background-color', isSat ? '#3f474f' : '#e6ebf0');
      } catch { /* ignore */ }
    }
    for (const id of styleLayerInventory.vectorBase) {
      try { map.setLayoutProperty(id, 'visibility', isSat ? 'none' : 'visible'); } catch { /* ignore */ }
    }
    for (const id of styleLayerInventory.roadMinor) {
      try { map.setLayoutProperty(id, 'visibility', isSat ? 'none' : 'visible'); } catch { /* ignore */ }
    }
    if (basemapToggleBtn) {
      basemapToggleBtn.querySelector('[data-mode="satellite"]')?.classList.toggle('is-active', isSat);
      basemapToggleBtn.querySelector('[data-mode="map"]')?.classList.toggle('is-active', !isSat);
    }
    map.triggerRepaint();
  }

  if (mapStage && !mapStage.querySelector('.sb-basemap-toggle')) {
    const toggle = document.createElement('div');
    toggle.className = 'sb-basemap-toggle';
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', COPY.modeAria);
    toggle.innerHTML =
      `<button type="button" class="sb-bm-btn is-active" data-mode="satellite">${COPY.modeSat}</button>` +
      `<button type="button" class="sb-bm-btn" data-mode="map">${COPY.modeMap}</button>`;
    toggle.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      applyBasemapMode(btn.dataset.mode);
    });
    mapStage.appendChild(toggle);
    basemapToggleBtn = toggle;
  }

  map.on('error', (ev) => {
    // Graceful automatic fallback to clean vector map if satellite tile provider is blocked or rate-limited
    if (ev?.sourceId === 'sat') {
      satTileErrorCount++;
      if (satTileErrorCount >= 4 && basemapMode === 'satellite') {
        applyBasemapMode('map');
      }
    }
  });

  // WebGL context loss / restoration safety
  const mapCanvas = map.getCanvas();
  mapCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelTick();
    if (loadingTextEl) loadingTextEl.textContent = COPY.contextLost;
    if (loadingEl) loadingEl.classList.remove('is-hidden');
  }, false);
  mapCanvas.addEventListener('webglcontextrestored', () => {
    if (loadingEl) loadingEl.classList.add('is-hidden');
    apply4D(currentDay);
    applySolar(solarHour);
    map.triggerRepaint();
    if (playing && isVisible && !document.hidden) {
      lastFrame = performance.now();
      scheduleNextTick(tick);
    }
  }, false);

  map.on('load', () => {
    const layers = map.getStyle().layers || [];
    const firstNonBg = layers.find((l) => l.type !== 'background')?.id;

    // Satellite raster source under crisp street labels ONLY (zero opaque white road stripes or translucent 3D extrusions!)
    map.addSource('sat', {
      type: 'raster',
      tiles: [SAT_TILES],
      tileSize: 256,
      maxzoom: 18,
      attribution: '© Esri World Imagery'
    });
    map.addLayer({
      id: 'sat',
      type: 'raster',
      source: 'sat',
      paint: { 'raster-fade-duration': 120, 'raster-saturation': -0.05 }
    }, firstNonBg);

    for (const l of layers) {
      if (l.type === 'background') {
        styleLayerInventory.bgId = l.id;
        continue;
      }
      if (l.type === 'fill-extrusion') {
        // Hide inconsistent OSM 3D extruded blocks that overlapped roads & terrain
        try { map.setLayoutProperty(l.id, 'visibility', 'none'); } catch { /* ignore */ }
        continue;
      }
      if (l.type === 'symbol') {
        styleLayerInventory.symbols.push(l.id);
        continue;
      }
      if (l.type === 'line') {
        // Hide ALL white/yellow vector road/path/boundary lines in satellite mode so clean aerial imagery shows through
        styleLayerInventory.roadMinor.push(l.id);
        continue;
      }
      // Vector fills (landcover/park/building footprints) hidden in satellite mode, restored cleanly in Map mode
      styleLayerInventory.vectorBase.push(l.id);
    }

    // Single real 3D Terrain source (AWS Open Data Terrarium) — eliminates duplicate dem-shade fetches & hillshade glitches
    map.addSource('dem', {
      type: 'raster-dem',
      tiles: [DEM_TILES],
      tileSize: 256,
      maxzoom: 15,
      encoding: 'terrarium',
      attribution: 'AWS Open Data Terrain'
    });
    map.setTerrain({ source: 'dem', exaggeration: 1 });

    // Mount authentic federated IFC 3D model layer
    map.addLayer(customLayer);

    // Apply clean Satellite hybrid mode immediately
    applyBasemapMode('satellite');

    // Frame the Clinic cleanly on its real Brasília Asa Norte parcel
    map.fitBounds(bboxBounds(), {
      padding: { top: 38, bottom: 28, left: 42, right: 42 },
      pitch: 52,
      bearing: 14,
      maxZoom: 18.0,
      duration: 0
    });

    apply4D(currentDay);
    applySolar(solarHour);
    syncPlayButton();

    if (loadingEl) {
      loadingEl.classList.add('is-hidden');
    }

    // Refine DEM elevation bounds asynchronously for tight foundation skirt fit
    loadDemGrid(P.lon, P.lat, 240, 15)
      .then((dem) => {
        ground = groundUnder(dem, hullLngLat);
        buildFoundationSkirt();
        map.triggerRepaint();
      })
      .catch(() => { /* retains accurate Brasília baseline ground values */ });
  });

  // Repaint ONCE when DEM tiles finish initial load (avoids infinite map.on('terrain') repaint storms!)
  let demLoadedOnce = false;
  map.on('sourcedata', (e) => {
    if (!demLoadedOnce && e.sourceId === 'dem' && e.isSourceLoaded) {
      demLoadedOnce = true;
      window.setTimeout(() => map.triggerRepaint(), 60);
    }
  });

  // Coordinate visibility & resize lifecycle cleanly (suspends playback & heavy repaints when off-screen)
  const setActive = (active) => {
    isVisible = active;
    if (!active) {
      cancelTick();
    } else if (playing && !document.hidden) {
      lastFrame = performance.now();
      scheduleNextTick(tick);
    }
  };

  if (window.__OPUS_COORDINATOR__) {
    window.__OPUS_COORDINATOR__.register('map4d', {
      element: hostSection || mapEl,
      priority: 2,
      onActiveChange: setActive,
      dispose: () => {
        cancelTick();
        map.remove();
      }
    });
  } else if ('IntersectionObserver' in window && hostSection) {
    new IntersectionObserver(
      (entries) => setActive(entries.some((e) => e.isIntersecting)),
      { rootMargin: '140px 0px', threshold: 0.01 }
    ).observe(hostSection);
    document.addEventListener('visibilitychange', () => setActive(isVisible && !document.hidden));
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => map.resize()).observe(mapEl);
  } else {
    window.addEventListener('resize', () => map.resize());
  }

  // Lightweight read-only verification API for automated QA across phases, solar & camera transforms
  window.__OPUS_MAP4D_AUDIT__ = {
    isReady: () => loadingEl ? loadingEl.classList.contains('is-hidden') : true,
    setDay: (d) => {
      playing = false;
      cancelTick();
      syncPlayButton();
      apply4D(d);
    },
    setSolar: (h) => applySolar(h),
    setBasemap: (m) => applyBasemapMode(m),
    jumpCamera: (opts) => {
      map.jumpTo(opts);
      map.triggerRepaint();
    },
    getState: () => ({
      zoom: +map.getZoom().toFixed(2),
      pitch: +map.getPitch().toFixed(1),
      bearing: +map.getBearing().toFixed(1),
      center: [ +map.getCenter().lng.toFixed(6), +map.getCenter().lat.toFixed(6) ],
      currentDay: Math.round(currentDay),
      pct: Math.round((currentDay / totalDays) * 100),
      stage: stageNameEl?.textContent || '',
      solarHour,
      basemapMode,
      visibleBatches: meshes.filter((m) => m.visible).length,
      totalBatches: meshes.length,
      satTileErrorCount,
      renderDiag: lastRenderDiag
    })
  };
}

// Lazy-boot only when the Map section approaches viewport so initial Hero load has 100% GPU/CPU priority
document.addEventListener('DOMContentLoaded', () => {
  const host = document.getElementById('demo-syncbuild');
  if (!host) return;

  let started = false;
  const boot = () => {
    if (started) return;
    started = true;
    mountSyncBuildMirror();
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          boot();
        }
      },
      { rootMargin: '220px 0px', threshold: 0.01 }
    );
    io.observe(host);
  } else {
    boot();
  }
});
