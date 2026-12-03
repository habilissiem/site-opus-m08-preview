/**
 * OPUS Ecosystem — Computational Geometry & PBR Procedural Asset Library
 * Senior CG / Parametric Modeling module for the SyncBuild 4D Digital Twin.
 *
 * Techniques used:
 * - Custom BufferGeometry (displaced excavation terrain, Warren-truss lattice, tapered branches, triplanar UVs)
 * - ExtrudeGeometry with Shape holes, Bézier silhouettes & chamfers (real recessed building openings,
 *   sculpted aerodynamic vehicles, curved-corner beveled curbs, articulated excavator & crane cabin)
 * - CatmullRomCurve3 + TubeGeometry (curved underground MEP pipes, gooseneck streetlamps, tapered tree trunks/limbs, crane hook)
 * - LatheGeometry (drilled piles, inspection manholes, slewing rings, tires/rims, bollards, lamp bases)
 * - Procedural tangent-space Normal Maps, Roughness Maps, and Ambient Occlusion Maps
 * - InstancedMesh & THREE.LOD for optimal frame rate across desktop, tablet, and mobile
 */

/* ============================================================================
   1. PROCEDURAL PBR MAP GENERATOR (Albedo + Normal + Roughness + AO)
   ============================================================================ */

function buildHeightNoise(size, seedStart = 1337, scale = 1.0) {
  let seed = seedStart;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = rnd() * scale;
  // Smooth 1-pass box blur for organic micro-surface continuity
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let acc = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (x + dx + size) % size;
          const ny = (y + dy + size) % size;
          acc += h[ny * size + nx];
        }
      }
      out[y * size + x] = acc / 9;
    }
  }
  return out;
}

function heightToNormalCanvas(heights, size, strength = 2.4) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const im = g.createImageData(size, size);
  const at = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const k = (y * size + x) * 4;
      im.data[k] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      im.data[k + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      im.data[k + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      im.data[k + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return c;
}

export function createPbrSurfaceSet(THREE, {
  baseHex,
  variance = 12,
  roughBase = 0.84,
  roughVar = 0.08,
  normalStrength = 2.0,
  size = 128,
  repeat = 16,
  gridCells = 0,
  seed = 101
}) {
  const heights = buildHeightNoise(size, seed, 1.0);
  // Optional architectural stone/paver expansion joints carved directly into heightfield
  if (gridCells > 0) {
    const step = size / gridCells;
    for (let y = 0; y < size; y++) {
      const gy = Math.min(y % step, step - (y % step));
      for (let x = 0; x < size; x++) {
        const gx = Math.min(x % step, step - (x % step));
        const edgeDist = Math.min(gx, gy);
        if (edgeDist < 2.2) {
          heights[y * size + x] *= 0.25 + (edgeDist / 2.2) * 0.65;
        }
      }
    }
  }

  const col = new THREE.Color(baseHex);
  const r0 = Math.round(col.r * 255);
  const g0 = Math.round(col.g * 255);
  const b0 = Math.round(col.b * 255);

  const albC = document.createElement('canvas');
  albC.width = size;
  albC.height = size;
  const albG = albC.getContext('2d');
  const albIm = albG.createImageData(size, size);

  const roughC = document.createElement('canvas');
  roughC.width = size;
  roughC.height = size;
  const roughG = roughC.getContext('2d');
  const roughIm = roughG.createImageData(size, size);

  for (let i = 0; i < heights.length; i++) {
    const hv = heights[i];
    const delta = Math.round((hv - 0.5) * variance * 2);
    const k = i * 4;
    albIm.data[k] = Math.max(0, Math.min(255, r0 + delta));
    albIm.data[k + 1] = Math.max(0, Math.min(255, g0 + delta));
    albIm.data[k + 2] = Math.max(0, Math.min(255, b0 + delta));
    albIm.data[k + 3] = 255;

    const rv = Math.max(0, Math.min(255, Math.round((roughBase + (0.5 - hv) * roughVar * 2) * 255)));
    roughIm.data[k] = rv;
    roughIm.data[k + 1] = rv;
    roughIm.data[k + 2] = rv;
    roughIm.data[k + 3] = 255;
  }
  albG.putImageData(albIm, 0, 0);
  roughG.putImageData(roughIm, 0, 0);
  const normC = heightToNormalCanvas(heights, size, normalStrength);

  const makeTex = (canvas, isColor) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: makeTex(albC, true),
    normalMap: makeTex(normC, false),
    roughnessMap: makeTex(roughC, false)
  };
}

/**
 * Generates planar/box-projected UV coordinates for raw IFC BufferGeometries so
 * subtle PBR normal & roughness detail enhances real BIM surfaces without stretching.
 */
export function assignBoxProjectedUVs(THREE, geometry, scale = 0.28) {
  const pos = geometry.getAttribute('position');
  const norm = geometry.getAttribute('normal');
  if (!pos || !norm) return;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i)), ay = Math.abs(norm.getY(i)), az = Math.abs(norm.getZ(i));
    if (ay >= ax && ay >= az) {
      uvs[i * 2] = x * scale;
      uvs[i * 2 + 1] = z * scale;
    } else if (ax >= az) {
      uvs[i * 2] = z * scale;
      uvs[i * 2 + 1] = y * scale;
    } else {
      uvs[i * 2] = x * scale;
      uvs[i * 2 + 1] = y * scale;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Merges an array of positioned BufferGeometries (position + normal) into one indexed BufferGeometry
 * to eliminate draw-call bloat on intricate lattice trusses and composite structures.
 */
export function mergeBasicGeometries(THREE, geoList) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geoList) {
    totalVerts += g.getAttribute('position').count;
    totalIdx += g.index ? g.index.count : g.getAttribute('position').count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const indices = totalVerts <= 65535 ? new Uint16Array(totalIdx) : new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geoList) {
    const p = g.getAttribute('position');
    let n = g.getAttribute('normal');
    if (!n) {
      g.computeVertexNormals();
      n = g.getAttribute('normal');
    }
    positions.set(p.array, vOff * 3);
    normals.set(n.array, vOff * 3);
    if (g.index) {
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) indices[iOff + i] = src[i] + vOff;
      iOff += src.length;
    } else {
      for (let i = 0; i < p.count; i++) indices[iOff + i] = i + vOff;
      iOff += p.count;
    }
    vOff += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeBoundingSphere();
  return out;
}

/* ============================================================================
   2. PHASE 2 & 3: GRADED EXCAVATION TERRAIN, PILE CAPS, PILES & GRADE BEAMS
   ============================================================================ */

