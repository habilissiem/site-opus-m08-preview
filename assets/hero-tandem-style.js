/**
 * OPUS Ecosystem — Autodesk Tandem Technical Rendering Engine & Real GLB Asset Loader
 * (Marcos 07 & 08: Meshopt Decoder, Offline Pre-Baked Dihedral Edges, True GPU Instancing,
 *  Sharper Architectural Contours & Richer Grounded Contact AO)
 *
 * STRICT INVARIANT: Never touches or modifies CLINIC_PROTECTED!
 */

import { MeshoptDecoder } from './vendor/meshopt_decoder.mjs';

let sharedLoaderPromise = null;
let sharedContactAoTex = null;

/**
 * Returns a single shared GLTFLoader instance configured with MeshoptDecoder WASM ready.
 */
export async function getSharedGltfLoader(GLTFLoader) {
  if (!sharedLoaderPromise) {
    sharedLoaderPromise = (async () => {
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader;
    })();
  }
  return sharedLoaderPromise;
}

const TANDEM_EDGE_VERT = `
  varying float vViewDist;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDist = -mvPos.z;
    vec4 clipPos = projectionMatrix * mvPos;
    // Slight depth bias toward camera prevents edge-on-face Z-fighting while keeping clean occlusion
    clipPos.z -= 0.00042 * clipPos.w;
    gl_Position = clipPos;
  }
`;

const TANDEM_EDGE_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uNearFade;
  uniform float uFarFade;
  uniform float uMinOpacity;
  varying float vViewDist;
  void main() {
    float t = clamp((vViewDist - uNearFade) / max(1.0, uFarFade - uNearFade), 0.0, 1.0);
    float alpha = mix(uOpacity, uMinOpacity, t);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/**
 * Creates a crisp Autodesk Tandem distance-attenuated technical edge material (Marco 08 enhanced contrast).
 */
export function createTandemEdgeMaterial(THREE, {
  color = 0x1b2636,
  opacity = 0.44,
  nearFade = 75.0,
  farFade = 240.0,
  minOpacity = 0.14
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor:      { value: new THREE.Color(color) },
      uOpacity:    { value: opacity },
      uNearFade:   { value: nearFade },
      uFarFade:    { value: farFade },
      uMinOpacity: { value: minOpacity }
    },
    vertexShader: TANDEM_EDGE_VERT,
    fragmentShader: TANDEM_EDGE_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false
  });
}

/**
 * Binds our distance-attenuated Autodesk Tandem edge ShaderMaterial to pre-baked LINES primitives
 * embedded offline in the optimized GLBs -> 0 ms runtime EdgesGeometry CPU computation!
 * Returns the count of pre-baked LineSegments nodes discovered.
 */
function bindBakedTandemEdges(rootObj, edgeMaterial) {
  let bakedCount = 0;
  rootObj.traverse((obj) => {
    const nm = (obj.name || '');
    if (obj.isLineSegments || obj.isLine || nm.startsWith('OPUS_TANDEM_EDGES')) {
      bakedCount++;
      obj.material = edgeMaterial;
      obj.renderOrder = 2;
      obj.raycast = () => {};
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.userData.isTandemEdge = true;
      obj.userData.noTandemEdges = true;
    }
  });
  return bakedCount;
}

/**
 * Runtime fallback selective dihedral edge extractor ONLY for lightweight procedural site/context meshes
 * that do not come from pre-baked GLBs.
 */
export function applyTandemEdges(THREE, rootObj, {
  thresholdAngle = 26,
  edgeMaterial,
  maxTrisPerMesh = 40000
} = {}) {
  const mat = edgeMaterial || createTandemEdgeMaterial(THREE);
  const targets = [];
  rootObj.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || obj.userData?.noTandemEdges) return;
    if (obj.isInstancedMesh) return;
    const g = obj.geometry;
    const triCount = g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
    if (triCount <= 0 || triCount > maxTrisPerMesh) return;
    targets.push(obj);
  });

  // Batch all extracted edge segments into ONE single LineSegments buffer per rootObj (-draw calls!)
  const mergedPts = [];
  rootObj.updateWorldMatrix(true, true);
  const invRoot = new THREE.Matrix4().copy(rootObj.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const v = new THREE.Vector3();

  for (const mesh of targets) {
    const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
    const pos = edgesGeo.attributes.position;
    if (!pos || pos.count === 0) {
      edgesGeo.dispose();
      continue;
    }
    relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(relMat);
      mergedPts.push(v.x, v.y, v.z);
    }
    edgesGeo.dispose();
  }

  if (mergedPts.length >= 6) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(mergedPts, 3));
    const lineSegs = new THREE.LineSegments(g, mat);
    lineSegs.name = `${rootObj.name || 'Group'}_TandemEdges`;
    lineSegs.renderOrder = 2;
    lineSegs.raycast = () => {};
    lineSegs.userData.isTandemEdge = true;
    rootObj.add(lineSegs);
  }
}

