// Deterministic 20 Hz fixed-point Verlet hair-chain solver for horse breeds (port addition).
// Parses declarative [Horse Mane], [Horse Forelock], and [Horse Tail] LNZ sections and
// advances strand ball coordinates with zero shared-RNG draws.
//
// Model-space axes (verified against CAT0.bdt):
//   +Y is DOWN (feet near y = -10, belly near -109, head near -165)
//   -Z is FORWARD (head/nose negative Z, butt/tail positive Z)
//   X is lateral.

const FIXED_SHIFT = 8;
const FIXED_ONE = 1 << FIXED_SHIFT; // 256
const DAMPING_Q8 = 210; // ~0.82 velocity retention
const GRAVITY_Q8 = 6 * FIXED_ONE; // downward (+Y) acceleration per 20 Hz tick
const CONSTRAINT_ITERS = 3;

// Fixed-point 64-entry sine table in Q8 (-256..256) for deterministic tail swish.
const SIN_Q8 = Int32Array.from({ length: 64 }, (_, i) => Math.round(Math.sin((i * Math.PI * 2) / 64) * FIXED_ONE));
const sinQ8 = phase => SIN_Q8[(phase | 0) & 63];

function stripComment(line) {
  const semi = line.indexOf(';');
  const slash = line.indexOf('//');
  let cut = -1;
  if (semi >= 0 && slash >= 0) cut = Math.min(semi, slash);
  else cut = semi >= 0 ? semi : slash;
  return (cut >= 0 ? line.slice(0, cut) : line).trim();
}

function parseInts(line) {
  const clean = stripComment(line);
  if (!clean || clean.startsWith('#')) return null;
  const parts = clean.split(/[\s,]+/).filter(Boolean);
  const out = [];
  for (const part of parts) {
    const n = Number(part);
    if (!Number.isInteger(n)) return null;
    out.push(n);
  }
  return out.length ? out : null;
}

function parseManeRows(lines) {
  const strands = [];
  for (const line of lines ?? []) {
    const cols = parseInts(line);
    // crestT side restLen stiffness ball0 [ball1 ...]
    if (!cols || cols.length < 5) continue;
    const [crestT, side, restLen, stiffness, ...balls] = cols;
    if (balls.some(b => b < 0 || b >= 512)) continue;
    strands.push(Object.freeze({
      kind: 'mane',
      crestT: Math.max(0, Math.min(100, crestT)),
      side: Math.max(-1, Math.min(1, side)),
      restLen: Math.max(1, Math.min(200, restLen)),
      stiffness: Math.max(0, Math.min(100, stiffness)),
      balls: Object.freeze(balls),
    }));
  }
  return strands;
}

function parseForelockRows(lines) {
  const strands = [];
  for (const line of lines ?? []) {
    const cols = parseInts(line);
    // anchorBall restLen stiffness ball0 [ball1 ...]
    if (!cols || cols.length < 4) continue;
    const [anchorBall, restLen, stiffness, ...balls] = cols;
    if (anchorBall < 0 || anchorBall >= 512 || balls.some(b => b < 0 || b >= 512)) continue;
    strands.push(Object.freeze({
      kind: 'forelock',
      anchorBall,
      restLen: Math.max(1, Math.min(200, restLen)),
      stiffness: Math.max(0, Math.min(100, stiffness)),
      balls: Object.freeze(balls),
    }));
  }
  return strands;
}

function parseTailRows(lines) {
  const strands = [];
  for (const line of lines ?? []) {
    const cols = parseInts(line);
    // dockBall restLen stiffness swayGain ball0 [ball1 ...]
    if (!cols || cols.length < 5) continue;
    const [dockBall, restLen, stiffness, swayGain, ...balls] = cols;
    if (dockBall < 0 || dockBall >= 512 || balls.some(b => b < 0 || b >= 512)) continue;
    strands.push(Object.freeze({
      kind: 'tail',
      dockBall,
      restLen: Math.max(1, Math.min(200, restLen)),
      stiffness: Math.max(0, Math.min(100, stiffness)),
      swayGain: Math.max(0, Math.min(16, swayGain)),
      balls: Object.freeze(balls),
    }));
  }
  return strands;
}

