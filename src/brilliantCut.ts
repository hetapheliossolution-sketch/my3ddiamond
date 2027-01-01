import * as THREE from "three";
import type { CenterDiamondShapeId } from "./centerDiamondShapes";

/**
 * Ideal crown is 34.5 deg with a 53% table. Pavilion is 36.2 deg so the
 * face-up return hits the studio lamps instead of the empty zenith.
 * Y is the table axis, +Y is the table, girdle sits in XZ. Length runs along +X.
 * Fancy outlines keep that pavilion angle. Stretching a round in XZ only
 * flattens the long axis and the stone goes gray in the center.
 */

const CROWN = (34.5 * Math.PI) / 180;
const PAVILION = (36.2 * Math.PI) / 180;
const TABLE_R = 0.53;
const STAR_R = 0.86;
const BREAK_R = 0.78;
const CULET_R = 0.11;
const GIRDLE = 24;
const TAN_CROWN = Math.tan(CROWN);
const TAN_PAV = Math.tan(PAVILION);

type Outline = (theta: number) => number;

const roundOutline: Outline = () => 1;

class GemBuilder {
  private readonly positions: number[] = [];
  private readonly indices: number[] = [];

  vertexRaw(x: number, y: number, z: number): number {
    const count = this.positions.length / 3;
    for (let i = 0; i < count; i++) {
      const dx = this.positions[i * 3] - x;
      const dy = this.positions[i * 3 + 1] - y;
      const dz = this.positions[i * 3 + 2] - z;
      if (dx * dx + dy * dy + dz * dz < 1e-12) return i;
    }
    this.positions.push(x, y, z);
    return count;
  }

  /** Outward when the stone contains the origin. */
  private face(a: number, b: number, c: number) {
    if (a === b || b === c || c === a) return;
    const ax = this.positions[a * 3];
    const ay = this.positions[a * 3 + 1];
    const az = this.positions[a * 3 + 2];
    const bx = this.positions[b * 3];
    const by = this.positions[b * 3 + 1];
    const bz = this.positions[b * 3 + 2];
    const cx = this.positions[c * 3];
    const cy = this.positions[c * 3 + 1];
    const cz = this.positions[c * 3 + 2];
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const acx = cx - ax;
    const acy = cy - ay;
    const acz = cz - az;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    if (nx * nx + ny * ny + nz * nz < 1e-16) return;
    const mx = (ax + bx + cx) / 3;
    const my = (ay + by + cy) / 3;
    const mz = (az + bz + cz) / 3;
    if (nx * mx + ny * my + nz * mz < 0) this.indices.push(a, c, b);
    else this.indices.push(a, b, c);
  }