/**
 * Custom displaced BufferGeometry heightfield representing sloped cut/fill earthworks,
 * graded soil terraces, and real recessed foundation excavation trenches.
 */
export function buildExcavationTerrain(THREE, earthMat, trenchMat) {
  const group = new THREE.Group();
  const w = 74, d = 94, segX = 48, segZ = 60;
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const cFlat   = new THREE.Color(0xc5a684); // Sun-dried compacted sandy cerrado earth
  const cSlope  = new THREE.Color(0x9a7859); // Deeper cut-slope soil
  const cGravel = new THREE.Color(0xb2afa8); // Crushed-stone sub-base blinding (brita graduada)
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const inPitX = Math.max(0, 1 - Math.abs(x) / 28.5);
    const inPitZ = Math.max(0, 1 - Math.abs(z + 6) / 30.5);
    const pitFactor = Math.min(1, inPitX * 4.2) * Math.min(1, inPitZ * 4.2);
    const pitDepth = pitFactor * -0.48;
    const rimDist = Math.hypot(x / 33.5, (z + 6) / 36.5);
    const berm = Math.exp(-Math.pow((rimDist - 1.04) * 5.0, 2)) * 0.28;
    const micro = Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.05 + Math.sin(x * 0.8 + z * 0.6) * 0.02;
    const y = -0.02 + pitDepth + berm + micro;
    pos.setY(i, y);

    if (pitFactor > 0.72) {
      tmp.copy(cGravel).lerp(cSlope, Math.max(0, (1 - pitFactor) * 3.0));
    } else if (pitFactor > 0.08 || berm > 0.08) {
      tmp.copy(cFlat).lerp(cSlope, Math.min(1, pitFactor * 1.4 + berm * 2.1));
    } else {
      tmp.copy(cFlat).offsetHSL(0, 0, micro * 0.25);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const tintedEarthMat = earthMat.clone();
  tintedEarthMat.vertexColors = true;
  tintedEarthMat.color = new THREE.Color(0xffffff);
  const terrainMesh = new THREE.Mesh(geo, tintedEarthMat);
  terrainMesh.position.set(0.5, 0, 1);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Sloped gravel construction access ramp (ExtrudeGeometry trapezoidal cross-section)
  const rampShape = new THREE.Shape();
  rampShape.moveTo(-4.4, 0);
  rampShape.lineTo(4.4, 0);
  rampShape.lineTo(3.8, 0.16);
  rampShape.lineTo(-3.8, 0.16);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: 24, bevelEnabled: false });
  rampGeo.rotateY(Math.PI / 2);
  const rampMesh = new THREE.Mesh(rampGeo, trenchMat);
  rampMesh.position.set(16, -0.08, -3);
  rampMesh.receiveShadow = true;
  group.add(rampMesh);

  return group;
}

/**
 * Parametric Foundations System (Phase 3):
 * Real concrete stepped pile caps (sapatas escalonadas via custom frustum BufferGeometry),
 * drilled reinforced piles (estacas via LatheGeometry + InstancedMesh), and chamfered grade tie-beams.
 */
export function buildFoundationsSystem(THREE, concreteMat, rebarMat) {
  const group = new THREE.Group();

  // Stepped pile cap (sapata) — tapered pyramid frustum on top of rectangular plinth
  const plinth = new THREE.BoxGeometry(2.3, 0.42, 2.3);
  plinth.translate(0, 0.21, 0);
  const frustum = new THREE.CylinderGeometry(0.68, 1.48, 0.52, 4);
  frustum.rotateY(Math.PI / 4);
  frustum.translate(0, 0.68, 0);
  const capGeo = mergeBasicGeometries(THREE, [plinth, frustum]);

  // Drilled concrete pile (estaca) via LatheGeometry with belled base
  const pilePts = [
    new THREE.Vector2(0.0, -2.4),
    new THREE.Vector2(0.46, -2.4),
    new THREE.Vector2(0.32, -1.9),
    new THREE.Vector2(0.32, 0.05),
    new THREE.Vector2(0.0, 0.05)
  ];
  const pileGeo = new THREE.LatheGeometry(pilePts, 10);

  // Starter rebar dowels protruding from each pile cap
  const dowelGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.25, 6);
  dowelGeo.translate(0, 1.25, 0);

  // Structural column grid beneath Clinic footprint
  const xs = [-22, -11, 0, 11, 22];
  const zs = [-31, -21, -11, -1, 9, 19];
  const count = xs.length * zs.length;

  const capsInst = new THREE.InstancedMesh(capGeo, concreteMat, count);
  const pilesInst = new THREE.InstancedMesh(pileGeo, concreteMat, count * 2);
  const dowelsInst = new THREE.InstancedMesh(dowelGeo, rebarMat, count * 4);
  capsInst.castShadow = capsInst.receiveShadow = true;
  pilesInst.castShadow = true;

  const dummy = new THREE.Object3D();
  let cIdx = 0, pIdx = 0, dIdx = 0;
  for (const z of zs) {
    for (const x of xs) {
      dummy.position.set(x, -0.46, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      capsInst.setMatrixAt(cIdx++, dummy.matrix);

      for (const ox of [-0.55, 0.55]) {
        dummy.position.set(x + ox, -0.44, z);
        dummy.updateMatrix();
        pilesInst.setMatrixAt(pIdx++, dummy.matrix);
      }
      for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
        dummy.position.set(x + dx, -0.46, z + dz);
        dummy.updateMatrix();
        dowelsInst.setMatrixAt(dIdx++, dummy.matrix);
      }
    }
  }
  group.add(capsInst, pilesInst, dowelsInst);

  // Chamfered grade tie-beams (vigas baldrame via ExtrudeGeometry) connecting pile caps
  const beamProf = new THREE.Shape();
  beamProf.moveTo(-0.22, 0);
  beamProf.lineTo(0.22, 0);
  beamProf.lineTo(0.22, 0.54);
  beamProf.lineTo(0.15, 0.60);
  beamProf.lineTo(-0.15, 0.60);
  beamProf.lineTo(-0.22, 0.54);
  beamProf.closePath();

  const beamXGeo = new THREE.ExtrudeGeometry(beamProf, { depth: 44, bevelEnabled: false });
  beamXGeo.rotateY(Math.PI / 2);
  const beamsX = new THREE.InstancedMesh(beamXGeo, concreteMat, zs.length);
  beamsX.castShadow = beamsX.receiveShadow = true;
  zs.forEach((z, i) => {
    dummy.position.set(-22, -0.28, z);
    dummy.updateMatrix();
    beamsX.setMatrixAt(i, dummy.matrix);
  });
  group.add(beamsX);

  const beamZGeo = new THREE.ExtrudeGeometry(beamProf, { depth: 50, bevelEnabled: false });
  const beamsZ = new THREE.InstancedMesh(beamZGeo, concreteMat, xs.length);
  beamsZ.castShadow = beamsZ.receiveShadow = true;
  xs.forEach((x, i) => {
    dummy.position.set(x, -0.28, -31);
    dummy.updateMatrix();
    beamsZ.setMatrixAt(i, dummy.matrix);
  });
  group.add(beamsZ);

  return { group, capsInst, pilesInst, dowelsInst, beamsX, beamsZ, totalCaps: count, totalBeamsX: zs.length, totalBeamsZ: xs.length };
}

