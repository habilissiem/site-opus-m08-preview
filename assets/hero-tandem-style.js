/**
 * OPUS Ecosystem — Autodesk Tandem Technical Rendering Engine & Real GLB Asset Loader
 *
 * Visual Reference: Autodesk Tandem, complemented by Navisworks, Revit, ACC & Bentley SYNCHRO.
 * Features:
 *   - Selective Dihedral Edge Extraction ("Shaded with Edges" via THREE.EdgesGeometry)
 *   - Distance-attenuated depth-tested technical edge shader (zero Z-fighting, never full wireframe)
 *   - Neutral BIM/engineering PBR calibration (strips heavy multi-pass transmission for fast web/mobile)
 *   - Exact metric normalization (1 unit = 1.0 m, origin at Y = 0.00) & per-material draw-call batching
 *   - Translucent/clay-neutral architectural context massing for surrounding lots
 *
 * STRICT INVARIANT: Never touches or modifies CLINIC_PROTECTED!
 */

const TANDEM_EDGE_VERT = `
  varying float vViewDist;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDist = -mvPos.z;
    vec4 clipPos = projectionMatrix * mvPos;
    // Slight depth bias toward camera prevents edge-on-face Z-fighting while keeping full occlusion
    clipPos.z -= 0.00038 * clipPos.w;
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
 * Creates a clean Autodesk Tandem distance-attenuated technical edge material.
 */
export function createTandemEdgeMaterial(THREE, {
  color = 0x243040,
  opacity = 0.34,
  nearFade = 70.0,
  farFade = 230.0,
  minOpacity = 0.11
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
 * Applies selective Autodesk Tandem "Shaded with Edges" dihedral creases to an Object3D subtree.
 * Never produces full triangle wireframe; extracts only structural/architectural angle breaks.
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

  for (const mesh of targets) {
    const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
    if (!edgesGeo.attributes.position || edgesGeo.attributes.position.count === 0) {
      edgesGeo.dispose();
      continue;
    }
    const lineSegs = new THREE.LineSegments(edgesGeo, mat);
    lineSegs.name = `${mesh.name || 'Mesh'}_TandemEdges`;
    lineSegs.renderOrder = 2;
    lineSegs.raycast = () => {};
    lineSegs.userData.isTandemEdge = true;
    mesh.add(lineSegs);
  }
}

/**
 * Calibrates imported GLB PBR materials for clean Autodesk Tandem technical rendering:
 * - Converts heavy KHR_materials_transmission into crisp lightweight architectural glazing
 * - Applies anisotropic mipmap filtering to all textures
 * - Tunes metalness/roughness for understated technical realism (no cartoon plastic sheen)
 */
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
  if (mat.transmission > 0 || nm.includes('glazing') || nm.includes('glass')) {
    mat.transmission = 0;
    mat.transparent = true;
    mat.opacity = nm.includes('glazing') ? 0.56 : 0.48;
    mat.roughness = 0.12;
    mat.metalness = 0.24;
    mat.envMapIntensity = 1.28;
    mat.depthWrite = false;
    if (mat.color) mat.color.lerp(new THREE.Color(0x506a82), 0.35);
    mat.needsUpdate = true;
    return;
  }

  if (isCrane && nm.includes('yellow')) {
    // Subdued industrial Liebherr/Potain technical ochre (refined, non-cartoon)
    mat.color.setHex(0xd49b24);
    mat.roughness = 0.44;
    mat.metalness = 0.28;
    mat.envMapIntensity = 0.95;
  } else {
    mat.roughness = Math.max(0.32, mat.roughness ?? 0.65);
    mat.envMapIntensity = 0.85;
  }
  mat.needsUpdate = true;
}

/**
 * Creates a soft contact-AO shadow decal beneath real GLB structures for grounded Tandem anchoring.
 */
export function createContactAoPlane(THREE, width, depth, opacity = 0.24) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(15, 23, 38, 0.85)');
  grad.addColorStop(0.68, 'rgba(15, 23, 38, 0.38)');
  grad.addColorStop(1.0, 'rgba(15, 23, 38, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  mesh.userData.noTandemEdges = true;
  mesh.raycast = () => {};
  return mesh;
}

/**
 * Merges static meshes sharing the exact same material inside a subtree to drastically cut draw calls
 * while preserving geometry normals, UVs, and transforms.
 */
function batchMeshesByMaterial(THREE, group, mergeGeometriesFn) {
  group.updateWorldMatrix(true, true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const toRemove = [];

  group.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    if (Array.isArray(child.material)) return;
    toRemove.push(child);
    const mat = child.material;
    if (!buckets.has(mat)) buckets.set(mat, []);

    let g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
    g.applyMatrix4(relMat);
    if (!g.attributes.normal) g.computeVertexNormals();
    // Normalize attribute set for clean merging (keep position, normal, uv)
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
        g.deleteAttribute(attr);
      }
    }
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    buckets.get(mat).push(g);
  });

  if (toRemove.length <= buckets.size + 2) return; // Already batched

  for (const m of toRemove) m.parent?.remove(m);

  let idx = 0;
  for (const [mat, geoList] of buckets.entries()) {
    const merged = mergeGeometriesFn(geoList, false);
    for (const g of geoList) g.dispose();
    if (!merged) continue;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = `${group.name || 'Batched'}_Mat${idx++}`;
    const isGlass = mat.transparent && mat.opacity < 0.85;
    mesh.castShadow = !isGlass;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/**
 * Loads PoC Asset #1: Real CAD/BIM 3-Storey Neighboring Office Building (CC0 Innerscene).
 * Normalized in meters, origin centered on footprint at Y = 0.00, with Autodesk Tandem Shaded-with-Edges.
 */
export async function loadPocOfficeBuilding(THREE, GLTFLoader, url, { maxAniso = 8, edgeMaterial } = {}) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const raw = gltf.scene;

  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  // Shift so origin sits cleanly at bottom-center (Y = 0.00)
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
  root.add(createContactAoPlane(THREE, size.x + 3.6, size.z + 3.6, 0.22));

  applyTandemEdges(THREE, raw, {
    thresholdAngle: 28,
    edgeMaterial: createTandemEdgeMaterial(THREE, { color: 0x243040, opacity: 0.25, nearFade: 62, farFade: 200, minOpacity: 0.08 })
  });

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
 * Loads PoC Asset #2: Real CAD/BIM Flat-Top Tower Crane (CC0 Innerscene).
 * Separates static mast/base from slewing upper assembly around the exact CAD mast axis (-11.00, 0.00),
 * batches meshes per material (~14 draw calls), seats onto a reinforced-concrete pad (0.55 m) so hook
 * clearance strictly exceeds Clinic max roof height (15.80 m > 13.80 m), and applies Tandem Shaded-with-Edges.
 */
export async function loadPocTowerCrane(THREE, GLTFLoader, mergeGeometriesFn, url, {
  maxAniso = 8,
  edgeMaterial,
  concreteMat
} = {}) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const raw = gltf.scene;
  raw.updateMatrixWorld(true);

  // Measure exact mast axis from continuous mast corners / slew bearing
  const mastBox = new THREE.Box3();
  const staticMeshes = [];
  const slewMeshes = [];
  const seenMats = new Set();
  const tmpBox = new THREE.Box3();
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

    const nm = (obj.name || '').toLowerCase();
    tmpBox.setFromObject(obj);
    const isHoistOrHook = nm.includes('hook') || nm.includes('hanging');
    const isStatic = !isHoistOrHook && tmpBox.min.y < 23.95 && tmpBox.max.y < 24.65;

    if (nm.includes('slew_bearing') || nm.includes('slew bearing') || nm.includes('continuous_mast') || nm.includes('continuous mast')) {
      mastBox.expandByObject(obj);
    }

    if (isStatic) staticMeshes.push(obj);
    else slewMeshes.push(obj);
  });

  const mastCenter = mastBox.isEmpty()
    ? new THREE.Vector3(-11.0, 0, 0)
    : mastBox.getCenter(new THREE.Vector3());

  const fullBox = new THREE.Box3().setFromObject(raw);
  const fullSize = fullBox.getSize(new THREE.Vector3());
  const padHeight = 0.55; // Elevates hook minY from 15.25 m to 15.80 m (+2.00 m clear of Clinic roof!)

  const root = new THREE.Group();
  root.name = 'POC_TOWER_CRANE_GLB';

  // Reinforced concrete foundation plinth under the 4 steel/concrete crane base shoes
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
    concreteMat || new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.86, metalness: 0.04 })
  );
  plinthMesh.name = 'CraneFoundationPlinth';
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  // Static Base & Mast Group centered on mast axis (0, padHeight, 0)
  const mastGroup = new THREE.Group();
  mastGroup.name = 'CraneMastStatic';
  mastGroup.position.set(0, padHeight, 0);
  root.add(mastGroup);

  // Slewing Upper Assembly centered on exact vertical mast axis (0, padHeight, 0)
  const slewGroup = new THREE.Group();
  slewGroup.name = 'CraneSlewAssembly';
  slewGroup.position.set(0, padHeight, 0);
  root.add(slewGroup);

  const offset = new THREE.Vector3(-mastCenter.x, -fullBox.min.y, -mastCenter.z);

  function reparentWithOffset(list, target) {
    for (const m of list) {
      m.updateWorldMatrix(true, false);
      const clone = new THREE.Mesh(m.geometry, m.material);
      clone.name = m.name;
      clone.applyMatrix4(m.matrixWorld);
      clone.position.add(offset);
      const isGlass = !Array.isArray(m.material) && m.material?.transparent;
      clone.castShadow = !isGlass;
      clone.receiveShadow = true;
      target.add(clone);
    }
  }

  reparentWithOffset(staticMeshes, mastGroup);
  reparentWithOffset(slewMeshes, slewGroup);

  if (mergeGeometriesFn) {
    batchMeshesByMaterial(THREE, mastGroup, mergeGeometriesFn);
    batchMeshesByMaterial(THREE, slewGroup, mergeGeometriesFn);
  }

  root.add(createContactAoPlane(THREE, 6.8, 6.8, 0.24));

  const craneEdgeMat = edgeMaterial || createTandemEdgeMaterial(THREE, { opacity: 0.30, nearFade: 60, farFade: 210 });
  applyTandemEdges(THREE, plinthMesh, { thresholdAngle: 28, edgeMaterial: craneEdgeMat });
  applyTandemEdges(THREE, mastGroup, { thresholdAngle: 30, edgeMaterial: craneEdgeMat });
  applyTandemEdges(THREE, slewGroup, { thresholdAngle: 30, edgeMaterial: craneEdgeMat });

  // Measure separated bounds for collision validation
  root.updateWorldMatrix(true, true);
  const mastBounds = new THREE.Box3().setFromObject(mastGroup);
  const slewBounds = new THREE.Box3().setFromObject(slewGroup);

  return {
    group: root,
    plinthMesh,
    mastGroup,
    slewGroup,
    meta: {
      asset: 'poc-tower-crane.glb',
      license: 'CC0 1.0 Public Domain (Innerscene)',
      size: [+fullSize.x.toFixed(2), +(fullSize.y + padHeight).toFixed(2), +fullSize.z.toFixed(2)],
      triangles: Math.round(triCount),
      slewMinY: +slewBounds.min.y.toFixed(2),
      mastFootprint: [+mastBounds.getSize(new THREE.Vector3()).x.toFixed(2), +mastBounds.getSize(new THREE.Vector3()).z.toFixed(2)]
    }
  };
}

/**
 * Builds subtle Autodesk Tandem / Forma-style pale architectural context massing blocks
 * for surrounding city blocks (strictly inside Z11_NEIGHBOR_PARCELS, never competing visually
 * with CLINIC_PROTECTED or the detailed PoC GLB Neighboring Building).
 */
export function buildTandemContextMassing(THREE, specs, edgeMaterial) {
  const group = new THREE.Group();
  group.name = 'TandemArchitecturalContextMassing';

  const contextMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf1,
    roughness: 0.90,
    metalness: 0.02,
    transparent: true,
    opacity: 0.84
  });
  const roofCapMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2eb,
    roughness: 0.92,
    metalness: 0.02
  });
  const ctxEdgeMat = edgeMaterial || createTandemEdgeMaterial(THREE, {
    color: 0x64748b,
    opacity: 0.24,
    nearFade: 85,
    farFade: 240,
    minOpacity: 0.07
  });

  for (const s of specs) {
    const g = new THREE.Group();
    g.name = s.name || 'ContextBlock';
    g.position.set(s.x, 0.04, s.z);

    // Subtle stepped architectural mass (base + parapet lip, zero game-like textures)
    const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), contextMat);
    body.position.y = s.h * 0.5;
    body.castShadow = false;
    body.receiveShadow = true;
    g.add(body);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.3, 0.45, s.d + 0.3), roofCapMat);
    parapet.position.y = s.h + 0.225;
    parapet.receiveShadow = true;
    g.add(parapet);

    // Subtle floor datum hairline bands (Revit/Tandem level planes)
    const floorH = 3.6;
    const floors = Math.floor(s.h / floorH);
    const bandPts = [];
    const hw = s.w * 0.5 + 0.03, hd = s.d * 0.5 + 0.03;
    for (let f = 1; f < floors; f++) {
      const y = f * floorH;
      bandPts.push(
        -hw, y, -hd,  hw, y, -hd,
         hw, y, -hd,  hw, y,  hd,
         hw, y,  hd, -hw, y,  hd,
        -hw, y,  hd, -hw, y, -hd
      );
    }
    if (bandPts.length > 0) {
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(bandPts, 3));
      const lines = new THREE.LineSegments(bg, ctxEdgeMat);
      lines.userData.isTandemEdge = true;
      lines.raycast = () => {};
      g.add(lines);
    }

    applyTandemEdges(THREE, body, { thresholdAngle: 35, edgeMaterial: ctxEdgeMat });
    applyTandemEdges(THREE, parapet, { thresholdAngle: 35, edgeMaterial: ctxEdgeMat });
    group.add(g);
  }

  return group;
}