// Parse from a Map<lowerCaseHeader, string[]> (preview-model.js / editor).
// Returns null when none of the three horse hair sections contain valid rows.
export function parseHorseHairSections(sectionMap) {
  if (!(sectionMap instanceof Map)) return null;
  const mane = parseManeRows(sectionMap.get('horse mane'));
  const forelock = parseForelockRows(sectionMap.get('horse forelock'));
  const tail = parseTailRows(sectionMap.get('horse tail'));
  if (!mane.length && !forelock.length && !tail.length) return null;
  return Object.freeze({
    mane: Object.freeze(mane),
    forelock: Object.freeze(forelock),
    tail: Object.freeze(tail),
    all: Object.freeze([...mane, ...forelock, ...tail]),
  });
}

// Read section lines from a live native-lnz-sections collection record.
function readCollectionLines(collection, sectionName) {
  if (!collection || typeof collection !== 'object' || !Array.isArray(collection.field0)) return null;
  const count = collection.field4 | 0;
  for (let i = 0; i < count; i++) {
    const entry = collection.field0[i];
    if (!entry || !(entry.field0 instanceof Uint8Array)) continue;
    const end = entry.field0.indexOf(0);
    const name = String.fromCharCode(...(end < 0 ? entry.field0 : entry.field0.subarray(0, end)));
    if (name !== sectionName) continue;
    const lines = [];
    const lineCount = entry.field8 | 0;
    const ptrs = entry.field4;
    if (!Array.isArray(ptrs)) return null;
    for (let j = 0; j < lineCount && j < ptrs.length; j++) {
      const bytes = ptrs[j];
      if (bytes instanceof Uint8Array) {
        const z = bytes.indexOf(0);
        lines.push(String.fromCharCode(...(z < 0 ? bytes : bytes.subarray(0, z))));
      } else if (typeof bytes === 'string') {
        lines.push(bytes);
      }
    }
    return lines;
  }
  return null;
}

export function parseHorseHairFromLnzCollection(collection) {
  if (!collection || typeof collection !== 'object') return null;
  const maneLines = readCollectionLines(collection, '[Horse Mane]');
  const forelockLines = readCollectionLines(collection, '[Horse Forelock]');
  const tailLines = readCollectionLines(collection, '[Horse Tail]');
  if (!maneLines && !forelockLines && !tailLines) return null;
  const map = new Map();
  if (maneLines) map.set('horse mane', maneLines);
  if (forelockLines) map.set('horse forelock', forelockLines);
  if (tailLines) map.set('horse tail', tailLines);
  return parseHorseHairSections(map);
}

// Integer square root (floor) for exact cross-engine determinism.
function isqrt(n) {
  if (n <= 0) return 0;
  if (n < 4) return 1;
  let x = n;
  let y = Math.floor((x + 1) / 2);
  while (y < x) {
    x = y;
    y = Math.floor((x + Math.floor(n / x)) / 2);
  }
  return x;
}

function getPt(basePoints, id) {
  const p = basePoints?.[id];
  return p ? [p[0] | 0, p[1] | 0, p[2] | 0] : [0, 0, 0];
}

function strandAnchorQ8(strand, basePoints) {
  if (strand.kind === 'mane') {
    const p24 = getPt(basePoints, 24);
    const p36 = getPt(basePoints, 36);
    const p6 = getPt(basePoints, 6);
    let x, y, z;
    if (strand.crestT <= 50) {
      const t = strand.crestT * 2;
      x = Math.trunc((p24[0] * (100 - t) + p36[0] * t) / 100);
      y = Math.trunc((p24[1] * (100 - t) + p36[1] * t) / 100);
      z = Math.trunc((p24[2] * (100 - t) + p36[2] * t) / 100);
    } else {
      const t = (strand.crestT - 50) * 2;
      x = Math.trunc((p36[0] * (100 - t) + p6[0] * t) / 100);
      y = Math.trunc((p36[1] * (100 - t) + p6[1] * t) / 100);
      z = Math.trunc((p36[2] * (100 - t) + p6[2] * t) / 100);
    }
    return [(x + strand.side * 6) << FIXED_SHIFT, (y - 6) << FIXED_SHIFT, z << FIXED_SHIFT];
  }
  if (strand.kind === 'forelock') {
    const head = getPt(basePoints, strand.anchorBall);
    const nose = getPt(basePoints, 37);
    const dx = Math.trunc((nose[0] - head[0]) / 4);
    const dz = Math.trunc((nose[2] - head[2]) / 4);
    return [(head[0] + dx) << FIXED_SHIFT, (head[1] - 12) << FIXED_SHIFT, (head[2] + dz) << FIXED_SHIFT];
  }
  const dock = getPt(basePoints, strand.dockBall);
  return [dock[0] << FIXED_SHIFT, dock[1] << FIXED_SHIFT, dock[2] << FIXED_SHIFT];
}

