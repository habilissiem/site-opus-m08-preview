/**
 * OPUS Ecosystem — Dynamic Construction Site, Articulated Machinery,
 * Urban Traffic Fleet & Animated Scale-Human Workers
 *
 * Strictly positioned outside CLINIC_PROTECTED world bounds:
 *   Clinic footprint: X in [-28.27, +28.27], Z in [-38.96, +38.96] (core Z <= +22).
 *   Zero overlap with protected Clinic geometry, materials, or Stage 0 foundations.
 */

/* ---------- Geometry Helpers ---------- */

function createTubeSegmentGeo(THREE, a, b, radius, radialSegs = 6) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegs, 1, false);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

function mergeBasicGeometries(THREE, geoList) {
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

function createLatheWheelPair(THREE, outerR = 0.42, width = 0.24, rimR = 0.24) {
  const hw = width * 0.5;
  const tirePts = [
    new THREE.Vector2(rimR, -hw),
    new THREE.Vector2(outerR - 0.04, -hw),
    new THREE.Vector2(outerR, -hw * 0.72),
    new THREE.Vector2(outerR, hw * 0.72),
    new THREE.Vector2(outerR - 0.04, hw),
    new THREE.Vector2(rimR, hw),
    new THREE.Vector2(rimR, -hw)
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 16);
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(rimR * 1.02, rimR * 1.02, width * 0.84, 14);
  rimGeo.rotateZ(Math.PI / 2);

  // Subtle spoke indicator bar so wheel rotation is visibly readable in motion
  const hubGeo = new THREE.BoxGeometry(width * 0.92, rimR * 1.55, 0.045);
  return { tireGeo, rimGeo, hubGeo };
}

function createSafetySignTexture(THREE, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#6c1fd6';
  ctx.fillRect(0, 0, 512, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('OPUS SYNCBUILD 4D · CANTEIRO SEGURO', 22, 36);

  // Yellow caution strip
  ctx.fillStyle = '#eab308';
  ctx.fillRect(20, 74, 472, 40);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('USO OBRIGATÓRIO DE EPI · VEL. MÁX. 10 KM/H', 32, 102);

  // EPI circular blue badges
  const badges = [
    { x: 96, lbl: 'CAPACETE' },
    { x: 256, lbl: 'COLETE' },
    { x: 416, lbl: 'BOTAS' }
  ];
  for (const b of badges) {
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(b.x, 174, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.lbl, b.x, 228);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(b.lbl, b.x, 234);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  return tex;
}

function createAggregateMoundGeo(THREE, radiusX, radiusZ, height, seed = 19) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const geo = new THREE.ConeGeometry(1.0, height, 18, 5);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = y / height;
    const ripple = 1 + 0.14 * Math.sin(x * 5 + z * 4) + 0.08 * (rnd() - 0.5);
    const smoothTop = t > 0.85 ? 0.92 : 1.0;
    pos.setXYZ(i, x * radiusX * ripple, y * smoothTop, z * radiusZ * ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
   1. CONSTRUCTION SITE (100% Exterior to CLINIC_PROTECTED)
   ============================================================================ */

export function buildConstructionSite(THREE, mats, maxAniso = 4) {
  const root = new THREE.Group();
  root.name = 'CONSTRUCTION_SITE';

  const {
    earthMat, gravelMat, concreteMat, rebarMat, pipeMat, conduitMat, ironMat,
    woodMat, hoardingMat, opusStripeMat, darkSteelMat, glassMat, yellowMat, paintMat
  } = mats;

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd7b98b, roughness: 0.95, metalness: 0.0 });
  const crushedMat = new THREE.MeshStandardMaterial({ color: 0x8f969f, roughness: 0.94, metalness: 0.04 });
  const blockMat = new THREE.MeshStandardMaterial({ color: 0xb96846, roughness: 0.88, metalness: 0.02 });
  const pvcWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.48, metalness: 0.08 });
  const bluePipeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.12 });
  const toiletMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.46, metalness: 0.08 });
  const toiletRoofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.46 });
  const safetyOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });
  const containerBlueMat = new THREE.MeshStandardMaterial({ color: 0x2b3c54, roughness: 0.52, metalness: 0.36 });
  const containerSlateMat = new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.54, metalness: 0.34 });
  const roofSheetMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.56, metalness: 0.42 });

  // --- A. Site Earthwork Surface (Displaced BufferGeometry, non-intrusive around Clinic) ---
  const earthworkGroup = new THREE.Group();
  earthworkGroup.name = 'SiteEarthwork';
  root.add(earthworkGroup);

  const ewGeo = new THREE.PlaneGeometry(75, 95, 42, 52);
  ewGeo.rotateX(-Math.PI / 2);
  const pos = ewGeo.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  const cSoil = new THREE.Color(0xc4a787);
  const cCompacted = new THREE.Color(0xa98d6f);
  const cGravel = new THREE.Color(0xa9a8a3);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Gentle external grading + compacted gravel lane along East & South logistics yard
    const onEastLane = x > 27.5 && x < 37.5 && z > -20 && z < 44;
    const onSouthYard = z > 27.5 && z < 46.5 && x > -34 && x < 36;
    const underClinicCore = Math.abs(x) < 26.5 && z > -36.5 && z < 23.5;

    let y = 0.01;
    if (underClinicCore) {
      // Slightly recessed clean crushed-stone sub-base beneath protected Clinic footprint (no clipping!)
      y = -0.06;
      tmpC.copy(cGravel);
    } else if (onEastLane || onSouthYard) {
      y = 0.02 + Math.sin(x * 0.25) * Math.cos(z * 0.22) * 0.025;
      // Subtle wheel-track compaction darkening along truck access & staging paths
      const track = Math.exp(-Math.pow((x - 32.8) * 0.7, 2)) + Math.exp(-Math.pow((z - 34.5) * 0.55, 2));
      tmpC.copy(cCompacted).lerp(cGravel, Math.min(0.72, track * 0.48 + 0.20));
    } else {
      const micro = Math.sin(x * 0.22) * Math.cos(z * 0.19) * 0.06;
      y = 0.03 + micro;
      tmpC.copy(cSoil).lerp(cCompacted, Math.max(0, Math.min(1, 0.35 + micro * 3)));
    }
    pos.setY(i, y);
    cols[i * 3] = tmpC.r;
    cols[i * 3 + 1] = tmpC.g;
    cols[i * 3 + 2] = tmpC.b;
  }
  ewGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  ewGeo.computeVertexNormals();

  const ewMat = earthMat.clone();
  ewMat.vertexColors = true;
  ewMat.color = new THREE.Color(0xffffff);
  const ewMesh = new THREE.Mesh(ewGeo, ewMat);
  ewMesh.position.set(0.5, 0, 1);
  ewMesh.receiveShadow = true;
  earthworkGroup.add(ewMesh);

  // Beveled compacted-gravel entry apron at East gate (ExtrudeGeometry)
  const apronShape = new THREE.Shape();
  apronShape.moveTo(-4.8, 0);
  apronShape.lineTo(4.8, 0);
  apronShape.lineTo(4.4, 0.09);
  apronShape.lineTo(-4.4, 0.09);
  apronShape.closePath();
  const apronGeo = new THREE.ExtrudeGeometry(apronShape, { depth: 18, bevelEnabled: false });
  apronGeo.rotateY(Math.PI / 2);
  const apron = new THREE.Mesh(apronGeo, gravelMat);
  apron.position.set(27.0, -0.05, 19.0);
  apron.receiveShadow = true;
  earthworkGroup.add(apron);

  // --- B. Mobilization: Modular Hoarding, Sliding Access Gate, Guardhouse, Offices, Canteen & Toilets ---
  const mobGroup = new THREE.Group();
  mobGroup.name = 'SiteMobilization';
  root.add(mobGroup);

  function addHoardingRun(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const run = new THREE.Group();
    run.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
    run.rotation.y = angle;

    // Concrete kick curb + white corrugated wall + OPUS purple band + top cap rail
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, len), concreteMat);
    curb.position.y = 0.12;
    curb.castShadow = curb.receiveShadow = true;
    run.add(curb);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, len), hoardingMat);
    wall.position.y = 1.24;
    wall.castShadow = wall.receiveShadow = true;
    run.add(wall);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, len), opusStripeMat);
    stripe.position.y = 1.88;
    run.add(stripe);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, len), darkSteelMat);
    rail.position.y = 2.34;
    run.add(rail);

    const postCount = Math.max(2, Math.floor(len / 4.2));
    const postGeo = new THREE.BoxGeometry(0.18, 2.42, 0.10);
    const posts = new THREE.InstancedMesh(postGeo, darkSteelMat, postCount + 1);
    const d = new THREE.Object3D();
    for (let i = 0; i <= postCount; i++) {
      d.position.set(0, 1.21, -len * 0.5 + (i / postCount) * len);
      d.updateMatrix();
      posts.setMatrixAt(i, d.matrix);
    }
    run.add(posts);
    mobGroup.add(run);
  }

  addHoardingRun(-37.8, -47.2, 38.6, -47.2); // North
  addHoardingRun(-37.8, 49.0, 38.6, 49.0);   // South
  addHoardingRun(-37.8, -47.2, -37.8, 49.0); // West
  addHoardingRun(38.6, -47.2, 38.6, 12.2);   // East North of Gate
  addHoardingRun(38.6, 24.4, 38.6, 49.0);    // East South of Gate

  // Sliding steel gate leaf (parked open along hoarding) + gate portals
  for (const gz of [12.3, 24.3]) {
    const portal = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.85, 0.36), opusStripeMat);
    portal.position.set(38.6, 1.425, gz);
    portal.castShadow = true;
    mobGroup.add(portal);
  }
  const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 10.6), darkSteelMat);
  gateLeaf.position.set(38.2, 1.15, 6.2);
  gateLeaf.castShadow = true;
  mobGroup.add(gateLeaf);

  // Guardhouse (Guarita) with sloped roof, glazed booth & articulated striped boom barrier
  const guarita = new THREE.Group();
  guarita.position.set(36.2, 0, 26.8);
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 2.6), hoardingMat);
  gBase.position.y = 0.525;
  gBase.castShadow = gBase.receiveShadow = true;
  guarita.add(gBase);
  const gGlass = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.18, 2.42), glassMat);
  gGlass.position.y = 1.62;
  guarita.add(gGlass);
  // Corner mullions
  for (const sx of [-1.24, 1.24]) {
    for (const sz of [-1.24, 1.24]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.22, 0.12), darkSteelMat);
      m.position.set(sx, 1.62, sz);
      guarita.add(m);
    }
  }
  const gRoofShape = new THREE.Shape();
  gRoofShape.moveTo(-1.75, 0);
  gRoofShape.lineTo(1.75, 0);
  gRoofShape.lineTo(1.75, 0.24);
  gRoofShape.lineTo(-1.75, 0.44);
  gRoofShape.closePath();
  const gRoofGeo = new THREE.ExtrudeGeometry(gRoofShape, { depth: 3.3, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
  gRoofGeo.translate(0, 0, -1.65);
  const gRoof = new THREE.Mesh(gRoofGeo, darkSteelMat);
  gRoof.position.y = 2.22;
  gRoof.castShadow = true;
  guarita.add(gRoof);

  // Boom barrier post & animated arm
  const barrierPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 0.32), yellowMat);
  barrierPost.position.set(1.4, 0.525, -2.3);
  barrierPost.castShadow = true;
  guarita.add(barrierPost);
  const barrierPivot = new THREE.Group();
  barrierPivot.position.set(1.4, 0.92, -2.3);
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8), i % 2 === 0 ? redStripeMat : paintMat);
    seg.rotation.x = Math.PI / 2;
    seg.position.z = -(i + 0.5) * 0.72;
    barrierPivot.add(seg);
  }
  guarita.add(barrierPivot);
  mobGroup.add(guarita);

  // Double-Deck Engineering Office Containers + Exterior Steel Staircase + HVAC Condensers
  const ribTemplate = [];
  for (let rx = -3.0; rx <= 3.0; rx += 0.6) {
    const r = new THREE.BoxGeometry(0.07, 2.25, 2.82);
    r.translate(rx, 1.22, 0);
    ribTemplate.push(r);
  }
  const mergedRibsGeo = mergeBasicGeometries(THREE, ribTemplate);

  function buildSiteContainer(x, y, z, mat) {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.65, 2.75), mat);
    body.position.y = 1.325;
    body.castShadow = body.receiveShadow = true;
    cg.add(body);
    cg.add(new THREE.Mesh(mergedRibsGeo, mat));

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(6.95, 0.24, 2.86), opusStripeMat);
    fascia.position.y = 2.54;
    cg.add(fascia);

    // Framed glazed windows
    for (const wx of [-1.7, 1.7]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.12, 2.84), darkSteelMat);
      frame.position.set(wx, 1.48, 0);
      cg.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.96, 2.87), glassMat);
      pane.position.set(wx, 1.48, 0);
      cg.add(pane);
    }
    // Side HVAC condenser unit
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.85), hoardingMat);
    hvac.position.set(3.62, 1.55, 0.4);
    cg.add(hvac);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10), darkSteelMat);
    fan.rotation.z = Math.PI / 2;
    fan.position.set(3.84, 1.55, 0.4);
    cg.add(fan);
    return cg;
  }

  mobGroup.add(buildSiteContainer(12.2, 0, 42.8, containerBlueMat));
  mobGroup.add(buildSiteContainer(20.2, 0, 42.8, containerSlateMat));
  mobGroup.add(buildSiteContainer(16.2, 2.66, 42.8, containerBlueMat)); // 2nd deck engineering command room

  // Exterior steel staircase & landing leading to 2nd deck container
  const stairGroup = new THREE.Group();
  stairGroup.position.set(16.2, 0, 40.3);
  const landing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 1.35), darkSteelMat);
  landing.position.set(0, 2.66, 0.45);
  landing.castShadow = true;
  stairGroup.add(landing);
  for (let s = 0; s < 12; s++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.28), darkSteelMat);
    tread.position.set(-4.1 + s * 0.28, (s + 1) * 0.22, 0.45);
    tread.castShadow = true;
    stairGroup.add(tread);
  }
  const railParts = [
    createTubeSegmentGeo(THREE, new THREE.Vector3(-4.1, 1.0, -0.15), new THREE.Vector3(-0.7, 3.65, -0.15), 0.032, 6),
    createTubeSegmentGeo(THREE, new THREE.Vector3(-4.1, 1.0, 1.05), new THREE.Vector3(-0.7, 3.65, 1.05), 0.032, 6),
    createTubeSegmentGeo(THREE, new THREE.Vector3(-3.55, 3.65, -0.15), new THREE.Vector3(3.55, 3.65, -0.15), 0.032, 6)
  ];
  for (const gx of [-3.5, -1.2, 1.2, 3.5]) {
    railParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(gx, 2.66, -0.15), new THREE.Vector3(gx, 3.65, -0.15), 0.028, 6));
  }
  stairGroup.add(new THREE.Mesh(mergeBasicGeometries(THREE, railParts), yellowMat));
  mobGroup.add(stairGroup);

  // Covered Workers' Canteen & Warehouse Pavilion (Área de Vivência + Almoxarifado)
  const pavilion = new THREE.Group();
  pavilion.position.set(-13.5, 0, 43.0);
  const pavSlab = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.16, 6.2), concreteMat);
  pavSlab.position.y = 0.08;
  pavSlab.receiveShadow = true;
  pavilion.add(pavSlab);
  // Enclosed warehouse half (left)
  const almox = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.0, 5.4), hoardingMat);
  almox.position.set(-4.2, 1.58, 0);
  almox.castShadow = almox.receiveShadow = true;
  pavilion.add(almox);
  // Open canteen columns (right) + wooden tables/benches
  for (const px of [0.2, 3.8, 7.4]) {
    for (const pz of [-2.6, 2.6]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.1, 8), darkSteelMat);
      col.position.set(px, 1.62, pz);
      col.castShadow = true;
      pavilion.add(col);
    }
  }
  for (const tx of [2.1, 5.5]) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.9), woodMat);
    tbl.position.set(tx, 0.85, 0);
    pavilion.add(tbl);
    for (const bz of [-0.72, 0.72]) {
      const bn = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.34), woodMat);
      bn.position.set(tx, 0.48, bz);
      pavilion.add(bn);
    }
  }
  // Pitched corrugated steel canopy roof (ExtrudeGeometry)
  const pRoofS = new THREE.Shape();
  pRoofS.moveTo(-3.5, 0);
  pRoofS.lineTo(3.5, 0.42);
  pRoofS.lineTo(3.5, 0.56);
  pRoofS.lineTo(-3.5, 0.14);
  pRoofS.closePath();
  const pRoofGeo = new THREE.ExtrudeGeometry(pRoofS, { depth: 17.0, bevelEnabled: false });
  pRoofGeo.rotateY(Math.PI / 2);
  pRoofGeo.translate(-8.5, 3.08, 0);
  const pRoof = new THREE.Mesh(pRoofGeo, roofSheetMat);
  pRoof.castShadow = pRoof.receiveShadow = true;
  pavilion.add(pRoof);
  mobGroup.add(pavilion);

  // Portable Chemical Toilets (Sanitários Provisórios)
  for (let i = 0; i < 3; i++) {
    const tx = -27.5 - i * 1.55;
    const tg = new THREE.Group();
    tg.position.set(tx, 0, 44.2);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.12, 1.18), toiletMat);
    body.position.y = 1.06;
    body.castShadow = body.receiveShadow = true;
    tg.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.84, 0.24, 4), toiletRoofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 2.24;
    tg.add(cap);
    mobGroup.add(tg);
  }

  // Site Safety Signboard + Traffic Cones (LatheGeometry InstancedMesh) + Zebra Barriers
  const signBoard = new THREE.Group();
  signBoard.position.set(34.5, 0, 10.2);
  signBoard.rotation.y = Math.PI / 2;
  for (const sx of [-1.45, 1.45]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.65, 8), darkSteelMat);
    leg.position.set(sx, 1.325, 0);
    leg.castShadow = true;
    signBoard.add(leg);
  }
  const boardPanel = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.65, 0.08),
    new THREE.MeshStandardMaterial({ map: createSafetySignTexture(THREE, maxAniso), roughness: 0.45 })
  );
  boardPanel.position.y = 2.05;
  boardPanel.castShadow = true;
  signBoard.add(boardPanel);
  mobGroup.add(signBoard);

  // Traffic cones (LatheGeometry) lining the East truck access lane & South yard safety zone
  const conePts = [
    new THREE.Vector2(0.24, 0), new THREE.Vector2(0.24, 0.05),
    new THREE.Vector2(0.18, 0.07), new THREE.Vector2(0.05, 0.68), new THREE.Vector2(0.0, 0.68)
  ];
  const coneGeo = new THREE.LatheGeometry(conePts, 10);
  const coneCoords = [
    [31.5, 12.0], [31.5, 6.0], [31.5, 0.0], [31.5, -6.0],
    [29.5, 29.0], [22.5, 29.0], [14.5, 29.0], [6.5, 29.0], [-2.5, 29.0], [-10.5, 29.0]
  ];
  const conesInst = new THREE.InstancedMesh(coneGeo, safetyOrangeMat, coneCoords.length);
  conesInst.castShadow = true;
  const dummy = new THREE.Object3D();
  coneCoords.forEach(([cx, cz], i) => {
    dummy.position.set(cx, 0, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    conesInst.setMatrixAt(i, dummy.matrix);
  });
  mobGroup.add(conesInst);

  // --- C. Material Storage Bays & Phase-Specific Stockpiles ---
  // 1. Aggregate Bays (Sand & Crushed Stone in Concrete U-Walls — Phases 2 to 9)
  const aggregatesGroup = new THREE.Group();
  aggregatesGroup.name = 'AggregateBays';
  root.add(aggregatesGroup);

  const bayX = -26.5, bayZ = 33.8;
  for (let b = 0; b < 2; b++) {
    const bx = bayX + b * 6.2;
    const backW = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.55, 0.28), concreteMat);
    backW.position.set(bx, 0.775, bayZ + 2.4);
    backW.castShadow = backW.receiveShadow = true;
    aggregatesGroup.add(backW);
    for (const sx of [-2.8, 2.8]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.55, 4.8), concreteMat);
      sideW.position.set(bx + sx, 0.775, bayZ);
      sideW.castShadow = sideW.receiveShadow = true;
      aggregatesGroup.add(sideW);
    }
    const mound = new THREE.Mesh(
      createAggregateMoundGeo(THREE, 2.25, 1.95, 1.65, 31 + b * 17),
      b === 0 ? sandMat : crushedMat
    );
    mound.position.set(bx, 0.0, bayZ + 0.2);
    mound.castShadow = mound.receiveShadow = true;
    aggregatesGroup.add(mound);
  }

  // Trapezoidal Steel Debris Skip Dumpsters (Caçambas Estacionárias via ExtrudeGeometry)
  const skipShape = new THREE.Shape();
  skipShape.moveTo(-1.05, 0);
  skipShape.lineTo(1.05, 0);
  skipShape.lineTo(1.42, 1.22);
  skipShape.lineTo(-1.42, 1.22);
  skipShape.closePath();
  const skipGeo = new THREE.ExtrudeGeometry(skipShape, { depth: 1.72, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
  skipGeo.translate(0, 0, -0.86);
  for (const [sx, sz, rot] of [[28.5, 43.2, 0.12], [-33.5, 34.5, Math.PI / 2]]) {
    const skip = new THREE.Mesh(skipGeo, yellowMat);
    skip.position.set(sx, 0, sz);
    skip.rotation.y = rot;
    skip.castShadow = skip.receiveShadow = true;
    aggregatesGroup.add(skip);
  }

  // 2. Rebar Stockpile & Column Cages (Fundações & Superestrutura)
  const rebarYardGroup = new THREE.Group();
  rebarYardGroup.name = 'RebarStockpile';
  root.add(rebarYardGroup);

  for (const sx of [-11.5, -8.5, -5.5]) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 4.4), woodMat);
    sleeper.position.set(sx, 0.08, 34.2);
    rebarYardGroup.add(sleeper);
  }
  const rodGeo = new THREE.CylinderGeometry(0.028, 0.028, 9.2, 6);
  rodGeo.rotateZ(Math.PI / 2);
  const rodInst = new THREE.InstancedMesh(rodGeo, rebarMat, 36);
  rodInst.castShadow = true;
  let rIdx = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 12; col++) {
      dummy.position.set(-8.5, 0.22 + row * 0.08, 32.5 + col * 0.28);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rodInst.setMatrixAt(rIdx++, dummy.matrix);
    }
  }
  rebarYardGroup.add(rodInst);

  // 3. Formwork & Tubular Steel Shoring Yard (Superestrutura)
  const formworkGroup = new THREE.Group();
  formworkGroup.name = 'FormworkAndShoring';
  root.add(formworkGroup);

  const plyMat = new THREE.MeshStandardMaterial({ color: 0x7c4a32, roughness: 0.72 });
  for (let s = 0; s < 2; s++) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 1.35), plyMat);
    stack.position.set(1.2 + s * 3.1, 0.52, 34.0);
    stack.castShadow = stack.receiveShadow = true;
    formworkGroup.add(stack);
  }
  const propGeo = new THREE.CylinderGeometry(0.032, 0.032, 3.2, 6);
  propGeo.rotateZ(Math.PI / 2);
  const propsInst = new THREE.InstancedMesh(propGeo, redStripeMat, 18);
  propsInst.castShadow = true;
  for (let i = 0; i < 18; i++) {
    dummy.position.set(9.2, 0.16 + Math.floor(i / 6) * 0.1, 32.8 + (i % 6) * 0.16);
    dummy.updateMatrix();
    propsInst.setMatrixAt(i, dummy.matrix);
  }
  formworkGroup.add(propsInst);

  // 4. Masonry Block Pallets & MEP Pipe Racks (Vedações & Instalações)
  const masonryMepGroup = new THREE.Group();
  masonryMepGroup.name = 'MasonryAndMepStockpile';
  root.add(masonryMepGroup);

  for (let p = 0; p < 5; p++) {
    const px = -9.5 + p * 2.15;
    const pal = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 1.35), woodMat);
    pal.position.set(px, 0.07, 34.4);
    masonryMepGroup.add(pal);
    const blocks = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.18, 1.22), blockMat);
    blocks.position.set(px, 0.73, 34.4);
    blocks.castShadow = blocks.receiveShadow = true;
    masonryMepGroup.add(blocks);
  }
  // Stacked MEP pipes (white drainage + blue potable + orange electrical)
  const stockPipeGeo = new THREE.CylinderGeometry(0.11, 0.11, 6.2, 10);
  stockPipeGeo.rotateZ(Math.PI / 2);
  [pvcWhiteMat, bluePipeMat, conduitMat].forEach((pm, row) => {
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(stockPipeGeo, pm);
      m.position.set(4.8, 0.22 + row * 0.24, 33.2 + k * 0.28);
      m.castShadow = true;
      masonryMepGroup.add(m);
    }
  });

  // 5. Finishing Material Crates & Glass Racks (Acabamentos)
  const finishingYardGroup = new THREE.Group();
  finishingYardGroup.name = 'FinishingStockpile';
  root.add(finishingYardGroup);

  const crateMat = new THREE.MeshStandardMaterial({ color: 0xc29b6a, roughness: 0.8 });
  for (let c = 0; c < 4; c++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.12, 1.25), crateMat);
    crate.position.set(-5.5 + c * 2.4, 0.56, 34.5);
    crate.castShadow = crate.receiveShadow = true;
    finishingYardGroup.add(crate);
  }

  // --- D. Perimeter External Utility Infrastructure (strictly OUTSIDE Clinic footprint!) ---
  const perimeterInfraGroup = new THREE.Group();
  perimeterInfraGroup.name = 'PerimeterInfrastructure';
  root.add(perimeterInfraGroup);

  const stormCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-32.2, 0.14, -40),
    new THREE.Vector3(-32.2, 0.14, 28),
    new THREE.Vector3(-25.0, 0.14, 30.2),
    new THREE.Vector3(26.5, 0.14, 30.2),
    new THREE.Vector3(36.5, 0.12, 18.0)
  ]);
  const stormPipe = new THREE.Mesh(new THREE.TubeGeometry(stormCurve, 56, 0.34, 10, false), pipeMat);
  stormPipe.castShadow = stormPipe.receiveShadow = true;
  perimeterInfraGroup.add(stormPipe);

  const waterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(36.5, 0.18, 22.0),
    new THREE.Vector3(31.2, 0.18, 22.0),
    new THREE.Vector3(31.2, 0.18, -16.0)
  ]);
  const waterPipe = new THREE.Mesh(new THREE.TubeGeometry(waterCurve, 28, 0.16, 8, false), bluePipeMat);
  waterPipe.castShadow = true;
  perimeterInfraGroup.add(waterPipe);

  const elecCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(37.0, 0.20, -14.0),
    new THREE.Vector3(32.5, 0.20, -14.0),
    new THREE.Vector3(32.5, 0.20, 4.0)
  ]);
  const elecPipe = new THREE.Mesh(new THREE.TubeGeometry(elecCurve, 22, 0.14, 8, false), conduitMat);
  elecPipe.castShadow = true;
  perimeterInfraGroup.add(elecPipe);

  const mhPts = [
    new THREE.Vector2(0.86, -0.35), new THREE.Vector2(0.86, 0.18),
    new THREE.Vector2(0.52, 0.44), new THREE.Vector2(0.52, 0.52), new THREE.Vector2(0.44, 0.52)
  ];
  const mhGeo = new THREE.LatheGeometry(mhPts, 16);
  const lidGeo = new THREE.CylinderGeometry(0.44, 0.46, 0.06, 16);
  for (const [mx, mz] of [[-32.2, -38], [-32.2, -6], [-32.2, 26], [0, 30.2], [26.5, 30.2], [32.5, -14]]) {
    const mh = new THREE.Mesh(mhGeo, concreteMat);
    mh.position.set(mx, 0, mz);
    mh.castShadow = mh.receiveShadow = true;
    perimeterInfraGroup.add(mh);
    const lid = new THREE.Mesh(lidGeo, ironMat);
    lid.position.set(mx, 0.53, mz);
    perimeterInfraGroup.add(lid);
  }

  return {
    root,
    earthworkGroup,
    mobGroup,
    barrierPivot,
    aggregatesGroup,
    rebarYardGroup,
    formworkGroup,
    masonryMepGroup,
    finishingYardGroup,
    perimeterInfraGroup
  };
}