function getSharedContactAoTexture(THREE) {
  if (sharedContactAoTex) return sharedContactAoTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(12, 20, 34, 0.92)');
  grad.addColorStop(0.58, 'rgba(12, 20, 34, 0.50)');
  grad.addColorStop(0.84, 'rgba(12, 20, 34, 0.16)');
  grad.addColorStop(1.0, 'rgba(12, 20, 34, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  sharedContactAoTex = tex;
  return tex;
}

/**
 * Creates a shared-texture grounded contact-AO shadow decal beneath structures & heavy machinery (Marco 08 richer depth).
 */
export function createContactAoPlane(THREE, width, depth, opacity = 0.34) {
  const mat = new THREE.MeshBasicMaterial({
    map: getSharedContactAoTexture(THREE),
    transparent: true,
    opacity,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.016;
  mesh.userData.noTandemEdges = true;
  mesh.userData.isContactAo = true;
  mesh.raycast = () => {};
  return mesh;
}

function calibrateGlbMaterial(THREE, mat, maxAniso = 8, isCrane = false) {
  if (!mat) return;
  const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'];
  for (const k of texKeys) {
    const t = mat[k];
    if (t && t.isTexture) {
      t.anisotropy = Math.min(maxAniso, 8);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
    }
  }

  const nm = (mat.name || '').toLowerCase();
  if (mat.transmission > 0 || mat.transparent || nm.includes('glazing') || nm.includes('glass')) {
    mat.transmission = 0;
    mat.transparent = true;
    mat.opacity = nm.includes('glazing') ? 0.56 : 0.50;
    mat.roughness = 0.12;
    mat.metalness = 0.24;
    mat.envMapIntensity = 1.25;
    mat.depthWrite = false;
    if (mat.color) mat.color.lerp(new THREE.Color(0x46637e), 0.38);
    mat.needsUpdate = true;
    return;
  }

  if (isCrane && nm.includes('yellow')) {
    mat.color.setHex(0xd4961e);
    mat.roughness = 0.44;
    mat.metalness = 0.28;
    mat.envMapIntensity = 0.88;
  } else {
    mat.roughness = Math.max(0.36, mat.roughness ?? 0.68);
    mat.envMapIntensity = 0.78;
  }
  mat.needsUpdate = true;
}

/**
 * Loads PoC Asset #1: Pre-Optimized 3-Storey Neighboring Office Building (Meshopt + Pre-Baked Edges).
 */
export async function loadPocOfficeBuilding(THREE, GLTFLoader, url, { maxAniso = 8, edgeMaterial } = {}) {
  const loader = await getSharedGltfLoader(GLTFLoader);
  const gltf = await loader.loadAsync(url);
  const raw = gltf.scene;

  raw.updateMatrixWorld(true);
  const box = new THREE.Box3();
  raw.traverse((obj) => {
    if (obj.isMesh && !obj.userData?.isTandemEdge) box.expandByObject(obj);
  });
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  raw.position.set(-center.x, -box.min.y, -center.z);

  const seenMats = new Set();
  let triCount = 0;
  let meshCount = 0;
  raw.traverse((obj) => {
    if (!obj.isMesh) return;
    meshCount++;
    const g = obj.geometry;
    triCount += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !seenMats.has(m)) {
        seenMats.add(m);
        calibrateGlbMaterial(THREE, m, maxAniso, false);
      }
    }
    const isGlass = !Array.isArray(obj.material) && obj.material?.transparent;
    obj.castShadow = !isGlass;
    obj.receiveShadow = true;
  });

  const root = new THREE.Group();
  root.name = 'POC_NEIGHBOR_OFFICE_GLB';
  root.add(raw);
  root.add(createContactAoPlane(THREE, size.x + 4.2, size.z + 4.2, 0.34));

  const buildingEdges = edgeMaterial || createTandemEdgeMaterial(THREE, { color: 0x1b2636, opacity: 0.44, nearFade: 72, farFade: 230, minOpacity: 0.14 });
  if (bindBakedTandemEdges(raw, buildingEdges) === 0) {
    applyTandemEdges(THREE, raw, { thresholdAngle: 26, edgeMaterial: buildingEdges });
  }

  return {
    group: root,
    meta: {
      asset: 'poc-office-building.glb',
      license: 'CC0 1.0 Public Domain (Innerscene)',
      size: [+size.x.toFixed(2), +size.y.toFixed(2), +size.z.toFixed(2)],
      meshes: meshCount,
      triangles: Math.round(triCount)
    }
  };
}

/**
 * Loads PoC Asset #2: Pre-Merged Flat-Top Tower Crane (328 -> 16 prims offline + Pre-Baked Edges).
 * Instant zero-stall mount preserving exact mast axis (0, padHeight, 0) & hook clearance (+2.00 m over Clinic roof).
 */
export async function loadPocTowerCrane(THREE, GLTFLoader, mergeGeometriesFn, url, {
  maxAniso = 8,
  edgeMaterial,
  concreteMat
} = {}) {
  const loader = await getSharedGltfLoader(GLTFLoader);
  const gltf = await loader.loadAsync(url);
  const raw = gltf.scene;
  raw.updateMatrixWorld(true);

  const seenMats = new Set();
  let triCount = 0;

  raw.traverse((obj) => {
    if (!obj.isMesh) return;
    const g = obj.geometry;
    triCount += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !seenMats.has(m)) {
        seenMats.add(m);
        calibrateGlbMaterial(THREE, m, maxAniso, true);
      }
    }
    const isGlass = !Array.isArray(obj.material) && obj.material?.transparent;
    obj.castShadow = !isGlass;
    obj.receiveShadow = true;
  });

  const padHeight = 0.55; // Elevates hook minY from 15.25 m to 15.80 m (+2.00 m strictly clear of Clinic roof!)
  const root = new THREE.Group();
  root.name = 'POC_TOWER_CRANE_GLB';

  // Reinforced concrete foundation plinth under crane base shoes
  const plinthS = new THREE.Shape();
  plinthS.moveTo(-2.55, -2.55); plinthS.lineTo(2.55, -2.55);
  plinthS.lineTo(2.55, 2.55); plinthS.lineTo(-2.55, 2.55); plinthS.closePath();
  const plinthGeo = new THREE.ExtrudeGeometry(plinthS, {
    depth: padHeight, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1
  });
  plinthGeo.rotateX(-Math.PI / 2);
  plinthGeo.translate(0, 0.04, 0);
  const plinthMesh = new THREE.Mesh(
    plinthGeo,
    concreteMat || new THREE.MeshStandardMaterial({ color: 0xc2cbd6, roughness: 0.86, metalness: 0.04 })
  );
  plinthMesh.name = 'CraneFoundationPlinth';
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  const mastGroup = new THREE.Group();
  mastGroup.name = 'CraneMastStatic';
  mastGroup.position.set(0, padHeight, 0);
  root.add(mastGroup);

  const slewGroup = new THREE.Group();
  slewGroup.name = 'CraneSlewAssembly';
  slewGroup.position.set(0, padHeight, 0);
  root.add(slewGroup);

  const preMast = raw.getObjectByName('OPUS_CRANE_MAST');
  const preSlew = raw.getObjectByName('OPUS_CRANE_SLEW');

  if (preMast && preSlew) {
    // Fast path: offline pre-merged & mast-centered groups (0 ms runtime merge!)
    mastGroup.add(preMast);
    slewGroup.add(preSlew);
  } else {
    // Legacy fallback if un-preprocessed GLB is ever loaded
    const mastBox = new THREE.Box3();
    const staticMeshes = [];
    const slewMeshes = [];
    const tmpBox = new THREE.Box3();
    raw.traverse((obj) => {
      if (!obj.isMesh) return;
      const nm = (obj.name || '').toLowerCase();
      tmpBox.setFromObject(obj);
      const isHoistOrHook = nm.includes('hook') || nm.includes('hanging');
      const isStatic = !isHoistOrHook && tmpBox.min.y < 23.95 && tmpBox.max.y < 24.65;
      if (nm.includes('slew_bearing') || nm.includes('continuous_mast')) mastBox.expandByObject(obj);
      if (isStatic) staticMeshes.push(obj); else slewMeshes.push(obj);
    });
    const mastCenter = mastBox.isEmpty() ? new THREE.Vector3(-11.0, 0, 0) : mastBox.getCenter(new THREE.Vector3());
    const fullBox = new THREE.Box3().setFromObject(raw);
    const offset = new THREE.Vector3(-mastCenter.x, -fullBox.min.y, -mastCenter.z);
    for (const [list, target] of [[staticMeshes, mastGroup], [slewMeshes, slewGroup]]) {
      for (const m of list) {
        m.updateWorldMatrix(true, false);
        const clone = new THREE.Mesh(m.geometry, m.material);
        clone.applyMatrix4(m.matrixWorld);
        clone.position.add(offset);
        clone.castShadow = !m.material?.transparent;
        clone.receiveShadow = true;
        target.add(clone);
      }
    }
  }

  root.add(createContactAoPlane(THREE, 7.6, 7.6, 0.36));

  const craneEdgeMat = edgeMaterial || createTandemEdgeMaterial(THREE, { color: 0x1b2636, opacity: 0.42, nearFade: 68, farFade: 225, minOpacity: 0.13 });
  applyTandemEdges(THREE, plinthMesh, { thresholdAngle: 28, edgeMaterial: craneEdgeMat });
  if (bindBakedTandemEdges(mastGroup, craneEdgeMat) === 0) {
    applyTandemEdges(THREE, mastGroup, { thresholdAngle: 28, edgeMaterial: craneEdgeMat });
  }
  if (bindBakedTandemEdges(slewGroup, craneEdgeMat) === 0) {
    applyTandemEdges(THREE, slewGroup, { thresholdAngle: 28, edgeMaterial: craneEdgeMat });
  }

  root.updateWorldMatrix(true, true);
  const fullBox = new THREE.Box3();
  const mastBounds = new THREE.Box3();
  const slewBounds = new THREE.Box3();
  mastGroup.traverse((o) => { if (o.isMesh && !o.userData?.isTandemEdge) { mastBounds.expandByObject(o); fullBox.expandByObject(o); } });
  slewGroup.traverse((o) => { if (o.isMesh && !o.userData?.isTandemEdge) { slewBounds.expandByObject(o); fullBox.expandByObject(o); } });
  const fullSize = fullBox.getSize(new THREE.Vector3());

  return {
    group: root,
    plinthMesh,
    mastGroup,
    slewGroup,
    meta: {
      asset: 'poc-tower-crane.glb',
      license: 'CC0 1.0 Public Domain (Innerscene)',
      size: [+fullSize.x.toFixed(2), +fullSize.y.toFixed(2), +fullSize.z.toFixed(2)],
      triangles: Math.round(triCount),
      slewMinY: +slewBounds.min.y.toFixed(2),
      mastFootprint: [+mastBounds.getSize(new THREE.Vector3()).x.toFixed(2), +mastBounds.getSize(new THREE.Vector3()).z.toFixed(2)]
    }
  };
}