/**
 * Underground MEP Infrastructure (Phase 4):
 * Curved stormwater/drainage conduits, potable water mains, electrical duct banks
 * (CatmullRomCurve3 + TubeGeometry) and precast conical inspection manholes (LatheGeometry).
 */
export function buildUndergroundInfrastructure(THREE, pipeMat, conduitMat, concreteMat, ironMat) {
  const group = new THREE.Group();
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.18 });

  // Main curved stormwater drainage trunk + lateral branches (TubeGeometry along CatmullRomCurve3)
  const mainRun = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-25.5, -0.10, -34),
    new THREE.Vector3(-25.5, -0.10, 22),
    new THREE.Vector3(-18, -0.10, 28),
    new THREE.Vector3(24, -0.10, 28),
    new THREE.Vector3(38, -0.12, 12)
  ]);
  const mainPipe = new THREE.Mesh(new THREE.TubeGeometry(mainRun, 52, 0.36, 10, false), pipeMat);
  mainPipe.castShadow = mainPipe.receiveShadow = true;
  group.add(mainPipe);

  // Branch lateral pipes feeding into the trunk with curved sweep elbows
  for (const bz of [-24, -10, 6, 18]) {
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(18, -0.12, bz),
      new THREE.Vector3(-12, -0.12, bz),
      new THREE.Vector3(-22, -0.12, bz + 2.5),
      new THREE.Vector3(-25.5, -0.10, bz + 5.0)
    ]);
    const bp = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 24, 0.22, 8, false), pipeMat);
    bp.castShadow = bp.receiveShadow = true;
    group.add(bp);
  }

  // Pressurized potable water feeder loop (curved blue HDPE pipe)
  const waterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(38.5, -0.06, 20),
    new THREE.Vector3(28, -0.06, 20),
    new THREE.Vector3(24, -0.06, 12),
    new THREE.Vector3(24, -0.06, -18),
    new THREE.Vector3(10, -0.06, -24)
  ]);
  const waterPipe = new THREE.Mesh(new THREE.TubeGeometry(waterCurve, 34, 0.16, 8, false), waterMat);
  waterPipe.castShadow = true;
  group.add(waterPipe);

  // Secondary electrical/telecom conduit duct bank (twin amber conduits) along East entrance
  for (const offset of [-0.22, 0.22]) {
    const elecCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(39, -0.04, -14 + offset),
      new THREE.Vector3(30, -0.04, -14 + offset),
      new THREE.Vector3(24, -0.04, -8 + offset),
      new THREE.Vector3(10, -0.04, -8 + offset)
    ]);
    const elecPipe = new THREE.Mesh(new THREE.TubeGeometry(elecCurve, 26, 0.13, 8, false), conduitMat);
    elecPipe.castShadow = true;
    group.add(elecPipe);
  }

  // Precast conical inspection manholes (poços de visita via LatheGeometry)
  const mhPts = [
    new THREE.Vector2(0.88, -0.55),
    new THREE.Vector2(0.88, 0.04),
    new THREE.Vector2(0.54, 0.30),
    new THREE.Vector2(0.54, 0.38),
    new THREE.Vector2(0.45, 0.38)
  ];
  const mhGeo = new THREE.LatheGeometry(mhPts, 16);
  const lidGeo = new THREE.CylinderGeometry(0.45, 0.47, 0.07, 16);

  const mhCoords = [[-25.5, -34], [-25.5, -4], [-25.5, 22], [6, 28], [24, 28], [30, -14]];
  for (const [mx, mz] of mhCoords) {
    const mh = new THREE.Mesh(mhGeo, concreteMat);
    mh.position.set(mx, 0, mz);
    mh.castShadow = mh.receiveShadow = true;
    group.add(mh);
    const lid = new THREE.Mesh(lidGeo, ironMat);
    lid.position.set(mx, 0.39, mz);
    lid.castShadow = true;
    group.add(lid);
  }

  return group;
}

/* ============================================================================
   3. ARTICULATED WARREN-TRUSS TOWER CRANE & HYDRAULIC EXCAVATOR
   ============================================================================ */

function createTubeSegmentGeo(THREE, a, b, radius, radialSegs = 5) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegs, 1, false);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

/**
 * Detailed Tower Crane with genuine Warren-truss 3D lattice mast & triangular jib (BufferGeometry),
 * LatheGeometry slewing ring, beveled ExtrudeGeometry glazed cab, cathead tie-rods & Bézier crane hook.
 */