/* ============================================================================
   2. ARTICULATED CONSTRUCTION MACHINERY & EQUIPMENT
   ============================================================================ */

function buildTruckChassis(THREE, { cabHex, wheelPair, darkSteelMat, chromeMat, glassMat }) {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: cabHex, roughness: 0.36, metalness: 0.32 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.90, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5d6, emissiveIntensity: 0.65 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 0.45 });

  // Heavy steel ladder chassis frame (+Z is forward!)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.34, 7.6), darkSteelMat);
  frame.position.set(0, 0.78, 0);
  frame.castShadow = frame.receiveShadow = true;
  g.add(frame);

  // Sculpted Cab Profile (ExtrudeGeometry with raked aerodynamic windshield)
  const cabS = new THREE.Shape();
  cabS.moveTo(-1.15, 0);
  cabS.lineTo(1.25, 0);
  cabS.lineTo(1.25, 0.85);
  cabS.quadraticCurveTo(1.22, 1.15, 0.88, 1.38);
  cabS.lineTo(0.45, 2.05); // raked windshield
  cabS.quadraticCurveTo(0.32, 2.22, 0.0, 2.22);
  cabS.lineTo(-1.05, 2.22);
  cabS.quadraticCurveTo(-1.18, 2.20, -1.18, 1.98);
  cabS.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabS, {
    depth: 2.15, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2
  });
  cabGeo.translate(0, 0, -1.075);
  cabGeo.rotateY(-Math.PI / 2); // +X becomes +Z forward
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.position.set(0, 0.88, 2.45);
  cab.castShadow = cab.receiveShadow = true;
  g.add(cab);

  // Windshield & side windows
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.88, 0.14), glassMat);
  wind.position.set(0, 2.45, 3.28);
  wind.rotation.x = -0.45;
  g.add(wind);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.78, 1.25), glassMat);
  sideWin.position.set(0, 2.48, 2.38);
  g.add(sideWin);

  // Front grille, chrome bumper, headlights, tail lights & wing mirrors
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.65, 0.12), darkSteelMat);
  grille.position.set(0, 1.52, 3.74);
  g.add(grille);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.28, 0.22), darkSteelMat);
  bumper.position.set(0, 0.92, 3.78);
  g.add(bumper);
  for (const hx of [-0.88, 0.88]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headlightMat);
    hl.position.set(hx, 1.18, 3.78);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.08), tailMat);
    tl.position.set(hx, 0.88, -3.82);
    g.add(tl);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.16), darkSteelMat);
    mirror.position.set(hx * 1.46, 2.48, 3.15);
    g.add(mirror);
  }

  // 6 Rotating LatheGeometry Wheels (1 front axle + 2 rear tandem axles)
  const wheels = [];
  for (const wz of [2.55, -1.65, -2.85]) {
    for (const wx of [-1.14, 1.14]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.48, wz);
      const t = new THREE.Mesh(wheelPair.tireGeo, tireMat);
      t.castShadow = true;
      wg.add(t);
      wg.add(new THREE.Mesh(wheelPair.rimGeo, rimMat));
      wg.add(new THREE.Mesh(wheelPair.hubGeo, darkSteelMat));
      g.add(wg);
      wheels.push(wg);
    }
  }

  return { group: g, wheels, cabMat };
}

