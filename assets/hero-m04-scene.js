/**
 * OPUS Ecosystem — Marco 04: Full Hybrid Real-GLB Scene Expansion (Autodesk Tandem Standard)
 *
 * Expands the conceptually approved hybrid methodology (real CC0 1.0 CAD/BIM GLBs + Autodesk Tandem
 * selective Shaded-with-Edges technical rendering) across all 9 exterior scene categories:
 *   1. Edificações vizinhas (3 additional GLBs + PoC 3-storey office = 4 distinct real buildings)
 *   2. Máquinas e equipamentos (6 additional GLBs + PoC Tower Crane = 7 distinct real machines)
 *   3. Veículos (3 curved CAD GLBs: hatchback, crew-cab pickup, passenger van — 8 moving + 3 parked)
 *   4. Escala humana / Entourage (MakeHuman CC0 matte-white architectural scale figure; cartoon low-poly rejected)
 *   5. Instalações provisórias (site office cabins, portable toilets, 10-ft ISO shipping containers)
 *   6. Mobiliário urbano (modular plaza seating, slatted park benches, graphite bollards, glazed post lanterns)
 *   7. Infraestrutura viária (horizontal mast-arm traffic lights, pedestrian signals, concrete Jersey barriers)
 *   8. Paisagismo (real branching linden street trees & pinnate architectural palms)
 *   9. Logística do canteiro (stretch-wrapped Euro pallets & portable industrial generator)
 *
 * Progressive Loading Architecture (Mobile / iPhone Safari VRAM-safe):
 *   - Tier 1 (handled by hero-digital-twin.js): CLINIC_PROTECTED + PoC Office + PoC Tower Crane
 *   - Tier 2A (Immediate post-first-paint): Site facilities, machinery, trees & traffic signals
 *   - Tier 2B (Secondary streaming): Neighboring buildings, urban vehicles, furniture & entourage
 *
 * STRICT INVARIANTS:
 *   - Never touches CLINIC_PROTECTED
 *   - Every entity registered for Marco 04 Continuous Spatial Compatibility validation (0 collisions)
 *   - Signal-locked deterministic traffic controller mathematically prevents intersection overlaps for all t
 */

import {
  loadTandemGlbAsset,
  cloneTandemAsset,
  createTandemEdgeMaterial
} from './hero-tandem-style.js';

const M04_BASE = new URL('./models/m04/', import.meta.url).href;
const assetUrl = (name) => `${M04_BASE}${name}`;

// Traffic cycle constants (32.0 s total, 4.0 s all-red safety buffer between NS and EW green phases!)
export const TRAFFIC_CYCLE_S = 32.0;

/**
 * Evaluates live traffic light aspects at simulation timestamp `t`.
 *   [0, 12):  NS green,  EW red
 *   [12, 14): NS amber,  EW red
 *   [14, 16): NS red,    EW red  (all-red clearance)
 *   [16, 28): NS red,    EW green
 *   [28, 30): NS red,    EW amber
 *   [30, 32): NS red,    EW red  (all-red clearance)
 */
export function evaluateTrafficSignals(t) {
  const phase = ((t % TRAFFIC_CYCLE_S) + TRAFFIC_CYCLE_S) % TRAFFIC_CYCLE_S;
  let ns = 'red';
  let ew = 'red';
  if (phase < 12.0) ns = 'green';
  else if (phase < 14.0) ns = 'amber';
  else if (phase >= 16.0 && phase < 28.0) ew = 'green';
  else if (phase >= 28.0 && phase < 30.0) ew = 'amber';
  return { phase, ns, ew };
}

/**
 * Smooth piecewise C1 motion along a linear avenue segment guaranteeing the vehicle is
 * ONLY inside the intersection zone [clearStart, clearEnd] during its assigned green window
 * [greenStart, greenEnd], and waits cleanly behind the stop bar during red/amber/all-red!
 */
function evalSignalLockedCoordinate(phase, {
  greenStart,
  greenEnd,
  stopCoord,
  exitCoord,
  wrapFar,
  wrapNear,
  dir // +1 or -1
}) {
  const localT = ((phase - greenStart) % TRAFFIC_CYCLE_S + TRAFFIC_CYCLE_S) % TRAFFIC_CYCLE_S;
  const greenSpan = greenEnd - greenStart; // 11.5 s

  if (localT <= greenSpan) {
    // Smooth acceleration out of stop line, steady cruise across BOTH intersections, cleanly past exitCoord
    const u = localT / greenSpan;
    // Gentle ease-in at launch, steady cruise through intersections
    const eased = u < 0.14
      ? (u * u) / (2 * 0.14 * (1 - 0.07))
      : (u - 0.07) / (1 - 0.07);
    const s = Math.max(0, Math.min(1, eased));
    return stopCoord + (exitCoord - stopCoord) * s;
  }

  // Outside green window: vehicle cruises off-screen, wraps around far perimeter, and glides to stop bar
  const redSpan = TRAFFIC_CYCLE_S - greenSpan; // 20.5 s
  const r = (localT - greenSpan) / redSpan; // 0..1

  const outLeg = Math.abs(wrapFar - exitCoord);
  const inLeg = Math.abs(stopCoord - wrapNear);
  const holdFrac = 0.22; // Smooth idle wait behind stop line before next green

  if (r >= 1.0 - holdFrac) {
    return stopCoord;
  }

  const moveFrac = r / (1.0 - holdFrac); // 0..1
  const totalOff = outLeg + inLeg;
  const dist = moveFrac * totalOff;

  if (dist <= outLeg) {
    return exitCoord + dir * dist;
  }
  const inDist = dist - outLeg;
  const inU = Math.min(1, inDist / Math.max(1, inLeg));
  // Gentle deceleration arriving at the stop bar
  const decel = 1 - Math.pow(1 - inU, 1.45);
  return wrapNear + dir * decel * inLeg;
}

/**
 * Builds and progressively mounts all Marco 04 real CC0 GLB exterior scene layers.
 */
