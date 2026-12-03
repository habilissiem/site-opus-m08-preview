/**
 * OPUS Ecosystem — Anti-Aliased Procedural PBR Library, Diverse Urban Architecture (5 Typologies),
 * Z-Fighting-Free Road & Traffic-Light Network, and Multi-Species Botanical Vegetation
 *
 * NOTE ON PROTECTED CLINIC:
 * `createLegacyClinicPbr` and `assignBoxProjectedUVs` are preserved verbatim from baseline
 * commit `14fe77a` solely so CLINIC_PROTECTED retains 100% bit-identical materials & geometry.
 * All new PBR/geometric upgrades apply exclusively to exterior urban/site/vegetation systems.
 */

/* ============================================================================
   1A. LEGACY PRESERVED HELPERS (Used ONLY by CLINIC_PROTECTED — Do NOT alter)
   ============================================================================ */

function buildLegacyHeightNoise(size, seedStart = 1337, scale = 1.0) {
  let seed = seedStart;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = rnd() * scale;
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

function heightToNormalCanvas(heights, size, strength = 1.2) {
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

export function createLegacyClinicPbr(THREE, {
  baseHex = 0xffffff,
  variance = 8,
  roughBase = 0.72,
  roughVar = 0.12,
  normalStrength = 1.35,
  size = 128,
  repeat = 1,
  seed = 303
} = {}) {
  const heights = buildLegacyHeightNoise(size, seed, 1.0);
  const col = new THREE.Color(baseHex);
  const r0 = Math.round(col.r * 255), g0 = Math.round(col.g * 255), b0 = Math.round(col.b * 255);
  const albC = document.createElement('canvas'); albC.width = albC.height = size;
  const albG = albC.getContext('2d'); const albIm = albG.createImageData(size, size);
  const roughC = document.createElement('canvas'); roughC.width = roughC.height = size;
  const roughG = roughC.getContext('2d'); const roughIm = roughG.createImageData(size, size);
  for (let i = 0; i < heights.length; i++) {
    const hv = heights[i];
    const delta = Math.round((hv - 0.5) * variance * 2);
    const k = i * 4;
    albIm.data[k] = Math.max(0, Math.min(255, r0 + delta));
    albIm.data[k + 1] = Math.max(0, Math.min(255, g0 + delta));
    albIm.data[k + 2] = Math.max(0, Math.min(255, b0 + delta));
    albIm.data[k + 3] = 255;
    const rv = Math.max(0, Math.min(255, Math.round((roughBase + (0.5 - hv) * roughVar * 2) * 255)));
    roughIm.data[k] = roughIm.data[k + 1] = roughIm.data[k + 2] = rv;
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
  return { map: makeTex(albC, true), normalMap: makeTex(normC, false), roughnessMap: makeTex(roughC, false) };
}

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

/* ============================================================================
   1B. ANTI-GRAIN SMOOTH MULTI-OCTAVE PBR GENERATOR (fBM + Anisotropic Mipmaps)
   ============================================================================ */

function tileableValueNoise(gridN, seed) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const g = new Float32Array(gridN * gridN);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (u, v) => {
    const fx = u * gridN, fy = v * gridN;
    const x0 = Math.floor(fx) % gridN, y0 = Math.floor(fy) % gridN;
    const x1 = (x0 + 1) % gridN, y1 = (y0 + 1) % gridN;
    const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = g[y0 * gridN + x0], b = g[y0 * gridN + x1];
    const c = g[y1 * gridN + x0], d = g[y1 * gridN + x1];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
}

/**
 * Generates clean, tileable, anti-aliased multi-octave PBR maps (Albedo + Normal + Roughness)
 * free of high-frequency pixel white-noise grain & grazing-angle specular shimmering.
 */
export function createSmoothPbrSurfaceSet(THREE, {
  baseHex,
  variance = 9,
  roughBase = 0.85,
  roughVar = 0.06,
  normalStrength = 0.72,
  size = 256,
  repeat = 10,
  gridCells = 0,
  anisotropy = 8,
  seed = 101
}) {
  const n1 = tileableValueNoise(8, seed);
  const n2 = tileableValueNoise(16, seed + 37);
  const n3 = tileableValueNoise(32, seed + 91);

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      heights[y * size + x] = n1(u, v) * 0.56 + n2(u, v) * 0.30 + n3(u, v) * 0.14;
    }
  }

  // Crisp architectural concrete slab / paver expansion joints with subtle slab-to-slab tonal differentiation
  if (gridCells > 0) {
    const step = size / gridCells;
    const grooveW = Math.max(2.2, size / 68);
    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / step);
      const gy = Math.min(y % step, step - (y % step));
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / step);
        const gx = Math.min(x % step, step - (x % step));
        const slabShift = (((cx * 73 + cy * 151 + seed) % 11) - 5) * 0.018;
        let hVal = heights[y * size + x] + slabShift;
        const edgeDist = Math.min(gx, gy);
        if (edgeDist < grooveW) {
          const f = edgeDist / grooveW;
          hVal *= 0.28 + 0.72 * (f * f * (3 - 2 * f));
        }
        heights[y * size + x] = Math.max(0.02, Math.min(0.98, hVal));
      }
    }
  }

  const col = new THREE.Color(baseHex);
  const r0 = Math.round(col.r * 255);
  const g0 = Math.round(col.g * 255);
  const b0 = Math.round(col.b * 255);

  const albC = document.createElement('canvas');
  albC.width = albC.height = size;
  const albG = albC.getContext('2d');
  const albIm = albG.createImageData(size, size);

  const roughC = document.createElement('canvas');
  roughC.width = roughC.height = size;
  const roughG = roughC.getContext('2d');
  const roughIm = roughG.createImageData(size, size);

  for (let i = 0; i < heights.length; i++) {
    const hv = heights[i];
    const jointDarken = gridCells > 0 && hv < 0.36 ? Math.round((hv - 0.36) * 85) : 0;
    const delta = Math.round((hv - 0.5) * variance * 2) + jointDarken;
    const k = i * 4;
    albIm.data[k] = Math.max(0, Math.min(255, r0 + delta));
    albIm.data[k + 1] = Math.max(0, Math.min(255, g0 + delta));
    albIm.data[k + 2] = Math.max(0, Math.min(255, b0 + delta));
    albIm.data[k + 3] = 255;

    const rv = Math.max(0, Math.min(255, Math.round((roughBase + (0.5 - hv) * roughVar * 2) * 255)));
    roughIm.data[k] = roughIm.data[k + 1] = roughIm.data[k + 2] = rv;
    roughIm.data[k + 3] = 255;
  }
  albG.putImageData(albIm, 0, 0);
  roughG.putImageData(roughIm, 0, 0);
  const normC = heightToNormalCanvas(heights, size, normalStrength);

  const makeTex = (canvas, isColor) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = Math.max(1, anisotropy);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: makeTex(albC, true),
    normalMap: makeTex(normC, false),
    roughnessMap: makeTex(roughC, false)
  };
}