  tri(a: number, b: number, c: number) {
    this.face(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number) {
    this.face(a, b, c);
    this.face(a, c, d);
  }

  fan(loop: number[]) {
    for (let i = 1; i < loop.length - 1; i++) this.face(loop[0], loop[i], loop[i + 1]);
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

type Plane = { n: THREE.Vector3; d: number };

type Axes = { halfX: number; halfZ: number; short: number; alongX: boolean };

/** Length runs on X when that extent is longer. Pavilion depth uses the shorter half. */
function stoneAxes(outline: Outline): Axes {
  let halfX = 0;
  let halfZ = 0;
  for (let i = 0; i < 720; i++) {
    const theta = (i / 720) * Math.PI * 2;
    const radius = outline(theta);
    halfX = Math.max(halfX, Math.abs(Math.cos(theta) * radius));
    halfZ = Math.max(halfZ, Math.abs(Math.sin(theta) * radius));
  }
  halfX = Math.max(halfX, 1e-4);
  halfZ = Math.max(halfZ, 1e-4);
  return { halfX, halfZ, short: Math.min(halfX, halfZ), alongX: halfX >= halfZ };
}

/**
 * Point on the centerline one short-radius away from (x, z).
 * Every girdle point then drops at the same pavilion angle, including the tips.
 */
function keelPoint(x: number, z: number, axes: Axes, y: number, pointCulet: boolean): THREE.Vector3 {
  if (pointCulet) return new THREE.Vector3(0, y, 0);
  const short = axes.short;
  if (axes.alongX) {
    const reach = Math.sqrt(Math.max(0, short * short - z * z));
    const sign = x < 0 ? -1 : 1;
    let kx = x - sign * reach;
    if (x >= 0 && kx < 0) kx = 0;
    if (x < 0 && kx > 0) kx = 0;
    return new THREE.Vector3(kx, y, 0);
  }
  const reach = Math.sqrt(Math.max(0, short * short - x * x));
  const sign = z < 0 ? -1 : 1;
  let kz = z - sign * reach;
  if (z >= 0 && kz < 0) kz = 0;
  if (z < 0 && kz > 0) kz = 0;
  return new THREE.Vector3(0, y, kz);
}

function radialPlane(girdle: THREE.Vector3, other: THREE.Vector3, angle: number, faceDown: boolean): Plane {
  const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
  const radial = other.clone().sub(girdle);
  const n = new THREE.Vector3().crossVectors(radial, tangent);
  if (faceDown ? n.y > 0 : n.y < 0) n.negate();
  if (n.lengthSq() < 1e-12) n.set(0, faceDown ? -1 : 1, 0);
  n.normalize();
  return { n, d: n.dot(girdle) };
}

function cutPlane(angle: number, radius: number): Plane {
  return { n: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)), d: radius };
}

function intersectPlanes(a: Plane, b: Plane, c: Plane): THREE.Vector3 | null {
  const m = [a.n, b.n, c.n];
  const det =
    m[0].x * (m[1].y * m[2].z - m[1].z * m[2].y) -
    m[0].y * (m[1].x * m[2].z - m[1].z * m[2].x) +
    m[0].z * (m[1].x * m[2].y - m[1].y * m[2].x);
  if (Math.abs(det) < 1e-9) return null;
  const d0 = a.d;
  const d1 = b.d;
  const d2 = c.d;
  const detX =
    d0 * (m[1].y * m[2].z - m[1].z * m[2].y) -
    m[0].y * (d1 * m[2].z - m[1].z * d2) +
    m[0].z * (d1 * m[2].y - m[1].y * d2);
  const detY =
    m[0].x * (d1 * m[2].z - m[1].z * d2) -
    d0 * (m[1].x * m[2].z - m[1].z * m[2].x) +
    m[0].z * (m[1].x * d2 - d1 * m[2].x);
  const detZ =
    m[0].x * (m[1].y * d2 - d1 * m[2].y) -
    m[0].y * (m[1].x * d2 - d1 * m[2].x) +
    d0 * (m[1].x * m[2].y - m[1].y * m[2].x);
  return new THREE.Vector3(detX / det, detY / det, detZ / det);
}

/**
 * 57-facet brilliant built on the outline.
 * Each bezel and each pavilion main is a flat plane at the ideal angle.
 * Long shapes meet on a keel so the ends return light instead of opening a window.
 */
function brilliant(
  outline: Outline = roundOutline,
  forcePoint = false,
  girdleSegs: number = GIRDLE
): THREE.BufferGeometry {
  // Must stay a multiple of 8 (one section per bezel). Finer segments give a
  // more radiant facet pattern for elongated fancy cuts like the pear.
  const seg = Math.max(8, Math.round(girdleSegs / 8) * 8);
  const gem = new GemBuilder();
  const axes = stoneAxes(outline);
  const halfW = axes.short;
  const pointCulet = forcePoint || Math.max(axes.halfX, axes.halfZ) / axes.short < 1.22;
  const gY = 0.025 * halfW;
  // A 40.75 deg pavilion returns into the empty zenith, so the table is one
  // flat gray. 36.2 deg still reflects, and the return lands on the studio lamps.
  const depth = TAN_PAV * halfW;
  const crownH = TAN_CROWN * halfW * (1 - TABLE_R);
  const tableY = gY + crownH;
  const keelY = -gY - depth;
  const step = (Math.PI * 2) / seg;

  const upper: number[] = [];
  const lower: number[] = [];
  for (let i = 0; i < seg; i++) {
    const theta = i * step;
    const radius = outline(theta);
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    upper.push(gem.vertexRaw(x, gY, z));
    lower.push(gem.vertexRaw(x, -gY, z));
  }

  const bezels: Plane[] = [];
  const pavilions: Plane[] = [];
  const table: number[] = [];
  const keel: number[] = [];
  const tablePts: THREE.Vector3[] = [];
  const keelPts: THREE.Vector3[] = [];
  for (let k = 0; k < 8; k++) {
    const angle = k * (Math.PI / 4);
    const radius = outline(angle);
    const gx = Math.cos(angle) * radius;
    const gz = Math.sin(angle) * radius;
    const tableR = radius * TABLE_R;
    const tablePt = new THREE.Vector3(Math.cos(angle) * tableR, tableY, Math.sin(angle) * tableR);
    const girdleTop = new THREE.Vector3(gx, gY, gz);
    const girdleBot = new THREE.Vector3(gx, -gY, gz);
    const keelPt = pointCulet
      ? new THREE.Vector3(Math.cos(angle) * radius * CULET_R, keelY, Math.sin(angle) * radius * CULET_R)
      : keelPoint(gx, gz, axes, keelY, false);
    tablePts.push(tablePt);
    keelPts.push(keelPt);
    table.push(gem.vertexRaw(tablePt.x, tablePt.y, tablePt.z));
    keel.push(gem.vertexRaw(keelPt.x, keelPt.y, keelPt.z));
    bezels.push(radialPlane(girdleTop, tablePt, angle, false));
    pavilions.push(radialPlane(girdleBot, keelPt, angle, true));
  }

  const star: number[] = [];
  const breakPt: number[] = [];
  for (let k = 0; k < 8; k++) {
    const mid = k * (Math.PI / 4) + Math.PI / 8;
    const next = (k + 1) % 8;
    const girdleR = outline(mid);
    const starHit = intersectPlanes(bezels[k], bezels[next], cutPlane(mid, girdleR * STAR_R));
    const kx = Math.cos(mid) * girdleR;
    const kz = Math.sin(mid) * girdleR;
    const keelR = pointCulet
      ? girdleR * CULET_R
      : Math.hypot(keelPoint(kx, kz, axes, 0, false).x, keelPoint(kx, kz, axes, 0, false).z);
    const breakHit = intersectPlanes(
      pavilions[k],
      pavilions[next],
      cutPlane(mid, keelR + (girdleR - keelR) * BREAK_R)
    );
    const starPt =
      starHit &&
      starHit.y > gY &&
      starHit.y < tableY &&
      Math.hypot(starHit.x, starHit.z) > girdleR * TABLE_R &&
      Math.hypot(starHit.x, starHit.z) < girdleR
        ? starHit
        : new THREE.Vector3(
            Math.cos(mid) * girdleR * STAR_R,
            gY + crownH * ((1 - STAR_R) / (1 - TABLE_R)),
            Math.sin(mid) * girdleR * STAR_R
          );
    const breakRadius = keelR + (girdleR - keelR) * BREAK_R;
    const breakFallback = new THREE.Vector3(
      Math.cos(mid) * breakRadius,
      -gY - depth * (1 - BREAK_R),
      Math.sin(mid) * breakRadius
    );
    const breakPlaced =
      breakHit &&
      breakHit.y < -gY &&
      breakHit.y > keelY &&
      Math.hypot(breakHit.x, breakHit.z) < girdleR
        ? breakHit
        : breakFallback;
    star.push(gem.vertexRaw(starPt.x, starPt.y, starPt.z));
    breakPt.push(gem.vertexRaw(breakPlaced.x, breakPlaced.y, breakPlaced.z));
  }

  const tableHub = gem.vertexRaw(
    tablePts.reduce((s, p) => s + p.x, 0) / 8,
    tableY,
    tablePts.reduce((s, p) => s + p.z, 0) / 8
  );
  for (let k = 0; k < 8; k++) gem.tri(tableHub, table[k], table[(k + 1) % 8]);
  for (let k = 0; k < 8; k++) {
    const next = (k + 1) % 8;
    const prev = (k + 7) % 8;
    const tip = k * (seg / 8);
    gem.tri(table[k], table[next], star[k]);
    gem.quad(table[k], star[prev], upper[tip], star[k]);
    for (let s = 0; s < seg / 8; s++) {
      const a = (tip + s) % seg;
      const b = (tip + s + 1) % seg;
      gem.tri(star[k], upper[a], upper[b]);
      gem.tri(breakPt[k], lower[b], lower[a]);
      gem.quad(upper[a], upper[b], lower[b], lower[a]);
    }
    // Both halves of the kite stay on the pavilion plane. The split stops at
    // the culet ring, so it cannot draw one line across the whole table.
    gem.quad(lower[tip], breakPt[prev], keel[k], breakPt[k]);
    if (keel[k] !== keel[next]) gem.tri(breakPt[k], keel[k], keel[next]);
  }
  if (pointCulet) {
    const cx = keelPts.reduce((s, p) => s + p.x, 0) / 8;
    const cz = keelPts.reduce((s, p) => s + p.z, 0) / 8;
    // A flat culet is a gray hole. A small steep tip reflects that ray back up,
    // and the long kite edges stop at the ring so they cannot cross the table.
    const tip = gem.vertexRaw(cx, keelY - halfW * 0.09, cz);
    for (let k = 0; k < 8; k++) gem.tri(tip, keel[k], keel[(k + 1) % 8]);
  }

  return gem.geometry();
}

function superellipse(theta: number, a: number, b: number, n: number): number {
  const c = Math.abs(Math.cos(theta));
  const s = Math.abs(Math.sin(theta));
  return ((c / a) ** n + (s / b) ** n) ** (-1 / n);
}

function polygonRadius(theta: number, sides: number, rotation: number): number {
  const sector = (Math.PI * 2) / sides;
  let a = (theta - rotation) % sector;
  if (a < 0) a += sector;
  a -= sector / 2;
  return Math.cos(sector / 2) / Math.cos(a);
}

/** Sharp triangle with the corners eased so a girdle facet does not collapse. */
function roundedTriangle(rotation: number): Outline {
  return (theta) => {
    const sector = (Math.PI * 2) / 3;
    let a = (theta - rotation) % sector;
    if (a < 0) a += sector;
    a -= sector / 2;
    const sharp = Math.cos(sector / 2) / Math.cos(a);
    const corner = Math.abs(a) / (sector / 2);
    return sharp * (1 - 0.16 * corner * corner);
  };
}

function rayRadius(points: Array<[number, number]>, theta: number): number {
  const dx = Math.cos(theta);
  const dz = Math.sin(theta);
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[(i + 1) % points.length];
    const ex = x2 - x1;
    const ez = z2 - z1;
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (x1 * ez - z1 * ex) / den;
    const u = (x1 * dz - z1 * dx) / den;
    if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
  }
  return best;
}

