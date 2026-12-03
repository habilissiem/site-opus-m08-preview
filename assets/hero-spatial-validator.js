/**
 * OPUS Ecosystem — Marco 02: Spatial Compatibility & Collision Validation Engine
 *
 * Implements multi-tier geometric, temporal, and articulated interference detection:
 *   1. Formal Spatial Zones Registry (standardized metric system: 1 unit = 1.0 m, +Y up, Y = 0.00 Clinic FF)
 *   2. Broad-phase AABB (THREE.Box3)
 *   3. Exact 3D Oriented Bounding Box (OBB) via 15-Axis Separating Axis Theorem (SAT)
 *   4. Triangle-level mesh clearance check against CLINIC_PROTECTED (read-only; never alters Clinic)
 *   5. Ground-contact / floating & excessive sinking check (minY tolerance)
 *   6. Temporal & Articulated Animation Sweep across all 11 construction phases (Days 0–455)
 */

export const SPATIAL_ZONES = Object.freeze({
  Z01_CLINIC_FOOTPRINT: {
    id: 'Z01_CLINIC_FOOTPRINT',
    label: 'Volume Protegido da Clínica (CLINIC_PROTECTED)',
    bounds: { minX: -28.27, maxX: 28.27, minY: -2.21, maxY: 13.80, minZ: -38.96, maxZ: 38.96 },
    safetyBufferM: 1.5
  },
  Z02_PUBLIC_ROADS: {
    id: 'Z02_PUBLIC_ROADS',
    label: 'Vias Públicas (Avenidas Leste, Oeste, Sul, Norte)',
    strips: [
      { name: 'Av. Leste', minX: 42.2, maxX: 55.8, minZ: -220, maxZ: 220 },
      { name: 'Av. Oeste', minX: -51.7, maxX: -40.3, minZ: -220, maxZ: 220 },
      { name: 'Av. Sul',   minX: -220, maxX: 220, minZ: 52.8, maxZ: 65.2 },
      { name: 'Av. Norte', minX: -220, maxX: 220, minZ: -61.7, maxZ: -50.3 }
    ]
  },
  Z03_SITE_ACCESS_GATE: {
    id: 'Z03_SITE_ACCESS_GATE',
    label: 'Portão de Acesso & Corredor Logístico Leste',
    bounds: { minX: 30.0, maxX: 41.0, minY: 0.0, maxY: 5.5, minZ: 12.2, maxZ: 24.4 }
  },
  Z04_WORKER_WALKWAYS: {
    id: 'Z04_WORKER_WALKWAYS',
    label: 'Passarelas Segregadas de Pedestres / Trabalhadores',
    corridors: [
      { name: 'Corredor Sul Vivência', minX: -30.0, maxX: 33.0, minZ: 37.8, maxZ: 40.6 },
      { name: 'Corredor Oeste Inspeção', minX: -36.5, maxX: -31.5, minZ: -36.0, maxZ: 36.0 }
    ]
  },
  Z05_MATERIAL_LAYDOWN: {
    id: 'Z05_MATERIAL_LAYDOWN',
    label: 'Baias Segmentadas de Materiais (Pátio Sul)',
    bays: [
      { name: 'Agregados (Areia/Brita)', minX: -30.5, maxX: -17.0, minZ: 30.5, maxZ: 37.0 },
      { name: 'Armadura / Aço',          minX: -15.5, maxX: -4.5,  minZ: 31.0, maxZ: 36.5 },
      { name: 'Fôrmas & Escoramento',    minX: -2.5,  maxX: 8.5,   minZ: 31.0, maxZ: 36.5 },
      { name: 'Alvenaria & MEP',         minX: 10.5,  maxX: 22.5,  minZ: 31.0, maxZ: 36.5 },
      { name: 'Acabamentos & Vidros',    minX: -15.5, maxX: -4.5,  minZ: 31.0, maxZ: 36.5, activeAfterDay: 345 }
    ]
  },
  Z06_STATIONARY_EQUIPMENT: {
    id: 'Z06_STATIONARY_EQUIPMENT',
    label: 'Base Fixa de Grua / Equipamentos Estacionários',
    bounds: { minX: 30.6, maxX: 36.8, minY: 0.0, maxY: 36.0, minZ: 25.0, maxZ: 31.2 }
  },
  Z07_MACHINE_WORK_ENVELOPE: {
    id: 'Z07_MACHINE_WORK_ENVELOPE',
    label: 'Envelope Operacional de Máquinas Pesadas (Leste)',
    bounds: { minX: 29.8, maxX: 37.8, minY: 0.0, maxY: 16.0, minZ: -26.0, maxZ: 19.5 }
  },
  Z08_HOIST_CLEARANCE: {
    id: 'Z08_HOIST_CLEARANCE',
    label: 'Envelope Aéreo de Içamento (Acima da Cobertura da Clínica)',
    minClearY: 15.8, // Strictly >= 2.0 m above Clinic max Y = 13.80 m
    maxY: 34.0
  },
  Z09_TEMPORARY_FACILITIES: {
    id: 'Z09_TEMPORARY_FACILITIES',
    label: 'Canteiro Administrativo, Vivência & Guarita',
    bounds: { minX: -36.5, maxX: 37.8, minY: 0.0, maxY: 6.5, minZ: 40.8, maxZ: 48.5 }
  },
  Z10_SAFETY_PERIMETER: {
    id: 'Z10_SAFETY_PERIMETER',
    label: 'Faixa de Recuo / Calçada Perimetral',
    lotBounds: { minX: -38.0, maxX: 38.8, minZ: -47.4, maxZ: 49.2 }
  },
  Z11_NEIGHBOR_PARCELS: {
    id: 'Z11_NEIGHBOR_PARCELS',
    label: 'Lotes Urbanos Adjacentes (Fora do Sistema Viário)',
    minClearFromRoadM: 3.0
  }
});

