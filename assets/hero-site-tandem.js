/**
 * OPUS Ecosystem — Marco 02 & Marco 03: Spatially Compatibilized Site Logistics
 * (Autodesk Tandem Neutral Technical Aesthetic — Zero Collisions, Zero Purple Props)
 *
 * Strictly validated against CLINIC_PROTECTED actual binary slice footprint:
 *   - Main core (Z in [-39, +10]): X in [-28.27, +28.27], Y in [-1.67, +13.80]
 *   - Mid-south (Z in [+10, +25]): X in [-27.41, +17.16] (X <= +6.43 for Z >= 15)
 *   - Far-south wing (Z in [+25, +38.96]): X in [-15.97, -3.36], Y in [-2.22, +2.30]
 *
 * Every temporary structure, material bay, utility run, and site element is placed strictly
 * in verified Clinic-free zones with explicit non-overlapping temporal handoffs:
 *   - Rebar Stockpile:     d in [44, 214)  (Bay B: SE X in [4.0, 13.2], Z in [32.0, 35.8])
 *   - Formwork & Shoring:  d in [106, 236) (Bay C: SE X in [15.8, 24.2], Z in [32.2, 35.6])
 *   - Masonry & MEP:       d in [215, 344) (Bay B: SE X in [4.0, 13.2], Z in [32.0, 35.8])
 *   - Finishing Crates:    d in [345, 400) (Bay B: SE X in [4.0, 13.2], Z in [32.0, 35.8])
 *   - Site Demobilization: d < 404         (Strictly BEFORE Urbanization starts at d = 405)
 */

import { applyTandemEdges } from './hero-tandem-style.js';