export function buildDetailedTowerCrane(THREE) {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdfa008, roughness: 0.38, metalness: 0.58 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x283242, roughness: 0.44, metalness: 0.62 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2c9d2, roughness: 0.88 });
  const cabGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7cb0d8, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.72
  });

  // Stepped chamfered concrete foundation plinth (ExtrudeGeometry)
  const padShape = new THREE.Shape();
  padShape.moveTo(-2.1, -2.1); padShape.lineTo(2.1, -2.1);
  padShape.lineTo(2.1, 2.1); padShape.lineTo(-2.1, 2.1);
  padShape.closePath();
  const padGeo = new THREE.ExtrudeGeometry(padShape, { depth: 0.9, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 });
  padGeo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, concreteMat);
  pad.position.y = 0.05;
  pad.castShadow = pad.receiveShadow = true;
  group.add(pad);

  // True 3D Warren-truss square lattice mast (merged BufferGeometry — 1 draw call!)
  const mastParts = [];
  const hs = 0.72;
  const bayH = 2.2;
  const bays = 11;
  const mastH = bays * bayH;
  const corners = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]];
  for (const [cx, cz] of corners) {
    mastParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(cx, 0.9, cz), new THREE.Vector3(cx, 0.9 + mastH, cz), 0.075, 6));
  }
  for (let b = 0; b < bays; b++) {
    const y0 = 0.9 + b * bayH;
    const y1 = y0 + bayH;
    for (let f = 0; f < 4; f++) {
      const [x0, z0] = corners[f];
      const [x1, z1] = corners[(f + 1) % 4];
      // Horizontal rung
      mastParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, y1, z0), new THREE.Vector3(x1, y1, z1), 0.04, 4));
      // Alternating Warren diagonal
      const pA = b % 2 === 0 ? new THREE.Vector3(x0, y0, z0) : new THREE.Vector3(x1, y0, z1);
      const pB = b % 2 === 0 ? new THREE.Vector3(x1, y1, z1) : new THREE.Vector3(x0, y1, z0);
      mastParts.push(createTubeSegmentGeo(THREE, pA, pB, 0.036, 4));
    }
  }
  const mastMesh = new THREE.Mesh(mergeBasicGeometries(THREE, mastParts), steelMat);
  mastMesh.castShadow = true;
  group.add(mastMesh);

  // Slewing ring turret via LatheGeometry
  const slewPts = [
    new THREE.Vector2(0.85, 0), new THREE.Vector2(0.98, 0.14),
    new THREE.Vector2(0.88, 0.35), new THREE.Vector2(0.95, 0.52),
    new THREE.Vector2(0.75, 0.65)
  ];
  const slewMesh = new THREE.Mesh(new THREE.LatheGeometry(slewPts, 18), darkSteelMat);
  slewMesh.position.y = 0.9 + mastH;
  slewMesh.castShadow = true;
  group.add(slewMesh);

  // Slewing Jib Assembly
  const jibGroup = new THREE.Group();
  jibGroup.position.y = 0.9 + mastH + 0.65;
  group.add(jibGroup);

  // Triangular 3D Warren-truss main jib (length 38m along -X) + counter-jib (+X 12m)
  const jibParts = [];
  const jibLen = 38;
  const jibBays = 15;
  const jw = 0.68, jh = 1.25;
  const dx = jibLen / jibBays;
  // Main 3 chords (2 bottom + 1 apex)
  jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(12, 0, -jw), new THREE.Vector3(-jibLen, 0, -jw), 0.06, 5));
  jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(12, 0, jw), new THREE.Vector3(-jibLen, 0, jw), 0.06, 5));
  jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(0, jh, 0), new THREE.Vector3(-jibLen, jh * 0.45, 0), 0.06, 5));
  for (let i = 0; i < jibBays; i++) {
    const x0 = -i * dx;
    const x1 = -(i + 1) * dx;
    const h0 = jh * (1 - (i / jibBays) * 0.55);
    const h1 = jh * (1 - ((i + 1) / jibBays) * 0.55);
    // Transverse tie & diagonal webs on both triangular sides
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x1, 0, -jw), new THREE.Vector3(x1, 0, jw), 0.032, 4));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, 0, -jw), new THREE.Vector3(x1, h1, 0), 0.032, 4));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, 0, jw), new THREE.Vector3(x1, h1, 0), 0.032, 4));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x1, 0, -jw), new THREE.Vector3(x1, h1, 0), 0.03, 4));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x1, 0, jw), new THREE.Vector3(x1, h1, 0), 0.03, 4));
    if (i < jibBays - 1) {
      jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, h0, 0), new THREE.Vector3(x1, 0, -jw), 0.028, 4));
      jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, h0, 0), new THREE.Vector3(x1, 0, jw), 0.028, 4));
    }
  }
  // Pyramidal Cathead Apex Tower
  const apex = new THREE.Vector3(0, 5.4, 0);
  for (const [cx, cz] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) {
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(cx, 0, cz), apex, 0.055, 5));
  }
  const jibMesh = new THREE.Mesh(mergeBasicGeometries(THREE, jibParts), steelMat);
  jibMesh.castShadow = true;
  jibGroup.add(jibMesh);

  // Pendant stay cables (catenary TubeGeometry from cathead apex to jib & counter-jib)
  for (const targetPt of [
    new THREE.Vector3(-18, jh * 0.72, 0),
    new THREE.Vector3(-33, jh * 0.52, 0),
    new THREE.Vector3(11.5, 0.1, -jw),
    new THREE.Vector3(11.5, 0.1, jw)
  ]) {
    const mid = new THREE.Vector3().lerpVectors(apex, targetPt, 0.5);
    mid.y -= 0.18; // realistic subtle cable sag
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([apex, mid, targetPt]), 10, 0.028, 4, false),
      darkSteelMat
    );
    jibGroup.add(cable);
  }

  // Beveled Panoramic Operator Cab (ExtrudeGeometry)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-0.9, -0.9);
  cabShape.lineTo(0.85, -0.9);
  cabShape.lineTo(1.15, 0.25);
  cabShape.lineTo(0.75, 1.0);
  cabShape.lineTo(-0.9, 1.0);
  cabShape.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: 1.35, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
  const cab = new THREE.Mesh(cabGeo, darkSteelMat);
  cab.position.set(-0.6, -0.4, 0.78);
  cab.castShadow = true;
  jibGroup.add(cab);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.15), cabGlassMat);
  cabGlass.position.set(-1.52, 0.1, 1.45);
  jibGroup.add(cabGlass);

  // Segmented precast concrete counterweight ballast slabs
  for (let i = 0; i < 4; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 1.85), concreteMat);
    slab.position.set(8.8 + i * 0.78, 0.75, 0);
    slab.castShadow = true;
    jibGroup.add(slab);
  }

  // Trolley carriage, hoist wire ropes & forged curved hook (TubeGeometry along Bézier)
  const trolley = new THREE.Group();
  trolley.position.set(-19, -0.18, 0);
  jibGroup.add(trolley);
  const trolleyCar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 1.45), darkSteelMat);
  trolley.add(trolleyCar);
  for (const rz of [-0.18, 0.18]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 10.5, 5), darkSteelMat);
    rope.position.set(0, -5.3, rz);
    trolley.add(rope);
  }
  // Sheave block + curved crane hook
  const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12), steelMat);
  sheave.rotation.x = Math.PI / 2;
  sheave.position.set(0, -10.6, 0);
  trolley.add(sheave);
  const hookCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, -10.9, 0),
    new THREE.Vector3(0.45, -11.4, 0),
    new THREE.Vector3(0.32, -12.0, 0),
    new THREE.Vector3(-0.22, -11.75, 0)
  );
  trolley.add(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 12, 0.055, 6, false), darkSteelMat));

  return { group, jibGroup, trolley };
}

/**
 * Detailed Hydraulic Excavator (active during Phases 1–3 Earthworks & Foundations)
 * Built from ExtrudeGeometry stadium tracks, beveled cab, tapered articulated boom/stick,
 * hydraulic cylinders, and curved toothed bucket.
 */