function chamferedRect(hx: number, hz: number, cut: number): Array<[number, number]> {
  const c = Math.min(cut, hx * 0.46, hz * 0.46);
  return [
    [hx - c, hz],
    [hx, hz - c],
    [hx, -(hz - c)],
    [hx - c, -hz],
    [-(hx - c), -hz],
    [-hx, -(hz - c)],
    [-hx, hz - c],
    [-(hx - c), hz],
  ];
}

function taperedOctagon(
  halfLen: number,
  halfWide: number,
  halfNarrow: number,
  cut: number
): Array<[number, number]> {
  const xR = halfLen;
  const xL = -halfLen;
  const cR = Math.min(cut, halfNarrow * 0.45, halfLen * 0.2);
  const cL = Math.min(cut, halfWide * 0.4, halfLen * 0.2);
  return [
    [xR - cR, halfNarrow],
    [xR, halfNarrow - cR],
    [xR, -(halfNarrow - cR)],
    [xR - cR, -halfNarrow],
    [xL + cL, -halfWide],
    [xL, -(halfWide - cL)],
    [xL, halfWide - cL],
    [xL + cL, halfWide],
  ];
}

type StepSpec = {
  outline: Array<[number, number]>;
  crownSteps: number;
  pavSteps: number;
  tableScale: number;
};