/**
 * Extracts an Oriented Bounding Box (OBB) in world space for any Object3D
 * by computing local tight bounds first, then transforming center + orthonormal axes + halfExtents.
 */
export function computeWorldOBB(THREE, obj) {
  obj.updateWorldMatrix(true, true);

  const invRoot = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const localBox = new THREE.Box3();
  const tmpMat = new THREE.Matrix4();
  const tmpBox = new THREE.Box3();
  let hasMesh = false;

  if (obj.userData?.instancedLocalBox) {
    localBox.copy(obj.userData.instancedLocalBox);
    hasMesh = true;
  } else {
    obj.traverse((child) => {
      if (!child.isMesh || !child.visible) return;
      if (child.userData?.isContactAo || child.userData?.isTandemEdge) return;
    const geo = child.geometry;
    if (!geo) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox || geo.boundingBox.isEmpty()) return;

    if (child.isInstancedMesh) {
      const instMat = new THREE.Matrix4();
      const childRel = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, instMat);
        tmpMat.multiplyMatrices(childRel, instMat);
        tmpBox.copy(geo.boundingBox).applyMatrix4(tmpMat);
        localBox.union(tmpBox);
        hasMesh = true;
      }
    } else {
      tmpMat.multiplyMatrices(invRoot, child.matrixWorld);
      tmpBox.copy(geo.boundingBox).applyMatrix4(tmpMat);
      localBox.union(tmpBox);
        hasMesh = true;
      }
    });
  }

  if (!hasMesh || localBox.isEmpty()) return null;

  const localCenter = localBox.getCenter(new THREE.Vector3());
  const localHalf = localBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);

  const worldCenter = localCenter.clone().applyMatrix4(obj.matrixWorld);
  const e = obj.matrixWorld.elements;
  const ax = new THREE.Vector3(e[0], e[1], e[2]);
  const ay = new THREE.Vector3(e[4], e[5], e[6]);
  const az = new THREE.Vector3(e[8], e[9], e[10]);

  const sx = ax.length() || 1;
  const sy = ay.length() || 1;
  const sz = az.length() || 1;

  ax.divideScalar(sx);
  ay.divideScalar(sy);
  az.divideScalar(sz);

  const halfExtents = new THREE.Vector3(localHalf.x * sx, localHalf.y * sy, localHalf.z * sz);

  // Also compute world AABB from the 8 OBB corners
  const aabb = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) {
      for (const dz of [-1, 1]) {
        corner.copy(worldCenter)
          .addScaledVector(ax, dx * halfExtents.x)
          .addScaledVector(ay, dy * halfExtents.y)
          .addScaledVector(az, dz * halfExtents.z);
        aabb.expandByPoint(corner);
      }
    }
  }

  return { center: worldCenter, axes: [ax, ay, az], halfExtents, aabb };
}

/**
 * Exact 3D OBB vs OBB intersection test using the 15-axis Separating Axis Theorem (SAT).
 * Returns { intersects, minPenetration } where minPenetration > 0 indicates overlap depth in meters.
 */