/**
 * Builds subtle Autodesk Tandem / Forma-style architectural context massing blocks for far horizon lots
 * with a SINGLE batched LineSegments draw call for all floor bands + edges!
 */
export function buildTandemContextMassing(THREE, specs, edgeMaterial) {
  const group = new THREE.Group();
  group.name = 'TandemArchitecturalContextMassing';

  const contextMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.90,
    metalness: 0.02,
    transparent: true,
    opacity: 0.86
  });
  const roofCapMat = new THREE.MeshStandardMaterial({
    color: 0xd3dce6,
    roughness: 0.92,
    metalness: 0.02
  });
  const ctxEdgeMat = edgeMaterial || createTandemEdgeMaterial(THREE, {
    color: 0x475569,
    opacity: 0.32,
    nearFade: 90,
    farFade: 260,
    minOpacity: 0.09
  });

  for (const s of specs) {
    const g = new THREE.Group();
    g.name = s.name || 'ContextBlock';
    g.position.set(s.x, 0.04, s.z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), contextMat);
    body.position.y = s.h * 0.5;
    body.castShadow = false;
    body.receiveShadow = true;
    g.add(body);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.3, 0.45, s.d + 0.3), roofCapMat);
    parapet.position.y = s.h + 0.225;
    parapet.receiveShadow = true;
    g.add(parapet);

    const floorH = 3.6;
    const floors = Math.floor(s.h / floorH);
    const bandPts = [];
    const hw = s.w * 0.5 + 0.03, hd = s.d * 0.5 + 0.03;
    // Include outer vertical edges + floor datum lines in ONE single LineSegments draw call per block!
    for (const [cx, cz] of [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]]) {
      bandPts.push(cx, 0, cz, cx, s.h + 0.45, cz);
    }
    for (let f = 1; f <= floors; f++) {
      const y = f * floorH;
      bandPts.push(
        -hw, y, -hd,  hw, y, -hd,
         hw, y, -hd,  hw, y,  hd,
         hw, y,  hd, -hw, y,  hd,
        -hw, y,  hd, -hw, y, -hd
      );
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bandPts, 3));
    const lines = new THREE.LineSegments(bg, ctxEdgeMat);
    lines.userData.isTandemEdge = true;
    lines.raycast = () => {};
    g.add(lines);

    group.add(g);
  }

  return group;
}