export function buildDetailedExcavator(THREE) {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe2a00c, roughness: 0.38, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.6, metalness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.18, metalness: 0.88 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e3a52, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.78 });

  // Stadium-profile crawler tracks via ExtrudeGeometry
  const trackShape = new THREE.Shape();
  trackShape.absarc(-1.55, 0.42, 0.42, Math.PI * 0.5, Math.PI * 1.5, false);
  trackShape.absarc(1.55, 0.42, 0.42, -Math.PI * 0.5, Math.PI * 0.5, false);
  trackShape.closePath();
  const trackGeo = new THREE.ExtrudeGeometry(trackShape, { depth: 0.58, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  for (const tz of [-1.25, 0.67]) {
    const tr = new THREE.Mesh(trackGeo, darkMat);
    tr.position.z = tz;
    tr.castShadow = tr.receiveShadow = true;
    g.add(tr);
  }
  const undercarriage = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 1.65), darkMat);
  undercarriage.position.y = 0.56;
  g.add(undercarriage);

  // Rotating upper house + sculpted counterweight
  const house = new THREE.Group();
  house.position.y = 0.82;
  g.add(house);
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.85, 0);
  bodyShape.lineTo(1.55, 0);
  bodyShape.lineTo(1.55, 0.85);
  bodyShape.quadraticCurveTo(1.3, 1.15, 0.6, 1.15);
  bodyShape.lineTo(-1.55, 1.15);
  bodyShape.quadraticCurveTo(-2.05, 1.1, -2.05, 0.45);
  bodyShape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 2.15, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  bodyGeo.translate(0, 0, -1.075);
  const bodyMesh = new THREE.Mesh(bodyGeo, yellowMat);
  bodyMesh.castShadow = bodyMesh.receiveShadow = true;
  house.add(bodyMesh);

  // Glazed Operator Cabin (ExtrudeGeometry)
  const cabS = new THREE.Shape();
  cabS.moveTo(-0.35, 0);
  cabS.lineTo(1.15, 0);
  cabS.lineTo(0.95, 1.45);
  cabS.lineTo(-0.35, 1.45);
  cabS.closePath();
  const cabG = new THREE.ExtrudeGeometry(cabS, { depth: 0.92, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  const cabM = new THREE.Mesh(cabG, darkMat);
  cabM.position.set(0.15, 0.35, 0.18);
  cabM.castShadow = true;
  house.add(cabM);
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.98, 0.96), glassMat);
  cabWin.position.set(0.68, 1.15, 0.64);
  house.add(cabWin);

  // Articulated Boom (curved ExtrudeGeometry) + Hydraulic Cylinder + Stick + Curved Bucket
  const boomShape = new THREE.Shape();
  boomShape.moveTo(0, -0.25);
  boomShape.quadraticCurveTo(1.6, 1.5, 4.2, 2.85);
  boomShape.lineTo(4.05, 3.22);
  boomShape.quadraticCurveTo(1.35, 1.95, -0.25, 0.25);
  boomShape.closePath();
  const boomGeo = new THREE.ExtrudeGeometry(boomShape, { depth: 0.38, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  const boom = new THREE.Mesh(boomGeo, yellowMat);
  boom.position.set(0.85, 0.65, -0.52);
  boom.castShadow = true;
  house.add(boom);

  // Chrome Hydraulic piston
  const cyl = createTubeSegmentGeo(THREE, new THREE.Vector3(1.5, 0.5, -0.33), new THREE.Vector3(3.15, 2.15, -0.33), 0.09, 8);
  house.add(new THREE.Mesh(cyl, chromeMat));

  // Tapered Stick Arm
  const stickShape = new THREE.Shape();
  stickShape.moveTo(0, 0.2);
  stickShape.lineTo(0.28, 0.2);
  stickShape.lineTo(0.12, -2.55);
  stickShape.lineTo(-0.14, -2.55);
  stickShape.closePath();
  const stickGeo = new THREE.ExtrudeGeometry(stickShape, { depth: 0.28, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
  const stick = new THREE.Mesh(stickGeo, yellowMat);
  stick.position.set(4.92, 3.55, -0.47);
  stick.rotation.z = 0.28;
  stick.castShadow = true;
  house.add(stick);

  // Curved Toothed Bucket (ExtrudeGeometry arc)
  const bktShape = new THREE.Shape();
  bktShape.moveTo(0, 0);
  bktShape.quadraticCurveTo(-0.95, -0.25, -0.82, -1.05);
  bktShape.lineTo(-0.05, -0.92);
  bktShape.quadraticCurveTo(-0.55, -0.58, -0.18, -0.18);
  bktShape.closePath();
  const bktGeo = new THREE.ExtrudeGeometry(bktShape, { depth: 0.92, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 });
  const bkt = new THREE.Mesh(bktGeo, darkMat);
  bkt.position.set(5.65, 1.18, -0.8);
  bkt.castShadow = true;
  house.add(bkt);

  return g;
}

/* ============================================================================
   4. SCULPTED AERODYNAMIC CONTEMPORARY VEHICLES (Bézier Extrude + Lathe Wheels)
   ============================================================================ */

export function createVehicleBlueprint(THREE) {
  // True aerodynamic side-profile silhouette via cubic Bézier curves
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.15, 0.36);
  bodyShape.lineTo(-2.22, 0.62);
  bodyShape.quadraticCurveTo(-2.12, 0.88, -1.45, 0.94); // sculpted hood
  bodyShape.bezierCurveTo(-1.05, 1.0, -0.78, 1.38, -0.28, 1.44); // raked windshield
  bodyShape.lineTo(0.72, 1.44); // sleek roof arc
  bodyShape.bezierCurveTo(1.22, 1.42, 1.56, 1.05, 1.98, 0.96); // fastback rear window
  bodyShape.quadraticCurveTo(2.22, 0.88, 2.20, 0.44); // rear bumper
  bodyShape.lineTo(2.08, 0.34);
  bodyShape.lineTo(-2.05, 0.34);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.58,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.14,
    bevelSegments: 3
  });
  bodyGeo.translate(0, 0, -0.79);
  bodyGeo.rotateY(-Math.PI / 2); // Align forward direction to +Z

  // Sculpted upper greenhouse glazing volume
  const glassShape = new THREE.Shape();
  glassShape.moveTo(-1.12, 0.96);
  glassShape.bezierCurveTo(-0.85, 1.24, -0.58, 1.38, -0.22, 1.39);
  glassShape.lineTo(0.68, 1.39);
  glassShape.bezierCurveTo(1.1, 1.36, 1.38, 1.08, 1.62, 0.96);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 1.46,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.06,
    bevelSegments: 2
  });
  glassGeo.translate(0, 0, -0.73);
  glassGeo.rotateY(-Math.PI / 2);

  // Realistic Tire & Recessed Alloy Rim via LatheGeometry
  const tirePts = [
    new THREE.Vector2(0.19, -0.11),
    new THREE.Vector2(0.30, -0.11),
    new THREE.Vector2(0.33, -0.07),
    new THREE.Vector2(0.33, 0.07),
    new THREE.Vector2(0.30, 0.11),
    new THREE.Vector2(0.19, 0.11)
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 16);
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.18, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162231, roughness: 0.08, metalness: 0.22, reflectivity: 0.95
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9e1ec, roughness: 0.25, metalness: 0.82 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e1, emissiveIntensity: 0.45 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 });

  return function spawnCar(x, z, rotY, paintHex) {
    const g = new THREE.Group();
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      roughness: 0.22,
      metalness: 0.42,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18
    });
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.castShadow = body.receiveShadow = true;
    g.add(body);

    const glass = new THREE.Mesh(glassGeo, glassMat);
    g.add(glass);

    // LED headlight & taillight strips
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.11, 0.08), headMat);
    hl.position.set(0, 0.68, 2.22);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.10, 0.08), tailMat);
    tl.position.set(0, 0.74, -2.20);
    g.add(tl);

    for (const [wx, wz] of [[-0.86, 1.32], [0.86, 1.32], [-0.86, -1.32], [0.86, -1.32]]) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(wx, 0.33, wz);
      tire.castShadow = true;
      g.add(tire);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(wx, 0.33, wz);
      g.add(rim);
    }

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return g;
  };
}