function floorPlaneY(basePoints) {
  let maxY = -32768;
  for (const id of [16, 17, 18, 19, 20, 21, 22, 49, 50, 51, 52, 53, 54]) {
    const p = basePoints?.[id];
    if (p && p[1] > maxY) maxY = p[1];
  }
  return maxY > -32768 ? maxY : 0;
}

// Capsule push-out in Q8 integer coordinates so hair drapes around neck, face, hindquarters, and hocks.
function pushOutSphereQ8(pos, idx, cxQ8, cyQ8, czQ8, radiusQ8) {
  const dx = pos[idx] - cxQ8;
  const dy = pos[idx + 1] - cyQ8;
  const dz = pos[idx + 2] - czQ8;
  const distSq = dx * dx + dy * dy + dz * dz;
  const rSq = radiusQ8 * radiusQ8;
  if (distSq >= rSq) return;
  if (distSq === 0) {
    pos[idx + 1] = cyQ8 + radiusQ8;
    return;
  }
  const dist = isqrt(distSq);
  if (dist <= 0) return;
  pos[idx] = cxQ8 + Math.trunc((dx * radiusQ8) / dist);
  pos[idx + 1] = cyQ8 + Math.trunc((dy * radiusQ8) / dist);
  pos[idx + 2] = czQ8 + Math.trunc((dz * radiusQ8) / dist);
}

function pushOutCapsuleQ8(pos, idx, ax, ay, az, bx, by, bz, radiusQ8) {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const abSq = abx * abx + aby * aby + abz * abz;
  if (abSq === 0) {
    pushOutSphereQ8(pos, idx, ax, ay, az, radiusQ8);
    return;
  }
  const apx = pos[idx] - ax, apy = pos[idx + 1] - ay, apz = pos[idx + 2] - az;
  const dot = apx * abx + apy * aby + apz * abz;
  let tQ8 = Math.trunc((dot * FIXED_ONE) / abSq);
  if (tQ8 < 0) tQ8 = 0;
  else if (tQ8 > FIXED_ONE) tQ8 = FIXED_ONE;
  const cx = ax + Math.trunc((abx * tQ8) / FIXED_ONE);
  const cy = ay + Math.trunc((aby * tQ8) / FIXED_ONE);
  const cz = az + Math.trunc((abz * tQ8) / FIXED_ONE);
  pushOutSphereQ8(pos, idx, cx, cy, cz, radiusQ8);
}

export function createHorseHairState(spec, basePoints) {
  if (!spec || !spec.all.length) return null;
  const chains = spec.all.map(strand => {
    const count = strand.balls.length;
    const anchor = strandAnchorQ8(strand, basePoints);
    const cur = new Int32Array(count * 3);
    const prev = new Int32Array(count * 3);
    const authored = strand.balls.every(b => b < (basePoints?.length ?? 0) && Boolean(basePoints[b]));
    let rootOffsetQ8 = null;
    let restSegQ8 = null;
    let linkLenQ8 = null;
    if (authored) {
      const b0 = getPt(basePoints, strand.balls[0]);
      rootOffsetQ8 = [
        (b0[0] << FIXED_SHIFT) - anchor[0],
        (b0[1] << FIXED_SHIFT) - anchor[1],
        (b0[2] << FIXED_SHIFT) - anchor[2],
      ];
      restSegQ8 = new Int32Array(count * 3);
      linkLenQ8 = new Int32Array(count);
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        const p = getPt(basePoints, strand.balls[i]);
        cur[k] = prev[k] = p[0] << FIXED_SHIFT;
        cur[k + 1] = prev[k + 1] = p[1] << FIXED_SHIFT;
        cur[k + 2] = prev[k + 2] = p[2] << FIXED_SHIFT;
        if (i > 0) {
          const pp = getPt(basePoints, strand.balls[i - 1]);
          const dx = (p[0] - pp[0]) << FIXED_SHIFT;
          const dy = (p[1] - pp[1]) << FIXED_SHIFT;
          const dz = (p[2] - pp[2]) << FIXED_SHIFT;
          restSegQ8[k] = dx;
          restSegQ8[k + 1] = dy;
          restSegQ8[k + 2] = dz;
          linkLenQ8[i] = Math.max(FIXED_ONE, isqrt(dx * dx + dy * dy + dz * dz));
        }
      }
    } else {
      const stepQ8 = strand.restLen << FIXED_SHIFT;
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        const x = anchor[0];
        const y = anchor[1] + (i + 1) * stepQ8;
        const z = anchor[2] + (strand.kind === 'forelock' ? -(i + 1) * (stepQ8 >> 2) : (i + 1) * (stepQ8 >> 3));
        cur[k] = prev[k] = x;
        cur[k + 1] = prev[k + 1] = y;
        cur[k + 2] = prev[k + 2] = z;
      }
    }
    return {
      strand,
      authored,
      rootOffsetQ8,
      restSegQ8,
      linkLenQ8,
      cur,
      prev,
      lastAnchor: anchor.slice(),
      lastOut: new Int32Array(count * 3),
    };
  });
  return { chains, tick: 0 };
}