function calibrateCategoryMaterial(THREE, mat, category, maxAniso = 8) {
  if (!mat) return;

  // Marco 07 Shader-Permutation & VRAM Unification:
  // On small/midground exterior props (vehicles, machinery, site props, infra, furniture),
  // secondary normal/roughness/metalness/AO maps are sub-pixel at architectural viewing distances
  // yet multiply WebGL2 shader programs (causing first-load/refresh compile stalls) & double texture VRAM.
  // Keep full albedo `map` + scalar roughness/metalness + baked Tandem edges intact (buildings & Clinic 100% untouched!).
  if (category === 'vehicle' || category === 'machinery' || category === 'facility' ||
      category === 'logistics' || category === 'infra' || category === 'furniture') {
    for (const secKey of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
      if (mat[secKey]) {
        mat[secKey].dispose?.();
        mat[secKey] = null;
      }
    }
  }

  const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'];
  for (const k of texKeys) {
    const t = mat[k];
    if (t && t.isTexture) {
      t.anisotropy = Math.min(maxAniso, 8);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
    }
  }

  const nm = (mat.name || '').toLowerCase();

  // Preserve exact baked linear vertex colors on offline-merged solid PBR buckets
  if (nm === 'opus_vc_matte' || nm === 'opus_vc_metal') {
    mat.color?.setHex(0xffffff);
    mat.roughness = nm === 'opus_vc_metal' ? 0.34 : (category === 'vehicle' ? 0.56 : 0.68);
    mat.metalness = nm === 'opus_vc_metal' ? 0.62 : 0.10;
    mat.envMapIntensity = nm === 'opus_vc_metal' ? 1.05 : 0.78;
    mat.needsUpdate = true;
    return;
  }

  if (mat.transmission > 0 || (mat.transparent && category !== 'foliage') || nm.includes('glazing') || nm.includes('glass') || nm.includes('window') || nm.includes('windscreen') || nm.includes('windshield')) {
    mat.transmission = 0;
    if (category === 'vehicle' || category === 'machinery') {
      mat.transparent = true;
      mat.opacity = 0.64;
      mat.roughness = 0.14;
      mat.metalness = 0.25;
      mat.color?.setHex(0x334659);
      mat.envMapIntensity = 1.2;
      mat.depthWrite = false;
    } else {
      mat.transparent = true;
      mat.opacity = 0.56;
      mat.roughness = 0.12;
      mat.metalness = 0.24;
      mat.envMapIntensity = 1.22;
      mat.depthWrite = false;
      if (mat.color) mat.color.lerp(new THREE.Color(0x47647f), 0.38);
    }
    mat.needsUpdate = true;
    return;
  }

  if (category === 'foliage') {
    const isLeaf = nm.includes('leaf') || nm.includes('leaves') || nm.includes('foliage') || nm.includes('frond') || nm.includes('palm') || !!mat.alphaMap || (mat.map && mat.transparent);
    if (isLeaf) {
      mat.transparent = false;
      mat.alphaTest = 0.38;
      mat.side = THREE.DoubleSide;
      mat.roughness = 0.85;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.48;
      if (mat.color) mat.color.lerp(new THREE.Color(0x5e7655), 0.24);
    } else {
      mat.roughness = 0.92;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.45;
    }
    mat.needsUpdate = true;
    return;
  }

  if (category === 'entourage') {
    mat.color?.setHex(0x526275);
    mat.roughness = 0.72;
    mat.metalness = 0.04;
    mat.envMapIntensity = 0.65;
    mat.needsUpdate = true;
    return;
  }

  if (category === 'machinery') {
    if (mat.color) {
      const hsl = {};
      mat.color.getHSL(hsl);
      if (hsl.s > 0.45) {
        mat.color.setHSL(hsl.h, Math.min(0.62, hsl.s * 0.80), Math.min(0.54, Math.max(0.26, hsl.l)));
      }
    }
    mat.roughness = Math.max(0.40, mat.roughness ?? 0.52);
    mat.metalness = Math.min(0.55, mat.metalness ?? 0.25);
    mat.envMapIntensity = 0.84;
    mat.needsUpdate = true;
    return;
  }

  if (category === 'facility') {
    if (mat.color) {
      const hsl = {};
      mat.color.getHSL(hsl);
      if (hsl.s > 0.32) {
        mat.color.setHSL(hsl.h, hsl.s * 0.48, Math.max(0.28, Math.min(0.74, hsl.l)));
      }
    }
    mat.roughness = Math.max(0.46, mat.roughness ?? 0.64);
    mat.envMapIntensity = 0.76;
    mat.needsUpdate = true;
    return;
  }

  if (category === 'building') {
    if (mat.color) {
      const hsl = {};
      mat.color.getHSL(hsl);
      if (hsl.s > 0.42 && (hsl.h < 0.08 || hsl.h > 0.92)) {
        mat.color.setHex(0x465363);
      }
    }
    mat.roughness = Math.max(0.38, mat.roughness ?? 0.74);
    mat.envMapIntensity = 0.78;
    mat.needsUpdate = true;
    return;
  }

  if (category === 'infra') {
    if (nm.includes('concrete') || nm.includes('barrier')) {
      mat.color?.lerp(new THREE.Color(0xcbd2db), 0.32);
    }
    mat.roughness = Math.max(0.38, mat.roughness ?? 0.70);
    mat.envMapIntensity = 0.80;
    mat.needsUpdate = true;
    return;
  }

  mat.roughness = Math.max(0.26, mat.roughness ?? 0.55);
  mat.envMapIntensity = category === 'vehicle' ? 1.02 : 0.78;
  mat.needsUpdate = true;
}

