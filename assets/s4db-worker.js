/**
 * OPUS Ecosystem — Dedicated Web Worker for Federated IFC Binary Decoding (clinica-4d.s4db)
 *
 * Offloads gzip decompression, S4DI parsing, instance sorting, matrix transform,
 * sRGB->linear color conversion, vertex normal computation, and box-projected UV generation
 * off the UI main thread using zero-copy Transferable ArrayBuffers.
 *
 * STRICT INVARIANT: Produces 100% BIT-IDENTICAL CLINIC_PROTECTED geometry
 * (22 batches, 125,226 verts, 211,293 tris, vertexChecksum === 4443.433).
 */

function srgbToLinear(c) {
  return c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4);
}

function computeIndexedVertexNormals(pos, idx, vertCount) {
  const norm = new Float32Array(vertCount * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const i0 = idx[i] * 3;
    const i1 = idx[i + 1] * 3;
    const i2 = idx[i + 2] * 3;

    const pAx = pos[i0], pAy = pos[i0 + 1], pAz = pos[i0 + 2];
    const pBx = pos[i1], pBy = pos[i1 + 1], pBz = pos[i1 + 2];
    const pCx = pos[i2], pCy = pos[i2 + 1], pCz = pos[i2 + 2];

    const cbX = pCx - pBx, cbY = pCy - pBy, cbZ = pCz - pBz;
    const abX = pAx - pBx, abY = pAy - pBy, abZ = pAz - pBz;

    const nx = cbY * abZ - cbZ * abY;
    const ny = cbZ * abX - cbX * abZ;
    const nz = cbX * abY - cbY * abX;

    norm[i0] += nx; norm[i0 + 1] += ny; norm[i0 + 2] += nz;
    norm[i1] += nx; norm[i1 + 1] += ny; norm[i1 + 2] += nz;
    norm[i2] += nx; norm[i2 + 1] += ny; norm[i2 + 2] += nz;
  }

  for (let i = 0; i < norm.length; i += 3) {
    const len = Math.hypot(norm[i], norm[i + 1], norm[i + 2]);
    if (len > 1e-12) {
      const inv = 1 / len;
      norm[i] *= inv;
      norm[i + 1] *= inv;
      norm[i + 2] *= inv;
    }
  }
  return norm;
}

function computeBoxProjectedUVs(pos, norm, vertCount, scale = 0.25) {
  const uvs = new Float32Array(vertCount * 2);
  for (let i = 0; i < vertCount; i++) {
    const p3 = i * 3;
    const x = pos[p3], y = pos[p3 + 1], z = pos[p3 + 2];
    const ax = Math.abs(norm[p3]), ay = Math.abs(norm[p3 + 1]), az = Math.abs(norm[p3 + 2]);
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
  return uvs;
}

self.onmessage = async (event) => {
  const { url, uvScale = 0.25 } = event.data || {};
  try {
    const t0 = performance.now();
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

    const linPalette = header.palette.map(([r, g, b]) => [
      srgbToLinear(r / 255),
      srgbToLinear(g / 255),
      srgbToLinear(b / 255)
    ]);

    const bMinY = header.bbox[1];
    const builtBatches = [];
    const transferables = [];
    let clinicVertSum = 0;
    let clinicVertTotal = 0;
    let clinicIdxTotal = 0;

    for (const bt of header.batches) {
      const meta = new Uint32Array(buf, off, bt.instCount * 2); off += bt.instCount * 8;
      const mats = new Float32Array(buf, off, bt.instCount * 12); off += bt.instCount * 48;

      const order = new Array(bt.instCount);
      for (let k = 0; k < bt.instCount; k++) {
        const mo = k * 12;
        const ix = mats[mo + 9];
        const iy = mats[mo + 10];
        const iz = mats[mo + 11];
        order[k] = { k, sortKey: Math.floor((iy - bMinY) / 2.5) * 10000 + iz * 10 + ix * 0.4 };
      }
      order.sort((a, bItem) => a.sortKey - bItem.sortKey);

      const outPos = new Float32Array(bt.totalVerts * 3);
      const outCol = new Float32Array(bt.totalVerts * 3);
      const outIdx = bt.totalVerts <= 65535 ? new Uint16Array(bt.totalIdx) : new Uint32Array(bt.totalIdx);
      const instEndIdx = new Uint32Array(bt.instCount);
      let vo = 0, io = 0;

      for (let s = 0; s < order.length; s++) {
        const k = order[s].k;
        const gi = meta[k * 2];
        const ci = meta[k * 2 + 1];
        const gOff = gi * 4;
        const v0 = geoms[gOff], vc = geoms[gOff + 1], i0 = geoms[gOff + 2], ic = geoms[gOff + 3];
        const mo = k * 12;
        const m0 = mats[mo], m1 = mats[mo + 1], m2 = mats[mo + 2];
        const m4 = mats[mo + 3], m5 = mats[mo + 4], m6 = mats[mo + 5];
        const m8 = mats[mo + 6], m9 = mats[mo + 7], m10 = mats[mo + 8];
        const m12 = mats[mo + 9], m13 = mats[mo + 10], m14 = mats[mo + 11];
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

      const outNorm = computeIndexedVertexNormals(outPos, outIdx, bt.totalVerts);
      const outUv = computeBoxProjectedUVs(outPos, outNorm, bt.totalVerts, uvScale);

      builtBatches.push({
        stage: bt.stage,
        glass: !!bt.glass,
        instCount: bt.instCount,
        totalVerts: bt.totalVerts,
        totalIdx: bt.totalIdx,
        outPos,
        outCol,
        outNorm,
        outUv,
        outIdx,
        instEndIdx
      });
      transferables.push(outPos.buffer, outCol.buffer, outNorm.buffer, outUv.buffer, outIdx.buffer, instEndIdx.buffer);
    }

    self.postMessage({
      ok: true,
      header,
      batches: builtBatches,
      clinicVertTotal,
      clinicIdxTotal,
      clinicVertSum,
      workerDecodeMs: Math.round(performance.now() - t0)
    }, transferables);
  } catch (err) {
    self.postMessage({ ok: false, error: err?.message || String(err) });
  }
};