export function buildConstructionEquipment(THREE, mats) {
  const root = new THREE.Group();
  root.name = 'CONSTRUCTION_EQUIPMENT';

  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe2a00c, roughness: 0.36, metalness: 0.32 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.28 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.56, metalness: 0.48 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.90 });
  const concreteMat = mats.concreteMat;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a52, roughness: 0.08, metalness: 0.32, envMapIntensity: 1.45, transparent: true, opacity: 0.78 });
  const truckWheel = createLatheWheelPair(THREE, 0.48, 0.30, 0.26);

  /* --- 1. Articulated Hydraulic Excavator --- */
  const excavator = new THREE.Group();
  excavator.name = 'HydraulicExcavator';
  const trackShape = new THREE.Shape();
  trackShape.absarc(-1.6, 0.44, 0.44, Math.PI * 0.5, Math.PI * 1.5, false);
  trackShape.absarc(1.6, 0.44, 0.44, -Math.PI * 0.5, Math.PI * 0.5, false);
  trackShape.closePath();
  const trackGeo = new THREE.ExtrudeGeometry(trackShape, { depth: 0.62, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  for (const tz of [-1.28, 0.66]) {
    const tr = new THREE.Mesh(trackGeo, darkSteelMat);
    tr.position.z = tz;
    tr.castShadow = tr.receiveShadow = true;
    excavator.add(tr);
  }
  const under = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.36, 1.68), darkSteelMat);
  under.position.y = 0.58;
  excavator.add(under);

  const exHouse = new THREE.Group();
  exHouse.position.y = 0.84;
  excavator.add(exHouse);

  const bodyS = new THREE.Shape();
  bodyS.moveTo(-1.9, 0); bodyS.lineTo(1.6, 0); bodyS.lineTo(1.6, 0.88);
  bodyS.quadraticCurveTo(1.35, 1.18, 0.62, 1.18);
  bodyS.lineTo(-1.6, 1.18);
  bodyS.quadraticCurveTo(-2.1, 1.12, -2.1, 0.46);
  bodyS.closePath();
  const bodyG = new THREE.ExtrudeGeometry(bodyS, { depth: 2.2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  bodyG.translate(0, 0, -1.1);
  const exBody = new THREE.Mesh(bodyG, yellowMat);
  exBody.castShadow = exBody.receiveShadow = true;
  exHouse.add(exBody);

  const cabS = new THREE.Shape();
  cabS.moveTo(-0.35, 0); cabS.lineTo(1.18, 0); cabS.lineTo(0.96, 1.48); cabS.lineTo(-0.35, 1.48); cabS.closePath();
  const cabMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(cabS, { depth: 0.96, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 }), darkSteelMat);
  cabMesh.position.set(0.16, 0.36, 0.16);
  cabMesh.castShadow = true;
  exHouse.add(cabMesh);
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.02, 1.02), glassMat);
  cabWin.position.set(0.68, 1.18, 0.64);
  exHouse.add(cabWin);

  // Independently Articulated Boom -> Stick -> Bucket Hierarchy
  const exBoomPivot = new THREE.Group();
  exBoomPivot.position.set(0.92, 0.68, -0.35);
  exHouse.add(exBoomPivot);
  const boomS = new THREE.Shape();
  boomS.moveTo(0, -0.24);
  boomS.quadraticCurveTo(1.65, 1.55, 4.3, 2.9);
  boomS.lineTo(4.12, 3.28);
  boomS.quadraticCurveTo(1.38, 1.98, -0.26, 0.26);
  boomS.closePath();
  const boomM = new THREE.Mesh(new THREE.ExtrudeGeometry(boomS, { depth: 0.38, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), yellowMat);
  boomM.position.z = -0.19;
  boomM.castShadow = true;
  exBoomPivot.add(boomM);
  exBoomPivot.add(new THREE.Mesh(createTubeSegmentGeo(THREE, new THREE.Vector3(0.4, -0.1, 0), new THREE.Vector3(2.2, 1.55, 0), 0.09, 8), chromeMat));

  const exStickPivot = new THREE.Group();
  exStickPivot.position.set(4.18, 3.05, 0);
  exBoomPivot.add(exStickPivot);
  const stickS = new THREE.Shape();
  stickS.moveTo(-0.16, 0.24); stickS.lineTo(0.26, 0.24);
  stickS.lineTo(0.12, -2.65); stickS.lineTo(-0.14, -2.65); stickS.closePath();
  const stickM = new THREE.Mesh(new THREE.ExtrudeGeometry(stickS, { depth: 0.28, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), yellowMat);
  stickM.position.z = -0.14;
  stickM.castShadow = true;
  exStickPivot.add(stickM);

  const exBucketPivot = new THREE.Group();
  exBucketPivot.position.set(0.0, -2.55, 0);
  exStickPivot.add(exBucketPivot);
  const bktS = new THREE.Shape();
  bktS.moveTo(0, 0);
  bktS.quadraticCurveTo(-0.98, -0.26, -0.86, -1.08);
  bktS.lineTo(-0.04, -0.94);
  bktS.quadraticCurveTo(-0.56, -0.58, -0.18, -0.18);
  bktS.closePath();
  const bktM = new THREE.Mesh(new THREE.ExtrudeGeometry(bktS, { depth: 0.96, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), darkSteelMat);
  bktM.position.z = -0.48;
  bktM.castShadow = true;
  exBucketPivot.add(bktM);

  excavator.position.set(31.2, 0, -6.5);
  excavator.rotation.y = Math.PI * 0.65;
  root.add(excavator);

  /* --- 2. Articulated Dump Truck (Caminhão Basculante) --- */
  const dumpBase = buildTruckChassis(THREE, { cabHex: 0xf8fafc, wheelPair: truckWheel, darkSteelMat, chromeMat, glassMat });
  const dumpTruck = dumpBase.group;
  dumpTruck.name = 'DumpTruck';
  const bedPivot = new THREE.Group();
  bedPivot.position.set(0, 1.0, -3.55); // rear hinge pivot
  dumpTruck.add(bedPivot);

  const bedProfile = new THREE.Shape();
  bedProfile.moveTo(0, 0);
  bedProfile.lineTo(4.95, 0);
  bedProfile.lineTo(5.35, 1.48); // forward cab-shield overhang
  bedProfile.lineTo(0.25, 1.42);
  bedProfile.lineTo(0, 0.25);
  bedProfile.closePath();
  const bedGeo = new THREE.ExtrudeGeometry(bedProfile, { depth: 2.26, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 });
  bedGeo.translate(0, 0, -1.13);
  bedGeo.rotateY(-Math.PI / 2);
  const bedMesh = new THREE.Mesh(bedGeo, yellowMat);
  bedMesh.castShadow = bedMesh.receiveShadow = true;
  bedPivot.add(bedMesh);
  // Sculpted earth fill inside dump bed
  const earthLoad = new THREE.Mesh(createAggregateMoundGeo(THREE, 0.98, 2.05, 0.85, 73), new THREE.MeshStandardMaterial({ color: 0xa6815c, roughness: 0.95 }));
  earthLoad.position.set(0, 1.15, 2.35);
  bedPivot.add(earthLoad);
  root.add(dumpTruck);

  /* --- 3. Concrete Mixer Truck (Caminhão-Betoneira com Balão Giratório) --- */
  const mixerBase = buildTruckChassis(THREE, { cabHex: 0xf1f5f9, wheelPair: truckWheel, darkSteelMat, chromeMat, glassMat });
  const mixerTruck = mixerBase.group;
  mixerTruck.name = 'ConcreteMixerTruck';

  // Mixer support cradle & discharge chute
  const frontPed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.55), darkSteelMat);
  frontPed.position.set(0, 1.55, 0.95);
  mixerTruck.add(frontPed);
  const rearPed = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.65, 0.65), darkSteelMat);
  rearPed.position.set(0, 1.68, -3.25);
  mixerTruck.add(rearPed);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.24, 0.65, 12), orangeMat);
  hopper.position.set(0, 3.05, -3.45);
  mixerTruck.add(hopper);
  const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.65, 10, 1, true, 0, Math.PI), darkSteelMat);
  chute.rotation.x = 0.85;
  chute.position.set(0, 1.45, -4.15);
  mixerTruck.add(chute);

  // Rotating Tilted Conical Mixer Drum (LatheGeometry + 3D Helical Stripes)
  const drumPivot = new THREE.Group();
  drumPivot.position.set(0, 2.08, -1.15);
  drumPivot.rotation.x = -0.22; // angled up toward rear discharge
  mixerTruck.add(drumPivot);

  const drumPts = [
    new THREE.Vector2(0.0, -2.1),
    new THREE.Vector2(0.55, -2.05),
    new THREE.Vector2(1.06, -0.85),
    new THREE.Vector2(1.12, 0.15),
    new THREE.Vector2(0.88, 1.45),
    new THREE.Vector2(0.54, 2.15)
  ];
  const drumGeo = new THREE.LatheGeometry(drumPts, 20);
  drumGeo.rotateX(Math.PI / 2);
  const drumMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36, metalness: 0.22 });
  const drumMesh = new THREE.Mesh(drumGeo, drumMat);
  drumMesh.castShadow = drumMesh.receiveShadow = true;
  drumPivot.add(drumMesh);

  // 3D Helical OPUS-accent spiral fins around the mixer drum so rotation is unmistakably clear!
  const helixPts = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    const z = -1.7 + t * 3.4;
    const r = (t < 0.45 ? 0.62 + (t / 0.45) * 0.52 : 1.14 - ((t - 0.45) / 0.55) * 0.54) + 0.03;
    const a = t * Math.PI * 4.5;
    helixPts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z));
  }
  const helixMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 52, 0.065, 6, false),
    mats.opusStripeMat
  );
  drumPivot.add(helixMesh);

  mixerTruck.position.set(33.2, 0, 12.0);
  mixerTruck.rotation.y = Math.PI;
  root.add(mixerTruck);

  /* --- 4. Concrete Boom Pump Truck (Bomba de Concreto Articulada) --- */
  const pumpBase = buildTruckChassis(THREE, { cabHex: 0xfff7ed, wheelPair: truckWheel, darkSteelMat, chromeMat, glassMat });
  const concretePump = pumpBase.group;
  concretePump.name = 'ConcreteBoomPump';

  // Deployed hydraulic outriggers (patolas estabilizadoras)
  for (const [ox, oz] of [[-2.4, 1.3], [2.4, 1.3], [-2.1, -2.9], [2.1, -2.9]]) {
    const leg = new THREE.Mesh(createTubeSegmentGeo(THREE, new THREE.Vector3(ox * 0.4, 0.85, oz), new THREE.Vector3(ox, 0.14, oz), 0.12, 6), orangeMat);
    leg.castShadow = true;
    concretePump.add(leg);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.65), darkSteelMat);
    pad.position.set(ox, 0.06, oz);
    concretePump.add(pad);
  }
  const pumpTurret = new THREE.Group();
  pumpTurret.position.set(0, 1.35, 0.4);
  concretePump.add(pumpTurret);
  const turretDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.95, 14), orangeMat);
  turretDrum.position.y = 0.48;
  turretDrum.castShadow = true;
  pumpTurret.add(turretDrum);

  const pumpBoom1 = new THREE.Group();
  pumpBoom1.position.set(0, 0.95, 0);
  pumpTurret.add(pumpBoom1);
  const pb1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 8.8, 0.42), orangeMat);
  pb1.position.y = 4.4;
  pb1.castShadow = true;
  pumpBoom1.add(pb1);
  const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 8.8, 8), darkSteelMat);
  pipe1.position.set(0.28, 4.4, 0);
  pumpBoom1.add(pipe1);

  const pumpBoom2 = new THREE.Group();
  pumpBoom2.position.set(0, 8.8, 0);
  pumpBoom1.add(pumpBoom2);
  const pb2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.2, 0.36), yellowMat);
  pb2.position.y = 4.1;
  pb2.castShadow = true;
  pumpBoom2.add(pb2);

  const pumpBoom3 = new THREE.Group();
  pumpBoom3.position.set(0, 8.2, 0);
  pumpBoom2.add(pumpBoom3);
  const pb3 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.4, 0.28), orangeMat);
  pb3.position.y = 3.2;
  pb3.castShadow = true;
  pumpBoom3.add(pb3);
  const endHose = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 4.2, 8), darkSteelMat);
  endHose.position.set(0, 6.4 - 2.1, 0.2);
  pumpBoom3.add(endHose);

  concretePump.position.set(32.8, 0, -2.5);
  concretePump.rotation.y = Math.PI;
  root.add(concretePump);

  /* --- 5. Genuine 3D Warren-Truss Articulated Tower Crane with Suspended Load --- */
  const towerCrane = new THREE.Group();
  towerCrane.name = 'TowerCraneWarren3D';
  const craneSteelMat = new THREE.MeshStandardMaterial({ color: 0xe6a608, roughness: 0.36, metalness: 0.42 });

  const plinthS = new THREE.Shape();
  plinthS.moveTo(-2.35, -2.35); plinthS.lineTo(2.35, -2.35);
  plinthS.lineTo(2.35, 2.35); plinthS.lineTo(-2.35, 2.35); plinthS.closePath();
  const plinthGeo = new THREE.ExtrudeGeometry(plinthS, { depth: 0.72, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 2 });
  plinthGeo.rotateX(-Math.PI / 2);
  const plinthM = new THREE.Mesh(plinthGeo, concreteMat);
  plinthM.position.y = 0.06;
  plinthM.castShadow = plinthM.receiveShadow = true;
  towerCrane.add(plinthM);

  // Merged 3D Warren-truss tower mast
  const mastParts = [];
  const mastH = 26.5, mw = 0.88, bays = 12, bayH = mastH / bays;
  const corners = [[-mw, -mw], [mw, -mw], [mw, mw], [-mw, mw]];
  for (const [cx, cz] of corners) {
    mastParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(cx, 0.72, cz), new THREE.Vector3(cx, 0.72 + mastH, cz), 0.068, 6));
  }
  for (let b = 0; b < bays; b++) {
    const y0 = 0.72 + b * bayH, y1 = y0 + bayH;
    for (let f = 0; f < 4; f++) {
      const [ax, az] = corners[f], [bx, bz] = corners[(f + 1) % 4];
      mastParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, y1, az), new THREE.Vector3(bx, y1, bz), 0.036, 5));
      if (b % 2 === 0) {
        mastParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, y0, az), new THREE.Vector3(bx, y1, bz), 0.032, 5));
      } else {
        mastParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(bx, y0, bz), new THREE.Vector3(ax, y1, az), 0.032, 5));
      }
    }
  }
  const mastMesh = new THREE.Mesh(mergeBasicGeometries(THREE, mastParts), craneSteelMat);
  mastMesh.castShadow = mastMesh.receiveShadow = true;
  towerCrane.add(mastMesh);

  // Slewing ring via LatheGeometry
  const slewGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.88, 0), new THREE.Vector2(1.12, 0.14),
    new THREE.Vector2(1.12, 0.56), new THREE.Vector2(0.92, 0.68)
  ], 18);
  const slew = new THREE.Mesh(slewGeo, darkSteelMat);
  slew.position.y = 0.72 + mastH;
  towerCrane.add(slew);

  const craneJibGroup = new THREE.Group();
  craneJibGroup.position.y = 0.72 + mastH + 0.68;
  towerCrane.add(craneJibGroup);

  // Merged triangular Warren-truss jib + apex tower
  const jibParts = [];
  const jibLen = 40, cLen = 13, jw = 0.76, jh = 1.65;
  jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(cLen, 0, -jw), new THREE.Vector3(-jibLen, 0, -jw), 0.056, 6));
  jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(cLen, 0, jw), new THREE.Vector3(-jibLen, 0, jw), 0.056, 6));
  jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(cLen * 0.9, jh, 0), new THREE.Vector3(-jibLen + 1.2, jh * 0.52, 0), 0.062, 6));
  const jSegs = 22;
  for (let i = 0; i < jSegs; i++) {
    const x0 = cLen - (i / jSegs) * (cLen + jibLen);
    const x1 = cLen - ((i + 1) / jSegs) * (cLen + jibLen);
    const xm = (x0 + x1) * 0.5;
    const h0 = jh * (x0 < 0 ? Math.max(0.52, 1 + x0 / 76) : 1.0);
    const hm = jh * (xm < 0 ? Math.max(0.52, 1 + xm / 76) : 1.0);
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, 0, -jw), new THREE.Vector3(x0, 0, jw), 0.03, 5));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, 0, -jw), new THREE.Vector3(xm, hm, 0), 0.03, 5));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, 0, jw), new THREE.Vector3(xm, hm, 0), 0.03, 5));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x1, 0, -jw), new THREE.Vector3(xm, hm, 0), 0.03, 5));
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x1, 0, jw), new THREE.Vector3(xm, hm, 0), 0.03, 5));
    if (i === 0) jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(x0, 0, 0), new THREE.Vector3(x0, h0, 0), 0.03, 5));
  }
  const apexY = 5.4;
  for (const [ax, az] of [[-0.78, -0.78], [0.78, -0.78], [0.78, 0.78], [-0.78, 0.78]]) {
    jibParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, 0, az), new THREE.Vector3(0, apexY, 0), 0.056, 6));
  }
  const jibMesh = new THREE.Mesh(mergeBasicGeometries(THREE, jibParts), craneSteelMat);
  jibMesh.castShadow = true;
  craneJibGroup.add(jibMesh);

  // Stay cables (CatmullRomCurve3 + TubeGeometry)
  for (const [tx, ty] of [[-29, 1.05], [-16, 1.4], [11.5, 1.45]]) {
    const stay = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, apexY, 0),
      new THREE.Vector3(tx * 0.5, (apexY + ty) * 0.48, 0),
      new THREE.Vector3(tx, ty, 0)
    ]);
    craneJibGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stay, 12, 0.03, 5, false), darkSteelMat));
  }
  // Operator cab + counterweights
  const cCabS = new THREE.Shape();
  cCabS.moveTo(-0.85, -0.75); cCabS.lineTo(0.85, -0.75);
  cCabS.lineTo(1.15, 0.15); cCabS.lineTo(0.85, 1.15); cCabS.lineTo(-0.85, 1.15); cCabS.closePath();
  const cCab = new THREE.Mesh(new THREE.ExtrudeGeometry(cCabS, { depth: 1.38, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 }), darkSteelMat);
  cCab.position.set(-0.6, -0.4, 0.8);
  cCab.castShadow = true;
  craneJibGroup.add(cCab);
  const cCabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.15), glassMat);
  cCabGlass.position.set(-1.54, 0.1, 1.48);
  craneJibGroup.add(cCabGlass);
  for (let i = 0; i < 4; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.25, 1.9), concreteMat);
    slab.position.set(9.2 + i * 0.8, 0.78, 0);
    slab.castShadow = true;
    craneJibGroup.add(slab);
  }

  // Trolley + hoist ropes + Bézier hook + suspended load (concrete skip/steel frame)
  const craneTrolley = new THREE.Group();
  craneTrolley.position.set(-20, -0.18, 0);
  craneJibGroup.add(craneTrolley);
  craneTrolley.add(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, 1.5), darkSteelMat));

  const craneHoistGroup = new THREE.Group();
  craneTrolley.add(craneHoistGroup);
  const ropeGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.0, 5);
  ropeGeo.translate(0, -0.5, 0);
  const ropeL = new THREE.Mesh(ropeGeo, darkSteelMat);
  ropeL.position.z = -0.18;
  const ropeR = new THREE.Mesh(ropeGeo, darkSteelMat);
  ropeR.position.z = 0.18;
  craneTrolley.add(ropeL, ropeR);

  const craneLoadGroup = new THREE.Group();
  craneLoadGroup.position.y = -10.5;
  craneTrolley.add(craneLoadGroup);
  const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12), craneSteelMat);
  sheave.rotation.x = Math.PI / 2;
  craneLoadGroup.add(sheave);
  const hookCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, -0.25, 0), new THREE.Vector3(0.45, -0.75, 0),
    new THREE.Vector3(0.32, -1.3, 0), new THREE.Vector3(-0.2, -1.08, 0)
  );
  craneLoadGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 10, 0.055, 6, false), darkSteelMat));
  // Hoisted material pallet / steel cage suspended by 4 slings
  const loadPallet = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.72, 1.35), mats.woodMat);
  loadPallet.position.y = -2.45;
  loadPallet.castShadow = true;
  craneLoadGroup.add(loadPallet);
  for (const [sx, sz] of [[-0.82, -0.6], [0.82, -0.6], [0.82, 0.6], [-0.82, 0.6]]) {
    craneLoadGroup.add(new THREE.Mesh(createTubeSegmentGeo(THREE, new THREE.Vector3(0, -1.1, 0), new THREE.Vector3(sx, -2.1, sz), 0.018, 4), darkSteelMat));
  }

  towerCrane.position.set(29.8, 0, 23.5);
  root.add(towerCrane);

  /* --- 6. Articulated Scissor Lifts (×2, Vedações/Instalações/Acabamentos) --- */
  function buildScissorLift(x, z, rotY) {
    const sl = new THREE.Group();
    sl.position.set(x, 0, z);
    sl.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 2.35), orangeMat);
    base.position.y = 0.42;
    base.castShadow = true;
    sl.add(base);
    const sw = createLatheWheelPair(THREE, 0.22, 0.14, 0.11);
    const tMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    for (const wx of [-0.62, 0.62]) {
      for (const wz of [-0.82, 0.82]) {
        const w = new THREE.Mesh(sw.tireGeo, tMat);
        w.position.set(wx, 0.22, wz);
        sl.add(w);
      }
    }
    const scissorArmGroup = new THREE.Group();
    scissorArmGroup.position.y = 0.62;
    sl.add(scissorArmGroup);
    // 3 X-scissor stages (scalable in Y for lifting animation!)
    const armParts = [];
    for (let lv = 0; lv < 3; lv++) {
      const y0 = lv * 1.15, y1 = (lv + 1) * 1.15;
      for (const ax of [-0.46, 0.46]) {
        armParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, y0, -0.85), new THREE.Vector3(ax, y1, 0.85), 0.04, 5));
        armParts.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, y0, 0.85), new THREE.Vector3(ax, y1, -0.85), 0.04, 5));
      }
    }
    const armsMesh = new THREE.Mesh(mergeBasicGeometries(THREE, armParts), darkSteelMat);
    armsMesh.castShadow = true;
    scissorArmGroup.add(armsMesh);

    const deck = new THREE.Group();
    deck.position.y = 4.08;
    sl.add(deck);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 2.42), darkSteelMat);
    floor.castShadow = true;
    deck.add(floor);
    const railP = [];
    const rx = 0.60, rz = 1.16, rh = 1.05;
    const rc = [[-rx, -rz], [rx, -rz], [rx, rz], [-rx, rz]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = rc[i], [bx, bz] = rc[(i + 1) % 4];
      railP.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, 0, az), new THREE.Vector3(ax, rh, az), 0.028, 5));
      railP.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, rh, az), new THREE.Vector3(bx, rh, bz), 0.028, 5));
      railP.push(createTubeSegmentGeo(THREE, new THREE.Vector3(ax, rh * 0.5, az), new THREE.Vector3(bx, rh * 0.5, bz), 0.022, 5));
    }
    deck.add(new THREE.Mesh(mergeBasicGeometries(THREE, railP), yellowMat));
    return { group: sl, scissorArmGroup, deck };
  }

  const scissorLiftA = buildScissorLift(30.4, -15.0, 0);
  const scissorLiftB = buildScissorLift(30.4, 7.5, 0);
  root.add(scissorLiftA.group, scissorLiftB.group);

  /* --- 7. Vibratory Road Compactor Roller (Rolo Compactador) --- */
  const compactor = new THREE.Group();
  compactor.name = 'VibratoryCompactor';
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.85, 20), chromeMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0, 0.68, 1.55);
  drum.castShadow = drum.receiveShadow = true;
  compactor.add(drum);
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, 0.95), yellowMat);
  yoke.position.set(0, 1.18, 1.15);
  compactor.add(yoke);
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.05, 2.35), yellowMat);
  cBody.position.set(0, 1.25, -0.55);
  cBody.castShadow = true;
  compactor.add(cBody);
  const ropsP = [
    createTubeSegmentGeo(THREE, new THREE.Vector3(-0.68, 1.75, -0.2), new THREE.Vector3(-0.68, 2.85, -0.45), 0.045, 6),
    createTubeSegmentGeo(THREE, new THREE.Vector3(0.68, 1.75, -0.2), new THREE.Vector3(0.68, 2.85, -0.45), 0.045, 6),
    createTubeSegmentGeo(THREE, new THREE.Vector3(-0.68, 2.85, -0.45), new THREE.Vector3(0.68, 2.85, -0.45), 0.045, 6)
  ];
  compactor.add(new THREE.Mesh(mergeBasicGeometries(THREE, ropsP), darkSteelMat));
  const cWheel = createLatheWheelPair(THREE, 0.62, 0.42, 0.30);
  const cwMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.9 });
  const compactorWheels = [drum];
  for (const wx of [-0.88, 0.88]) {
    const w = new THREE.Mesh(cWheel.tireGeo, cwMat);
    w.position.set(wx, 0.62, -1.15);
    w.castShadow = true;
    compactor.add(w);
    compactorWheels.push(w);
  }
  compactor.position.set(16.0, 0, 31.8);
  compactor.rotation.y = Math.PI / 2;
  root.add(compactor);

  /* --- 8. Site Forklift (Empilhadeira de Materiais) --- */
  const forklift = new THREE.Group();
  forklift.name = 'SiteForklift';
  const flBody = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.88, 2.05), orangeMat);
  flBody.position.set(0, 0.68, -0.1);
  flBody.castShadow = true;
  forklift.add(flBody);
  const flCageP = [
    createTubeSegmentGeo(THREE, new THREE.Vector3(-0.55, 1.1, 0.45), new THREE.Vector3(-0.52, 2.15, 0.25), 0.035, 5),
    createTubeSegmentGeo(THREE, new THREE.Vector3(0.55, 1.1, 0.45), new THREE.Vector3(0.52, 2.15, 0.25), 0.035, 5),
    createTubeSegmentGeo(THREE, new THREE.Vector3(-0.55, 1.1, -0.85), new THREE.Vector3(-0.52, 2.15, -0.85), 0.035, 5),
    createTubeSegmentGeo(THREE, new THREE.Vector3(0.55, 1.1, -0.85), new THREE.Vector3(0.52, 2.15, -0.85), 0.035, 5),
    createTubeSegmentGeo(THREE, new THREE.Vector3(-0.52, 2.15, 0.25), new THREE.Vector3(0.52, 2.15, 0.25), 0.035, 5),
    createTubeSegmentGeo(THREE, new THREE.Vector3(-0.52, 2.15, -0.85), new THREE.Vector3(0.52, 2.15, -0.85), 0.035, 5)
  ];
  forklift.add(new THREE.Mesh(mergeBasicGeometries(THREE, flCageP), darkSteelMat));
  for (const mx of [-0.36, 0.36]) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.65, 0.12), darkSteelMat);
    mast.position.set(mx, 1.48, 1.05);
    mast.castShadow = true;
    forklift.add(mast);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.18), darkSteelMat);
    fork.position.set(mx, 0.28, 1.65);
    forklift.add(fork);
  }
  const flPallet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 1.05), mats.woodMat);
  flPallet.position.set(0, 0.62, 1.68);
  flPallet.castShadow = true;
  forklift.add(flPallet);
  const flWheel = createLatheWheelPair(THREE, 0.28, 0.18, 0.14);
  for (const [fx, fz] of [[-0.64, 0.62], [0.64, 0.62], [-0.56, -0.78], [0.56, -0.78]]) {
    const w = new THREE.Mesh(flWheel.tireGeo, cwMat);
    w.position.set(fx, 0.28, fz);
    forklift.add(w);
  }
  forklift.position.set(-2.5, 0, 38.2);
  forklift.rotation.y = Math.PI * 0.45;
  root.add(forklift);

  return {
    root,
    excavator: { group: excavator, house: exHouse, boom: exBoomPivot, stick: exStickPivot, bucket: exBucketPivot },
    dumpTruck: { group: dumpTruck, bedPivot, wheels: dumpBase.wheels },
    mixerTruck: { group: mixerTruck, drumPivot, wheels: mixerBase.wheels },
    concretePump: { group: concretePump, turret: pumpTurret, boom1: pumpBoom1, boom2: pumpBoom2, boom3: pumpBoom3 },
    towerCrane: { group: towerCrane, jibGroup: craneJibGroup, trolley: craneTrolley, ropeL, ropeR, loadGroup: craneLoadGroup },
    scissorLiftA,
    scissorLiftB,
    compactor: { group: compactor, wheels: compactorWheels },
    forklift
  };
}