/* ============================================================================
   5. ORGANIC PARAMETRIC BOTANICAL TREES (Tapered Spline Trunks + Frond Canopies + LOD)
   ============================================================================ */

function buildTaperedBranchGeo(THREE, points, rStart, rEnd, tubularSegs = 8, radialSegs = 6) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const verts = [];
  const norms = [];
  const idxs = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const r = rStart + (rEnd - rStart) * t;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = ca * N.x + sa * B.x;
      const ny = ca * N.y + sa * B.y;
      const nz = ca * N.z + sa * B.z;
      verts.push(center.x + r * nx, center.y + r * ny, center.z + r * nz);
      norms.push(nx, ny, nz);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idxs.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  geo.setIndex(idxs);
  return geo;
}

/**
 * Generates an organic, displaced multi-frond foliage cluster geometry with baked
 * radial ambient-occlusion vertex colors (darker interior shade, brighter outer leaves).
 */
function createOrganicFoliageClusterGeo(THREE, seedVal = 7) {
  let s = seedVal;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const base = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = base.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const cInner = new THREE.Color(0x3a6434);
  const cOuter = new THREE.Color(0x7bb25b);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Multi-frequency organic botanical lobing (eliminates any smooth geometric ball look)
    const lobe =
      1.0 +
      0.24 * Math.sin(x * 3.8 + y * 2.5) +
      0.18 * Math.cos(z * 4.3 - y * 3.1) +
      0.12 * (rnd() - 0.5);
    const nx = x * lobe * 1.18;
    const ny = y * lobe * 0.78;
    const nz = z * lobe * 1.18;
    pos.setXYZ(i, nx, ny, nz);

    const sunBias = Math.max(0, Math.min(1, (ny + 0.75) / 1.55)) * 0.65 + (lobe - 0.72) * 0.55;
    tmp.copy(cInner).lerp(cOuter, Math.max(0, Math.min(1, sunBias)));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  base.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  base.computeVertexNormals();
  return base;
}

export function createTreeFactory(THREE) {
  const barkPbr = createPbrSurfaceSet(THREE, {
    baseHex: 0x5c4637, variance: 16, roughBase: 0.94, normalStrength: 2.8, size: 64, repeat: 4, seed: 88
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkPbr.map, normalMap: barkPbr.normalMap, roughnessMap: barkPbr.roughnessMap, roughness: 0.94
  });
  const leafMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.78, metalness: 0.02, flatShading: false
  });
  const clusterA = createOrganicFoliageClusterGeo(THREE, 17);
  const clusterB = createOrganicFoliageClusterGeo(THREE, 43);

  // Shared merged spline trunk + 4 primary branches
  const trunkParts = [
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 1.4, -0.05),
      new THREE.Vector3(-0.04, 2.9, 0.06),
      new THREE.Vector3(0.02, 4.1, 0)
    ], 0.28, 0.11, 8, 7),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(-0.02, 2.5, 0.04),
      new THREE.Vector3(0.75, 3.4, 0.45),
      new THREE.Vector3(1.45, 4.15, 0.82)
    ], 0.13, 0.05, 6, 5),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(0.02, 2.7, -0.02),
      new THREE.Vector3(-0.82, 3.55, 0.35),
      new THREE.Vector3(-1.38, 4.25, 0.65)
    ], 0.12, 0.045, 6, 5),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(0.0, 2.65, -0.04),
      new THREE.Vector3(0.35, 3.6, -0.88),
      new THREE.Vector3(0.65, 4.35, -1.42)
    ], 0.12, 0.045, 6, 5),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(-0.03, 2.9, 0.0),
      new THREE.Vector3(-0.62, 3.75, -0.78),
      new THREE.Vector3(-1.05, 4.5, -1.25)
    ], 0.11, 0.04, 6, 5)
  ];
  const sharedTrunkGeo = mergeBasicGeometries(THREE, trunkParts);

  return function spawnTree(x, z, scale = 1.0, variant = 0) {
    const lod = new THREE.LOD();

    // LOD 0 (Detailed close/mid range: bifurcated spline trunk + 6 overlapping organic bough clusters)
    const hi = new THREE.Group();
    const trunk = new THREE.Mesh(sharedTrunkGeo, barkMat);
    trunk.castShadow = trunk.receiveShadow = true;
    hi.add(trunk);

    const boughs = [
      [0.0,  5.0,  0.0,  1.65, clusterA],
      [1.35, 4.25, 0.75, 1.25, clusterB],
      [-1.3, 4.35, 0.6,  1.28, clusterA],
      [0.65, 4.4, -1.35, 1.22, clusterB],
      [-1.0, 4.55,-1.15, 1.18, clusterA],
      [0.25, 5.65,-0.25, 1.15, clusterB]
    ];
    for (const [bx, by, bz, bs, geo] of boughs) {
      const m = new THREE.Mesh(geo, leafMat);
      m.position.set(bx, by, bz);
      m.scale.setScalar(bs);
      m.rotation.y = (variant * 1.3 + bx) % 6.28;
      m.castShadow = true;
      m.receiveShadow = true;
      hi.add(m);
    }
    lod.addLevel(hi, 0);

    // LOD 1 (Far distance > 145m: lightweight trunk + 2 clusters)
    const lo = new THREE.Group();
    lo.add(new THREE.Mesh(sharedTrunkGeo, barkMat));
    const cMain = new THREE.Mesh(clusterA, leafMat);
    cMain.position.set(0, 4.8, 0);
    cMain.scale.setScalar(2.25);
    cMain.castShadow = true;
    lo.add(cMain);
    lod.addLevel(lo, 145);

    lod.position.set(x, 0, z);
    lod.rotation.y = (variant * 1.17) % (Math.PI * 2);
    lod.scale.setScalar(scale);
    return lod;
  };
}