function stepCut(spec: StepSpec): THREE.BufferGeometry {
  const gem = new GemBuilder();
  let maxX = 0;
  let maxZ = 0;
  for (const [x, z] of spec.outline) {
    maxX = Math.max(maxX, Math.abs(x));
    maxZ = Math.max(maxZ, Math.abs(z));
  }
  const halfX = Math.max(maxX, 1e-4);
  const halfZ = Math.max(maxZ, 1e-4);
  const short = Math.min(halfX, halfZ);
  const gY = 0.028 * short;
  const depth = TAN_PAV * short * 1.04;
  const crownH = Math.tan(CROWN) * short * (1 - spec.tableScale);
  const culetScale = 0.16;

  // Concentric rings that shrink toward the center — the hall-of-mirrors steps
  // of an emerald / asscher. The crown opens to the table, the pavilion
  // closes to a small culet so the center still reflects light back up.
  const crown = Array.from({ length: spec.crownSteps + 1 }, (_, i) => {
    const t = i / spec.crownSteps;
    const scale = 1 + (spec.tableScale - 1) * t;
    const y = gY + crownH * t;
    return spec.outline.map(([x, z]) => gem.vertexRaw(x * scale, y, z * scale));
  });
  const pavilion = Array.from({ length: spec.pavSteps + 1 }, (_, i) => {
    const t = i / spec.pavSteps;
    const scale = 1 - (1 - culetScale) * t;
    const y = -gY - depth * t;
    return spec.outline.map(([x, z]) => gem.vertexRaw(x * scale, y, z * scale));
  });

  const link = (outer: number[], inner: number[]) => {
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      gem.quad(outer[i], outer[j], inner[j], inner[i]);
    }
  };

  for (let i = 0; i < crown.length - 1; i++) link(crown[i], crown[i + 1]);
  for (let i = 0; i < pavilion.length - 1; i++) link(pavilion[i], pavilion[i + 1]);
  link(crown[0], pavilion[0]);
  gem.fan(crown[crown.length - 1]);
  const culet = gem.vertexRaw(0, -gY - depth, 0);
  const last = pavilion[pavilion.length - 1];
  for (let i = 0; i < last.length; i++) gem.tri(culet, last[i], last[(i + 1) % last.length]);
  return gem.geometry();
}