/**
 * Loads a pre-optimized CC0 external GLB asset (Meshopt + Pre-Baked Dihedral Edges -> 0 ms runtime EdgesGeometry!).
 */
export async function loadTandemGlbAsset(THREE, GLTFLoader, url, {
  name = 'M04_GLB',
  category = 'building',
  maxAniso = 8,
  anchor = 'center',
  scale = 1.0,
  addEdges = true,
  edgeThreshold = 28,
  edgeMaterial = null,
  maxEdgeTris = 26000,
  contactAo = false,
  contactAoOpacity = 0.30,
  castShadow = true
} = {}) {
  const loader = await getSharedGltfLoader(GLTFLoader);
  const gltf = await loader.loadAsync(url);
  const raw = gltf.scene;
  raw.updateMatrixWorld(true);

  if (scale !== 1.0) {
    raw.scale.setScalar(scale);
    raw.updateMatrixWorld(true);
  }

  const box = new THREE.Box3();
  raw.traverse((obj) => {
    if (obj.isMesh && !obj.userData?.isTandemEdge) box.expandByObject(obj);
  });
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  if (anchor === 'rawXZ') {
    raw.position.y -= box.min.y;
  } else {
    raw.position.set(-center.x, -box.min.y, -center.z);
  }

  const seenMats = new Set();
  let triCount = 0;
  let meshCount = 0;

  raw.traverse((obj) => {
    if (!obj.isMesh) return;
    meshCount++;
    const g = obj.geometry;
    triCount += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && !seenMats.has(m)) {
        seenMats.add(m);
        calibrateCategoryMaterial(THREE, m, category, maxAniso);
      }
    }

    const isGlass = !Array.isArray(obj.material) && obj.material?.transparent && obj.material?.opacity < 0.85;
    obj.castShadow = castShadow && !isGlass;
    obj.receiveShadow = true;
    if (category === 'foliage' || category === 'entourage') {
      obj.userData.noTandemEdges = true;
    }
  });

  const root = new THREE.Group();
  root.name = name;
  root.add(raw);

  if (contactAo) {
    root.add(createContactAoPlane(THREE, size.x + 2.2, size.z + 2.2, contactAoOpacity));
  }

  if (addEdges && category !== 'foliage' && category !== 'entourage') {
    const eMat = edgeMaterial || createTandemEdgeMaterial(THREE, { opacity: 0.38, nearFade: 62, farFade: 205, minOpacity: 0.12 });
    if (bindBakedTandemEdges(raw, eMat) === 0) {
      applyTandemEdges(THREE, raw, {
        thresholdAngle: edgeThreshold,
        edgeMaterial: eMat,
        maxTrisPerMesh: maxEdgeTris
      });
    }
  } else {
    // Strip any baked edge lines if caller explicitly disabled edges
    const rm = [];
    raw.traverse((obj) => { if (obj.isLineSegments || (obj.name || '').startsWith('OPUS_TANDEM_EDGES')) rm.push(obj); });
    rm.forEach((o) => o.parent?.remove(o));
  }

  return {
    group: root,
    meta: {
      name,
      category,
      size: [+size.x.toFixed(2), +size.y.toFixed(2), +size.z.toFixed(2)],
      meshes: meshCount,
      triangles: Math.round(triCount)
    }
  };
}