export function mergeBasicGeometries(THREE, geoList) {
  let totalVerts = 0;
  let totalIdx = 0;
  const hasColor = geoList.length > 0 && geoList.every((g) => !!g.getAttribute('color'));
  for (const g of geoList) {
    totalVerts += g.getAttribute('position').count;
    totalIdx += g.index ? g.index.count : g.getAttribute('position').count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = hasColor ? new Float32Array(totalVerts * 3) : null;
  const indices = totalVerts <= 65535 ? new Uint16Array(totalIdx) : new Uint32Array(totalIdx);

  let vOff = 0, iOff = 0;
  for (const g of geoList) {
    const p = g.getAttribute('position');
    let n = g.getAttribute('normal');
    if (!n) { g.computeVertexNormals(); n = g.getAttribute('normal'); }
    positions.set(p.array, vOff * 3);
    normals.set(n.array, vOff * 3);
    if (hasColor) colors.set(g.getAttribute('color').array, vOff * 3);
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
  if (hasColor) out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeBoundingSphere();
  return out;
}

/* ============================================================================
   2. DIVERSE ARCHITECTURAL URBAN BUILDINGS (5 Distinct Typologies + LOD)
   ============================================================================ */

export function buildUrbanBuilding(THREE, {
  style = 'corporate_glass',
  w, h, d, x, z, rotY = 0,
  materials
}) {
  const lod = new THREE.LOD();
  const {
    concreteMat, warmStoneMat, terracottaMat, offWhiteMat,
    darkGlassMat, blueGlassMat, railingGlassMat,
    mullionMat, darkMetalMat, roofMat, woodMat, grassMat
  } = materials;

  const floorH = style === 'residential_balconies' ? 3.2 : 3.8;
  const podiumH = style === 'modernist_pilotis' ? 4.8 : 4.2;
  const upperH = Math.max(floorH * 2, h - podiumH);
  const floors = Math.max(2, Math.floor(upperH / floorH));
  const actualUpperH = floors * floorH;
  const totalH = podiumH + actualUpperH;

  function buildPerforatedWall(wallW, wallH, wallThick, cols, winWRatio = 0.68, winHRatio = 0.56) {
    const shape = new THREE.Shape();
    shape.moveTo(-wallW / 2, 0);
    shape.lineTo(wallW / 2, 0);
    shape.lineTo(wallW / 2, wallH);
    shape.lineTo(-wallW / 2, wallH);
    shape.closePath();

    const marginX = 1.6;
    const usableW = Math.max(4, wallW - marginX * 2);
    const bayW = usableW / cols;
    const winW = Math.min(bayW - 0.5, bayW * winWRatio);
    const winH = floorH * winHRatio;
    const rowCount = Math.max(1, Math.floor(wallH / floorH));

    for (let f = 0; f < rowCount; f++) {
      const y0 = f * floorH + floorH * 0.22;
      const y1 = y0 + winH;
      if (y0 < 0.25 || y1 > wallH - 0.25) continue;
      for (let c = 0; c < cols; c++) {
        const cx = -wallW / 2 + marginX + (c + 0.5) * bayW;
        const x0 = cx - winW / 2;
        const x1 = cx + winW / 2;
        if (x0 < -wallW / 2 + 0.35 || x1 > wallW / 2 - 0.35) continue;
        const hole = new THREE.Path();
        hole.moveTo(x0, y0);
        hole.lineTo(x1, y0);
        hole.lineTo(x1, y1);
        hole.lineTo(x0, y1);
        hole.closePath();
        shape.holes.push(hole);
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: wallThick, bevelEnabled: false
    });
    geo.translate(0, 0, -wallThick / 2);
    return geo;
  }

  function addRooftopMechanical(parent, topY, rw, rd) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.5, 0.55, rd - 0.5), roofMat);
    deck.position.y = topY + 0.25;
    deck.receiveShadow = true;
    parent.add(deck);
    const pent = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.38, 2.35, rd * 0.38), roofMat);
    pent.position.set(-rw * 0.1, topY + 1.48, 0);
    pent.castShadow = pent.receiveShadow = true;
    parent.add(pent);
    for (const dx of [-1.4, 0.6, 2.4]) {
      const unit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.25, 10), mullionMat);
      unit.position.set(rw * 0.22 + dx * 0.45, topY + 0.9, -rd * 0.16);
      unit.castShadow = true;
      parent.add(unit);
    }
  }

  const hi = new THREE.Group();
  const colsX = Math.max(3, Math.min(7, Math.round(w / 5.8)));
  const colsZ = Math.max(3, Math.min(7, Math.round(d / 5.8)));

  if (style === 'corporate_glass') {
    // Typology 1: Contemporary Glass Corporate Tower + Brise-Soleil Fins + Cantilevered Canopy
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, actualUpperH, d - 0.5), blueGlassMat);
    core.position.y = podiumH + actualUpperH / 2;
    core.castShadow = core.receiveShadow = true;
    hi.add(core);

    const finParts = [];
    // Horizontal slab spandrels + vertical aluminum fins
    for (let f = 0; f <= floors; f++) {
      const ly = podiumH + f * floorH;
      const sp = new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3);
      sp.translate(0, ly, 0);
      finParts.push(sp);
    }
    for (let c = 0; c <= colsX; c++) {
      const fx = -w / 2 + (c / colsX) * w;
      for (const fz of [-d / 2 - 0.18, d / 2 + 0.18]) {
        const fin = new THREE.BoxGeometry(0.18, actualUpperH, 0.55);
        fin.translate(fx, podiumH + actualUpperH / 2, fz);
        finParts.push(fin);
      }
    }
    for (let c = 0; c <= colsZ; c++) {
      const fz = -d / 2 + (c / colsZ) * d;
      for (const fx of [-w / 2 - 0.18, w / 2 + 0.18]) {
        const fin = new THREE.BoxGeometry(0.55, actualUpperH, 0.18);
        fin.translate(fx, podiumH + actualUpperH / 2, fz);
        finParts.push(fin);
      }
    }
    const fins = new THREE.Mesh(mergeBasicGeometries(THREE, finParts), darkMetalMat);
    fins.castShadow = fins.receiveShadow = true;
    hi.add(fins);

    // Recessed glazed lobby + curved entrance marquee (ExtrudeGeometry)
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(w - 3.2, podiumH, d - 3.2), darkGlassMat);
    lobby.position.y = podiumH / 2;
    hi.add(lobby);
    const mqS = new THREE.Shape();
    mqS.moveTo(0, 0); mqS.lineTo(3.4, 0.18); mqS.lineTo(3.4, 0.38); mqS.lineTo(0, 0.52); mqS.closePath();
    const mqGeo = new THREE.ExtrudeGeometry(mqS, { depth: w * 0.55, bevelEnabled: false });
    mqGeo.rotateY(Math.PI / 2);
    mqGeo.translate(-w * 0.275, podiumH - 0.45, d / 2 - 0.3);
    const marquee = new THREE.Mesh(mqGeo, darkMetalMat);
    marquee.castShadow = true;
    hi.add(marquee);
    addRooftopMechanical(hi, totalH, w, d);

  } else if (style === 'residential_balconies') {
    // Typology 2: Contemporary Residential Block with Recessed Balconies & Glass Guardrails
    const bodyCore = new THREE.Mesh(new THREE.BoxGeometry(w - 2.4, actualUpperH, d - 2.4), offWhiteMat);
    bodyCore.position.y = podiumH + actualUpperH / 2;
    bodyCore.castShadow = bodyCore.receiveShadow = true;
    hi.add(bodyCore);

    // Recessed apartment window glazing bands behind balconies
    for (let f = 0; f < floors; f++) {
      const wy = podiumH + f * floorH + floorH * 0.52;
      const glz = new THREE.Mesh(new THREE.BoxGeometry(w - 2.25, floorH * 0.62, d - 2.25), darkGlassMat);
      glz.position.y = wy;
      hi.add(glz);
    }

    // Projecting Balcony Slabs + Side Privacy Dividers + Laminated Glass Railings
    const slabParts = [];
    const railParts = [];
    for (let f = 0; f <= floors; f++) {
      const sy = podiumH + f * floorH;
      const sl = new THREE.BoxGeometry(w + 0.4, 0.28, d + 0.4);
      sl.translate(0, sy, 0);
      slabParts.push(sl);
      if (f < floors) {
        // Glass railing wrap on front & back balconies
        const rgF = new THREE.BoxGeometry(w - 0.6, 1.05, 0.08);
        rgF.translate(0, sy + 0.65, d / 2 + 0.1);
        railParts.push(rgF);
        const rgB = new THREE.BoxGeometry(w - 0.6, 1.05, 0.08);
        rgB.translate(0, sy + 0.65, -d / 2 - 0.1);
        railParts.push(rgB);
        // Side balcony privacy partition walls
        for (const sx of [-w / 2 + 0.16, 0, w / 2 - 0.16]) {
          const dvF = new THREE.BoxGeometry(0.26, floorH - 0.28, 1.45);
          dvF.translate(sx, sy + floorH * 0.5, d / 2 - 0.55);
          slabParts.push(dvF);
          const dvB = new THREE.BoxGeometry(0.26, floorH - 0.28, 1.45);
          dvB.translate(sx, sy + floorH * 0.5, -d / 2 + 0.55);
          slabParts.push(dvB);
        }
      }
    }
    const slabsM = new THREE.Mesh(mergeBasicGeometries(THREE, slabParts), warmStoneMat);
    slabsM.castShadow = slabsM.receiveShadow = true;
    hi.add(slabsM);
    const railsM = new THREE.Mesh(mergeBasicGeometries(THREE, railParts), railingGlassMat);
    hi.add(railsM);

    // Podium base + ground planters
    const pod = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, podiumH, d - 1.2), warmStoneMat);
    pod.position.y = podiumH / 2;
    pod.castShadow = pod.receiveShadow = true;
    hi.add(pod);
    const planter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.65, 1.2), grassMat);
    planter.position.set(0, 0.35, d / 2 + 0.45);
    hi.add(planter);
    addRooftopMechanical(hi, totalH, w, d);

  } else if (style === 'commercial_terracotta') {
    // Typology 3: Warm Terracotta / Architectural Masonry with Deep Carved 3D Openings
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.9, actualUpperH - 0.2, d - 0.9), darkGlassMat);
    core.position.y = podiumH + actualUpperH / 2;
    hi.add(core);

    const fGeo = buildPerforatedWall(w, actualUpperH, 0.52, colsX, 0.66, 0.58);
    const sGeo = buildPerforatedWall(d, actualUpperH, 0.52, colsZ, 0.66, 0.58);
    for (const [geo, px, pz, ry] of [
      [fGeo, 0, d / 2 - 0.26, 0], [fGeo, 0, -d / 2 + 0.26, 0],
      [sGeo, w / 2 - 0.26, 0, Math.PI / 2], [sGeo, -w / 2 + 0.26, 0, Math.PI / 2]
    ]) {
      const m = new THREE.Mesh(geo, terracottaMat);
      m.position.set(px, podiumH, pz);
      m.rotation.y = ry;
      m.castShadow = m.receiveShadow = true;
      hi.add(m);
    }
    const ledgeParts = [];
    for (let f = 0; f <= floors; f++) {
      const lg = new THREE.BoxGeometry(w + 0.72, 0.26, d + 0.72);
      lg.translate(0, podiumH + f * floorH, 0);
      ledgeParts.push(lg);
    }
    const ledges = new THREE.Mesh(mergeBasicGeometries(THREE, ledgeParts), warmStoneMat);
    ledges.castShadow = ledges.receiveShadow = true;
    hi.add(ledges);

    const lobby = new THREE.Mesh(new THREE.BoxGeometry(w - 2.2, podiumH, d - 2.2), darkGlassMat);
    lobby.position.y = podiumH / 2;
    hi.add(lobby);
    const colParts = [];
    const cBase = new THREE.BoxGeometry(0.65, podiumH, 0.65);
    for (let i = 0; i <= colsX; i++) {
      const cx = -w / 2 + 0.7 + (i / colsX) * (w - 1.4);
      for (const cz of [-d / 2 + 0.7, d / 2 - 0.7]) {
        const cg = cBase.clone(); cg.translate(cx, podiumH / 2, cz); colParts.push(cg);
      }
    }
    cBase.dispose();
    const colsM = new THREE.Mesh(mergeBasicGeometries(THREE, colParts), warmStoneMat);
    colsM.castShadow = colsM.receiveShadow = true;
    hi.add(colsM);
    addRooftopMechanical(hi, totalH, w, d);

  } else if (style === 'modernist_pilotis') {
    // Typology 4: Brasília Modernist Superquadra Block on Sculptural Cylindrical Pilotis + Sun Louvers
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.85, actualUpperH - 0.15, d - 0.85), blueGlassMat);
    core.position.y = podiumH + actualUpperH / 2;
    hi.add(core);

    const fGeo = buildPerforatedWall(w, actualUpperH, 0.44, colsX, 0.76, 0.56);
    const sGeo = buildPerforatedWall(d, actualUpperH, 0.44, colsZ, 0.72, 0.56);
    for (const [geo, px, pz, ry] of [
      [fGeo, 0, d / 2 - 0.22, 0], [fGeo, 0, -d / 2 + 0.22, 0],
      [sGeo, w / 2 - 0.22, 0, Math.PI / 2], [sGeo, -w / 2 + 0.22, 0, Math.PI / 2]
    ]) {
      const m = new THREE.Mesh(geo, concreteMat);
      m.position.set(px, podiumH, pz);
      m.rotation.y = ry;
      m.castShadow = m.receiveShadow = true;
      hi.add(m);
    }
    // Generous cantilevered modernist roof eaves & slab overhang
    const overhangParts = [];
    for (let f = 0; f <= floors; f++) {
      const extra = f === floors ? 1.85 : 0.75;
      const lg = new THREE.BoxGeometry(w + extra, f === floors ? 0.42 : 0.24, d + extra);
      lg.translate(0, podiumH + f * floorH, 0);
      overhangParts.push(lg);
    }
    const overhangs = new THREE.Mesh(mergeBasicGeometries(THREE, overhangParts), offWhiteMat);
    overhangs.castShadow = overhangs.receiveShadow = true;
    hi.add(overhangs);

    // Open modernist pilotis colonnade + small recessed glass stair core
    const stairCore = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, podiumH, d * 0.52), darkGlassMat);
    stairCore.position.y = podiumH / 2;
    hi.add(stairCore);

    const pParts = [];
    const pilGeo = new THREE.CylinderGeometry(0.38, 0.44, podiumH, 12);
    for (let i = 0; i <= colsX; i++) {
      const cx = -w / 2 + 1.2 + (i / colsX) * (w - 2.4);
      for (const cz of [-d / 2 + 1.4, 0, d / 2 - 1.4]) {
        const cg = pilGeo.clone(); cg.translate(cx, podiumH / 2, cz); pParts.push(cg);
      }
    }
    pilGeo.dispose();
    const pilotis = new THREE.Mesh(mergeBasicGeometries(THREE, pParts), concreteMat);
    pilotis.castShadow = pilotis.receiveShadow = true;
    hi.add(pilotis);
    addRooftopMechanical(hi, totalH, w, d);

  } else {
    // Typology 5: Stepped Mid-Rise with Upper Setback Terrace, Garden Bed & Pitched Roof Crown
    const lowerFloors = Math.max(2, Math.floor(floors * 0.65));
    const lowerH = lowerFloors * floorH;
    const upperSetH = Math.max(floorH, actualUpperH - lowerH);

    const lowerCore = new THREE.Mesh(new THREE.BoxGeometry(w - 0.85, lowerH, d - 0.85), darkGlassMat);
    lowerCore.position.y = podiumH + lowerH / 2;
    hi.add(lowerCore);

    const lfGeo = buildPerforatedWall(w, lowerH, 0.42, colsX, 0.68, 0.56);
    const lsGeo = buildPerforatedWall(d, lowerH, 0.42, colsZ, 0.68, 0.56);
    // Clip height visually by only building lowerH walls
    const lFront = new THREE.Mesh(lfGeo, warmStoneMat);
    lFront.position.set(0, podiumH, d / 2 - 0.21);
    lFront.castShadow = lFront.receiveShadow = true;
    hi.add(lFront);
    const lBack = new THREE.Mesh(lfGeo, warmStoneMat);
    lBack.position.set(0, podiumH, -d / 2 + 0.21);
    lBack.castShadow = lBack.receiveShadow = true;
    hi.add(lBack);
    const lRight = new THREE.Mesh(lsGeo, warmStoneMat);
    lRight.rotation.y = Math.PI / 2;
    lRight.position.set(w / 2 - 0.21, podiumH, 0);
    lRight.castShadow = lRight.receiveShadow = true;
    hi.add(lRight);
    const lLeft = new THREE.Mesh(lsGeo, warmStoneMat);
    lLeft.rotation.y = Math.PI / 2;
    lLeft.position.set(-w / 2 + 0.21, podiumH, 0);
    lLeft.castShadow = lLeft.receiveShadow = true;
    hi.add(lLeft);

    // Podium base
    const pod = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, podiumH, d - 0.4), concreteMat);
    pod.position.y = podiumH / 2;
    pod.castShadow = pod.receiveShadow = true;
    hi.add(pod);

    // Stepped terrace roof garden + upper setback pavilion
    const terraceY = podiumH + lowerH;
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.35, d + 0.5), offWhiteMat);
    terrace.position.y = terraceY;
    terrace.receiveShadow = true;
    hi.add(terrace);
    const garden = new THREE.Mesh(new THREE.BoxGeometry(w - 1.8, 0.28, d - 1.8), grassMat);
    garden.position.y = terraceY + 0.25;
    hi.add(garden);

    const uw = w * 0.72, ud = d * 0.72;
    const uBody = new THREE.Mesh(new THREE.BoxGeometry(uw, upperSetH, ud), offWhiteMat);
    uBody.position.y = terraceY + upperSetH / 2;
    uBody.castShadow = uBody.receiveShadow = true;
    hi.add(uBody);
    const uBand = new THREE.Mesh(new THREE.BoxGeometry(uw + 0.14, upperSetH * 0.52, ud + 0.14), blueGlassMat);
    uBand.position.y = terraceY + upperSetH * 0.56;
    hi.add(uBand);

    // Sloped architectural hip/ridge roof cap (ExtrudeGeometry gable)
    const roofS = new THREE.Shape();
    roofS.moveTo(-ud / 2 - 0.4, 0);
    roofS.lineTo(ud / 2 + 0.4, 0);
    roofS.lineTo(0, 2.2);
    roofS.closePath();
    const roofG = new THREE.ExtrudeGeometry(roofS, { depth: uw + 0.8, bevelEnabled: false });
    roofG.rotateY(Math.PI / 2);
    roofG.translate(-uw / 2 - 0.4, terraceY + upperSetH, 0);
    const pitched = new THREE.Mesh(roofG, roofMat);
    pitched.castShadow = true;
    hi.add(pitched);
  }

  lod.addLevel(hi, 0);

  // LOD 1 (> 340m): Clean architectural mass with dark window band (never blank ugly grey box)
  const lo = new THREE.Group();
  const simpleMat = style === 'commercial_terracotta' ? terracottaMat : style === 'corporate_glass' ? blueGlassMat : concreteMat;
  const loM = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), simpleMat);
  loM.position.y = totalH / 2;
  loM.receiveShadow = true;
  lo.add(loM);
  lod.addLevel(lo, 340);

  // Buildings outside the ±104m shadow frustum do not need to submit shadow-pass draw calls
  if (Math.hypot(x, z) > 105) {
    hi.traverse((obj) => { if (obj.isMesh) obj.castShadow = false; });
  }

  lod.position.set(x, 0, z);
  lod.rotation.y = rotY;
  return lod;
}