function samplesToOutline(samples: Array<[number, number]>, bins = 720): Outline {
  let cx = 0;
  let cz = 0;
  for (const [x, z] of samples) {
    cx += x;
    cz += z;
  }
  cx /= samples.length;
  cz /= samples.length;
  const radius = new Array<number>(bins).fill(0);
  const count = new Array<number>(bins).fill(0);
  for (const [x, z] of samples) {
    const dx = x - cx;
    const dz = z - cz;
    const r = Math.hypot(dx, dz);
    if (r < 1e-6) continue;
    let bin = Math.round((Math.atan2(dz, dx) / (Math.PI * 2)) * bins);
    bin = ((bin % bins) + bins) % bins;
    radius[bin] += r;
    count[bin] += 1;
  }
  let maxR = 0;
  for (let i = 0; i < bins; i++) {
    if (count[i] > 0) radius[i] /= count[i];
  }
  for (let i = 0; i < bins; i++) {
    if (count[i] === 0) {
      let prev = 1;
      while (count[(i - prev + bins) % bins] === 0) prev++;
      let next = 1;
      while (count[(i + next) % bins] === 0) next++;
      const a = radius[(i - prev + bins) % bins];
      const b = radius[(i + next) % bins];
      radius[i] = a + ((b - a) * prev) / (prev + next);
    }
    if (radius[i] > maxR) maxR = radius[i];
  }
  const smooth = radius.slice();
  for (let i = 0; i < bins; i++) {
    smooth[i] = (radius[(i - 1 + bins) % bins] + radius[i] * 2 + radius[(i + 1) % bins]) / 4;
  }
  const width = smooth.reduce((m, r, i) => {
    const z = Math.abs(Math.sin((i / bins) * Math.PI * 2) * r);
    return Math.max(m, z);
  }, 0);
  const gain = width > 1e-6 ? 1 / width : 1;
  return (theta) => {
    const t = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const f = (t / (Math.PI * 2)) * bins;
    const i0 = Math.floor(f) % bins;
    const i1 = (i0 + 1) % bins;
    const u = f - Math.floor(f);
    return (smooth[i0] * (1 - u) + smooth[i1] * u) * gain;
  };
}

function heartOutline(): Outline {
  const samples: Array<[number, number]> = [];
  for (let i = 0; i < 480; i++) {
    const t = (i / 480) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    samples.push([y, x]);
  }
  return samplesToOutline(samples);
}