export function testOBBIntersection(THREE, obbA, obbB, tolerance = 0.04) {
  if (!obbA || !obbB) return { intersects: false, minPenetration: 0 };

  // Broad-phase AABB quick reject (shrunk by tolerance)
  if (
    obbA.aabb.max.x - tolerance <= obbB.aabb.min.x ||
    obbB.aabb.max.x - tolerance <= obbA.aabb.min.x ||
    obbA.aabb.max.y - tolerance <= obbB.aabb.min.y ||
    obbB.aabb.max.y - tolerance <= obbA.aabb.min.y ||
    obbA.aabb.max.z - tolerance <= obbB.aabb.min.z ||
    obbB.aabb.max.z - tolerance <= obbA.aabb.min.z
  ) {
    return { intersects: false, minPenetration: 0 };
  }

  const diff = new THREE.Vector3().subVectors(obbB.center, obbA.center);
  const aH = [obbA.halfExtents.x, obbA.halfExtents.y, obbA.halfExtents.z];
  const bH = [obbB.halfExtents.x, obbB.halfExtents.y, obbB.halfExtents.z];
  const axesToTest = [...obbA.axes, ...obbB.axes];
  const cross = new THREE.Vector3();

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      cross.crossVectors(obbA.axes[i], obbB.axes[j]);
      if (cross.lengthSq() > 1e-6) {
        axesToTest.push(cross.clone().normalize());
      }
    }
  }

  let minPenetration = Infinity;
  for (const axis of axesToTest) {
    const projA =
      Math.abs(axis.dot(obbA.axes[0])) * aH[0] +
      Math.abs(axis.dot(obbA.axes[1])) * aH[1] +
      Math.abs(axis.dot(obbA.axes[2])) * aH[2];
    const projB =
      Math.abs(axis.dot(obbB.axes[0])) * bH[0] +
      Math.abs(axis.dot(obbB.axes[1])) * bH[1] +
      Math.abs(axis.dot(obbB.axes[2])) * bH[2];
    const dist = Math.abs(diff.dot(axis));
    const overlap = projA + projB - dist;
    if (overlap <= tolerance) {
      return { intersects: false, minPenetration: 0 };
    }
    if (overlap < minPenetration) minPenetration = overlap;
  }

  return { intersects: true, minPenetration: +minPenetration.toFixed(3) };
}

/**
 * Exact triangle-level check of a world-space AABB against CLINIC_PROTECTED triangle soup
 * (read-only traversal of clinicGroup meshes; NEVER mutates CLINIC_PROTECTED).
 */
export function testBoxAgainstClinicTriangles(THREE, testBox, clinicGroup, margin = 0.05) {
  if (!clinicGroup || !testBox) return { intersects: false, hitTriangles: 0 };
  const expanded = testBox.clone().expandByScalar(-margin);
  if (expanded.isEmpty()) return { intersects: false, hitTriangles: 0 };

  clinicGroup.updateWorldMatrix(true, true);
  const clinicWorldBox = new THREE.Box3().setFromObject(clinicGroup);
  if (!expanded.intersectsBox(clinicWorldBox)) return { intersects: false, hitTriangles: 0 };

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const tri = new THREE.Triangle();
  let hits = 0;

  clinicGroup.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible || hits > 0) return;
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.getIndex();
    if (!pos) return;
    const drawStart = geo.drawRange.start || 0;
    const drawCount = idx
      ? Math.min(geo.drawRange.count, idx.count - drawStart)
      : Math.min(geo.drawRange.count, pos.count - drawStart);
    if (drawCount <= 0) return;

    const mat = mesh.matrixWorld;
    for (let i = drawStart; i + 2 < drawStart + drawCount; i += 3) {
      const i0 = idx ? idx.getX(i) : i;
      const i1 = idx ? idx.getX(i + 1) : i + 1;
      const i2 = idx ? idx.getX(i + 2) : i + 2;
      v0.fromBufferAttribute(pos, i0).applyMatrix4(mat);
      v1.fromBufferAttribute(pos, i1).applyMatrix4(mat);
      v2.fromBufferAttribute(pos, i2).applyMatrix4(mat);
      tri.set(v0, v1, v2);
      if (expanded.intersectsTriangle(tri)) {
        hits++;
        if (hits >= 3) break;
      }
    }
  });

  return { intersects: hits > 0, hitTriangles: hits };
}

/**
 * Checks whether an object is properly grounded (neither floating nor sunken excessively)
 * relative to its expected ground elevation.
 */
export function checkGroundContact(obb, expectedY = 0.0, maxFloat = 0.14, maxSink = 0.45) {
  if (!obb) return { ok: true, minY: expectedY, delta: 0 };
  const delta = +(obb.aabb.min.y - expectedY).toFixed(3);
  if (delta > maxFloat) return { ok: false, issue: 'FLOATING', minY: +obb.aabb.min.y.toFixed(3), delta };
  if (delta < -maxSink) return { ok: false, issue: 'SUNKEN', minY: +obb.aabb.min.y.toFixed(3), delta };
  return { ok: true, minY: +obb.aabb.min.y.toFixed(3), delta };
}