export function cloneTandemAsset(THREE, templateGroup, {
  name = null,
  bodyTintHex = null,
  castShadow = null
} = {}) {
  const clone = templateGroup.clone(true);
  if (name) clone.name = name;

  if (bodyTintHex != null || castShadow != null) {
    const tintColor = bodyTintHex != null ? new THREE.Color(bodyTintHex) : null;
    const matMap = new Map();
    clone.traverse((obj) => {
      if (!obj.isMesh) return;
      if (castShadow != null) {
        const isGlass = !Array.isArray(obj.material) && obj.material?.transparent && obj.material?.opacity < 0.85;
        obj.castShadow = castShadow && !isGlass;
      }
      if (tintColor && obj.material && !Array.isArray(obj.material)) {
        const m = obj.material;
        const nm = (m.name || '').toLowerCase();
        const isPaint = nm.includes('body') || nm.includes('paint') || nm.includes('coat') || nm.includes('car') || nm.includes('exterior') || nm.includes('metal_panel') || nm.includes('corrugated');
        if (isPaint && !m.transparent) {
          if (!matMap.has(m)) {
            const mc = m.clone();
            mc.color.copy(tintColor);
            matMap.set(m, mc);
          }
          obj.material = matMap.get(m);
        }
      }
    });
  }

  return clone;
}

/**
 * Marco 07 True GPU Instancing Builder:
 * Converts any loaded GLB template + N placements into:
 *   - M InstancedMeshes (1 per unique template primitive — slashes draw calls by 5x–12x!)
 *   - 1 single merged LineSegments draw call for all static baked edges
 *   - N lightweight Object3D auditProxies with exact instancedLocalBox for 15-axis SAT OBB spatial auditing
 *   - Zero-allocation dynamic `setInstanceTransform(idx, ...)` API for moving vehicles, swaying trees & phased props!
 */