/* ============================================================================
   3. MULTI-TYPOLOGY SCULPTED URBAN VEHICLES WITH TRAFFIC-LIGHT OBEDIENCE
   ============================================================================ */

export function createUrbanVehicleSystem(THREE) {
  const root = new THREE.Group();
  root.name = 'VEHICLES';

  const wheelPair = createLatheWheelPair(THREE, 0.34, 0.21, 0.20);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f252e, roughness: 0.90, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.24, metalness: 0.82 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2e40, roughness: 0.08, metalness: 0.42, envMapIntensity: 1.50 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.25 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8dc, emissiveIntensity: 0.65 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.55 });
  const paintCache = new Map();
  const getPaintMat = (hex) => {
    if (!paintCache.has(hex)) {
      paintCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.24, metalness: 0.34, envMapIntensity: 1.15 }));
    }
    return paintCache.get(hex);
  };

  function makeExtrudedProfile(pts, depth, bevel = 0.12) {
    const s = new THREE.Shape();
    pts(s);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth, curveSegments: 6, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI / 2); // +X -> +Z forward
    return geo;
  }

  // 4 Distinct Contemporary Vehicle Geometries (Sedan, SUV, Van, Pickup)
  const profiles = {
    sedan: {
      body: makeExtrudedProfile((s) => {
        s.moveTo(-2.15, 0.34); s.lineTo(-2.22, 0.64);
        s.quadraticCurveTo(-2.12, 0.88, -1.42, 0.94);
        s.bezierCurveTo(-1.02, 1.02, -0.74, 1.38, -0.24, 1.44);
        s.lineTo(0.76, 1.44);
        s.bezierCurveTo(1.24, 1.40, 1.56, 1.02, 2.02, 0.94);
        s.quadraticCurveTo(2.22, 0.84, 2.18, 0.42);
        s.lineTo(2.05, 0.34); s.closePath();
      }, 1.56, 0.13),
      glass: makeExtrudedProfile((s) => {
        s.moveTo(-1.12, 0.96);
        s.bezierCurveTo(-0.84, 1.24, -0.58, 1.38, -0.20, 1.39);
        s.lineTo(0.72, 1.39);
        s.bezierCurveTo(1.12, 1.36, 1.38, 1.08, 1.62, 0.96);
        s.closePath();
      }, 1.46, 0.06),
      wx: 0.86, wzF: 1.34, wzR: -1.32, hlZ: 2.26, tlZ: -2.26, hlY: 0.68
    },
    suv: {
      body: makeExtrudedProfile((s) => {
        s.moveTo(-2.22, 0.38); s.lineTo(-2.26, 0.72);
        s.quadraticCurveTo(-2.14, 1.04, -1.48, 1.08);
        s.bezierCurveTo(-1.15, 1.15, -0.92, 1.64, -0.45, 1.70);
        s.lineTo(1.42, 1.70);
        s.quadraticCurveTo(1.96, 1.66, 2.16, 1.02);
        s.lineTo(2.22, 0.48); s.lineTo(2.08, 0.38); s.closePath();
      }, 1.68, 0.14),
      glass: makeExtrudedProfile((s) => {
        s.moveTo(-1.18, 1.12); s.lineTo(-0.48, 1.64);
        s.lineTo(1.38, 1.64); s.lineTo(1.88, 1.12); s.closePath();
      }, 1.56, 0.06),
      wx: 0.92, wzF: 1.42, wzR: -1.42, hlZ: 2.30, tlZ: -2.30, hlY: 0.80
    },
    van: {
      body: makeExtrudedProfile((s) => {
        s.moveTo(-2.35, 0.38); s.lineTo(-2.40, 1.85);
        s.quadraticCurveTo(-2.36, 2.08, -2.08, 2.08);
        s.lineTo(1.15, 2.08);
        s.bezierCurveTo(1.65, 2.04, 2.02, 1.48, 2.28, 1.15);
        s.lineTo(2.38, 0.48); s.lineTo(2.25, 0.38); s.closePath();
      }, 1.72, 0.12),
      glass: makeExtrudedProfile((s) => {
        s.moveTo(0.35, 1.18); s.lineTo(0.35, 1.98);
        s.lineTo(1.18, 1.98); s.lineTo(2.08, 1.18); s.closePath();
      }, 1.62, 0.05),
      wx: 0.94, wzF: 1.50, wzR: -1.52, hlZ: 2.42, tlZ: -2.42, hlY: 0.82
    },
    pickup: {
      body: makeExtrudedProfile((s) => {
        s.moveTo(-2.35, 0.40); s.lineTo(-2.40, 1.06);
        s.lineTo(-0.35, 1.06); s.lineTo(-0.22, 1.68);
        s.lineTo(0.88, 1.68);
        s.bezierCurveTo(1.30, 1.64, 1.56, 1.16, 2.15, 1.06);
        s.lineTo(2.36, 0.50); s.lineTo(2.22, 0.40); s.closePath();
      }, 1.68, 0.12),
      glass: makeExtrudedProfile((s) => {
        s.moveTo(-0.22, 1.12); s.lineTo(-0.14, 1.62);
        s.lineTo(0.84, 1.62); s.lineTo(1.42, 1.12); s.closePath();
      }, 1.56, 0.05),
      wx: 0.92, wzF: 1.52, wzR: -1.48, hlZ: 2.40, tlZ: -2.40, hlY: 0.82
    }
  };

  const hlGeo = new THREE.BoxGeometry(0.28, 0.14, 0.06);
  const tlGeo = new THREE.BoxGeometry(0.30, 0.14, 0.06);

  function spawnVehicle(type, hexColor) {
    const p = profiles[type] || profiles.sedan;
    const g = new THREE.Group();
    const body = new THREE.Mesh(p.body, getPaintMat(hexColor));
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(p.glass, glassMat));

    // Headlights & taillights
    for (const sx of [-0.58, 0.58]) {
      const hl = new THREE.Mesh(hlGeo, headMat);
      hl.position.set(sx, p.hlY, p.hlZ);
      g.add(hl);
      const tl = new THREE.Mesh(tlGeo, tailMat);
      tl.position.set(sx, p.hlY, p.tlZ);
      g.add(tl);
    }

    const wheels = [];
    for (const wx of [-p.wx, p.wx]) {
      for (const wz of [p.wzF, p.wzR]) {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.34, wz);
        const t = new THREE.Mesh(wheelPair.tireGeo, tireMat);
        wg.add(t);
        wg.add(new THREE.Mesh(wheelPair.rimGeo, rimMat));
        wg.add(new THREE.Mesh(wheelPair.hubGeo, darkMat));
        g.add(wg);
        wheels.push(wg);
      }
    }
    return { group: g, wheels };
  }

  // Dedicated 4-lane non-colliding traffic streams synchronized with real traffic lights at (49, 59)
  // Streams:
  //   0: East Ave Southbound (x = 45.6, z: -135 -> +135), stops before z = 45.0 on NS red
  //   1: East Ave Northbound (x = 52.4, z: +135 -> -135), stops before z = 71.0 on NS red
  //   2: South Ave Eastbound (z = 62.2, x: -135 -> +135), stops before x = 35.0 on EW red
  //   3: South Ave Westbound (z = 55.8, x: +135 -> -135), stops before x = 62.0 on EW red
  const lanes = [
    { axis: 'z', dir: 1,  fixed: 45.6, min: -135, max: 135, stopAt: 44.5, lightAxis: 'NS', rotY: 0 },
    { axis: 'z', dir: -1, fixed: 52.4, min: -135, max: 135, stopAt: 71.5, lightAxis: 'NS', rotY: Math.PI },
    { axis: 'x', dir: 1,  fixed: 62.2, min: -135, max: 135, stopAt: 34.5, lightAxis: 'EW', rotY: Math.PI / 2 },
    { axis: 'x', dir: -1, fixed: 55.8, min: -135, max: 135, stopAt: 63.0, lightAxis: 'EW', rotY: -Math.PI / 2 }
  ];

  const fleetSpecs = [
    { lane: 0, s: -95, type: 'sedan',  color: 0xe2e8f0, vMax: 11.2 },
    { lane: 0, s: -22, type: 'suv',    color: 0x334155, vMax: 10.6 },
    { lane: 0, s: 72,  type: 'van',    color: 0xf8fafc, vMax: 9.8 },
    { lane: 1, s: 105, type: 'pickup', color: 0x475569, vMax: 11.0 },
    { lane: 1, s: 18,  type: 'sedan',  color: 0xcbd5e1, vMax: 11.5 },
    { lane: 1, s: -78, type: 'suv',    color: 0x1e3a5f, vMax: 10.4 },
    { lane: 2, s: -85, type: 'sedan',  color: 0xf1f5f9, vMax: 10.8 },
    { lane: 2, s: 12,  type: 'pickup', color: 0x64748b, vMax: 10.2 },
    { lane: 3, s: 92,  type: 'suv',    color: 0xe2e8f0, vMax: 11.0 },
    { lane: 3, s: -18, type: 'van',    color: 0x3b4d63, vMax: 9.6 }
  ];

  const activeCars = fleetSpecs.map((spec) => {
    const v = spawnVehicle(spec.type, spec.color);
    const lane = lanes[spec.lane];
    v.group.rotation.y = lane.rotY;
    if (lane.axis === 'z') v.group.position.set(lane.fixed, -0.10, spec.s);
    else v.group.position.set(spec.s, -0.10, lane.fixed);
    root.add(v.group);
    return { ...spec, ...v, initS: spec.s, speed: spec.vMax * 0.75 };
  });

  // Curved avenue turn vehicle (Eastbound on North Ave turning smoothly into East Ave Southbound via CatmullRomCurve3!)
  const turnCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-120, -0.10, -52.8),
    new THREE.Vector3(10, -0.10, -52.8),
    new THREE.Vector3(38, -0.10, -52.8),
    new THREE.Vector3(44.2, -0.10, -49.5),
    new THREE.Vector3(45.6, -0.10, -42.0),
    new THREE.Vector3(45.6, -0.10, -15.0)
  ]);
  const turnCar = spawnVehicle('sedan', 0x64748b);
  root.add(turnCar.group);
  const turnState = { u: 0.18, len: turnCurve.getLength(), speed: 9.5, group: turnCar.group, wheels: turnCar.wheels };

  // Parked vehicles in finished Clinic parking lot (Phase 10–11 Urbanização/Entrega)
  const parkedGroup = new THREE.Group();
  parkedGroup.name = 'ParkedClinicVehicles';
  root.add(parkedGroup);
  const parkedSpecs = [
    ['sedan',  0xf1f5f9, 9.6,  36.2, 0],
    ['suv',    0x334155, 16.0, 36.2, 0],
    ['sedan',  0xdbeafe, 22.4, 36.2, 0],
    ['pickup', 0x475569, 12.8, 36.2, Math.PI]
  ];
  const parkedList = parkedSpecs.map(([type, hex, x, z, rot]) => {
    const v = spawnVehicle(type, hex);
    v.group.position.set(x, 0.03, z);
    v.group.rotation.y = rot;
    parkedGroup.add(v.group);
    return v.group;
  });

  function updateTraffic(dt, nsState, ewState) {
    // Update each linear lane with traffic-light obedience + anti-collision gap
    for (let li = 0; li < lanes.length; li++) {
      const lane = lanes[li];
      const laneCars = activeCars.filter((c) => c.lane === li);
      const light = lane.lightAxis === 'NS' ? nsState : ewState;
      const mustStop = light !== 'green';

      for (const car of laneCars) {
        let targetSpeed = car.vMax;

        // 1. Check stop line distance if signal is red or amber
        if (mustStop) {
          const distToStop = (lane.stopAt - car.s) * lane.dir;
          if (distToStop >= -1.0 && distToStop < 24.0) {
            if (distToStop <= 2.2) targetSpeed = 0;
            else targetSpeed = Math.min(targetSpeed, car.vMax * ((distToStop - 2.0) / 22.0));
          }
        }

        // 2. Anti-collision gap check against vehicle ahead in same lane
        for (const other of laneCars) {
          if (other === car) continue;
          let gap = (other.s - car.s) * lane.dir;
          if (gap < 0) gap += (lane.max - lane.min);
          if (gap > 0 && gap < 22.0) {
            if (gap < 10.5) targetSpeed = 0;
            else targetSpeed = Math.min(targetSpeed, other.speed * ((gap - 10.0) / 12.0));
          }
        }

        // Smooth acceleration & braking
        const accel = targetSpeed < car.speed ? 12.0 : 5.5;
        car.speed += (targetSpeed - car.speed) * Math.min(1, dt * accel);
        const ds = car.speed * dt;
        car.s += ds * lane.dir;

        if (car.s > lane.max) car.s = lane.min;
        if (car.s < lane.min) car.s = lane.max;

        if (lane.axis === 'z') car.group.position.set(lane.fixed, -0.10, car.s);
        else car.group.position.set(car.s, -0.10, lane.fixed);

        // Accurate wheel rotation proportional to distance traveled
        const dAng = ds / 0.34;
        for (const w of car.wheels) w.rotation.x += dAng;
      }
    }

    // Smooth curved cornering vehicle on North Ave -> East Ave curve
    const dsTurn = turnState.speed * dt;
    turnState.u = (turnState.u + dsTurn / turnState.len) % 1.0;
    const pt = turnCurve.getPointAt(turnState.u);
    const tan = turnCurve.getTangentAt(turnState.u);
    turnState.group.position.copy(pt);
    turnState.group.rotation.y = Math.atan2(tan.x, tan.z);
    for (const w of turnState.wheels) w.rotation.x += dsTurn / 0.34;
  }

  function resetTraffic() {
    for (const car of activeCars) {
      car.s = car.initS;
      car.speed = car.vMax * 0.75;
    }
    turnState.u = 0.18;
    updateTraffic(0, 'green', 'red');
  }

  return { root, parkedGroup, parkedList, updateTraffic, resetTraffic };
}