/**
 * Computes exact minimum separation distance (in meters) between two world AABBs.
 * Returns 0 if overlapping, or positive Euclidean gap if separated.
 */
export function computeAABBMinClearance(boxA, boxB) {
  if (!boxA || !boxB) return Infinity;
  const dx = Math.max(0, boxA.min.x - boxB.max.x, boxB.min.x - boxA.max.x);
  const dy = Math.max(0, boxA.min.y - boxB.max.y, boxB.min.y - boxA.max.y);
  const dz = Math.max(0, boxA.min.z - boxB.max.z, boxB.min.z - boxA.max.z);
  return Math.hypot(dx, dy, dz);
}

/**
 * Checks whether an articulated swept-volume envelope (e.g., crane jib/counterweight swing cylinder,
 * excavator upper-house 360° swing radius, or vehicle swept path corridor) intersects CLINIC_PROTECTED
 * or violates clearance against other active entities.
 *
 * envelope: {
 *   id: string,
 *   type: 'cylinder' | 'box',
 *   center: [x, z], // for cylinder
 *   radius: number,
 *   minY: number,
 *   maxY: number,
 *   box?: THREE.Box3, // for box
 *   allowOverlapWith?: string[],
 *   allowOverlapCategories?: string[]
 * }
 */
export function auditSweptEnvelopes(THREE, envelopes, activeEntities, clinicGroup, { day = 0, t = 0 } = {}) {
  const issues = [];
  if (!envelopes || envelopes.length === 0) return issues;

  for (const env of envelopes) {
    if (env.isActive && !env.isActive(day, t)) continue;

    let envBox;
    if (env.type === 'cylinder') {
      const [cx, cz] = env.center;
      const r = env.radius;
      envBox = new THREE.Box3(
        new THREE.Vector3(cx - r, env.minY, cz - r),
        new THREE.Vector3(cx + r, env.maxY, cz + r)
      );
    } else if (env.box) {
      envBox = env.box;
    } else {
      continue;
    }

    // 1. Check swept volume against CLINIC_PROTECTED triangles
    if (clinicGroup && env.checkClinic !== false) {
      const ch = testBoxAgainstClinicTriangles(THREE, envBox, clinicGroup, 0.04);
      if (ch.intersects) {
        issues.push({
          day,
          t: +t.toFixed(2),
          envelope: env.id,
          against: 'CLINIC_PROTECTED',
          type: 'SWEPT_CLINIC_INTERFERENCE',
          hitTriangles: ch.hitTriangles
        });
      }
    }

    // 2. Check swept volume against active entities
    for (const ent of activeEntities) {
      if (env.allowOverlapWith?.includes(ent.id)) continue;
      if (env.allowOverlapCategories?.includes(ent.category)) continue;
      if (!envBox.intersectsBox(ent.obb.aabb)) continue;

      if (env.type === 'cylinder') {
        // Exact vertical + horizontal circle-vs-AABB test in XZ
        const [cx, cz] = env.center;
        const clampedX = Math.max(ent.obb.aabb.min.x, Math.min(cx, ent.obb.aabb.max.x));
        const clampedZ = Math.max(ent.obb.aabb.min.z, Math.min(cz, ent.obb.aabb.max.z));
        const distXZ = Math.hypot(clampedX - cx, clampedZ - cz);
        const yOverlap = Math.min(env.maxY, ent.obb.aabb.max.y) - Math.max(env.minY, ent.obb.aabb.min.y);
        if (distXZ < env.radius - 0.05 && yOverlap > 0.05) {
          issues.push({
            day,
            t: +t.toFixed(2),
            envelope: env.id,
            against: ent.id,
            category: ent.category,
            type: 'SWEPT_ENTITY_INTERFERENCE',
            penetrationM: +(env.radius - distXZ).toFixed(3)
          });
        }
      } else {
        issues.push({
          day,
          t: +t.toFixed(2),
          envelope: env.id,
          against: ent.id,
          category: ent.category,
          type: 'SWEPT_CORRIDOR_INTERFERENCE'
        });
      }
    }
  }
  return issues;
}

/**
 * Audits vertical elevation separation between potentially overlapping horizontal ground/surface layers
 * to guarantee zero coplanar Z-fighting (enforcing minimum ΔY >= minGapM where XZ footprints overlap).
 *
 * layers: Array<{ id: string, topY: number, minX: number, maxX: number, minZ: number, maxZ: number, isActive?: (day)=>boolean }>
 */