/* ============================================================================
   6. ARCHITECTURAL CONTEXT BUILDINGS WITH REAL CARVED 3D OPENINGS & LOD
   ============================================================================ */

/**
 * Creates a contemporary commercial/institutional context building featuring:
 * - Real 3D recessed window openings carved via THREE.Shape holes + ExtrudeGeometry
 * - Recessed reflective curtain-wall glazing + vertical aluminum mullions
 * - Chamfered concrete slab eyebrows & parapet coping
 * - Ground-floor colonnade podium + rooftop mechanical penthouse with cylindrical exhausts
 * - Wrapped in THREE.LOD for distance optimization
 */
export function buildDetailedContextBuilding(THREE, { w, h, d, x, z, concreteMat, glassMat, mullionMat, roofMat }) {
  const lod = new THREE.LOD();
  const floorH = 3.8;
  const podiumH = 4.2;
  const upperH = Math.max(floorH * 2, h - podiumH);
  const floors = Math.max(2, Math.floor(upperH / floorH));
  const actualUpperH = floors * floorH;
  const totalH = podiumH + actualUpperH;

  // Helper: build one extruded facade wall with real carved rectangular window holes
  function buildPerforatedWall(wallW, wallH, wallThick, cols) {
    const shape = new THREE.Shape();
    shape.moveTo(-wallW / 2, 0);
    shape.lineTo(wallW / 2, 0);
    shape.lineTo(wallW / 2, wallH);
    shape.lineTo(-wallW / 2, wallH);
    shape.closePath();

    const marginX = 1.4;
    const usableW = wallW - marginX * 2;
    const bayW = usableW / cols;
    const winW = bayW * 0.72;
    const winH = floorH * 0.56;

    for (let f = 0; f < floors; f++) {
      const y0 = f * floorH + floorH * 0.24;
      for (let c = 0; c < cols; c++) {
        const cx = -wallW / 2 + marginX + (c + 0.5) * bayW;
        const hole = new THREE.Path();
        hole.moveTo(cx - winW / 2, y0);
        hole.lineTo(cx + winW / 2, y0);
        hole.lineTo(cx + winW / 2, y0 + winH);
        hole.lineTo(cx - winW / 2, y0 + winH);
        hole.closePath();
        shape.holes.push(hole);
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: wallThick,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 1
    });
    geo.translate(0, 0, -wallThick / 2);
    return geo;
  }

  // --- LOD 0: Full Architectural Geometry ---
  const hi = new THREE.Group();

  // Recessed dark glazed core behind perforated walls
  const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.85, actualUpperH - 0.2, d - 0.85), glassMat);
  core.position.y = podiumH + actualUpperH / 2;
  hi.add(core);

  const colsX = Math.max(3, Math.min(8, Math.round(w / 5.2)));
  const colsZ = Math.max(3, Math.min(8, Math.round(d / 5.2)));
  const frontWallGeo = buildPerforatedWall(w, actualUpperH, 0.42, colsX);
  const sideWallGeo = buildPerforatedWall(d, actualUpperH, 0.42, colsZ);

  const fWall = new THREE.Mesh(frontWallGeo, concreteMat);
  fWall.position.set(0, podiumH, d / 2 - 0.21);
  fWall.castShadow = fWall.receiveShadow = true;
  hi.add(fWall);

  const bWall = new THREE.Mesh(frontWallGeo, concreteMat);
  bWall.position.set(0, podiumH, -d / 2 + 0.21);
  bWall.castShadow = bWall.receiveShadow = true;
  hi.add(bWall);

  const rWall = new THREE.Mesh(sideWallGeo, concreteMat);
  rWall.rotation.y = Math.PI / 2;
  rWall.position.set(w / 2 - 0.21, podiumH, 0);
  rWall.castShadow = rWall.receiveShadow = true;
  hi.add(rWall);

  const lWall = new THREE.Mesh(sideWallGeo, concreteMat);
  lWall.rotation.y = Math.PI / 2;
  lWall.position.set(-w / 2 + 0.21, podiumH, 0);
  lWall.castShadow = lWall.receiveShadow = true;
  hi.add(lWall);

  // Horizontal architectural brise-soleil / slab eyebrow ledges at each storey
  const ledgeParts = [];
  for (let f = 0; f <= floors; f++) {
    const ly = podiumH + f * floorH;
    const lg = new THREE.BoxGeometry(w + 0.65, 0.24, d + 0.65);
    lg.translate(0, ly, 0);
    ledgeParts.push(lg);
  }
  const ledges = new THREE.Mesh(mergeBasicGeometries(THREE, ledgeParts), mullionMat);
  ledges.castShadow = ledges.receiveShadow = true;
  hi.add(ledges);

  // Ground-floor recessed glazed lobby + perimeter colonnade columns
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(w - 2.6, podiumH, d - 2.6), glassMat);
  lobby.position.y = podiumH / 2;
  hi.add(lobby);

  const colParts = [];
  const colGeoBase = new THREE.CylinderGeometry(0.32, 0.36, podiumH, 8);
  for (let i = 0; i <= colsX; i++) {
    const cx = -w / 2 + 0.7 + (i / colsX) * (w - 1.4);
    for (const cz of [-d / 2 + 0.7, d / 2 - 0.7]) {
      const cg = colGeoBase.clone();
      cg.translate(cx, podiumH / 2, cz);
      colParts.push(cg);
    }
  }
  colGeoBase.dispose();
  const colonnade = new THREE.Mesh(mergeBasicGeometries(THREE, colParts), concreteMat);
  colonnade.castShadow = colonnade.receiveShadow = true;
  hi.add(colonnade);

  // Chamfered roof parapet + recessed mechanical penthouse + cylindrical exhaust ducts
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.55, d - 0.6), roofMat);
  roofDeck.position.y = totalH + 0.25;
  roofDeck.receiveShadow = true;
  hi.add(roofDeck);

  const pent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 2.4, d * 0.42), roofMat);
  pent.position.set(-w * 0.08, totalH + 1.5, 0);
  pent.castShadow = pent.receiveShadow = true;
  hi.add(pent);

  for (const dx of [-1.8, 0.4, 2.6]) {
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.35, 10), mullionMat);
    duct.position.set(w * 0.22 + dx * 0.5, totalH + 0.9, -d * 0.18);
    duct.castShadow = true;
    hi.add(duct);
  }
  lod.addLevel(hi, 0);

  // --- LOD 1: Lightweight distant silhouette (> 310m) ---
  const lo = new THREE.Group();
  const simpleBody = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), concreteMat);
  simpleBody.position.y = totalH / 2;
  simpleBody.castShadow = simpleBody.receiveShadow = true;
  lo.add(simpleBody);
  lod.addLevel(lo, 310);

  lod.position.set(x, 0, z);
  return lod;
}