/* ============================================================================
   3. Z-FIGHTING-FREE ROAD NETWORK, ROUNDED CURBS, ADA RAMPS & TRAFFIC LIGHTS
   ============================================================================ */

export function buildRoundedParcelSidewalk(THREE, { w, d, radius = 4.2, thickness = 0.24, mat }) {
  const hw = w * 0.5, hd = d * 0.5, r = Math.min(radius, hw * 0.3, hd * 0.3);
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
    depth: thickness, curveSegments: 6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1
  });
  geo.rotateX(-Math.PI / 2);
  assignBoxProjectedUVs(THREE, geo, 0.14);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a single coplanar-free road grid (ZERO overlapping boxes at intersections!),
 * rounded corner sidewalks with accessibility ramps & tactile paving, crosswalks,
 * gooseneck LED streetlamps, signage, and live controllable traffic lights.
 */
export function buildUrbanRoadNetwork(THREE, mats, { includeProceduralSignals = true } = {}) {
  const group = new THREE.Group();
  group.name = 'RoadAndMobilityNetwork';

  const { asphaltMat, sidewalkMat, curbMat, paintMat, darkSteelMat } = mats;
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72 });
  const signBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.18 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5d6, emissiveIntensity: 0.38 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6243, roughness: 0.78 });

  // 1. Seamless Asphalt Road Network Plane at y = -0.10 (ZERO intersection Z-fighting!)
  // Covers the urban street grid cleanly while sidewalks & outer blocks sit at y = 0.01..0.04 above it.
  const roadPlane = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), asphaltMat);
  roadPlane.rotation.x = -Math.PI / 2;
  roadPlane.position.y = -0.10;
  roadPlane.receiveShadow = true;
  group.add(roadPlane);

  // 2. Surrounding Urban Block Sidewalk Islands (elevated cleanly to y = +0.02 with rounded corners!)
  // East Avenue occupies X in [42.2, 55.8] (center 49.0, width 13.6)
  // West Avenue occupies X in [-51.7, -40.3] (center -46.0, width 11.4)
  // South Avenue occupies Z in [52.8, 65.2] (center 59.0, width 12.4)
  // North Avenue occupies Z in [-61.7, -50.3] (center -56.0, width 11.4)
  const blockSpecs = [
    // East outer blocks
    { x: 166, z: 1,    w: 220, d: 103, r: 5.5 },
    { x: 166, z: -172, w: 220, d: 220, r: 5.5 },
    { x: 166, z: 175,  w: 220, d: 220, r: 5.5 },
    // West outer blocks
    { x: -162, z: 1,    w: 220, d: 103, r: 5.5 },
    { x: -162, z: -172, w: 220, d: 220, r: 5.5 },
    { x: -162, z: 175,  w: 220, d: 220, r: 5.5 },
    // North & South central blocks (aligned with Clinic parcel X in [-40.3, 42.2])
    { x: 0.95, z: -172, w: 82.5, d: 220, r: 5.5 },
    { x: 0.95, z: 175,  w: 82.5, d: 220, r: 5.5 }
  ];
  for (const b of blockSpecs) {
    const island = buildRoundedParcelSidewalk(THREE, { w: b.w, d: b.d, radius: b.r, thickness: 0.14, mat: sidewalkMat });
    island.position.set(b.x, -0.10, b.z);
    group.add(island);
  }

  // Dedicated Perimeter Sidewalk Ring around Clinic Parcel (X in [-40.3, 42.2], Z in [-50.3, 52.8])
  // Built with a real Shape hole for the interior construction lot so earthworks, turf & plaza are never occluded!
  {
    const pw = 82.5, pd = 103.1, hw = pw * 0.5, hd = pd * 0.5, r = 5.5;
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r); s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd); s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r); s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const iw = 37.8, id = 48.0; // Interior lot opening matching hoarding/parcel bounds
    const hole = new THREE.Path();
    hole.moveTo(-iw, -id); hole.lineTo(iw, -id);
    hole.lineTo(iw, id); hole.lineTo(-iw, id);
    hole.closePath();
    s.holes.push(hole);

    const walkGeo = new THREE.ExtrudeGeometry(s, {
      depth: 0.14, curveSegments: 6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1
    });
    walkGeo.rotateX(-Math.PI / 2);
    assignBoxProjectedUVs(THREE, walkGeo, 0.14);
    const parcelWalk = new THREE.Mesh(walkGeo, sidewalkMat);
    parcelWalk.position.set(0.95, -0.10, 1.25);
    parcelWalk.receiveShadow = true;
    group.add(parcelWalk);
  }

  // 3. Instanced Granite Curbs, Concrete Gutters & Cast-Iron Storm Drain Inlets (Marco 08 Urban Infrastructure!)
  const gutterMat = new THREE.MeshStandardMaterial({ color: 0x86909d, roughness: 0.88, metalness: 0.04 });
  const grateMat  = new THREE.MeshStandardMaterial({ color: 0x2f3947, roughness: 0.58, metalness: 0.62 });
  const dummy = new THREE.Object3D();

  // Defined granite curb borders & recessed drainage gutters framing all 4 Clinic-block street frontages
  const curbRuns = [
    // [cx, cz, sx, sz] — parcel outer curb lines (topY = +0.065, distinct granite tone vs lighter concrete sidewalk)
    [ 42.10,   1.25, 0.24, 92.0], // East parcel curb (along East Ave)
    [-40.20,   1.25, 0.24, 92.0], // West parcel curb (along West Ave)
    [  0.95,  52.70, 71.5, 0.24], // South parcel curb (along South Ave)
    [  0.95, -50.20, 71.5, 0.24], // North parcel curb (along North Ave)
    // Opposite outer avenue curbs framing the urban street corridor cleanly
    [ 55.90,   1.25, 0.24, 92.0], // East Ave opposite curb
    [-51.80,   1.25, 0.24, 92.0], // West Ave opposite curb
    [  0.95,  65.30, 71.5, 0.24], // South Ave opposite curb
    [  0.95, -61.80, 71.5, 0.24]  // North Ave opposite curb
  ];
  const curbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 1), curbMat, curbRuns.length);
  curbInst.receiveShadow = true;
  curbRuns.forEach(([cx, cz, sx, sz], i) => {
    dummy.position.set(cx, -0.015, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(curbInst);

  // Drainage concrete gutters hugging street curbs (topY = -0.082 cleanly above asphalt -0.10, below road markings -0.065!)
  const gutterRuns = [
    [ 42.45,   1.25, 0.44, 92.0],
    [ 55.55,   1.25, 0.44, 92.0],
    [-40.55,   1.25, 0.44, 92.0],
    [-51.45,   1.25, 0.44, 92.0],
    [  0.95,  53.05, 71.5, 0.44],
    [  0.95,  64.95, 71.5, 0.44],
    [  0.95, -50.55, 71.5, 0.44],
    [  0.95, -61.45, 71.5, 0.44]
  ];
  const gutterInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.036, 1), gutterMat, gutterRuns.length);
  gutterInst.receiveShadow = true;
  gutterRuns.forEach(([gx, gz, sx, sz], i) => {
    dummy.position.set(gx, -0.092, gz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    gutterInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(gutterInst);

  // Cast-iron storm drain grates (bocas-de-lobo) positioned at street gutters near intersections & mid-block
  const grateCoords = [
    [42.48,  42.0, 0], [42.48,  10.0, 0], [42.48, -28.0, 0],
    [55.52,  42.0, 0], [55.52, -28.0, 0],
    [28.0,  53.08, Math.PI / 2], [-18.0, 53.08, Math.PI / 2],
    [28.0, -50.58, Math.PI / 2], [-18.0,-50.58, Math.PI / 2]
  ];
  const grateInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.025, 0.92), grateMat, grateCoords.length);
  grateCoords.forEach(([x, z, ry], i) => {
    dummy.position.set(x, -0.072, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    grateInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(grateInst);

  // 3B. Instanced ADA Accessibility Curb Ramps + Yellow Tactile Paving at Pedestrian Crosswalks (2 draw calls total!)
  const rampCoords = [
    [41.5, 48.0, Math.PI / 2], [56.5, 48.0, -Math.PI / 2],
    [41.5, -3.0, Math.PI / 2], [56.5, -3.0, -Math.PI / 2],
    [38.0, 52.1, 0], [38.0, 65.9, Math.PI],
    [60.0, 52.1, 0], [60.0, 65.9, Math.PI]
  ];
  const rampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.05, 1.35), curbMat, rampCoords.length);
  rampInst.receiveShadow = true;
  const tacInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.025, 0.44), tactileMat, rampCoords.length);
  rampCoords.forEach(([rx, rz, rot], i) => {
    dummy.position.set(rx, 0.015, rz);
    dummy.rotation.set(0.08, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rampInst.setMatrixAt(i, dummy.matrix);

    const sin = Math.sin(rot), cos = Math.cos(rot);
    dummy.position.set(rx - sin * 0.72, 0.058, rz - cos * 0.72);
    dummy.rotation.set(0, rot, 0);
    dummy.updateMatrix();
    tacInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(rampInst, tacInst);

  // 4. Instanced Road Markings (Lane Dashes, Edge Lines, Stop Lines, Zebra Crosswalks — ZERO Z-fighting)
  const stripeTransforms = [];
  const stripeY = -0.075;
  for (let z = -220; z <= 220; z += 9) {
    if (Math.abs(z - 59) < 15 || Math.abs(z + 56) < 13 || Math.abs(z + 3) < 6) continue;
    stripeTransforms.push([49.0, stripeY, z, 0.22, 0.02, 3.8]);
    stripeTransforms.push([-46.0, stripeY, z, 0.22, 0.02, 3.8]);
  }
  for (let x = -220; x <= 220; x += 9) {
    if (Math.abs(x - 49) < 15 || Math.abs(x + 46) < 13) continue;
    stripeTransforms.push([x, stripeY, 59.0, 3.8, 0.02, 0.22]);
    stripeTransforms.push([x, stripeY, -56.0, 3.8, 0.02, 0.22]);
  }
  // Continuous subtle shoulder edge stripes along East & South avenues
  stripeTransforms.push([43.05, stripeY,  -6.0, 0.14, 0.02, 84.0]);
  stripeTransforms.push([54.95, stripeY,  -6.0, 0.14, 0.02, 84.0]);
  stripeTransforms.push([ -2.0, stripeY, 53.65, 68.0, 0.02, 0.14]);
  stripeTransforms.push([ -2.0, stripeY, 64.35, 68.0, 0.02, 0.14]);

  // Zebra crosswalks & stop lines
  for (let i = -4; i <= 4; i++) {
    stripeTransforms.push([49.0 + i * 1.18, stripeY, 48.0, 0.56, 0.02, 3.6]);
    stripeTransforms.push([49.0 + i * 1.18, stripeY, -3.0, 0.56, 0.02, 3.6]);
    stripeTransforms.push([38.0, stripeY, 59.0 + i * 1.18, 3.6, 0.02, 0.56]);
    stripeTransforms.push([60.0, stripeY, 59.0 + i * 1.18, 3.6, 0.02, 0.56]);
  }
  stripeTransforms.push([45.6, stripeY, 44.8, 5.6, 0.02, 0.48]);
  stripeTransforms.push([52.4, stripeY, 70.8, 5.6, 0.02, 0.48]);
  stripeTransforms.push([34.8, stripeY, 62.2, 0.48, 0.02, 5.2]);
  stripeTransforms.push([62.8, stripeY, 55.8, 0.48, 0.02, 5.2]);

  const stripeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paintMat, stripeTransforms.length);
  stripeInst.receiveShadow = true;
  stripeTransforms.forEach(([x, y, z, sx, sy, sz], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    stripeInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(stripeInst);

  // 5. Controllable Intersection Traffic Lights (skipped when real CC0 GLB traffic signals are mounted)
  const tlControllers = [];
  if (includeProceduralSignals) {
    const tlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 5.1, 0),
      new THREE.Vector3(0.45, 5.75, 0),
      new THREE.Vector3(3.4, 5.75, 0)
    ]);
    const tlMastGeo = new THREE.TubeGeometry(tlCurve, 18, 0.095, 8, false);
    const lensGeo = new THREE.CircleGeometry(0.11, 12);

    function spawnTrafficLight(x, z, rotY, axis) {
      const tl = new THREE.Group();
      tl.position.set(x, 0.04, z);
      tl.rotation.y = rotY;
      const mast = new THREE.Mesh(tlMastGeo, darkSteelMat);
      mast.castShadow = true;
      tl.add(mast);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.02, 0.32), darkSteelMat);
      housing.position.set(2.8, 5.45, 0);
      housing.castShadow = true;
      tl.add(housing);

      const redMat = new THREE.MeshBasicMaterial({ color: 0x3b0a0a });
      const ambMat = new THREE.MeshBasicMaterial({ color: 0x3b2c0a });
      const grnMat = new THREE.MeshBasicMaterial({ color: 0x0a3b1c });
      const redL = new THREE.Mesh(lensGeo, redMat); redL.position.set(2.8, 5.75, 0.17);
      const ambL = new THREE.Mesh(lensGeo, ambMat); ambL.position.set(2.8, 5.45, 0.17);
      const grnL = new THREE.Mesh(lensGeo, grnMat); grnL.position.set(2.8, 5.15, 0.17);
      tl.add(redL, ambL, grnL);
      group.add(tl);
      tlControllers.push({ axis, redMat, ambMat, grnMat });
    }

    spawnTrafficLight(41.5, 51.6, 0, 'NS');
    spawnTrafficLight(56.5, 66.4, Math.PI, 'NS');
    spawnTrafficLight(41.5, 66.4, -Math.PI / 2, 'EW');
    spawnTrafficLight(56.5, 51.6, Math.PI / 2, 'EW');
  }

  function setTrafficSignals(nsState, ewState) {
    for (const c of tlControllers) {
      const st = c.axis === 'NS' ? nsState : ewState;
      c.redMat.color.setHex(st === 'red' ? 0xef4444 : 0x2b1212);
      c.ambMat.color.setHex(st === 'amber' ? 0xfacc15 : 0x2b2410);
      c.grnMat.color.setHex(st === 'green' ? 0x22c55e : 0x0e2b18);
    }
  }
  setTrafficSignals('green', 'red');

  // 6. Instanced Curved Gooseneck LED Streetlamps (7 lamps -> ONLY 2 draw calls instead of 28!)
  const lampBaseGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.22, 0), new THREE.Vector2(0.19, 0.28),
    new THREE.Vector2(0.13, 0.55), new THREE.Vector2(0.10, 1.15)
  ], 10);
  const lampCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.0, 0), new THREE.Vector3(0, 5.6, 0),
    new THREE.Vector3(0.15, 6.9, 0), new THREE.Vector3(0.85, 7.45, 0), new THREE.Vector3(1.85, 7.32, 0)
  ]);
  const lampMastGeo = new THREE.TubeGeometry(lampCurve, 16, 0.068, 8, false);
  const headS = new THREE.Shape();
  headS.moveTo(0, 0); headS.quadraticCurveTo(0.36, 0.14, 0.74, 0.04); headS.lineTo(0.72, -0.05); headS.lineTo(0, -0.04); headS.closePath();
  const lampHeadGeo = new THREE.ExtrudeGeometry(headS, { depth: 0.28, bevelEnabled: false });
  lampHeadGeo.translate(1.65, 7.32, -0.14);
  const mergedLampMetalGeo = mergeBasicGeometries(THREE, [lampBaseGeo, lampMastGeo, lampHeadGeo]);
  const lampLedGeo = new THREE.BoxGeometry(0.45, 0.04, 0.20);
  lampLedGeo.translate(2.02, 7.26, 0);

  const lampSpecs = [
    [41.5, -34, 0], [41.5, -14, 0], [41.5, 14, 0], [41.5, 34, 0],
    [-24, 51.8, -Math.PI / 2], [4, 51.8, -Math.PI / 2], [28, 51.8, -Math.PI / 2]
  ];
  const lampMetalInst = new THREE.InstancedMesh(mergedLampMetalGeo, darkSteelMat, lampSpecs.length);
  lampMetalInst.castShadow = true;
  const lampLedInst = new THREE.InstancedMesh(lampLedGeo, ledMat, lampSpecs.length);
  lampSpecs.forEach(([x, z, rotY], i) => {
    dummy.position.set(x, 0.04, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampMetalInst.setMatrixAt(i, dummy.matrix);
    lampLedInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(lampMetalInst, lampLedInst);

  // Instanced Crosswalk Vertical Signage (3 signs -> 3 draw calls instead of 9!)
  const signSpecs = [
    [41.5, 1.8, Math.PI / 2],
    [56.4, -7.8, -Math.PI / 2],
    [41.5, 44.5, Math.PI / 2],
    [35.2, 51.9, 0]
  ];
  const signPoleGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.75, 8); signPoleGeo.translate(0, 1.38, 0);
  const signBoardGeo = new THREE.BoxGeometry(0.58, 0.58, 0.05); signBoardGeo.translate(0, 2.65, 0.03);
  const signInnerGeo = new THREE.BoxGeometry(0.36, 0.36, 0.06); signInnerGeo.rotateZ(Math.PI / 4); signInnerGeo.translate(0, 2.65, 0.035);
  const signPoleInst = new THREE.InstancedMesh(signPoleGeo, darkSteelMat, signSpecs.length);
  signPoleInst.castShadow = true;
  const signBoardInst = new THREE.InstancedMesh(signBoardGeo, signBlueMat, signSpecs.length);
  const signInnerInst = new THREE.InstancedMesh(signInnerGeo, paintMat, signSpecs.length);
  signSpecs.forEach(([x, z, rotY], i) => {
    dummy.position.set(x, 0.04, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    signPoleInst.setMatrixAt(i, dummy.matrix);
    signBoardInst.setMatrixAt(i, dummy.matrix);
    signInnerInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(signPoleInst, signBoardInst, signInnerInst);

  // Reusable plaza furniture factory (benches & illuminated bollards)
  const bollardGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.11, 0), new THREE.Vector2(0.095, 0.72),
    new THREE.Vector2(0.085, 0.85), new THREE.Vector2(0.10, 0.92), new THREE.Vector2(0.0, 0.96)
  ], 12);

  const furniture = {
    spawnBollard(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0.04, z);
      const b = new THREE.Mesh(bollardGeo, darkSteelMat); b.castShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.10, 12), ledMat);
      ring.position.y = 0.78;
      g.add(b, ring);
      return g;
    },
    spawnBench(x, z, rotY = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0.04, z);
      g.rotation.y = rotY;
      for (const lx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.48), curbMat);
        leg.position.set(lx, 0.22, 0); leg.castShadow = true;
        g.add(leg);
      }
      for (const sz of [-0.15, 0, 0.15]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.055, 0.11), woodMat);
        slat.position.set(0, 0.47, sz); slat.castShadow = true;
        g.add(slat);
      }
      return g;
    }
  };

  return { group, setTrafficSignals, furniture };
}