export function stepHorseHairState(spec, state, basePoints, {
  velocity = [0, 0, 0],
  swishPhase = 0,
  swishAmplitude = 0,
  steps = 1,
} = {}) {
  if (!spec || !state || !spec.all.length) return { maxDelta: 0, positions: new Map() };
  const floorQ8 = floorPlaneY(basePoints) << FIXED_SHIFT;
  const p24 = getPt(basePoints, 24).map(v => v << FIXED_SHIFT);
  const p36 = getPt(basePoints, 36).map(v => v << FIXED_SHIFT);
  const p6 = getPt(basePoints, 6).map(v => v << FIXED_SHIFT);
  const p37 = getPt(basePoints, 37).map(v => v << FIXED_SHIFT);
  const p2 = getPt(basePoints, 2).map(v => v << FIXED_SHIFT);
  const p3 = getPt(basePoints, 3).map(v => v << FIXED_SHIFT);
  const p34 = getPt(basePoints, 34).map(v => v << FIXED_SHIFT);
  const p35 = getPt(basePoints, 35).map(v => v << FIXED_SHIFT);

  const velXQ8 = (velocity[0] | 0) << FIXED_SHIFT;
  const velYQ8 = (velocity[1] | 0) << FIXED_SHIFT;
  const velZQ8 = (velocity[2] | 0) << FIXED_SHIFT;
  const stepCount = Math.max(0, Math.min(32, steps | 0));
  let maxDelta = 0;

  for (let s = 0; s < stepCount; s++) {
    state.tick = (state.tick + 1) | 0;
    const stepPhase = swishPhase + state.tick;
    for (const chain of state.chains) {
      const { strand, authored, rootOffsetQ8, restSegQ8, linkLenQ8, cur, prev, lastAnchor } = chain;
      const anchor = strandAnchorQ8(strand, basePoints);
      const count = strand.balls.length;
      const restQ8 = strand.restLen << FIXED_SHIFT;
      const stiffQ8 = Math.trunc((strand.stiffness * FIXED_ONE) / 100);
      const grazing = p24[1] >= p6[1] - (10 << FIXED_SHIFT);
      const swayX = strand.kind === 'tail' && swishAmplitude > 0
        ? Math.trunc((sinQ8(stepPhase) * swishAmplitude * strand.swayGain) / 16)
        : 0;
      const streamZ = -velZQ8;
      const streamX = -velXQ8;
      const streamY = -velYQ8;
      const grazeBiasZ = grazing && strand.kind !== 'tail' ? -(2 * FIXED_ONE) : 0;

      const rootX = authored ? anchor[0] + rootOffsetQ8[0] : anchor[0];
      const rootY = authored ? anchor[1] + rootOffsetQ8[1] : anchor[1];
      const rootZ = authored ? anchor[2] + rootOffsetQ8[2] : anchor[2];

      for (let i = 0; i < count; i++) {
        const k = i * 3;
        if (authored && i === 0) {
          prev[k] = cur[k];
          prev[k + 1] = cur[k + 1];
          prev[k + 2] = cur[k + 2];
          cur[k] = rootX;
          cur[k + 1] = rootY;
          cur[k + 2] = rootZ;
          continue;
        }
        const cx = cur[k], cy = cur[k + 1], cz = cur[k + 2];
        const vx = Math.trunc(((cx - prev[k]) * DAMPING_Q8) / FIXED_ONE);
        const vy = Math.trunc(((cy - prev[k + 1]) * DAMPING_Q8) / FIXED_ONE);
        const vz = Math.trunc(((cz - prev[k + 2]) * DAMPING_Q8) / FIXED_ONE);
        prev[k] = cx;
        prev[k + 1] = cy;
        prev[k + 2] = cz;
        const falloff = i + 1;
        cur[k] = cx + vx + Math.trunc((streamX * falloff) / (count + 1)) + swayX * falloff;
        cur[k + 1] = cy + vy + (authored ? Math.trunc(GRAVITY_Q8 / 3) : GRAVITY_Q8) + Math.trunc((streamY * falloff) / (count + 2));
        cur[k + 2] = cz + vz + Math.trunc((streamZ * falloff) / (count + 1)) + grazeBiasZ;
      }

      lastAnchor[0] = anchor[0];
      lastAnchor[1] = anchor[1];
      lastAnchor[2] = anchor[2];

      for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
        if (authored) {
          // Keep root pinned to the horse's head/crest/croup offset.
          cur[0] = rootX;
          cur[1] = rootY;
          cur[2] = rootZ;
          for (let i = 1; i < count; i++) {
            const k = i * 3;
            if (stiffQ8 > 0) {
              // Blend smoothly toward the authored multi-strand fan/silhouette while allowing gait sway.
              const tx = cur[k - 3] + restSegQ8[k];
              const ty = cur[k - 2] + restSegQ8[k + 1];
              const tz = cur[k - 1] + restSegQ8[k + 2] + grazeBiasZ;
              cur[k] += Math.trunc(((tx - cur[k]) * stiffQ8) / FIXED_ONE);
              cur[k + 1] += Math.trunc(((ty - cur[k + 1]) * stiffQ8) / FIXED_ONE);
              cur[k + 2] += Math.trunc(((tz - cur[k + 2]) * stiffQ8) / FIXED_ONE);
            }
            const ax = cur[k - 3], ay = cur[k - 2], az = cur[k - 1];
            const dx = cur[k] - ax, dy = cur[k + 1] - ay, dz = cur[k + 2] - az;
            const targetLen = linkLenQ8[i];
            const dist = isqrt(dx * dx + dy * dy + dz * dz);
            if (dist > 0 && dist !== targetLen) {
              const diffQ8 = Math.trunc(((dist - targetLen) * FIXED_ONE) / dist);
              const corrX = Math.trunc((dx * diffQ8) / FIXED_ONE);
              const corrY = Math.trunc((dy * diffQ8) / FIXED_ONE);
              const corrZ = Math.trunc((dz * diffQ8) / FIXED_ONE);
              if (i === 1) {
                cur[k] -= corrX;
                cur[k + 1] -= corrY;
                cur[k + 2] -= corrZ;
              } else {
                const halfX = corrX >> 1, halfY = corrY >> 1, halfZ = corrZ >> 1;
                cur[k - 3] += halfX;
                cur[k - 2] += halfY;
                cur[k - 1] += halfZ;
                cur[k] -= corrX - halfX;
                cur[k + 1] -= corrY - halfY;
                cur[k + 2] -= corrZ - halfZ;
              }
            }
          }
          // Floor clamp only for authored tips (skip root i === 0 so roots never pop off head/neck/croup).
          for (let i = 1; i < count; i++) {
            const k = i * 3;
            if (cur[k + 1] > floorQ8) cur[k + 1] = floorQ8;
          }
        } else {
          for (let i = 0; i < count; i++) {
            const k = i * 3;
            const ax = i === 0 ? anchor[0] : cur[k - 3];
            const ay = i === 0 ? anchor[1] : cur[k - 2];
            const az = i === 0 ? anchor[2] : cur[k - 1];
            const dx = cur[k] - ax;
            const dy = cur[k + 1] - ay;
            const dz = cur[k + 2] - az;
            const dist = isqrt(dx * dx + dy * dy + dz * dz);
            if (dist > 0 && dist !== restQ8) {
              const diffQ8 = Math.trunc(((dist - restQ8) * FIXED_ONE) / dist);
              const corrX = Math.trunc((dx * diffQ8) / FIXED_ONE);
              const corrY = Math.trunc((dy * diffQ8) / FIXED_ONE);
              const corrZ = Math.trunc((dz * diffQ8) / FIXED_ONE);
              if (i === 0) {
                cur[k] -= corrX;
                cur[k + 1] -= corrY;
                cur[k + 2] -= corrZ;
              } else {
                const halfX = corrX >> 1, halfY = corrY >> 1, halfZ = corrZ >> 1;
                cur[k - 3] += halfX;
                cur[k - 2] += halfY;
                cur[k - 1] += halfZ;
                cur[k] -= corrX - halfX;
                cur[k + 1] -= corrY - halfY;
                cur[k + 2] -= corrZ - halfZ;
              }
            }
            if (i === 0 && stiffQ8 > 0) {
              const targetX = anchor[0] + (strand.kind === 'mane' ? strand.side * (6 << FIXED_SHIFT) : 0);
              const targetY = anchor[1] + restQ8;
              const targetZ = anchor[2] + (strand.kind === 'forelock' ? -(restQ8 >> 2) : (restQ8 >> 3));
              cur[k] += Math.trunc(((targetX - cur[k]) * stiffQ8) / (FIXED_ONE * 4));
              cur[k + 1] += Math.trunc(((targetY - cur[k + 1]) * stiffQ8) / (FIXED_ONE * 4));
              cur[k + 2] += Math.trunc(((targetZ - cur[k + 2]) * stiffQ8) / (FIXED_ONE * 4));
            }
          }

          // Body collision repulsion + floor clamp (skipping i === 0 root ball so roots stay seated).
          for (let i = 1; i < count; i++) {
            const k = i * 3;
            if (strand.kind === 'mane') {
              pushOutCapsuleQ8(cur, k, p24[0], p24[1], p24[2], p36[0], p36[1], p36[2], 14 << FIXED_SHIFT);
              pushOutCapsuleQ8(cur, k, p36[0], p36[1], p36[2], p6[0], p6[1], p6[2], 18 << FIXED_SHIFT);
            } else if (strand.kind === 'forelock') {
              pushOutCapsuleQ8(cur, k, p24[0], p24[1], p24[2], p37[0], p37[1], p37[2], 12 << FIXED_SHIFT);
            } else {
              pushOutCapsuleQ8(cur, k, p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], 18 << FIXED_SHIFT);
              pushOutSphereQ8(cur, k, p34[0], p34[1], p34[2], 10 << FIXED_SHIFT);
              pushOutSphereQ8(cur, k, p35[0], p35[1], p35[2], 10 << FIXED_SHIFT);
            }
            if (cur[k + 1] > floorQ8) cur[k + 1] = floorQ8;
          }
        }
      }
    }
  }

  const positions = new Map();
  for (const chain of state.chains) {
    const { strand, cur, lastOut } = chain;
    for (let i = 0; i < strand.balls.length; i++) {
      const k = i * 3;
      const x = Math.round(cur[k] / FIXED_ONE) | 0;
      const y = Math.round(cur[k + 1] / FIXED_ONE) | 0;
      const z = Math.round(cur[k + 2] / FIXED_ONE) | 0;
      const delta = Math.max(Math.abs(x - lastOut[k]), Math.abs(y - lastOut[k + 1]), Math.abs(z - lastOut[k + 2]));
      if (delta > maxDelta) maxDelta = delta;
      lastOut[k] = x;
      lastOut[k + 1] = y;
      lastOut[k + 2] = z;
      positions.set(strand.balls[i], [x, y, z]);
    }
  }
  return { maxDelta, positions };
}

// Clear cached Cartesian pose slots when hair balls moved so the next render refreshes them.
export function invalidateHorseHairPoseCache(node, maxDelta) {
  if (!node || !Array.isArray(node.field10cc) || !(maxDelta > 0)) return false;
  let cleared = false;
  for (let i = 0; i < node.field10cc.length; i++) {
    const slot = node.field10cc[i];
    if (slot && typeof slot === 'object' && slot.field130 !== 0) {
      slot.field130 = 0;
      cleared = true;
    }
  }
  return cleared;
}