export function createInstancedTandemGroup(THREE, templateGroup, placements, {
  name = 'InstancedGroup',
  castShadow = true,
  receiveShadow = true,
  allowBodyTint = false,
  dynamic = false
} = {}) {
  const count = placements.length;
  const group = new THREE.Group();
  group.name = name;

  templateGroup.updateWorldMatrix(true, true);
  const invRoot = new THREE.Matrix4().copy(templateGroup.matrixWorld).invert();
  const localBox = new THREE.Box3();
  const tmpBox = new THREE.Box3();

  // Collect template primitives (supporting regular Meshes + sub-InstancedMeshes inside GLBs)
  const meshParts = [];
  const edgeParts = [];
  const aoParts = [];

  templateGroup.traverse((child) => {
    if (child.userData?.isContactAo && child.isMesh) {
      const rel = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
      aoParts.push({ geometry: child.geometry, material: child.material, relMatrix: rel });
      return;
    }
    if ((child.isLineSegments || child.userData?.isTandemEdge) && child.geometry) {
      const rel = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
      edgeParts.push({ geometry: child.geometry, material: child.material, relMatrix: rel });
      return;
    }
    if (!child.isMesh || !child.geometry) return;
    const geo = child.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();

    if (child.isInstancedMesh) {
      const subM = new THREE.Matrix4();
      const childRel = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, subM);
        const combined = new THREE.Matrix4().multiplyMatrices(childRel, subM);
        tmpBox.copy(geo.boundingBox).applyMatrix4(combined);
        localBox.union(tmpBox);
        meshParts.push({ geometry: geo, material: child.material, relMatrix: combined });
      }
    } else {
      const rel = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
      tmpBox.copy(geo.boundingBox).applyMatrix4(rel);
      localBox.union(tmpBox);
      meshParts.push({ geometry: geo, material: child.material, relMatrix: rel });
    }
  });

  // Group sub-parts sharing identical (geometry, material) so GPU sub-instances collapse into 1 InstancedMesh!
  const partGroups = [];
  const keyMap = new Map();
  for (const part of meshParts) {
    const mat = Array.isArray(part.material) ? part.material[0] : part.material;
    const key = `${part.geometry.uuid}_${mat?.uuid || 'none'}`;
    if (!keyMap.has(key)) {
      const rec = { geometry: part.geometry, material: mat, relMatrices: [] };
      keyMap.set(key, rec);
      partGroups.push(rec);
    }
    keyMap.get(key).relMatrices.push(part.relMatrix);
  }

  const instMeshes = [];
  const whiteCol = new THREE.Color(0xffffff);

  for (const pg of partGroups) {
    const subCount = pg.relMatrices.length;
    const totalInstances = count * subCount;
    let mat = pg.material;
    const nm = (mat?.name || '').toLowerCase();
    const isPaint = allowBodyTint && mat && !mat.transparent && (
      nm.includes('body') || nm.includes('paint') || nm.includes('coat') ||
      nm.includes('car') || nm.includes('exterior') || nm.includes('metal_panel') || nm.includes('corrugated')
    );
    if (isPaint) {
      // Clone once with white base color so per-instance setColorAt produces exact fleet tint with 1 draw call!
      mat = mat.clone();
      mat.color.setHex(0xffffff);
    }

    const im = new THREE.InstancedMesh(pg.geometry, mat, totalInstances);
    const isGlass = mat?.transparent && mat.opacity < 0.85;
    im.castShadow = castShadow && !isGlass;
    im.receiveShadow = receiveShadow;
    im.frustumCulled = false; // Enabled below with exact world boundingSphere for static groups
    im.instanceMatrix.setUsage(dynamic ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
    group.add(im);
    instMeshes.push({ im, relMatrices: pg.relMatrices, subCount, isPaint });
  }

  // Optional Instanced Contact AO decals (1 draw call for all N instances!)
  const aoInstMeshes = [];
  for (const ap of aoParts) {
    const im = new THREE.InstancedMesh(ap.geometry, ap.material, count);
    im.frustumCulled = false;
    im.raycast = () => {};
    im.userData.isContactAo = true;
    group.add(im);
    aoInstMeshes.push({ im, relMatrix: ap.relMatrix });
  }

  // Reusable scratch objects (ZERO per-frame heap allocations!)
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _scl = new THREE.Vector3();
  const _instM = new THREE.Matrix4();
  const _finalM = new THREE.Matrix4();
  const _tintCol = new THREE.Color();
  const _cBox = new THREE.Box3();
  const _tmpWorldBox = new THREE.Box3();

  const auditProxies = [];
  const stateList = placements.map((p) => ({
    x: p.x ?? 0,
    y: p.y ?? 0,
    z: p.z ?? 0,
    rotY: p.rotY ?? 0,
    rotZ: p.rotZ ?? 0,
    scale: p.scale ?? 1,
    visible: p.visible !== false,
    tint: p.tint ?? null
  }));

  function syncProxy(idx) {
    const st = stateList[idx];
    const proxy = auditProxies[idx];
    if (!proxy) return;
    proxy.position.set(st.x, st.y, st.z);
    proxy.rotation.set(0, st.rotY, st.rotZ);
    proxy.scale.setScalar(st.scale);
    proxy.visible = st.visible;
  }

  // Compact ONLY visible instances into slots [0 .. activeCount - 1] so hidden-phase items
  // cost ZERO GPU vertex shading AND ZERO draw calls (im.visible = activeCount > 0)!
  function flushCompactedBuffers(updateStaticBounds = false) {
    let activeCount = 0;
    if (updateStaticBounds) _cBox.makeEmpty();

    for (let i = 0; i < count; i++) {
      const st = stateList[i];
      if (!st.visible) continue;

      _pos.set(st.x, st.y, st.z);
      _euler.set(0, st.rotY, st.rotZ);
      _quat.setFromEuler(_euler);
      _scl.setScalar(st.scale);
      _instM.compose(_pos, _quat, _scl);

      if (updateStaticBounds && !localBox.isEmpty()) {
        _tmpWorldBox.copy(localBox).applyMatrix4(_instM);
        _cBox.union(_tmpWorldBox);
      }

      for (let mIdx = 0; mIdx < instMeshes.length; mIdx++) {
        const m = instMeshes[mIdx];
        const base = activeCount * m.subCount;
        for (let s = 0; s < m.subCount; s++) {
          _finalM.multiplyMatrices(_instM, m.relMatrices[s]);
          m.im.setMatrixAt(base + s, _finalM);
          if (m.isPaint) {
            if (st.tint != null) _tintCol.setHex(st.tint);
            else _tintCol.copy(whiteCol);
            m.im.setColorAt(base + s, _tintCol);
          }
        }
      }
      for (let aIdx = 0; aIdx < aoInstMeshes.length; aIdx++) {
        const a = aoInstMeshes[aIdx];
        _finalM.multiplyMatrices(_instM, a.relMatrix);
        a.im.setMatrixAt(activeCount, _finalM);
      }
      activeCount++;
    }

    for (let mIdx = 0; mIdx < instMeshes.length; mIdx++) {
      const m = instMeshes[mIdx];
      m.im.count = activeCount * m.subCount;
      m.im.visible = activeCount > 0;
      if (activeCount > 0) {
        m.im.instanceMatrix.needsUpdate = true;
        if (m.im.instanceColor) m.im.instanceColor.needsUpdate = true;
        if (updateStaticBounds && !dynamic && !_cBox.isEmpty()) {
          m.im.boundingBox = _cBox.clone();
          m.im.boundingSphere = _cBox.getBoundingSphere(new THREE.Sphere());
          m.im.frustumCulled = true;
        }
      }
    }
    for (let aIdx = 0; aIdx < aoInstMeshes.length; aIdx++) {
      const a = aoInstMeshes[aIdx];
      a.im.count = activeCount;
      a.im.visible = activeCount > 0;
      if (activeCount > 0) {
        a.im.instanceMatrix.needsUpdate = true;
        if (updateStaticBounds && !dynamic && !_cBox.isEmpty()) {
          a.im.boundingBox = _cBox.clone();
          a.im.boundingSphere = _cBox.getBoundingSphere(new THREE.Sphere());
          a.im.frustumCulled = true;
        }
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const p = placements[i];
    const proxy = new THREE.Object3D();
    proxy.name = p.id || `${name}_${i}`;
    proxy.userData.instancedLocalBox = localBox.clone();
    group.add(proxy);
    auditProxies.push(proxy);
    syncProxy(i);
  }
  flushCompactedBuffers(true);

  // For static instanced groups with baked edges, merge ALL N instances' edges into ONE single LineSegments draw call!
  if (!dynamic && edgeParts.length > 0) {
    const mergedEdgeVerts = [];
    const _v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const st = stateList[i];
      if (!st.visible) continue;
      _pos.set(st.x, st.y, st.z);
      _euler.set(0, st.rotY, st.rotZ);
      _quat.setFromEuler(_euler);
      _scl.setScalar(st.scale);
      _instM.compose(_pos, _quat, _scl);
      for (const ep of edgeParts) {
        _finalM.multiplyMatrices(_instM, ep.relMatrix);
        const posAttr = ep.geometry.attributes.position;
        if (!posAttr) continue;
        for (let k = 0; k < posAttr.count; k++) {
          _v.fromBufferAttribute(posAttr, k).applyMatrix4(_finalM);
          mergedEdgeVerts.push(_v.x, _v.y, _v.z);
        }
      }
    }
    if (mergedEdgeVerts.length >= 6) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(mergedEdgeVerts, 3));
      const ls = new THREE.LineSegments(eg, edgeParts[0].material);
      ls.name = `${name}_MergedEdges`;
      ls.renderOrder = 2;
      ls.raycast = () => {};
      ls.userData.isTandemEdge = true;
      group.add(ls);
    }
  }

  let dirty = false;
  return {
    group,
    auditProxies,
    setInstance(idx, patch) {
      const st = stateList[idx];
      if (!st) return;
      let changed = false;
      if (patch.x !== undefined && patch.x !== st.x) { st.x = patch.x; changed = true; }
      if (patch.y !== undefined && patch.y !== st.y) { st.y = patch.y; changed = true; }
      if (patch.z !== undefined && patch.z !== st.z) { st.z = patch.z; changed = true; }
      if (patch.rotY !== undefined && patch.rotY !== st.rotY) { st.rotY = patch.rotY; changed = true; }
      if (patch.rotZ !== undefined && patch.rotZ !== st.rotZ) { st.rotZ = patch.rotZ; changed = true; }
      if (patch.scale !== undefined && patch.scale !== st.scale) { st.scale = patch.scale; changed = true; }
      if (patch.visible !== undefined && patch.visible !== st.visible) { st.visible = patch.visible; changed = true; }
      if (changed) {
        syncProxy(idx);
        dirty = true;
      }
    },
    commit() {
      if (!dirty) return;
      flushCompactedBuffers(false);
      dirty = false;
    }
  };
}