function pearOutline(): Outline {
  const samples: Array<[number, number]> = [];
  for (let i = 0; i < 480; i++) {
    const t = (i / 480) * Math.PI * 2;
    const c = Math.cos(t);
    const pinch = Math.pow(Math.max(0, (1 - c) / 2), 0.62);
    samples.push([c * 1.25, Math.sin(t) * (0.22 + 0.78 * pinch)]);
  }
  return samplesToOutline(samples);
}

const HEART = heartOutline();
const PEAR = pearOutline();

function radiantOutline(): Outline {
  const points = chamferedRect(1.22, 1, 0.34);
  return (theta) => rayRadius(points, theta);
}

/**
 * Fancy brilliant whose crown is three separate cuts — stars, kites, and a
 * steeper girdle — and whose pavilion matches a round brilliant's return.
 * Long stones keep a keel so the tips do not open a gray window.
 */
function fancyBrilliant(
  outline: Outline,
  opts?: { table?: number; point?: boolean; depthScale?: number }
): THREE.BufferGeometry {
  const gem = new GemBuilder();
  const axes = stoneAxes(outline);
  const halfW = axes.short;
  const longR = Math.max(axes.halfX, axes.halfZ);
  const elong = longR / halfW;
  const pointCulet = opts?.point ?? elong < 1.22;
  const TABLE = opts?.table ?? 0.56;
  const gY = 0.04 * halfW;
  // A square stone (cushion) uses a point and the mean radius. A long stone
  // uses a keel at the short-axis depth so every girdle point stays near 41°.
  const pavRef = Math.sqrt(halfW * longR);
  const depthScale = opts?.depthScale ?? 1;
  const depth = Math.tan((40.8 * Math.PI) / 180) * (pointCulet ? pavRef : halfW) * depthScale;
  const tipRun = longR * (1 - TABLE);
  const crownH = tipRun * Math.tan((33 * Math.PI) / 180);
  const tableY = gY + crownH;
  const keelY = -gY - depth;
  const upAng = (42 * Math.PI) / 180;
  const lowAng = (46 * Math.PI) / 180;

  const at = (i: number) => {
    const th = (i / 16) * Math.PI * 2;
    const r = outline(th);
    return { th, r, x: Math.cos(th) * r, z: Math.sin(th) * r };
  };

  const upper: number[] = [];
  const lower: number[] = [];
  for (let i = 0; i < 16; i++) {
    const p = at(i);
    upper.push(gem.vertexRaw(p.x, gY, p.z));
    lower.push(gem.vertexRaw(p.x, -gY, p.z));
  }

  const table: number[] = [];
  const keel: number[] = [];
  let cx = 0;
  let cz = 0;
  for (let k = 0; k < 8; k++) {
    const p = at(k * 2);
    const tx = Math.cos(p.th) * p.r * TABLE;
    const tz = Math.sin(p.th) * p.r * TABLE;
    table.push(gem.vertexRaw(tx, tableY, tz));
    cx += tx;
    cz += tz;
    const kp = pointCulet
      ? new THREE.Vector3(Math.cos(p.th) * p.r * CULET_R, keelY, Math.sin(p.th) * p.r * CULET_R)
      : keelPoint(p.x, p.z, axes, keelY, false);
    keel.push(gem.vertexRaw(kp.x, kp.y, kp.z));
  }

  const star: number[] = [];
  const brk: number[] = [];
  for (let k = 0; k < 8; k++) {
    const mid = at(k * 2 + 1);
    const sr = mid.r * 0.8;
    const run = Math.max(halfW * 0.04, mid.r - sr);
    let sy = gY + run * Math.tan(upAng);
    sy = Math.min(sy, tableY - crownH * 0.18);
    sy = Math.max(sy, gY + crownH * 0.28);
    star.push(gem.vertexRaw(Math.cos(mid.th) * sr, sy, Math.sin(mid.th) * sr));

    const kp = pointCulet ? new THREE.Vector3(0, keelY, 0) : keelPoint(mid.x, mid.z, axes, keelY, false);
    const reach = Math.max(1e-4, Math.hypot(mid.x - kp.x, mid.z - kp.z));
    const outer = Math.min(reach * 0.32, halfW * 0.36);
    const bx = mid.x + ((kp.x - mid.x) * outer) / reach;
    const bz = mid.z + ((kp.z - mid.z) * outer) / reach;
    let by = -gY - outer * Math.tan(lowAng);
    const floorY = keelY + depth * 0.2;
    if (by < floorY) by = floorY;
    brk.push(gem.vertexRaw(bx, by, bz));
  }

  const hub = gem.vertexRaw(cx / 8, tableY, cz / 8);
  for (let k = 0; k < 8; k++) gem.tri(hub, table[k], table[(k + 1) % 8]);
  for (let k = 0; k < 8; k++) {
    const next = (k + 1) % 8;
    const prev = (k + 7) % 8;
    const tip = k * 2;
    const mid = tip + 1;
    const tip2 = (tip + 2) % 16;
    gem.tri(table[k], table[next], star[k]);
    gem.quad(table[k], star[prev], upper[tip], star[k]);
    gem.tri(star[k], upper[tip], upper[mid]);
    gem.tri(star[k], upper[mid], upper[tip2]);
    gem.quad(upper[tip], upper[mid], lower[mid], lower[tip]);
    gem.quad(upper[mid], upper[tip2], lower[tip2], lower[mid]);
    gem.quad(lower[tip], brk[prev], keel[k], brk[k]);
    gem.tri(brk[k], lower[mid], lower[tip]);
    gem.tri(brk[k], lower[tip2], lower[mid]);
    if (keel[k] !== keel[next]) gem.tri(brk[k], keel[k], keel[next]);
  }
  if (pointCulet) {
    const tip = gem.vertexRaw(cx / 8, keelY - halfW * 0.1, cz / 8);
    for (let k = 0; k < 8; k++) gem.tri(tip, keel[k], keel[(k + 1) % 8]);
  }
  return gem.geometry();
}