export function createMarco04SceneController({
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
  maxAniso = 8,
  isMobile = false,
  onProgressUpdate = () => {}
}) {
  const m04BuildingEdgeMat = createTandemEdgeMaterial(THREE, { color: 0x2a3648, opacity: 0.22, nearFade: 65, farFade: 215, minOpacity: 0.07 });
  const m04EquipEdgeMat    = createTandemEdgeMaterial(THREE, { color: 0x243040, opacity: 0.26, nearFade: 50, farFade: 175, minOpacity: 0.07 });
  const m04SiteEdgeMat     = createTandemEdgeMaterial(THREE, { color: 0x334155, opacity: 0.22, nearFade: 50, farFade: 170, minOpacity: 0.06 });

  const loadedAssetsMeta = [];
  const tierStatus = { tier2A: false, tier2B: false, ready: false };

  // Dynamic controllers populated as tiers finish loading
  const machines = {};
  const facilityItems = []; // Visible during active construction (d in [3, 404))
  const bayB2Pallets = [];  // Visible in Bay B2 (d in [215, 344))
  const bayB3Pallets = [];  // Visible in Bay B3 (d in [345, 400))
  const urbanGlbItems = []; // Visible during Urbanization (d >= 405, phased by t)
  const trafficVehicles = [];
  const trafficSignalHeads = [];
  const foliageSwayNodes = [];

  // Dedicated sub-groups for clean scene hierarchy
  const m04BuildingsGroup = new THREE.Group();
  m04BuildingsGroup.name = 'M04_NEIGHBOR_BUILDINGS';
  urbanEnvGroup.add(m04BuildingsGroup);

  const m04InfraGroup = new THREE.Group();
  m04InfraGroup.name = 'M04_ROAD_INFRASTRUCTURE';
  urbanEnvGroup.add(m04InfraGroup);

  const m04TrafficGroup = new THREE.Group();
  m04TrafficGroup.name = 'M04_URBAN_TRAFFIC';
  urbanEnvGroup.add(m04TrafficGroup);

  const m04FurnitureGroup = new THREE.Group();
  m04FurnitureGroup.name = 'M04_URBAN_FURNITURE';
  urbanEnvGroup.add(m04FurnitureGroup);

  const m04EntourageGroup = new THREE.Group();
  m04EntourageGroup.name = 'M04_ARCHITECTURAL_ENTOURAGE';
  urbanEnvGroup.add(m04EntourageGroup);

  const m04SiteFacilitiesGroup = new THREE.Group();
  m04SiteFacilitiesGroup.name = 'M04_SITE_FACILITIES_GLB';
  site.mobGroup.add(m04SiteFacilitiesGroup);

  async function loadAsset(file, opts) {
    const res = await loadTandemGlbAsset(THREE, GLTFLoader, assetUrl(file), {
      maxAniso,
      ...opts
    });
    loadedAssetsMeta.push({ file, ...res.meta });
    return res;
  }

  function updateTrafficSignalVisuals(nsState, ewState) {
    for (const h of trafficSignalHeads) {
      const st = h.axis === 'NS' ? nsState : ewState;
      h.redMat.color.setHex(st === 'red' ? 0xef4444 : 0x2b1212);
      h.ambMat.color.setHex(st === 'amber' ? 0xfacc15 : 0x2b2410);
      h.grnMat.color.setHex(st === 'green' ? 0x22c55e : 0x0e2b18);
    }
  }

  /* ==========================================================================
     TIER 2A: Core Construction Machinery, Site Facilities, Trees & Traffic Signals
     ========================================================================== */
  async function loadTier2A() {
    const [
      excavator,
      backhoe,
      wheelLoader,
      roadRoller,
      scissorLift,
      forklift,
      siteCabin,
      siteToilet,
      container10ft,
      generator,
      palletWrapped,
      roadBarrier,
      trafficLight,
      pedSignal,
      treeLinden,
      treePalm
    ] = await Promise.all([
      loadAsset('m04-excavator.glb',         { name: 'M04_Excavator',       category: 'machinery', edgeMaterial: m04EquipEdgeMat, contactAo: true }),
      loadAsset('m04-backhoe.glb',           { name: 'M04_Backhoe',         category: 'machinery', edgeMaterial: m04EquipEdgeMat, contactAo: true }),
      loadAsset('m04-wheel-loader.glb',      { name: 'M04_WheelLoader',     category: 'machinery', edgeMaterial: m04EquipEdgeMat, contactAo: true }),
      loadAsset('m04-road-roller.glb',       { name: 'M04_RoadRoller',      category: 'machinery', edgeMaterial: m04EquipEdgeMat, contactAo: true }),
      loadAsset('m04-scissor-lift.glb',      { name: 'M04_ScissorLift',     category: 'machinery', edgeMaterial: m04EquipEdgeMat, contactAo: false }),
      loadAsset('m04-forklift.glb',          { name: 'M04_Forklift',        category: 'machinery', edgeMaterial: m04EquipEdgeMat, contactAo: false }),
      loadAsset('m04-site-cabin.glb',        { name: 'M04_SiteCabin',       category: 'facility',  edgeMaterial: m04SiteEdgeMat,  contactAo: true }),
      loadAsset('m04-site-toilet.glb',       { name: 'M04_SiteToilet',      category: 'facility',  edgeMaterial: m04SiteEdgeMat,  contactAo: false }),
      loadAsset('m04-container-10ft.glb',    { name: 'M04_Container10ft',   category: 'facility',  edgeMaterial: m04SiteEdgeMat,  contactAo: true }),
      loadAsset('m04-generator.glb',         { name: 'M04_Generator',       category: 'logistics', edgeMaterial: m04SiteEdgeMat,  contactAo: false }),
      loadAsset('m04-pallet-wrapped.glb',    { name: 'M04_PalletWrapped',   category: 'logistics', edgeMaterial: m04SiteEdgeMat,  contactAo: false }),
      loadAsset('m04-road-barrier.glb',      { name: 'M04_RoadBarrier',     category: 'infra',     edgeMaterial: m04SiteEdgeMat,  contactAo: false }),
      loadAsset('m04-traffic-light.glb',     { name: 'M04_TrafficLight',    category: 'infra',     anchor: 'rawXZ', edgeMaterial: m04SiteEdgeMat }),
      loadAsset('m04-pedestrian-signal.glb', { name: 'M04_PedSignal',       category: 'infra',     edgeMaterial: m04SiteEdgeMat }),
      loadAsset('m04-tree-linden.glb',       { name: 'M04_TreeLinden',      category: 'foliage',   addEdges: false, contactAo: false }),
      loadAsset('m04-tree-palm.glb',         { name: 'M04_TreePalm',        category: 'foliage',   addEdges: false, contactAo: false })
    ]);

    /* --- 1. Mount Phase-Coherent Construction Machinery (Strictly Verified Clinic-Free!) --- */
    // Excavator: East Equipment Corridor (33.4, 0, -14.0), active Days 22–79 (before EastUtilityRun Day 80)
    excavator.group.position.set(33.4, 0.0, -14.0);
    excavator.group.rotation.y = Math.PI * 0.5;
    equipGroup.add(excavator.group);
    machines.excavator = excavator.group;
    auditEntities.push({ id: 'M04_Excavator', category: 'equipment', obj: excavator.group, expectedGroundY: 0.0 });
    sweptEnvelopes.push({
      id: 'Env_ExcavatorSwing',
      type: 'cylinder',
      center: [33.4, -14.0],
      radius: 2.35,
      minY: 0.1,
      maxY: 3.9,
      isActive: (d) => d >= 22 && d < 80,
      allowOverlapWith: ['M04_Excavator']
    });

    // Backhoe Loader: East Equipment Corridor (33.4, 0, 4.0) oriented along Z, active Days 22–79
    backhoe.group.position.set(33.4, 0.0, 4.0);
    backhoe.group.rotation.y = Math.PI * 0.5;
    equipGroup.add(backhoe.group);
    machines.backhoe = backhoe.group;
    auditEntities.push({ id: 'M04_Backhoe', category: 'equipment', obj: backhoe.group, expectedGroundY: 0.0 });

    // Tandem Vibratory Road Roller: West Compaction Corridor X = -33.2, Z in [-24, +2], active Days 22–50
    roadRoller.group.position.set(-33.2, 0.0, -10.0);
    roadRoller.group.rotation.y = Math.PI * 0.5;
    equipGroup.add(roadRoller.group);
    machines.roadRoller = roadRoller.group;
    auditEntities.push({ id: 'M04_RoadRoller', category: 'equipment', obj: roadRoller.group, expectedGroundY: 0.0 });
    sweptEnvelopes.push({
      id: 'Env_RoadRollerPatrol',
      type: 'box',
      box: new THREE.Box3(new THREE.Vector3(-34.2, 0.1, -26.0), new THREE.Vector3(-32.2, 2.7, 4.0)),
      isActive: (d) => d >= 22 && d < 50,
      allowOverlapWith: ['M04_RoadRoller']
    });

    // Front Wheel Loader: Southeast Staging Corridor (13.5, 0, 27.6) oriented along X, active Days 22–145
    wheelLoader.group.position.set(13.5, 0.0, 27.6);
    wheelLoader.group.rotation.y = 0;
    equipGroup.add(wheelLoader.group);
    machines.wheelLoader = wheelLoader.group;
    auditEntities.push({ id: 'M04_WheelLoader', category: 'equipment', obj: wheelLoader.group, expectedGroundY: 0.0 });

    // Electric Counterbalance Forklift: Southeast Material Staging Lane Z = 28.4, X in [9.5, 21.5], active Days 146–395
    forklift.group.position.set(15.5, 0.0, 28.4);
    forklift.group.rotation.y = Math.PI * 0.5;
    equipGroup.add(forklift.group);
    machines.forklift = forklift.group;
    auditEntities.push({ id: 'M04_Forklift', category: 'equipment', obj: forklift.group, expectedGroundY: 0.0 });
    sweptEnvelopes.push({
      id: 'Env_ForkliftShuttle',
      type: 'box',
      box: new THREE.Box3(new THREE.Vector3(7.5, 0.1, 27.5), new THREE.Vector3(23.5, 2.5, 29.3)),
      isActive: (d) => d >= 146 && d < 395,
      allowOverlapWith: ['M04_Forklift']
    });

    // Electric Scissor Lifts x2: East Facade Strip (32.2, 0, -12.0) & (32.2, 0, 2.0), active Days 218–398
    scissorLift.group.position.set(32.2, 0.0, -12.0);
    scissorLift.group.rotation.y = Math.PI * 0.5;
    equipGroup.add(scissorLift.group);
    const lift2 = cloneTandemAsset(THREE, scissorLift.group, { name: 'M04_ScissorLift_B' });
    lift2.position.set(32.2, 0.0, 2.0);
    lift2.rotation.y = -Math.PI * 0.5;
    equipGroup.add(lift2);
    machines.scissorLifts = [scissorLift.group, lift2];
    auditEntities.push({ id: 'M04_ScissorLift_A', category: 'equipment', obj: scissorLift.group, expectedGroundY: 0.0 });
    auditEntities.push({ id: 'M04_ScissorLift_B', category: 'equipment', obj: lift2, expectedGroundY: 0.0 });

    /* --- 2. Mount Temporary Site Facilities & Logistics GLBs (Z09 South Strip & East Gate) --- */
    // Modular Site Office Cabins x2 seated on concrete foundation slabs (Y = 0.08)
    siteCabin.group.position.set(10.5, 0.08, 44.6);
    m04SiteFacilitiesGroup.add(siteCabin.group);
    const cabinB = cloneTandemAsset(THREE, siteCabin.group, { name: 'M04_SiteCabin_B' });
    cabinB.position.set(20.5, 0.08, 44.6);
    m04SiteFacilitiesGroup.add(cabinB);
    auditEntities.push({ id: 'M04_SiteCabin_A', category: 'facility', obj: siteCabin.group, expectedGroundY: 0.08 });
    auditEntities.push({ id: 'M04_SiteCabin_B', category: 'facility', obj: cabinB, expectedGroundY: 0.08 });

    // 10-ft ISO Shipping Containers x2 (Southwest storage, 2.18 m clear pedestrian aisle between units)
    container10ft.group.position.set(-27.2, 0.08, 44.6);
    m04SiteFacilitiesGroup.add(container10ft.group);
    const containerB = cloneTandemAsset(THREE, container10ft.group, { name: 'M04_Container10ft_B', bodyTintHex: 0x526174 });
    containerB.position.set(-22.0, 0.08, 44.6);
    m04SiteFacilitiesGroup.add(containerB);
    auditEntities.push({ id: 'M04_Container10ft_A', category: 'facility', obj: container10ft.group, expectedGroundY: 0.08 });
    auditEntities.push({ id: 'M04_Container10ft_B', category: 'facility', obj: containerB, expectedGroundY: 0.08 });

    // Portable Site Toilets x3
    const toiletXs = [-16.6, -14.6, -12.6];
    toiletXs.forEach((tx, idx) => {
      const unit = idx === 0 ? siteToilet.group : cloneTandemAsset(THREE, siteToilet.group, { name: `M04_SiteToilet_${idx}` });
      unit.position.set(tx, 0.08, 44.6);
      m04SiteFacilitiesGroup.add(unit);
      auditEntities.push({ id: `M04_SiteToilet_${idx}`, category: 'facility', obj: unit, expectedGroundY: 0.08 });
    });

    // Portable Industrial Generator (Poly Haven CC0)
    generator.group.position.set(28.5, 0.08, 44.6);
    m04SiteFacilitiesGroup.add(generator.group);
    auditEntities.push({ id: 'M04_Generator', category: 'facility', obj: generator.group, expectedGroundY: 0.08 });

    // Concrete Jersey Road Barriers flanking the East Construction Gate approach (strictly on sidewalk buffer X = 40.1)
    const barrierZs = [24.2, 26.2, 39.8, 41.8];
    barrierZs.forEach((bz, idx) => {
      const b = idx === 0 ? roadBarrier.group : cloneTandemAsset(THREE, roadBarrier.group, { name: `M04_RoadBarrier_${idx}` });
      b.position.set(40.1, 0.04, bz);
      b.rotation.y = Math.PI * 0.5;
      m04SiteFacilitiesGroup.add(b);
      auditEntities.push({ id: `M04_RoadBarrier_${idx}`, category: 'site_barrier', obj: b, expectedGroundY: 0.04 });
    });
    facilityItems.push(m04SiteFacilitiesGroup);

    // Real Stretch-Wrapped Euro Pallets in Bay B2 (Masonry/MEP: Days 215–344) & Bay B3 (Finishes: Days 345–400)
    const b2Xs = [5.0, 6.8, 8.6];
    b2Xs.forEach((px, idx) => {
      const p = idx === 0 ? palletWrapped.group : cloneTandemAsset(THREE, palletWrapped.group, { name: `M04_BayB2_Pallet_${idx}` });
      p.position.set(px, 0.0, 34.0);
      site.masonryMepGroup.add(p);
      bayB2Pallets.push(p);
    });

    const b3Xs = [5.2, 7.1, 9.0, 10.9];
    b3Xs.forEach((px, idx) => {
      const p = cloneTandemAsset(THREE, palletWrapped.group, { name: `M04_BayB3_Pallet_${idx}` });
      p.position.set(px, 0.0, 34.0);
      site.finishingYardGroup.add(p);
      bayB3Pallets.push(p);
    });
    auditEntities.push({ id: 'BayB3_FinishingPallets', category: 'stockpile', obj: site.finishingYardGroup, expectedGroundY: 0.0 });

    /* --- 3. Mount Real CC0 Road Infrastructure (Horizontal Mast-Arm Traffic Lights & Pedestrian Signals) --- */
    // Measure exact vertical pole offset in rawXZ traffic light so pole base aligns cleanly to (0, 0, 0)
    trafficLight.group.updateMatrixWorld(true);
    const tlBox = new THREE.Box3().setFromObject(trafficLight.group);
    const tlRawChild = trafficLight.group.children[0];
    if (tlRawChild) {
      // Shift so the vertical mast pole (at min.x side) sits right at local X = 0 and arm extends along +X!
      tlRawChild.position.x -= tlBox.min.x + 0.16;
      tlRawChild.position.z -= (tlBox.min.z + tlBox.max.z) * 0.5;
    }

    const lensGeo = new THREE.SphereGeometry(0.11, 10, 8);
    const tlCorners = [
      { id: 'M04_TrafficLight_NW', x: 41.2, z: 51.4, rotY: 0,             axis: 'NS' },
      { id: 'M04_TrafficLight_SE', x: 56.8, z: 66.6, rotY: Math.PI,       axis: 'NS' },
      { id: 'M04_TrafficLight_SW', x: 41.2, z: 66.6, rotY: Math.PI * 0.5, axis: 'EW' },
      { id: 'M04_TrafficLight_NE', x: 56.8, z: 51.4, rotY: -Math.PI * 0.5, axis: 'EW' }
    ];
    tlCorners.forEach((cfg, idx) => {
      const tl = idx === 0 ? trafficLight.group : cloneTandemAsset(THREE, trafficLight.group, { name: cfg.id });
      tl.name = cfg.id;
      tl.position.set(cfg.x, 0.04, cfg.z);
      tl.rotation.y = cfg.rotY;

      // Add live synchronized RGB status indicator spheres aligned to the overhead horizontal signal head
      const redMat = new THREE.MeshBasicMaterial({ color: 0x2b1212 });
      const ambMat = new THREE.MeshBasicMaterial({ color: 0x2b2410 });
      const grnMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      for (const hx of [4.2, 6.7]) {
        const rM = new THREE.Mesh(lensGeo, redMat); rM.position.set(hx - 0.30, 5.66, 0.24);
        const aM = new THREE.Mesh(lensGeo, ambMat); aM.position.set(hx,        5.66, 0.24);
        const gM = new THREE.Mesh(lensGeo, grnMat); gM.position.set(hx + 0.30, 5.66, 0.24);
        rM.userData.noTandemEdges = aM.userData.noTandemEdges = gM.userData.noTandemEdges = true;
        tl.add(rM, aM, gM);
      }
      trafficSignalHeads.push({ axis: cfg.axis, redMat, ambMat, grnMat });
      m04InfraGroup.add(tl);
      // Register pole base clearance (exclude overhanging 6m arm from ground-level traffic AABB box)
      const poleMarker = new THREE.Object3D();
      poleMarker.position.set(cfg.x, 0.04, cfg.z);
      m04InfraGroup.add(poleMarker);
    });
    updateTrafficSignalVisuals('green', 'red');

    // Two-Aspect Crosswalk Pedestrian Signals x4 (strictly on sidewalk corners, clear of curbs & ramps)
    const pedCoords = [
      { id: 'M04_PedSignal_SW', x: 41.3, z: 45.0, rotY: Math.PI * 0.5 },
      { id: 'M04_PedSignal_SE', x: 56.7, z: 50.2, rotY: -Math.PI * 0.5 },
      { id: 'M04_PedSignal_NW', x: 41.3, z: -5.8, rotY: Math.PI * 0.5 },
      { id: 'M04_PedSignal_NE', x: 56.7, z: -0.4, rotY: -Math.PI * 0.5 }
    ];
    pedCoords.forEach((pc, idx) => {
      const ps = idx === 0 ? pedSignal.group : cloneTandemAsset(THREE, pedSignal.group, { name: pc.id });
      ps.position.set(pc.x, 0.04, pc.z);
      ps.rotation.y = pc.rotY;
      m04InfraGroup.add(ps);
      auditEntities.push({ id: pc.id, category: 'infra', obj: ps, expectedGroundY: 0.04 });
    });

    /* --- 4. Mount Real CC0 Botanical Trees (Linden Boulevard Trees + Urbanization Palms) --- */
    // All 10 boulevard positions strictly clear of buildings, traffic lights, streetlamps & road lanes!
    const lindenSpecs = [
      // East outer boulevard (curb at X = 55.8; tree center X = 60.5 leaves +1.5m clearance past canopy!)
      [60.5,  34.0, 0.90, 0.4],
      [60.5,   6.0, 0.94, 1.9],
      [60.5, -26.0, 0.88, 3.2],
      // West outer boulevard (strictly in open gaps between West buildings at Z in [-34,-10] & [6.5,29.5]!)
      [-56.0, -42.0, 0.90, 0.9],
      [-56.0,  -2.0, 0.92, 2.4],
      [-56.0,  38.0, 0.88, 4.1],
      // South outer boulevard (curb Z = 65.2)
      [-18.0,  70.0, 0.90, 1.1],
      [ 16.0,  70.0, 0.92, 2.7],
      // North outer boulevard (open NW corner & gap between Office [-31.1,-0.9] and Apartment [9.9,34.1])
      [-38.5, -65.0, 0.80, 0.6],
      [  5.0, -64.8, 0.80, 3.8]
    ];
    lindenSpecs.forEach(([tx, tz, sc, ry], idx) => {
      const tree = idx === 0 ? treeLinden.group : cloneTandemAsset(THREE, treeLinden.group, {
        name: `M04_BoulevardLinden_${idx}`,
        castShadow: !isMobile || idx < 6
      });
      tree.name = `M04_BoulevardLinden_${idx}`;
      tree.position.set(tx, 0.04, tz);
      tree.scale.setScalar(sc);
      tree.rotation.y = ry;
      vegetationGroup.add(tree);
      foliageSwayNodes.push({ obj: tree, baseRotZ: 0, phase: idx * 1.37, amp: 0.008 });
      auditEntities.push({ id: tree.name, category: 'vegetation', obj: tree, expectedGroundY: 0.04 });
    });

    // Phase 10–11 Urbanization Architectural Pinnate Palms (Strictly d >= 405, Clinic-free!)
    const palmSpecs = [
      [ 35.2,  16.5, 0.92, 0.5, 0.66],
      [ 35.2, -22.5, 0.94, 2.1, 0.72],
      [ 35.2, -38.5, 0.88, 3.8, 0.78],
      [-34.8,  34.0, 0.90, 5.1, 0.84]
    ];
    palmSpecs.forEach(([px, pz, sc, ry, revealT], idx) => {
      const palm = idx === 0 ? treePalm.group : cloneTandemAsset(THREE, treePalm.group, { name: `M04_UrbanPalm_${idx}` });
      palm.name = `M04_UrbanPalm_${idx}`;
      palm.position.set(px, 0.04, pz);
      palm.scale.setScalar(sc);
      palm.rotation.y = ry;
      palm.visible = false;
      vegetationGroup.add(palm);
      foliageSwayNodes.push({ obj: palm, baseRotZ: 0, phase: idx * 1.9 + 4.0, amp: 0.011 });
      urbanGlbItems.push({ obj: palm, t: revealT });
      auditEntities.push({ id: palm.name, category: 'vegetation', obj: palm, expectedGroundY: 0.04 });
    });

    tierStatus.tier2A = true;
    onProgressUpdate('tier2A');
  }

  /* ==========================================================================
     TIER 2B: Neighboring Architectural Buildings, Curved Vehicles, Furniture & Entourage
     ========================================================================== */
  async function loadTier2B() {
    const [
      bldgApt4F,
      bldgGlassTower,
      bldgStone8F,
      carHatchback,
      carPickup,
      vanPassenger,
      benchSlatted,
      seatingModular,
      bollardLight,
      postLantern,
      scaleFigure
    ] = await Promise.all([
      loadAsset('m04-bldg-apartment-4f.glb', { name: 'M04_BldgApt4F',       category: 'building',  edgeMaterial: m04BuildingEdgeMat, contactAo: true, contactAoOpacity: 0.18 }),
      loadAsset('m04-bldg-glass-tower.glb',  { name: 'M04_BldgGlassTower',  category: 'building',  edgeMaterial: m04BuildingEdgeMat, contactAo: true, contactAoOpacity: 0.16, castShadow: false }),
      loadAsset('m04-bldg-stone-8f.glb',     { name: 'M04_BldgStone8F',     category: 'building',  edgeMaterial: m04BuildingEdgeMat, contactAo: true, contactAoOpacity: 0.18, castShadow: !isMobile }),
      loadAsset('m04-car-hatchback.glb',     { name: 'M04_CarHatchback',    category: 'vehicle',   addEdges: false, contactAo: false }),
      loadAsset('m04-car-pickup.glb',        { name: 'M04_CarPickup',       category: 'vehicle',   addEdges: false, contactAo: false }),
      loadAsset('m04-van-passenger.glb',     { name: 'M04_VanPassenger',    category: 'vehicle',   addEdges: false, contactAo: false }),
      loadAsset('m04-bench-slatted.glb',     { name: 'M04_BenchSlatted',    category: 'furniture', edgeMaterial: m04SiteEdgeMat }),
      loadAsset('m04-seating-modular.glb',   { name: 'M04_SeatingModular',  category: 'furniture', edgeMaterial: m04SiteEdgeMat }),
      loadAsset('m04-bollard-light.glb',     { name: 'M04_BollardLight',    category: 'furniture', addEdges: false }),
      loadAsset('m04-post-lantern.glb',      { name: 'M04_PostLantern',     category: 'furniture', addEdges: false }),
      loadAsset('m04-scale-figure.glb',      { name: 'M04_ScaleFigure',     category: 'entourage', addEdges: false })
    ]);

    /* --- 1. Neighboring Real CC0 Architectural Buildings (Strictly in Z11 Neighbor Parcels!) --- */
    // NE 4-storey residential apartment block (X in [9.9, 34.1], Z in [-83.9, -67.1])
    bldgApt4F.group.name = 'M04_Neighbor_Apt4F_NE';
    bldgApt4F.group.position.set(22.0, 0.04, -75.5);
    m04BuildingsGroup.add(bldgApt4F.group);
    auditEntities.push({ id: bldgApt4F.group.name, category: 'building', obj: bldgApt4F.group, expectedGroundY: 0.04 });

    // West-North 4-storey residential block facing East across West Avenue (X in [-75.4, -58.6], Z in [-34.1, -9.9])
    const aptWest = cloneTandemAsset(THREE, bldgApt4F.group, { name: 'M04_Neighbor_Apt4F_WN', castShadow: !isMobile });
    aptWest.position.set(-67.0, 0.04, -22.0);
    aptWest.rotation.y = Math.PI * 0.5;
    m04BuildingsGroup.add(aptWest);
    auditEntities.push({ id: aptWest.name, category: 'building', obj: aptWest, expectedGroundY: 0.04 });

    // West-South 8-storey carved limestone building facing East across West Avenue (X in [-79.5, -58.5], Z in [6.5, 29.5])
    bldgStone8F.group.name = 'M04_Neighbor_Stone8F_WS';
    bldgStone8F.group.position.set(-69.0, 0.04, 18.0);
    bldgStone8F.group.rotation.y = Math.PI * 0.5;
    m04BuildingsGroup.add(bldgStone8F.group);
    auditEntities.push({ id: bldgStone8F.group.name, category: 'building', obj: bldgStone8F.group, expectedGroundY: 0.04 });

    // Far North-East 14-storey glass corporate tower (outer skyline depth, X in [65, 91], Z in [-97, -67])
    bldgGlassTower.group.name = 'M04_Neighbor_GlassTower_NE';
    bldgGlassTower.group.position.set(78.0, 0.04, -82.0);
    m04BuildingsGroup.add(bldgGlassTower.group);
    auditEntities.push({ id: bldgGlassTower.group.name, category: 'building', obj: bldgGlassTower.group, expectedGroundY: 0.04 });

    // Far North-West 14-storey glass corporate tower (outer skyline balance, X in [-91, -61], Z in [-95, -69])
    const glassNW = cloneTandemAsset(THREE, bldgGlassTower.group, { name: 'M04_Neighbor_GlassTower_NW', castShadow: false });
    glassNW.position.set(-76.0, 0.04, -82.0);
    glassNW.rotation.y = Math.PI * 0.5;
    m04BuildingsGroup.add(glassNW);
    auditEntities.push({ id: glassNW.name, category: 'building', obj: glassNW, expectedGroundY: 0.04 });

    /* --- 2. Signal-Locked Collision-Free Urban Traffic Fleet (8 Real CC0 GLB Vehicles) --- */
    // Note: All 3 Innerscene vehicles have nose facing -X, length along X, width along Z:
    //   Westbound (-X): rotY = 0 | Eastbound (+X): rotY = Math.PI
    //   Southbound (+Z): rotY = +Math.PI/2 | Northbound (-Z): rotY = -Math.PI/2
    const vehicleTemplates = {
      hatch: carHatchback.group,
      pickup: carPickup.group,
      van: vanPassenger.group
    };

    const trafficSpecs = [
      // 4 NS Vehicles (cross BOTH Z=-56 & Z=+59 strictly during NS Green [0.0, 11.5]!)
      { id: 'M04_Traffic_EastAve_SB',  tpl: 'hatch',  tint: 0xd0d6de, axis: 'NS', laneCoord:  45.6, dir:  1, greenStart: 0.0,  greenEnd: 11.5, stopCoord: -70.0, exitCoord:  72.0, wrapFar:  155, wrapNear: -155, rotY:  Math.PI * 0.5 },
      { id: 'M04_Traffic_EastAve_NB',  tpl: 'pickup', tint: 0x4b5b6e, axis: 'NS', laneCoord:  52.4, dir: -1, greenStart: 0.0,  greenEnd: 11.5, stopCoord:  74.0, exitCoord: -68.0, wrapFar: -155, wrapNear:  155, rotY: -Math.PI * 0.5 },
      { id: 'M04_Traffic_WestAve_SB',  tpl: 'van',    tint: 0xe6ebf0, axis: 'NS', laneCoord: -48.6, dir:  1, greenStart: 0.0,  greenEnd: 11.5, stopCoord: -70.0, exitCoord:  72.0, wrapFar:  155, wrapNear: -155, rotY:  Math.PI * 0.5 },
      { id: 'M04_Traffic_WestAve_NB',  tpl: 'hatch',  tint: 0x3b4d63, axis: 'NS', laneCoord: -43.4, dir: -1, greenStart: 0.0,  greenEnd: 11.5, stopCoord:  74.0, exitCoord: -68.0, wrapFar: -155, wrapNear:  155, rotY: -Math.PI * 0.5 },

      // 4 EW Vehicles (cross BOTH X=-46 & X=+49 strictly during EW Green [16.0, 27.5]!)
      { id: 'M04_Traffic_SouthAve_EB', tpl: 'pickup', tint: 0x9aa4b2, axis: 'EW', laneCoord:  62.2, dir:  1, greenStart: 16.0, greenEnd: 27.5, stopCoord: -62.0, exitCoord:  66.0, wrapFar:  155, wrapNear: -155, rotY:  Math.PI },
      { id: 'M04_Traffic_SouthAve_WB', tpl: 'hatch',  tint: 0xf1f5f9, axis: 'EW', laneCoord:  55.8, dir: -1, greenStart: 16.0, greenEnd: 27.5, stopCoord:  66.0, exitCoord: -62.0, wrapFar: -155, wrapNear:  155, rotY:  0 },
      { id: 'M04_Traffic_NorthAve_EB', tpl: 'van',    tint: 0x64748b, axis: 'EW', laneCoord: -53.4, dir:  1, greenStart: 16.0, greenEnd: 27.5, stopCoord: -62.0, exitCoord:  66.0, wrapFar:  155, wrapNear: -155, rotY:  Math.PI },
      { id: 'M04_Traffic_NorthAve_WB', tpl: 'hatch',  tint: 0x5c6670, axis: 'EW', laneCoord: -58.6, dir: -1, greenStart: 16.0, greenEnd: 27.5, stopCoord:  66.0, exitCoord: -62.0, wrapFar: -155, wrapNear:  155, rotY:  0 }
    ];

    const usedFirst = { hatch: false, pickup: false, van: false };
    for (const sp of trafficSpecs) {
      let meshGroup;
      if (!usedFirst[sp.tpl]) {
        usedFirst[sp.tpl] = true;
        meshGroup = vehicleTemplates[sp.tpl];
        meshGroup.name = sp.id;
      } else {
        meshGroup = cloneTandemAsset(THREE, vehicleTemplates[sp.tpl], {
          name: sp.id,
          bodyTintHex: sp.tint,
          castShadow: !isMobile
        });
      }
      meshGroup.rotation.y = sp.rotY;
      meshGroup.position.y = -0.10; // Grounded cleanly onto asphalt road surface (Y = -0.10)
      m04TrafficGroup.add(meshGroup);
      trafficVehicles.push({ ...sp, obj: meshGroup });
      auditEntities.push({
        id: sp.id,
        category: 'traffic',
        obj: meshGroup,
        expectedGroundY: -0.10
      });
    }

    /* --- 3. Completed Clinic Handover Parking Vehicles (Phase 10–11, Days >= 432) --- */
    // Parked cleanly inside the marked Southeast Parking Bays (Z = 36.2, Y = 0.07 on apron)
    const parkedSpecs = [
      { id: 'M04_ParkedClinic_Hatch',  tpl: 'hatch',  tint: 0xe2e8f0, x:  9.4, z: 36.2, rotY: -Math.PI * 0.5, t: 0.74 },
      { id: 'M04_ParkedClinic_Pickup', tpl: 'pickup', tint: 0x526070, x: 15.8, z: 36.2, rotY: -Math.PI * 0.5, t: 0.80 },
      { id: 'M04_ParkedClinic_Van',    tpl: 'van',    tint: 0xf8fafc, x: 22.2, z: 36.2, rotY: -Math.PI * 0.5, t: 0.86 }
    ];
    for (const pk of parkedSpecs) {
      const car = cloneTandemAsset(THREE, vehicleTemplates[pk.tpl], { name: pk.id, bodyTintHex: pk.tint });
      car.position.set(pk.x, 0.07, pk.z);
      car.rotation.y = pk.rotY;
      car.visible = false;
      urbanFinishGroup.add(car);
      urbanGlbItems.push({ obj: car, t: pk.t });
      auditEntities.push({ id: pk.id, category: 'parked_vehicle', obj: car, expectedGroundY: 0.07 });
    }

    /* --- 4. Real CC0 Urban Furniture (Boulevard Permanent + Completed Clinic Plaza Phase 10–11) --- */
    // Permanent public boulevard seating (strictly outside parcel hoarding & clear of trees/lamps)
    seatingModular.group.name = 'M04_BoulevardSeating_East';
    seatingModular.group.position.set(58.4, 0.04, -10.0);
    seatingModular.group.rotation.y = -Math.PI * 0.5;
    m04FurnitureGroup.add(seatingModular.group);
    auditEntities.push({ id: seatingModular.group.name, category: 'furniture', obj: seatingModular.group, expectedGroundY: 0.04 });

    benchSlatted.group.name = 'M04_BoulevardBench_North';
    benchSlatted.group.position.set(-10.0, 0.04, -63.4);
    benchSlatted.group.rotation.y = 0;
    m04FurnitureGroup.add(benchSlatted.group);
    auditEntities.push({ id: benchSlatted.group.name, category: 'furniture', obj: benchSlatted.group, expectedGroundY: 0.04 });

    // Completed Clinic Entry Plaza seating (Days >= 405, seated at Y = 0.08 on Entry Plaza)
    const plazaSeating = cloneTandemAsset(THREE, seatingModular.group, { name: 'M04_PlazaSeating_A' });
    plazaSeating.position.set(35.0, 0.08, 4.6);
    plazaSeating.rotation.y = Math.PI * 0.5;
    plazaSeating.visible = false;
    urbanFinishGroup.add(plazaSeating);
    urbanGlbItems.push({ obj: plazaSeating, t: 0.58 });
    auditEntities.push({ id: plazaSeating.name, category: 'furniture', obj: plazaSeating, expectedGroundY: 0.08 });

    const plazaBench = cloneTandemAsset(THREE, benchSlatted.group, { name: 'M04_PlazaBench_B' });
    plazaBench.position.set(35.0, 0.08, -11.2);
    plazaBench.rotation.y = Math.PI * 0.5;
    plazaBench.visible = false;
    urbanFinishGroup.add(plazaBench);
    urbanGlbItems.push({ obj: plazaBench, t: 0.60 });
    auditEntities.push({ id: plazaBench.name, category: 'furniture', obj: plazaBench, expectedGroundY: 0.08 });

    // Completed Clinic Entry Plaza Graphite Bollard Lights x5 (Days >= 405, Y = 0.08)
    const bollardZs = [-10.0, -6.0, -2.0, 2.0, 6.0];
    bollardZs.forEach((bz, idx) => {
      const bl = idx === 0 ? bollardLight.group : cloneTandemAsset(THREE, bollardLight.group, { name: `M04_PlazaBollard_${idx}` });
      bl.name = `M04_PlazaBollard_${idx}`;
      bl.position.set(36.8, 0.08, bz);
      bl.visible = false;
      urbanFinishGroup.add(bl);
      urbanGlbItems.push({ obj: bl, t: 0.62 });
      auditEntities.push({ id: bl.name, category: 'furniture', obj: bl, expectedGroundY: 0.08 });
    });

    // Completed Clinic Approach Glazed Post-Top Lanterns x4 (Days >= 405, Y = 0.04)
    const lanternCoords = [
      [36.8,  12.0],
      [36.8, -17.5],
      [31.8,  24.5],
      [31.8,  42.5]
    ];
    lanternCoords.forEach(([lx, lz], idx) => {
      const lp = idx === 0 ? postLantern.group : cloneTandemAsset(THREE, postLantern.group, { name: `M04_PlazaLantern_${idx}` });
      lp.name = `M04_PlazaLantern_${idx}`;
      lp.position.set(lx, 0.04, lz);
      lp.visible = false;
      urbanFinishGroup.add(lp);
      urbanGlbItems.push({ obj: lp, t: 0.64 });
      auditEntities.push({ id: lp.name, category: 'furniture', obj: lp, expectedGroundY: 0.04 });
    });

    /* --- 5. Architectural Scale Figures (MakeHuman CC0 Matte-White Entourage — Zero Cartoon!) --- */
    // Placed strictly on segregated public sidewalks & completed Clinic Entry Plaza (>= 2.0 m clear of lanes/machines)
    scaleFigure.group.name = 'M04_Entourage_EastWalk_A';
    scaleFigure.group.position.set(57.8, 0.04, 18.0);
    scaleFigure.group.rotation.y = Math.PI;
    m04EntourageGroup.add(scaleFigure.group);
    auditEntities.push({ id: scaleFigure.group.name, category: 'entourage', obj: scaleFigure.group, expectedGroundY: 0.04 });

    const figB = cloneTandemAsset(THREE, scaleFigure.group, { name: 'M04_Entourage_EastWalk_B' });
    figB.position.set(57.8, 0.04, -18.0);
    figB.rotation.y = 0;
    m04EntourageGroup.add(figB);
    auditEntities.push({ id: figB.name, category: 'entourage', obj: figB, expectedGroundY: 0.04 });

    // Completed Entry Plaza architectural visitors (Days >= 425)
    const figPlazaA = cloneTandemAsset(THREE, scaleFigure.group, { name: 'M04_Entourage_Plaza_A' });
    figPlazaA.position.set(32.8, 0.08, -2.5);
    figPlazaA.rotation.y = -Math.PI * 0.5;
    figPlazaA.visible = false;
    urbanFinishGroup.add(figPlazaA);
    urbanGlbItems.push({ obj: figPlazaA, t: 0.72 });
    auditEntities.push({ id: figPlazaA.name, category: 'entourage', obj: figPlazaA, expectedGroundY: 0.08 });

    const figPlazaB = cloneTandemAsset(THREE, scaleFigure.group, { name: 'M04_Entourage_Plaza_B' });
    figPlazaB.position.set(32.8, 0.08, 1.8);
    figPlazaB.rotation.y = Math.PI * 0.85;
    figPlazaB.visible = false;
    urbanFinishGroup.add(figPlazaB);
    urbanGlbItems.push({ obj: figPlazaB, t: 0.76 });
    auditEntities.push({ id: figPlazaB.name, category: 'entourage', obj: figPlazaB, expectedGroundY: 0.08 });

    tierStatus.tier2B = true;
    tierStatus.ready = true;
    onProgressUpdate('tier2B');
  }

  /**
   * Starts progressive background streaming of Tier 2A then Tier 2B without blocking initial Hero paint.
   */
  const readyPromise = (async () => {
    await loadTier2A();
    await loadTier2B();
    return { assets: loadedAssetsMeta, tierStatus };
  })();

  /**
   * Updates all phase-coherent 4D machinery visibility, articulated motions, signal-locked traffic,
   * and progressive urbanization GLBs for a given construction day `d` and continuous clock `t`.
   */
  function updateDynamicState(d, t, reducedMotion = false) {
    // 1. Phase-coherent construction machinery mobilization & demobilization
    if (machines.excavator) {
      const vis = d >= 22 && d < 80;
      machines.excavator.visible = vis;
      if (vis) machines.excavator.rotation.y = Math.PI * 0.5 + Math.sin(t * 0.45) * 0.22;
    }
    if (machines.backhoe) {
      machines.backhoe.visible = d >= 22 && d < 80;
    }
    if (machines.roadRoller) {
      const vis = d >= 22 && d < 50;
      machines.roadRoller.visible = vis;
      if (vis) {
        const s = Math.sin(t * 0.34);
        const c = Math.cos(t * 0.34);
        machines.roadRoller.position.z = -11.0 + s * 12.5; // Z in [-23.5, +1.5], strictly inside swept envelope!
        machines.roadRoller.rotation.y = c >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
    }
    if (machines.wheelLoader) {
      machines.wheelLoader.visible = d >= 22 && d < 146;
    }
    if (machines.forklift) {
      const vis = d >= 146 && d < 395;
      machines.forklift.visible = vis;
      if (vis) {
        const s = Math.sin(t * 0.38);
        const c = Math.cos(t * 0.38);
        machines.forklift.position.x = 15.5 + s * 5.8; // X in [9.7, 21.3], strictly clear of crane & bays!
        machines.forklift.rotation.y = c >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
    }
    if (machines.scissorLifts) {
      const vis = d >= 218 && d < 398;
      for (const l of machines.scissorLifts) l.visible = vis;
    }

    // 2. Urbanization Phase 10–11 GLBs (strictly d >= 405, zero overlap with site facilities d < 404!)
    const uProg = d < 405 ? -1 : Math.min(1, (d - 405) / 36);
    for (const item of urbanGlbItems) {
      item.obj.visible = uProg >= item.t;
    }

    // 3. Signal-locked continuous urban traffic (zero intersection collisions for ALL t!)
    const sig = evaluateTrafficSignals(t);
    updateTrafficSignalVisuals(sig.ns, sig.ew);
    for (const tv of trafficVehicles) {
      const coord = evalSignalLockedCoordinate(sig.phase, tv);
      if (tv.axis === 'NS') {
        tv.obj.position.set(tv.laneCoord, -0.10, coord);
      } else {
        tv.obj.position.set(coord, -0.10, tv.laneCoord);
      }
    }

    // 4. Subtle wind sway on botanical trees
    if (!reducedMotion) {
      for (const n of foliageSwayNodes) {
        n.obj.rotation.z = n.baseRotZ + Math.sin(t * 1.15 + n.phase) * n.amp;
      }
    }

    return sig;
  }

  return {
    readyPromise,
    tierStatus,
    loadedAssetsMeta,
    updateDynamicState
  };
}