export function auditSurfaceLayerSeparations(layers, day = 185, minGapM = 0.008) {
  const issues = [];
  const active = (layers || []).filter((l) => !l.isActive || l.isActive(day));
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      const overlapX = a.minX < b.maxX - 0.05 && b.minX < a.maxX - 0.05;
      const overlapZ = a.minZ < b.maxZ - 0.05 && b.minZ < a.maxZ - 0.05;
      if (!overlapX || !overlapZ) continue;
      const dy = Math.abs(a.topY - b.topY);
      if (dy < minGapM) {
        issues.push({
          day,
          layerA: a.id,
          layerB: b.id,
          topYA: a.topY,
          topYB: b.topY,
          deltaYM: +dy.toFixed(4),
          minRequiredM: minGapM
        });
      }
    }
  }
  return issues;
}

/**
 * Runs a complete multi-entity pairwise OBB + Minimum-Clearance + Swept-Envelope + Clinic-triangle + Ground-contact audit
 * for a single snapshot of active named entities.
 */
export function runSnapshotSpatialAudit(THREE, entities, clinicGroup, {
  day = 0,
  t = 0,
  tolerance = 0.06,
  sweptEnvelopes = [],
  minClearanceRules = []
} = {}) {
  const active = [];
  for (const e of entities) {
    if (!e.obj || !isEffectivelyVisible(e.obj)) continue;
    const obb = computeWorldOBB(THREE, e.obj);
    if (!obb) continue;
    active.push({ ...e, obb });
  }

  const collisions = [];
  const clearanceViolations = [];
  const clinicHits = [];
  const groundingIssues = [];

  // 1. Pairwise OBB SAT checks & minimum safety clearances
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (a.allowOverlapWith?.includes(b.id) || b.allowOverlapWith?.includes(a.id)) continue;
      if (a.allowOverlapCategories?.includes(b.category) || b.allowOverlapCategories?.includes(a.category)) continue;

      const res = testOBBIntersection(THREE, a.obb, b.obb, tolerance);
      if (res.intersects) {
        collisions.push({
          day,
          t: +t.toFixed(2),
          entityA: a.id,
          categoryA: a.category,
          entityB: b.id,
          categoryB: b.category,
          penetrationM: res.minPenetration
        });
      } else if (minClearanceRules.length > 0) {
        for (const rule of minClearanceRules) {
          const match =
            (a.category === rule.catA && b.category === rule.catB) ||
            (a.category === rule.catB && b.category === rule.catA);
          if (!match) continue;
          const dist = computeAABBMinClearance(a.obb.aabb, b.obb.aabb);
          if (dist < rule.minM) {
            clearanceViolations.push({
              day,
              t: +t.toFixed(2),
              entityA: a.id,
              entityB: b.id,
              distanceM: +dist.toFixed(3),
              requiredM: rule.minM
            });
          }
        }
      }
    }

    // 2. Triangle-level check against CLINIC_PROTECTED
    if (clinicGroup && a.checkClinicTriangles !== false) {
      const ch = testBoxAgainstClinicTriangles(THREE, a.obb.aabb, clinicGroup, 0.05);
      if (ch.intersects) {
        clinicHits.push({
          day,
          t: +t.toFixed(2),
          entity: a.id,
          category: a.category,
          hitTriangles: ch.hitTriangles,
          aabb: {
            min: a.obb.aabb.min.toArray().map((v) => +v.toFixed(2)),
            max: a.obb.aabb.max.toArray().map((v) => +v.toFixed(2))
          }
        });
      }
    }

    // 3. Ground contact check
    if (!a.skipGroundCheck) {
      const gc = checkGroundContact(a.obb, a.expectedGroundY ?? 0.0, a.maxFloat ?? 0.14, a.maxSink ?? 0.45);
      if (!gc.ok) {
        groundingIssues.push({
          day,
          t: +t.toFixed(2),
          entity: a.id,
          category: a.category,
          issue: gc.issue,
          minY: gc.minY,
          expectedY: a.expectedGroundY ?? 0.0,
          deltaM: gc.delta
        });
      }
    }
  }

  // 4. Swept articulated / trajectory envelope checks
  const sweptIssues = auditSweptEnvelopes(THREE, sweptEnvelopes, active, clinicGroup, { day, t });

  return {
    day,
    t: +t.toFixed(2),
    activeCount: active.length,
    collisions,
    clearanceViolations,
    sweptIssues,
    clinicHits,
    groundingIssues
  };
}

function isEffectivelyVisible(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    cur = cur.parent;
  }
  return true;
}