/* ============================================================================
   7. CURVED GOOSENECK STREETLAMPS, URBAN SIGNAGE, BOLLARDS & ROUNDED CURBS
   ============================================================================ */

export function createStreetFurnitureFactory(THREE) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.34, metalness: 0.72 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 0.35 });
  const signBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.2 });
  const signWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe4, roughness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6243, roughness: 0.78 });

  // Tapered Fluted Lamp Pedestal via LatheGeometry
  const basePts = [
    new THREE.Vector2(0.22, 0), new THREE.Vector2(0.20, 0.25),
    new THREE.Vector2(0.14, 0.45), new THREE.Vector2(0.11, 1.1)
  ];
  const baseGeo = new THREE.LatheGeometry(basePts, 10);

  // Sweeping Gooseneck Mast via CatmullRomCurve3 + TubeGeometry
  const lampCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.0, 0),
    new THREE.Vector3(0, 5.4, 0),
    new THREE.Vector3(0.12, 6.75, 0),
    new THREE.Vector3(0.75, 7.35, 0),
    new THREE.Vector3(1.75, 7.22, 0)
  ]);
  const mastGeo = new THREE.TubeGeometry(lampCurve, 20, 0.068, 8, false);

  // Sculpted Aerodynamic LED Luminaire Head (ExtrudeGeometry)
  const headShape = new THREE.Shape();
  headShape.moveTo(0, 0);
  headShape.quadraticCurveTo(0.35, 0.14, 0.72, 0.04);
  headShape.lineTo(0.70, -0.05);
  headShape.lineTo(0, -0.04);
  headShape.closePath();
  const headGeo = new THREE.ExtrudeGeometry(headShape, { depth: 0.28, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
  headGeo.translate(1.55, 7.22, -0.14);

  // Architectural Illuminated Bollard via LatheGeometry
  const bollardPts = [
    new THREE.Vector2(0.11, 0), new THREE.Vector2(0.095, 0.72),
    new THREE.Vector2(0.085, 0.85), new THREE.Vector2(0.10, 0.92),
    new THREE.Vector2(0.0, 0.96)
  ];
  const bollardGeo = new THREE.LatheGeometry(bollardPts, 12);

  return {
    spawnLamp(x, z, rotY = 0) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(baseGeo, poleMat);
      b.castShadow = true;
      g.add(b);
      const m = new THREE.Mesh(mastGeo, poleMat);
      m.castShadow = true;
      g.add(m);
      const h = new THREE.Mesh(headGeo, poleMat);
      h.castShadow = true;
      g.add(h);
      const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.20), ledMat);
      emitter.position.set(1.92, 7.16, 0);
      g.add(emitter);
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      return g;
    },

    spawnCrosswalkSign(x, z, rotY = 0) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.85, 8), poleMat);
      post.position.y = 1.425;
      post.castShadow = true;
      g.add(post);
      // Chamfered diamond/square plaque via ExtrudeGeometry
      const s = new THREE.Shape();
      s.moveTo(-0.34, -0.34); s.lineTo(0.34, -0.34);
      s.lineTo(0.34, 0.34); s.lineTo(-0.34, 0.34);
      s.closePath();
      const board = new THREE.Mesh(
        new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.015 }),
        signBlueMat
      );
      board.position.set(0, 2.55, 0.04);
      board.castShadow = true;
      g.add(board);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.02), signWhiteMat);
      inner.position.set(0, 2.55, 0.075);
      g.add(inner);
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      return g;
    },

    spawnBollard(x, z) {
      const m = new THREE.Mesh(bollardGeo, poleMat);
      m.position.set(x, 0, z);
      m.castShadow = m.receiveShadow = true;
      return m;
    },

    spawnBench(x, z, rotY = 0) {
      const g = new THREE.Group();
      for (const bx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.56), stoneMat);
        leg.position.set(bx, 0.23, 0);
        leg.castShadow = leg.receiveShadow = true;
        g.add(leg);
      }
      // Curved slatted wood seat via ExtrudeGeometry
      const seatS = new THREE.Shape();
      seatS.moveTo(-0.28, 0);
      seatS.quadraticCurveTo(0, 0.05, 0.28, 0);
      seatS.lineTo(0.28, -0.07);
      seatS.lineTo(-0.28, -0.07);
      seatS.closePath();
      const seatGeo = new THREE.ExtrudeGeometry(seatS, { depth: 2.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 });
      seatGeo.rotateY(Math.PI / 2);
      const seat = new THREE.Mesh(seatGeo, woodMat);
      seat.position.set(-1.02, 0.51, 0);
      seat.castShadow = seat.receiveShadow = true;
      g.add(seat);
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      return g;
    }
  };
}

/**
 * Rounded-corner Urban Block Sidewalk with beveled granite curb (ExtrudeGeometry + quadraticCurveTo)
 * replacing sharp primitive right-angle boxes at the Clinic parcel perimeter!
 */
export function buildRoundedParcelSidewalk(THREE, { w, d, radius = 4.2, thickness = 0.24, mat }) {
  const hw = w / 2, hd = d / 2, r = radius;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.14,
    bevelThickness: 0.08,
    bevelSegments: 2
  });
  geo.rotateX(-Math.PI / 2);
  // Assign clean world-space UVs for paver texture
  geo.computeVertexNormals();
  assignBoxProjectedUVs(THREE, geo, 0.16);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