/* ============================================================================
   4. MULTI-SPECIES BOTANICAL VEGETATION (Broadleaf, Palm, Shrubs & Subtle Wind)
   ============================================================================ */

function buildTaperedBranchGeo(THREE, points, rStart, rEnd, tubularSegs = 8, radialSegs = 6) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const verts = [], norms = [], idxs = [];
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const r = rStart + (rEnd - rStart) * t;
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = ca * N.x + sa * B.x, ny = ca * N.y + sa * B.y, nz = ca * N.z + sa * B.z;
      verts.push(center.x + r * nx, center.y + r * ny, center.z + r * nz);
      norms.push(nx, ny, nz);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
      idxs.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  geo.setIndex(idxs);
  return geo;
}

function createOrganicFoliageGeo(THREE, innerHex, outerHex, seedVal = 7) {
  let s = seedVal;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const base = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = base.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const cInner = new THREE.Color(innerHex);
  const cOuter = new THREE.Color(outerHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const lobe = 1.0 + 0.22 * Math.sin(x * 3.6 + y * 2.4) + 0.16 * Math.cos(z * 4.1 - y * 2.9) + 0.08 * (rnd() - 0.5);
    const nx = x * lobe * 1.18, ny = y * lobe * 0.78, nz = z * lobe * 1.18;
    pos.setXYZ(i, nx, ny, nz);
    const sunBias = Math.max(0, Math.min(1, (ny + 0.75) / 1.55)) * 0.65 + (lobe - 0.75) * 0.55;
    tmp.copy(cInner).lerp(cOuter, Math.max(0, Math.min(1, sunBias)));
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  base.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  base.computeVertexNormals();
  return base;
}

export function createVegetationFactory(THREE, maxAniso = 4) {
  const barkPbr = createSmoothPbrSurfaceSet(THREE, {
    baseHex: 0x624c3d, variance: 10, roughBase: 0.94, normalStrength: 0.85, size: 128, repeat: 3, anisotropy: maxAniso, seed: 88
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkPbr.map, normalMap: barkPbr.normalMap, roughnessMap: barkPbr.roughnessMap, roughness: 0.94
  });
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.80, metalness: 0.01 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x4f7f40, roughness: 0.74, metalness: 0.02, side: THREE.DoubleSide });
  const planterStoneMat = new THREE.MeshStandardMaterial({ color: 0xd5dce5, roughness: 0.84 });
  const mulchMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.96 });

  const greenClusterA = createOrganicFoliageGeo(THREE, 0x386132, 0x77ae59, 17);
  const greenClusterB = createOrganicFoliageGeo(THREE, 0x456b38, 0x84b560, 43);
  const oliveCluster = createOrganicFoliageGeo(THREE, 0x445e36, 0x7d9957, 79);
  const ipeCluster = createOrganicFoliageGeo(THREE, 0xb88918, 0xf2c94c, 113); // Iconic Brasília Ipê-amarelo accent

  // Broadleaf bifurcated spline trunk + 4 branches
  const broadleafTrunkGeo = mergeBasicGeometries(THREE, [
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 1.4, -0.05),
      new THREE.Vector3(-0.04, 2.9, 0.06), new THREE.Vector3(0.02, 4.1, 0)
    ], 0.28, 0.11, 8, 7),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(-0.02, 2.5, 0.04), new THREE.Vector3(0.75, 3.4, 0.45), new THREE.Vector3(1.45, 4.15, 0.82)
    ], 0.13, 0.05, 6, 5),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(0.02, 2.7, -0.02), new THREE.Vector3(-0.82, 3.55, 0.35), new THREE.Vector3(-1.38, 4.25, 0.65)
    ], 0.12, 0.045, 6, 5),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(0.0, 2.65, -0.04), new THREE.Vector3(0.35, 3.6, -0.88), new THREE.Vector3(0.65, 4.35, -1.42)
    ], 0.12, 0.045, 6, 5),
    buildTaperedBranchGeo(THREE, [
      new THREE.Vector3(-0.03, 2.9, 0.0), new THREE.Vector3(-0.62, 3.75, -0.78), new THREE.Vector3(-1.05, 4.5, -1.25)
    ], 0.11, 0.04, 6, 5)
  ]);

  // Palm curved trunk & arched parametric frond (ExtrudeGeometry along curved arch)
  const palmTrunkGeo = buildTaperedBranchGeo(THREE, [
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.18, 2.8, 0.08),
    new THREE.Vector3(0.28, 5.6, -0.05), new THREE.Vector3(0.15, 7.6, 0.0)
  ], 0.26, 0.13, 12, 8);
  const frondS = new THREE.Shape();
  frondS.moveTo(0, 0);
  frondS.quadraticCurveTo(1.25, 0.72, 2.65, 0.12);
  frondS.quadraticCurveTo(3.15, -0.22, 3.35, -0.78);
  frondS.quadraticCurveTo(2.45, -0.18, 1.25, 0.28);
  frondS.lineTo(0, -0.08);
  frondS.closePath();
  const palmFrondGeo = new THREE.ExtrudeGeometry(frondS, { depth: 0.04, bevelEnabled: false });
  palmFrondGeo.translate(0, 0, -0.02);

  // Merge 9 arched palm fronds into 1 shared BufferGeometry (9 draw calls -> 1 draw call per palm!)
  const palmFrondParts = [];
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _pos = new THREE.Vector3();
  const _scl = new THREE.Vector3();
  for (let f = 0; f < 9; f++) {
    const fg = palmFrondGeo.clone();
    const a = (f / 9) * Math.PI * 2;
    _e.set(0, a, f % 2 === 0 ? 0.12 : -0.14);
    _q.setFromEuler(_e);
    _pos.set(0, 0, 0);
    _scl.set(0.95 + (f % 3) * 0.1, 1, 1.35);
    _m4.compose(_pos, _q, _scl);
    fg.applyMatrix4(_m4);
    palmFrondParts.push(fg);
  }
  palmFrondGeo.dispose();
  const mergedPalmCrownGeo = mergeBasicGeometries(THREE, palmFrondParts);

  // Merge 6 organic foliage clusters into 1 vertex-colored BufferGeometry per species (-110 draw calls!)
  function buildMergedCanopy(geo1, geo2) {
    const boughs = [
      [0.0,  5.0,  0.0,  1.65, geo1, 0.2],
      [1.35, 4.25, 0.75, 1.25, geo2, 1.5],
      [-1.3, 4.35, 0.6,  1.28, geo1, 2.8],
      [0.65, 4.4, -1.35, 1.22, geo2, 4.1],
      [-1.0, 4.55,-1.15, 1.18, geo1, 5.2],
      [0.25, 5.65,-0.25, 1.15, geo2, 0.9]
    ];
    const parts = boughs.map(([bx, by, bz, bs, geo, rotY]) => {
      const cg = geo.clone();
      _e.set(0, rotY, 0);
      _q.setFromEuler(_e);
      _pos.set(bx, by, bz);
      _scl.setScalar(bs);
      _m4.compose(_pos, _q, _scl);
      cg.applyMatrix4(_m4);
      return cg;
    });
    return mergeBasicGeometries(THREE, parts);
  }

  const canopyBySpecies = {
    broadleaf: buildMergedCanopy(greenClusterA, greenClusterB),
    olive: buildMergedCanopy(oliveCluster, greenClusterB),
    ipe: buildMergedCanopy(ipeCluster, ipeCluster)
  };

  const swayNodes = [];

  function spawnTree(x, z, { species = 'broadleaf', scale = 1.0, variant = 0 } = {}) {
    const lod = new THREE.LOD();

    if (species === 'palm') {
      const hi = new THREE.Group();
      const trunk = new THREE.Mesh(palmTrunkGeo, barkMat);
      trunk.castShadow = trunk.receiveShadow = true;
      hi.add(trunk);

      const crown = new THREE.Mesh(mergedPalmCrownGeo, palmLeafMat);
      crown.position.set(0.15, 7.55, 0);
      crown.castShadow = true;
      hi.add(crown);
      swayNodes.push({ obj: crown, phase: variant * 1.7 + x * 0.1, amp: 0.016 });
      lod.addLevel(hi, 0);

      const lo = new THREE.Group();
      lo.add(new THREE.Mesh(palmTrunkGeo, barkMat));
      const cLo = new THREE.Mesh(greenClusterA, leafMat);
      cLo.position.set(0.15, 7.6, 0);
      cLo.scale.set(2.1, 0.9, 2.1);
      lo.add(cLo);
      lod.addLevel(lo, 190);
    } else {
      const hi = new THREE.Group();
      const trunk = new THREE.Mesh(broadleafTrunkGeo, barkMat);
      trunk.castShadow = trunk.receiveShadow = true;
      hi.add(trunk);

      const canopyGeo = canopyBySpecies[species] || canopyBySpecies.broadleaf;
      const canopy = new THREE.Mesh(canopyGeo, leafMat);
      canopy.castShadow = canopy.receiveShadow = true;
      hi.add(canopy);
      swayNodes.push({ obj: canopy, phase: variant * 1.3 + z * 0.08, amp: 0.010 });
      lod.addLevel(hi, 0);

      const lo = new THREE.Group();
      lo.add(new THREE.Mesh(broadleafTrunkGeo, barkMat));
      const geo1 = species === 'ipe' ? ipeCluster : species === 'olive' ? oliveCluster : greenClusterA;
      const cMain = new THREE.Mesh(geo1, leafMat);
      cMain.position.set(0, 4.8, 0);
      cMain.scale.setScalar(2.25);
      lo.add(cMain);
      lod.addLevel(lo, 190);
    }

    lod.position.set(x, 0.04, z);
    lod.rotation.y = (variant * 1.17) % (Math.PI * 2);
    lod.scale.setScalar(scale);
    return lod;
  }

  function spawnPlanterBed(x, z, w, d) {
    const g = new THREE.Group();
    g.position.set(x, 0.04, z);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), planterStoneMat);
    rim.position.y = 0.18;
    rim.castShadow = rim.receiveShadow = true;
    g.add(rim);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.32, 0.38, d - 0.32), mulchMat);
    soil.position.y = 0.20;
    g.add(soil);

    const shrubCount = Math.max(2, Math.round(Math.max(w, d) / 1.55));
    for (let i = 0; i < shrubCount; i++) {
      const t = shrubCount === 1 ? 0 : -0.4 + (i / (shrubCount - 1)) * 0.8;
      const sx = w >= d ? t * w : 0;
      const sz = d > w ? t * d : 0;
      const bush = new THREE.Mesh(i % 2 === 0 ? greenClusterB : oliveCluster, leafMat);
      bush.position.set(sx, 0.56, sz);
      bush.scale.set(0.55 + (i % 2) * 0.12, 0.45, 0.55 + (i % 3) * 0.08);
      bush.castShadow = bush.receiveShadow = true;
      g.add(bush);
    }
    return g;
  }

  function updateWind(simTime, reducedMotion) {
    if (reducedMotion) return;
    for (const node of swayNodes) {
      node.obj.rotation.z = Math.sin(simTime * 1.25 + node.phase) * node.amp;
      node.obj.rotation.x = Math.cos(simTime * 0.92 + node.phase * 1.3) * node.amp * 0.65;
    }
  }

  return { spawnTree, spawnPlanterBed, updateWind };
}