/**
 * Cleanly disposes all geometries, materials, and textures in a Three.js scene on teardown.
 */
export function disposeSceneResources(scene) {
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  scene.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!m) continue;
        mats.add(m);
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
          if (m[k] && m[k].isTexture) texs.add(m[k]);
        }
      }
    }
  });
  for (const t of texs) t.dispose?.();
  for (const m of mats) m.dispose?.();
  for (const g of geos) g.dispose?.();
}

export function estimateSceneGpuMemory(scene, renderer, shadowMapSize = 2048) {
  const geos = new Set();
  const texs = new Set();

  scene.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
          if (m[k] && m[k].isTexture) texs.add(m[k]);
        }
      }
    }
  });

  let geoBytes = 0;
  for (const g of geos) {
    for (const attr of Object.values(g.attributes || {})) {
      if (attr?.array?.byteLength) geoBytes += attr.array.byteLength;
    }
    if (g.index?.array?.byteLength) geoBytes += g.index.array.byteLength;
  }

  let texBytes = 0;
  for (const t of texs) {
    const img = t.image;
    const w = img?.width || img?.naturalWidth || 256;
    const h = img?.height || img?.naturalHeight || 256;
    const mipFactor = t.generateMipmaps === false ? 1.0 : 1.333;
    texBytes += w * h * 4 * mipFactor;
  }

  const shadowBytes = shadowMapSize * shadowMapSize * 4;
  const fbW = renderer?.domElement?.width || 1280;
  const fbH = renderer?.domElement?.height || 720;
  const fbBytes = fbW * fbH * 4 * 4;
  const totalBytes = geoBytes + texBytes + shadowBytes + fbBytes + 2 * 1024 * 1024;

  return {
    uniqueGeometries: geos.size,
    uniqueTextures: texs.size,
    geometryMB: +(geoBytes / (1024 * 1024)).toFixed(2),
    texturesMB: +(texBytes / (1024 * 1024)).toFixed(2),
    shadowAndFbMB: +((shadowBytes + fbBytes + 2 * 1024 * 1024) / (1024 * 1024)).toFixed(2),
    estimatedTotalVramMB: +(totalBytes / (1024 * 1024)).toFixed(2)
  };
}