function createAggregateMoundGeo(THREE, radiusX, radiusZ, height, seed = 19) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const geo = new THREE.ConeGeometry(1.0, height, 18, 4);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = y / height;
    const ripple = 1 + 0.11 * Math.sin(x * 5 + z * 4) + 0.06 * (rnd() - 0.5);
    const smoothTop = t > 0.85 ? 0.92 : 1.0;
    pos.setXYZ(i, x * radiusX * ripple, y * smoothTop, z * radiusZ * ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildTandemConstructionSite(THREE, mats, edgeMaterial, { useRealGlbs = false } = {}) {
  const root = new THREE.Group();
  root.name = 'CONSTRUCTION_SITE';

  const { earthMat, gravelMat, concreteMat, rebarMat, pipeMat, conduitMat, ironMat, woodMat, darkSteelMat, glassMat } = mats;

  // Strictly neutral Autodesk Tandem / Revit technical materials (ZERO Opus purple on physical site props)
  const panelMat      = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.72, metalness: 0.08 });
  const postSteelMat  = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.52, metalness: 0.45 });
  const containerMatA = new THREE.MeshStandardMaterial({ color: 0x526174, roughness: 0.60, metalness: 0.30 });
  const containerMatB = new THREE.MeshStandardMaterial({ color: 0x627285, roughness: 0.62, metalness: 0.28 });
  const roofSheetMat  = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, roughness: 0.58, metalness: 0.36 });
  const sandMat       = new THREE.MeshStandardMaterial({ color: 0xcab89d, roughness: 0.95, metalness: 0.0 });
  const crushedMat    = new THREE.MeshStandardMaterial({ color: 0x949ba4, roughness: 0.94, metalness: 0.04 });
  const blockMat      = new THREE.MeshStandardMaterial({ color: 0xa67458, roughness: 0.88, metalness: 0.02 });
  const plyMat        = new THREE.MeshStandardMaterial({ color: 0x7a5c44, roughness: 0.78 });
  const shoringMat    = new THREE.MeshStandardMaterial({ color: 0x8f3a36, roughness: 0.52, metalness: 0.38 });
  const pvcMat        = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.50, metalness: 0.06 });
  const waterPipeMat  = new THREE.MeshStandardMaterial({ color: 0x3b6ea5, roughness: 0.48, metalness: 0.14 });
  const crateMat      = new THREE.MeshStandardMaterial({ color: 0xbba07d, roughness: 0.84 });

  // Registry of discrete physical entities for automated Marco 02/04 collision validation
  const auditEntities = [];

  /* --- A. Graded Site Earthwork Surface (Non-Intrusive, Recessed Under Full Clinic Footprint) --- */
  const earthworkGroup = new THREE.Group();
  earthworkGroup.name = 'SiteEarthwork';
  root.add(earthworkGroup);

  const ewGeo = new THREE.PlaneGeometry(75.6, 95.6, 40, 50);
  ewGeo.rotateX(-Math.PI / 2);
  const pos = ewGeo.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  const cSoil = new THREE.Color(0xc5baa9);
  const cCompacted = new THREE.Color(0xb1a799);
  const cGravel = new THREE.Color(0xb7bcc4);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 0.4;
    const z = pos.getZ(i) + 0.9;
    const underMainClinic = x > -28.6 && x < 28.6 && z > -39.4 && z < 11.0;
    const underMidClinic  = x > -28.0 && x < 17.8 && z >= 11.0 && z < 25.5;
    const underSouthWing  = x > -16.6 && x < -2.8 && z >= 25.5 && z < 39.6;
    const onHaulApron     = x > 14.0 && x < 38.0 && z > 18.0 && z < 39.5;

    let y = 0.0;
    if (underMainClinic || underMidClinic || underSouthWing) {
      y = -0.07;
      tmpC.copy(cGravel);
    } else if (onHaulApron) {
      y = 0.01;
      tmpC.copy(cCompacted).lerp(cGravel, 0.55);
    } else {
      y = 0.015 + Math.sin(x * 0.2) * Math.cos(z * 0.18) * 0.02;
      tmpC.copy(cSoil).lerp(cCompacted, 0.35);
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
  ewMesh.position.set(0.4, 0, 0.9);
  ewMesh.receiveShadow = true;
  ewMesh.userData.noTandemEdges = true;
  earthworkGroup.add(ewMesh);

  // Compacted crushed-stone access apron inside East Gate (Z in [28, 38], topY = +0.04 cleanly above earthwork +0.01)
  const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.06, 10.0), gravelMat);
  apronMesh.position.set(31.2, 0.01, 33.0);
  apronMesh.receiveShadow = true;
  apronMesh.userData.noTandemEdges = true;
  earthworkGroup.add(apronMesh);

  /* --- B. Site Mobilization (Z09_TEMPORARY_FACILITIES + Neutral Perimeter Hoarding) --- */
  const mobGroup = new THREE.Group();
  mobGroup.name = 'SiteMobilization';
  root.add(mobGroup);

  function addHoardingRun(name, x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const run = new THREE.Group();
    run.name = name;
    run.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
    run.rotation.y = angle;

    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, len), concreteMat);
    curb.position.y = 0.12;
    curb.castShadow = curb.receiveShadow = true;
    run.add(curb);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.08, len), panelMat);
    wall.position.y = 1.26;
    wall.castShadow = wall.receiveShadow = true;
    run.add(wall);

    // Subtle dark galvanized top cap rail (NO purple stripe)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, len), postSteelMat);
    rail.position.y = 2.34;
    run.add(rail);

    const postCount = Math.max(2, Math.floor(len / 4.5));
    const postGeo = new THREE.BoxGeometry(0.16, 2.38, 0.10);
    const posts = new THREE.InstancedMesh(postGeo, postSteelMat, postCount + 1);
    const d = new THREE.Object3D();
    for (let i = 0; i <= postCount; i++) {
      d.position.set(0, 1.19, -len * 0.5 + (i / postCount) * len);
      d.updateMatrix();
      posts.setMatrixAt(i, d.matrix);
    }
    run.add(posts);
    mobGroup.add(run);
    applyTandemEdges(THREE, run, { thresholdAngle: 32, edgeMaterial });
    auditEntities.push({ id: name, category: 'hoarding', obj: run, allowOverlapCategories: ['hoarding'] });
  }

  addHoardingRun('Hoarding_North', -37.8, -47.2, 38.6, -47.2);
  addHoardingRun('Hoarding_South', -37.8, 49.0, 38.6, 49.0);
  addHoardingRun('Hoarding_West',  -37.8, -47.2, -37.8, 49.0);
  addHoardingRun('Hoarding_EastN',  38.6, -47.2, 38.6, 28.0);
  addHoardingRun('Hoarding_EastS',  38.6, 38.0, 38.6, 49.0);

  // Clean galvanized steel gate pillars flanking Z in [28.0, 38.0]
  for (const [idx, gz] of [[0, 28.1], [1, 37.9]]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.75, 0.34), postSteelMat);
    pillar.name = `GatePillar_${idx}`;
    pillar.position.set(38.6, 1.375, gz);
    pillar.castShadow = true;
    mobGroup.add(pillar);
    applyTandemEdges(THREE, pillar, { thresholdAngle: 30, edgeMaterial });
  }

  if (!useRealGlbs) {
    // Legacy PoC primitive facilities (replaced in Marco 04 by real CC0 GLB cabins, containers, toilets & generator)
    const guarita = new THREE.Group();
    guarita.name = 'Guardhouse';
    guarita.position.set(35.2, 0, 41.4);
    const gBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 2.6), panelMat);
    gBase.position.y = 0.525;
    gBase.castShadow = gBase.receiveShadow = true;
    guarita.add(gBase);
    const gGlass = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.15, 2.38), glassMat);
    gGlass.position.y = 1.62;
    guarita.add(gGlass);
    const gRoof = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 3.1), postSteelMat);
    gRoof.position.y = 2.32;
    gRoof.castShadow = true;
    guarita.add(gRoof);
    mobGroup.add(guarita);
    applyTandemEdges(THREE, guarita, { thresholdAngle: 28, edgeMaterial });
    auditEntities.push({ id: 'Guardhouse', category: 'facility', obj: guarita });

    function buildNeutralModule(name, x, z, mat) {
      const cg = new THREE.Group();
      cg.name = name;
      cg.position.set(x, 0, z);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.14, 3.0), concreteMat);
      pad.position.y = 0.07;
      pad.receiveShadow = true;
      cg.add(pad);
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.65, 2.75), mat);
      body.position.y = 1.465;
      body.castShadow = body.receiveShadow = true;
      cg.add(body);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(6.94, 0.16, 2.88), postSteelMat);
      trim.position.y = 2.74;
      cg.add(trim);
      for (const wx of [-1.7, 1.7]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.08, 2.82), darkSteelMat);
        frame.position.set(wx, 1.58, 0);
        cg.add(frame);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.94, 2.86), glassMat);
        pane.position.set(wx, 1.58, 0);
        cg.add(pane);
      }
      mobGroup.add(cg);
      applyTandemEdges(THREE, cg, { thresholdAngle: 28, edgeMaterial });
      auditEntities.push({ id: name, category: 'facility', obj: cg });
    }

    buildNeutralModule('SiteOffice_ModuleA', 11.0, 44.5, containerMatA);
    buildNeutralModule('SiteOffice_ModuleB', 20.5, 44.5, containerMatB);

    const pavilion = new THREE.Group();
    pavilion.name = 'SiteWarehousePavilion';
    pavilion.position.set(-24.5, 0, 44.5);
    const pavSlab = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.16, 4.8), concreteMat);
    pavSlab.position.y = 0.08;
    pavSlab.receiveShadow = true;
    pavilion.add(pavSlab);
    const almox = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.85, 4.2), panelMat);
    almox.position.set(-2.6, 1.585, 0);
    almox.castShadow = almox.receiveShadow = true;
    pavilion.add(almox);
    for (const px of [1.2, 5.4]) {
      for (const pz of [-1.9, 1.9]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 8), postSteelMat);
        col.position.set(px, 1.61, pz);
        col.castShadow = true;
        pavilion.add(col);
      }
    }
    const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.18, 5.1), roofSheetMat);
    pavRoof.position.y = 3.12;
    pavRoof.castShadow = pavRoof.receiveShadow = true;
    pavilion.add(pavRoof);
    mobGroup.add(pavilion);
    applyTandemEdges(THREE, pavilion, { thresholdAngle: 28, edgeMaterial });
    auditEntities.push({ id: 'SiteWarehousePavilion', category: 'facility', obj: pavilion });
  } else {
    // Concrete utility foundation slabs under real GLB cabins, containers, toilets & generator (InstancedMesh = 1 draw call!)
    const slabs = [
      [ 10.5, 44.6, 7.2, 3.6],
      [ 20.5, 44.6, 7.2, 3.6],
      [-24.6, 44.6, 9.6, 3.4],
      [-14.6, 44.6, 6.2, 2.2],
      [ 28.5, 44.6, 2.2, 1.8],
      // Laydown bay concrete staging pads (Bay B & Bay C) for neat site organization (topY = +0.06)
      [  8.6, 34.0, 9.6, 4.4],
      [ 20.0, 34.0, 8.6, 4.2]
    ];
    const dObj = new THREE.Object3D();
    const slabInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 1), concreteMat, slabs.length);
    slabInst.receiveShadow = true;
    slabInst.userData.noTandemEdges = true;
    slabs.forEach(([sx, sz, sw, sd], i) => {
      dObj.position.set(sx, 0.04, sz);
      dObj.rotation.set(0, 0, 0);
      dObj.scale.set(sw, 1, sd);
      dObj.updateMatrix();
      slabInst.setMatrixAt(i, dObj.matrix);
    });
    mobGroup.add(slabInst);

    // Marco 08: Segregated Worker Pedestrian Walkway (Z04 South Strip Z = 40.2) + Safety Yellow Striping
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xdba31c, roughness: 0.70, metalness: 0.06 });
    const walkwayMat = new THREE.MeshStandardMaterial({ color: 0x626e7d, roughness: 0.88, metalness: 0.04 });
    const walkwaySlab = new THREE.Mesh(new THREE.BoxGeometry(62.0, 0.05, 1.85), walkwayMat);
    walkwaySlab.position.set(1.5, 0.035, 40.3); // topY = +0.06 cleanly above earthwork +0.015!
    walkwaySlab.receiveShadow = true;
    walkwaySlab.userData.noTandemEdges = true;
    mobGroup.add(walkwaySlab);

    // Safety stripes flanking worker walkway + East Gate logistics corridor (1 InstancedMesh!)
    const stripeSpecs = [
      [1.5,  0.068, 39.42, 61.6, 0.016, 0.10],
      [1.5,  0.068, 41.18, 61.6, 0.016, 0.10],
      [8.6,  0.085, 31.85,  9.4, 0.014, 0.09],
      [8.6,  0.085, 36.15,  9.4, 0.014, 0.09],
      [20.0, 0.085, 31.95,  8.4, 0.014, 0.09],
      [20.0, 0.085, 36.05,  8.4, 0.014, 0.09]
    ];
    const sStripeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), safetyYellowMat, stripeSpecs.length);
    sStripeInst.userData.noTandemEdges = true;
    stripeSpecs.forEach(([x, y, z, sx, sy, sz], i) => {
      dObj.position.set(x, y, z);
      dObj.rotation.set(0, 0, 0);
      dObj.scale.set(sx, sy, sz);
      dObj.updateMatrix();
      sStripeInst.setMatrixAt(i, dObj.matrix);
    });
    mobGroup.add(sStripeInst);

    // Instanced Safety Cones / Delineators along worker walkway & material bays (strictly outside machine envelopes!)
    const coneCoords = [
      [-26, 39.2], [-18, 39.2], [-10, 39.2], [2, 39.2], [10, 39.2], [18, 39.2], [26, 39.2],
      [28.5, 29.5], [35.5, 29.5], [28.5, 36.8], [35.5, 36.8]
    ];
    const coneGeo = new THREE.ConeGeometry(0.18, 0.68, 8);
    coneGeo.translate(0, 0.34, 0);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.56, metalness: 0.05 });
    const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, coneCoords.length);
    coneInst.castShadow = true;
    coneCoords.forEach(([cx, cz], i) => {
      dObj.position.set(cx, 0.02, cz);
      dObj.rotation.set(0, 0, 0);
      dObj.scale.set(1, 1, 1);
      dObj.updateMatrix();
      coneInst.setMatrixAt(i, dObj.matrix);
    });
    mobGroup.add(coneInst);

    // Technical Jobsite Project Signboard mounted inside East Gate perimeter (neutral Tandem aesthetic)
    const signBoard = new THREE.Group();
    signBoard.name = 'SiteEngineeringSignboard';
    signBoard.position.set(36.2, 0.0, 26.2);
    signBoard.rotation.y = Math.PI * 0.5;
    for (const px of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.7, 8), postSteelMat);
      post.position.set(px, 1.35, 0);
      post.castShadow = true;
      signBoard.add(post);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.45, 0.08), panelMat);
    panel.position.set(0, 2.0, 0);
    panel.castShadow = true;
    signBoard.add(panel);
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.24, 0.09), postSteelMat);
    headerBar.position.set(0, 2.61, 0);
    signBoard.add(headerBar);
    mobGroup.add(signBoard);
    applyTandemEdges(THREE, signBoard, { thresholdAngle: 30, edgeMaterial });
    auditEntities.push({ id: 'SiteEngineeringSignboard', category: 'facility', obj: signBoard, expectedGroundY: 0.0 });
  }

  /* --- C. Phase-Segmented Non-Overlapping Material Laydown Bays (Z05) --- */
  // Bay A: Aggregates (Southwest Clinic-free zone X in [-31.5, -19.5], Z in [31.5, 36.5], d in [22, 390))
  const aggregatesGroup = new THREE.Group();
  aggregatesGroup.name = 'BayA_Aggregates';
  root.add(aggregatesGroup);
  for (let b = 0; b < 2; b++) {
    const bx = -28.5 + b * 6.0;
    const bz = 34.0;
    const backW = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.45, 0.26), concreteMat);
    backW.position.set(bx, 0.725, bz + 2.2);
    backW.castShadow = backW.receiveShadow = true;
    aggregatesGroup.add(backW);
    for (const sx of [-2.6, 2.6]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.45, 4.4), concreteMat);
      sideW.position.set(bx + sx, 0.725, bz);
      sideW.castShadow = sideW.receiveShadow = true;
      aggregatesGroup.add(sideW);
    }
    const mound = new THREE.Mesh(
      createAggregateMoundGeo(THREE, 2.05, 1.75, 1.45, 31 + b * 17),
      b === 0 ? sandMat : crushedMat
    );
    mound.position.set(bx, 0.0, bz + 0.15);
    mound.castShadow = mound.receiveShadow = true;
    mound.userData.noTandemEdges = true;
    aggregatesGroup.add(mound);
  }
  applyTandemEdges(THREE, aggregatesGroup, { thresholdAngle: 30, edgeMaterial });
  auditEntities.push({ id: 'BayA_Aggregates', category: 'stockpile', obj: aggregatesGroup });

  // Bay B1: Rebar Stockpile (SE Clinic-free zone X in [4.0, 13.2], Z in [32.0, 35.8], d in [44, 214))
  const rebarYardGroup = new THREE.Group();
  rebarYardGroup.name = 'BayB1_RebarStockpile';
  root.add(rebarYardGroup);
  for (const sx of [5.6, 8.6, 11.6]) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 3.6), woodMat);
    sleeper.position.set(sx, 0.08, 34.0);
    rebarYardGroup.add(sleeper);
  }
  const rodGeo = new THREE.CylinderGeometry(0.028, 0.028, 8.8, 6);
  rodGeo.rotateZ(Math.PI / 2);
  const rodInst = new THREE.InstancedMesh(rodGeo, rebarMat, 30);
  rodInst.castShadow = true;
  const dummy = new THREE.Object3D();
  let rIdx = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 10; col++) {
      dummy.position.set(8.6, 0.22 + row * 0.08, 32.6 + col * 0.30);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rodInst.setMatrixAt(rIdx++, dummy.matrix);
    }
  }
  rebarYardGroup.add(rodInst);
  auditEntities.push({ id: 'BayB1_RebarStockpile', category: 'stockpile', obj: rebarYardGroup });

  // Bay C: Formwork & Tubular Shoring (SE X in [15.8, 24.2], Z in [32.2, 35.6], d in [106, 236))
  const formworkGroup = new THREE.Group();
  formworkGroup.name = 'BayC_FormworkAndShoring';
  root.add(formworkGroup);
  for (let s = 0; s < 2; s++) {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.35), plyMat);
    stack.position.set(17.2 + s * 3.0, 0.46, 34.0);
    stack.castShadow = stack.receiveShadow = true;
    formworkGroup.add(stack);
  }
  const propGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.8, 6);
  propGeo.rotateZ(Math.PI / 2);
  const propsInst = new THREE.InstancedMesh(propGeo, shoringMat, 18);
  propsInst.castShadow = true;
  for (let i = 0; i < 18; i++) {
    dummy.position.set(22.6, 0.16 + Math.floor(i / 6) * 0.1, 33.4 + (i % 6) * 0.16);
    dummy.updateMatrix();
    propsInst.setMatrixAt(i, dummy.matrix);
  }
  formworkGroup.add(propsInst);
  applyTandemEdges(THREE, formworkGroup, { thresholdAngle: 30, edgeMaterial });
  auditEntities.push({ id: 'BayC_FormworkAndShoring', category: 'stockpile', obj: formworkGroup });

  // Bay B2: Masonry Pallets & MEP Pipe Rack (Reuses Bay B strictly AFTER Rebar finishes: d in [215, 344))
  const masonryMepGroup = new THREE.Group();
  masonryMepGroup.name = 'BayB2_MasonryAndMep';
  root.add(masonryMepGroup);
  if (!useRealGlbs) {
    for (let p = 0; p < 3; p++) {
      const px = 5.0 + p * 1.85;
      const pal = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 1.25), woodMat);
      pal.position.set(px, 0.07, 34.0);
      masonryMepGroup.add(pal);
      const blocks = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.10, 1.15), blockMat);
      blocks.position.set(px, 0.69, 34.0);
      blocks.castShadow = blocks.receiveShadow = true;
      masonryMepGroup.add(blocks);
    }
  }
  const stockPipeGeo = new THREE.CylinderGeometry(0.09, 0.09, 3.6, 8);
  stockPipeGeo.rotateZ(Math.PI / 2);
  [pvcMat, waterPipeMat, conduitMat].forEach((pm, row) => {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(stockPipeGeo, pm);
      m.position.set(11.3, 0.18 + row * 0.20, 33.6 + k * 0.28);
      m.castShadow = true;
      masonryMepGroup.add(m);
    }
  });
  applyTandemEdges(THREE, masonryMepGroup, { thresholdAngle: 30, edgeMaterial });
  auditEntities.push({ id: 'BayB2_MasonryAndMep', category: 'stockpile', obj: masonryMepGroup });

  // Bay B3: Finishing Material Crates (Reuses Bay B strictly AFTER Masonry finishes: d in [345, 400))
  const finishingYardGroup = new THREE.Group();
  finishingYardGroup.name = 'BayB3_FinishingCrates';
  root.add(finishingYardGroup);
  if (!useRealGlbs) {
    for (let c = 0; c < 4; c++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.08, 1.25), crateMat);
      crate.position.set(5.2 + c * 2.25, 0.54, 34.0);
      crate.castShadow = crate.receiveShadow = true;
      finishingYardGroup.add(crate);
    }
    applyTandemEdges(THREE, finishingYardGroup, { thresholdAngle: 30, edgeMaterial });
    auditEntities.push({ id: 'BayB3_FinishingCrates', category: 'stockpile', obj: finishingYardGroup });
  }

  /* --- D. External Utility Runs (Strictly Outside Clinic & Crane Footprints: d in [80, 145)) --- */
  const perimeterInfraGroup = new THREE.Group();
  perimeterInfraGroup.name = 'PerimeterInfrastructure';
  root.add(perimeterInfraGroup);

  const westTrench = new THREE.Group();
  westTrench.name = 'WestUtilityRun';
  const westCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-33.6, 0.18, -36.0),
    new THREE.Vector3(-33.6, 0.18, -6.0),
    new THREE.Vector3(-33.6, 0.18, 22.0)
  ]);
  const westPipe = new THREE.Mesh(new THREE.TubeGeometry(westCurve, 32, 0.24, 8, false), pipeMat);
  westPipe.castShadow = true;
  westTrench.add(westPipe);
  for (const mz of [-34.0, -6.0, 20.0]) {
    const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.42, 12), concreteMat);
    mh.position.set(-33.6, 0.21, mz);
    mh.castShadow = true;
    westTrench.add(mh);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 12), ironMat);
    lid.position.set(-33.6, 0.44, mz);
    westTrench.add(lid);
  }
  perimeterInfraGroup.add(westTrench);
  auditEntities.push({ id: 'WestUtilityRun', category: 'infra', obj: westTrench });

  const eastTrench = new THREE.Group();
  eastTrench.name = 'EastUtilityRun';
  const eastCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(33.6, 0.18, -32.0),
    new THREE.Vector3(33.6, 0.18, -12.0),
    new THREE.Vector3(33.6, 0.18, 8.0)
  ]);
  const eastPipe = new THREE.Mesh(new THREE.TubeGeometry(eastCurve, 28, 0.16, 8, false), waterPipeMat);
  eastPipe.castShadow = true;
  eastTrench.add(eastPipe);
  perimeterInfraGroup.add(eastTrench);
  auditEntities.push({ id: 'EastUtilityRun', category: 'infra', obj: eastTrench });

  return {
    root,
    earthworkGroup,
    mobGroup,
    aggregatesGroup,
    rebarYardGroup,
    formworkGroup,
    masonryMepGroup,
    finishingYardGroup,
    perimeterInfraGroup,
    auditEntities
  };
}