export function createCenterDiamondGeometry(id: CenterDiamondShapeId): THREE.BufferGeometry {
  switch (id) {
    case "round":
      return brilliant();
    case "ovak":
      return brilliant((theta) => {
        const c = Math.cos(theta) / 1.5;
        const s = Math.sin(theta);
        return 1 / Math.hypot(c, s);
      });
    case "marquies":
      return fancyBrilliant((theta) => superellipse(theta, 1.9, 1, 1.55), {
        depthScale: 1.35,
      });
    case "pear":
      return fancyBrilliant(PEAR, { depthScale: 1.2 });
    case "cushion":
      return fancyBrilliant((theta) => superellipse(theta, 1.08, 1, 2.8), {
        table: 0.62,
        point: true,
      });
    case "prince":
      // Square modified brilliant: a point culet keeps the corners steep so the
      // diagonals form a crisp X instead of a shallow gray window.
      return brilliant((theta) => polygonRadius(theta, 4, Math.PI / 4), true);
    case "emrald":
      return stepCut({
        outline: chamferedRect(1.5, 1, 0.3),
        crownSteps: 2,
        pavSteps: 3,
        tableScale: 0.62,
      });
    case "assher":
      return stepCut({
        outline: chamferedRect(1.04, 1, 0.42),
        crownSteps: 2,
        pavSteps: 3,
        tableScale: 0.6,
      });
    case "radient":
      return brilliant(radiantOutline());
    case "heart":
      return brilliant(HEART);
    case "hexagon":
      return brilliant((theta) => polygonRadius(theta, 6, Math.PI / 6));
    case "shield":
      return brilliant((theta) => polygonRadius(theta, 5, Math.PI));
    case "straight-baguette":
      return stepCut({
        outline: chamferedRect(2.4, 0.72, 0.12),
        crownSteps: 3,
        pavSteps: 3,
        tableScale: 0.66,
      });
    case "tapered-baguette":
      return stepCut({
        outline: taperedOctagon(2.15, 0.78, 0.42, 0.1),
        crownSteps: 3,
        pavSteps: 3,
        tableScale: 0.64,
      });
    case "trillioncut":
      return brilliant(roundedTriangle(Math.PI / 2));
    case "trillion-cut":
      return brilliant((theta) => superellipse(theta, 1.05, 1, 1.35));
    case "trocut":
      return brilliant(roundedTriangle(0));
    case "calfs-head":
      return brilliant((theta) => superellipse(theta, 1.25, 1, 1.25));
    default: {
      const neverShape: never = id;
      return neverShape;
    }
  }
}