/* ============================================================================
   4. ANIMATED SCALE-HUMAN WORKERS (PPE Hard-Hats, Reflective Vests, Gait Cycle)
   ============================================================================ */

export function createWorkersSystem(THREE) {
  const root = new THREE.Group();
  root.name = 'WORKERS';

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a882, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x293548, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.85 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.45 });
  const vestYellowMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.62 });
  const vestOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.62 });
  const hatWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34 });
  const hatYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.34 });
  const hatBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.34 });

  // Hard hat with brim (LatheGeometry)
  const hatGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.155, 0.0), new THREE.Vector2(0.145, 0.03),
    new THREE.Vector2(0.125, 0.06), new THREE.Vector2(0.11, 0.13), new THREE.Vector2(0.0, 0.155)
  ], 12);
  const headGeo = new THREE.SphereGeometry(0.115, 10, 8);
  const torsoGeo = new THREE.CapsuleGeometry(0.16, 0.34, 4, 8);
  const limbGeo = new THREE.CapsuleGeometry(0.052, 0.36, 4, 6);
  const legGeo = new THREE.CapsuleGeometry(0.065, 0.48, 4, 6);
  const bootGeo = new THREE.BoxGeometry(0.11, 0.12, 0.22);

  function spawnWorker({ hat = 'yellow', vest = 'yellow' }) {
    const g = new THREE.Group();
    const vestMat = vest === 'orange' ? vestOrangeMat : vestYellowMat;
    const hatMat = hat === 'white' ? hatWhiteMat : hat === 'blue' ? hatBlueMat : hatYellowMat;

    const torso = new THREE.Mesh(torsoGeo, vestMat);
    torso.position.y = 1.15;
    torso.castShadow = true;
    g.add(torso);

    // High-visibility reflective chest band
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.08, 10), stripeMat);
    band.position.y = 1.08;
    g.add(band);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.56;
    headGroup.add(new THREE.Mesh(headGeo, skinMat));
    const helm = new THREE.Mesh(hatGeo, hatMat);
    helm.position.y = 0.03;
    helm.castShadow = true;
    headGroup.add(helm);
    g.add(headGroup);

    function makeArm(x) {
      const p = new THREE.Group();
      p.position.set(x, 1.38, 0);
      const m = new THREE.Mesh(limbGeo, vestMat);
      m.position.y = -0.22;
      m.castShadow = true;
      p.add(m);
      return p;
    }
    function makeLeg(x) {
      const p = new THREE.Group();
      p.position.set(x, 0.78, 0);
      const m = new THREE.Mesh(legGeo, pantsMat);
      m.position.y = -0.34;
      m.castShadow = true;
      p.add(m);
      const b = new THREE.Mesh(bootGeo, bootMat);
      b.position.set(0, -0.70, 0.04);
      p.add(b);
      return p;
    }
    const leftArm = makeArm(-0.22);
    const rightArm = makeArm(0.22);
    const leftLeg = makeLeg(-0.09);
    const rightLeg = makeLeg(0.09);
    g.add(leftArm, rightArm, leftLeg, rightLeg);

    return { group: g, headGroup, leftArm, rightArm, leftLeg, rightLeg };
  }

  // Walking Patrol Workers on strictly exterior site walkways (South yard & East service corridor)
  const walkers = [
    {
      rig: spawnWorker({ hat: 'white', vest: 'orange' }), // Site Engineer inspecting East & South yards
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(16.0, 0, 38.5),
        new THREE.Vector3(28.5, 0, 35.5),
        new THREE.Vector3(29.8, 0, 14.0),
        new THREE.Vector3(29.8, 0, -10.0),
        new THREE.Vector3(28.8, 0, 14.0),
        new THREE.Vector3(26.5, 0, 35.5)
      ], true),
      u: 0.1, speed: 1.45, minDay: 8, maxDay: 432
    },
    {
      rig: spawnWorker({ hat: 'yellow', vest: 'yellow' }), // Logistics worker moving between warehouse & materials
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-12.0, 0, 38.8),
        new THREE.Vector3(-4.0, 0, 37.0),
        new THREE.Vector3(6.0, 0, 37.0),
        new THREE.Vector3(10.0, 0, 38.8),
        new THREE.Vector3(-2.0, 0, 39.2)
      ], true),
      u: 0.42, speed: 1.25, minDay: 24, maxDay: 418
    },
    {
      rig: spawnWorker({ hat: 'blue', vest: 'yellow' }), // MEP & Finishing inspector along East frontage
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(31.5, 0, -24.0),
        new THREE.Vector3(31.5, 0, 2.0),
        new THREE.Vector3(33.2, 0, 2.0),
        new THREE.Vector3(33.2, 0, -24.0)
      ], true),
      u: 0.65, speed: 1.15, minDay: 85, maxDay: 405
    },
    {
      rig: spawnWorker({ hat: 'yellow', vest: 'orange' }), // Safety technician near guardhouse & South gate
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(34.2, 0, 29.0),
        new THREE.Vector3(24.0, 0, 39.0),
        new THREE.Vector3(18.0, 0, 38.5),
        new THREE.Vector3(33.0, 0, 26.5)
      ], true),
      u: 0.25, speed: 1.20, minDay: 12, maxDay: 428
    }
  ];

  walkers.forEach((w) => {
    w.len = w.curve.getLength();
    w.initU = w.u;
    root.add(w.rig.group);
  });

  // Task-Stationed Workers (concreting, rebar handling, materials, safety check)
  const taskWorkers = [
    { rig: spawnWorker({ hat: 'yellow', vest: 'yellow' }), pos: [35.2, 0, 22.8], rotY: -1.2, phase: 0.3, minDay: 6, maxDay: 425 },
    { rig: spawnWorker({ hat: 'yellow', vest: 'orange' }), pos: [-8.2, 0, 31.6], rotY: 0.2,  phase: 1.7, minDay: 48, maxDay: 220 },
    { rig: spawnWorker({ hat: 'yellow', vest: 'yellow' }), pos: [30.2, 0, 4.2],  rotY: -1.5, phase: 2.9, minDay: 52, maxDay: 235 },
    { rig: spawnWorker({ hat: 'blue',   vest: 'yellow' }), pos: [4.2,  0, 31.8], rotY: 0.4,  phase: 4.1, minDay: 215, maxDay: 398 },
    { rig: spawnWorker({ hat: 'white',  vest: 'orange' }), pos: [14.8, 0, 39.2], rotY: 2.8,  phase: 5.2, minDay: 14, maxDay: 435 }
  ];
  taskWorkers.forEach((tw) => {
    tw.rig.group.position.set(...tw.pos);
    tw.rig.group.rotation.y = tw.rotY;
    root.add(tw.rig.group);
  });

  function updateWorkers(dt, simTime, currentDay, isPaused) {
    for (const w of walkers) {
      const visible = currentDay >= w.minDay && currentDay <= w.maxDay;
      w.rig.group.visible = visible;
      if (!visible) continue;
      if (!isPaused) {
        w.u = (w.u + (w.speed * dt) / w.len) % 1.0;
      }
      const pt = w.curve.getPointAt(w.u);
      const tan = w.curve.getTangentAt(w.u);
      w.rig.group.position.copy(pt);
      w.rig.group.rotation.y = Math.atan2(tan.x, tan.z);

      const stride = isPaused ? 0 : Math.sin(simTime * 6.4 + w.initU * 12) * 0.52;
      w.rig.leftLeg.rotation.x = stride;
      w.rig.rightLeg.rotation.x = -stride;
      w.rig.leftArm.rotation.x = -stride * 0.72;
      w.rig.rightArm.rotation.x = stride * 0.72;
    }

    for (const tw of taskWorkers) {
      const visible = currentDay >= tw.minDay && currentDay <= tw.maxDay;
      tw.rig.group.visible = visible;
      if (!visible) continue;
      const g = isPaused ? 0 : Math.sin(simTime * 2.4 + tw.phase);
      tw.rig.rightArm.rotation.x = -0.55 + g * 0.35;
      tw.rig.leftArm.rotation.x = -0.25 - g * 0.18;
      tw.rig.headGroup.rotation.y = Math.sin(simTime * 1.1 + tw.phase) * 0.25;
    }
  }

  function resetWorkers() {
    for (const w of walkers) w.u = w.initU;
    updateWorkers(0, 0, 0, true);
  }

  return { root, updateWorkers, resetWorkers };
}
