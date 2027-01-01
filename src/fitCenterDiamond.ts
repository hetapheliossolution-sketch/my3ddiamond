import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { unpackGeometryAttributes } from "./unpackGeometryAttributes";
import {
  CENTER_DIAMOND_SHAPES,
  type CenterDiamondOrientation,
  type CenterDiamondSetting,
  type CenterDiamondShapeId,
} from "./centerDiamondShapes";
import { createCenterDiamondGeometry } from "./brilliantCut";

type Axis = 0 | 1 | 2;

function axisVector(axis: Axis, sign: number): THREE.Vector3 {
  const v = new THREE.Vector3();
  v.setComponent(axis, sign >= 0 ? 1 : -1);
  return v;
}

function sortedAxes(size: THREE.Vector3): [Axis, Axis, Axis] {
  const axes: Array<{ axis: Axis; len: number }> = [
    { axis: 0, len: size.x },
    { axis: 1, len: size.y },
    { axis: 2, len: size.z },
  ];
  axes.sort((a, b) => a.len - b.len);
  return [axes[0].axis, axes[1].axis, axes[2].axis];
}

function triangleVertex(
  pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  index: THREE.BufferAttribute | null,
  corner: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const vertex = index ? index.getX(corner) : corner;
  return target.fromBufferAttribute(pos, vertex);
}

/**
 * The table is the wide flat cap. A coarse STL puts few vertices on that cap
 * and many on the pavilion, so a vertex count seats the culet toward the camera
 * and the gray studio shows through as a cross.
 * +1 means the table is at the max end.
 */
function tableSignAlongAxis(geometry: THREE.BufferGeometry, axis: Axis): 1 | -1 {
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!pos || !box || box.isEmpty()) return 1;
  const min = box.min.getComponent(axis);
  const max = box.max.getComponent(axis);
  const span = max - min;
  if (span < 1e-8) return 1;

  const index = geometry.getIndex();
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const axisDir = axisVector(axis, 1);
  let areaMin = 0;
  let areaMax = 0;
  let radiusMin = 0;
  let radiusMax = 0;
  let countMin = 0;
  let countMax = 0;
  const center = box.getCenter(new THREE.Vector3());
  const mid = ((axis + 1) % 3) as Axis;
  const wide = ((axis + 2) % 3) as Axis;

  for (let t = 0; t < triCount; t++) {
    triangleVertex(pos, index, t * 3, a);
    triangleVertex(pos, index, t * 3 + 1, b);
    triangleVertex(pos, index, t * 3 + 2, c);
    const face = (a.getComponent(axis) + b.getComponent(axis) + c.getComponent(axis)) / 3;
    const along = (face - min) / span;
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac);
    const area = 0.5 * normal.length();
    if (area < 1e-12) continue;
    normal.multiplyScalar(1 / (area * 2));
    // Table and culet are nearly parallel to the girdle. Crown and pavilion
    // mains sit around 35–45° and must not count as the cap.
    const flat = Math.abs(normal.dot(axisDir)) >= 0.92;
    const u = (a.getComponent(mid) + b.getComponent(mid) + c.getComponent(mid)) / 3 - center.getComponent(mid);
    const v = (a.getComponent(wide) + b.getComponent(wide) + c.getComponent(wide)) / 3 - center.getComponent(wide);
    const radius = Math.hypot(u, v);
    if (along <= 0.22) {
      if (flat) areaMin += area;
      radiusMin += radius;
      countMin++;
    } else if (along >= 0.78) {
      if (flat) areaMax += area;
      radiusMax += radius;
      countMax++;
    }
  }

  if (areaMax > areaMin * 1.08) return 1;
  if (areaMin > areaMax * 1.08) return -1;
  const meanMin = countMin > 0 ? radiusMin / countMin : 0;
  const meanMax = countMax > 0 ? radiusMax / countMax : 0;
  return meanMax >= meanMin ? 1 : -1;
}

/**
 * Which local axis points out of the head, away from the band.
 * The same rule on every ring, so a cut does not depend on how that
 * model's center stone happened to be wound.
 */
function outwardTableAxis(
  seat: THREE.Mesh,
  metalMeshes: THREE.Mesh[]
): { axis: Axis; sign: 1 | -1 } | null {
  const metalBox = new THREE.Box3();
  for (const metal of metalMeshes) {
    if (metal.visible === false) continue;
    metal.updateMatrixWorld(true);
    metalBox.expandByObject(metal);
  }
  if (metalBox.isEmpty()) return null;

  seat.geometry.computeBoundingBox();
  const seatBox = seat.geometry.boundingBox;
  if (!seatBox || seatBox.isEmpty()) return null;

  seat.updateMatrixWorld(true);
  const outward = seatBox.getCenter(new THREE.Vector3()).applyMatrix4(seat.matrixWorld);
  outward.sub(metalBox.getCenter(new THREE.Vector3()));
  const metalSize = new THREE.Vector3();
  metalBox.getSize(metalSize);
  if (outward.length() < Math.max(metalSize.length() * 0.02, 1e-4)) return null;
  outward.normalize();

  let bestAxis: Axis = 0;
  let bestAbs = -1;
  let bestSign: 1 | -1 = 1;
  for (const axis of [0, 1, 2] as Axis[]) {
    const world = axisVector(axis, 1).transformDirection(seat.matrixWorld);
    const dot = world.dot(outward);
    const abs = Math.abs(dot);
    if (abs > bestAbs) {
      bestAbs = abs;
      bestAxis = axis;
      bestSign = dot >= 0 ? 1 : -1;
    }
  }
  return { axis: bestAxis, sign: bestSign };
}

function rightHandedBasis(x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3): THREE.Matrix4 {
  const zz = z.clone();
  if (x.clone().cross(y).dot(zz) < 0) zz.negate();
  return new THREE.Matrix4().makeBasis(x, y, zz);
}

/** Angle of the girdle's farthest point, folded into 0–90°. Squares then share a corner direction. */
function girdleCornerAngle(
  geometry: THREE.BufferGeometry,
  thin: Axis,
  mid: Axis,
  wide: Axis
): number {
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!pos || !box || box.isEmpty()) return 0;
  const size = new THREE.Vector3();
  box.getSize(size);
  const span = size.getComponent(thin);
  if (span < 1e-8) return 0;
  const minThin = box.min.getComponent(thin);
  const center = box.getCenter(new THREE.Vector3());
  const sliceCount = 12;
  const sliceMax = new Array<number>(sliceCount).fill(0);
  for (let i = 0; i < pos.count; i++) {
    const coords = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const t = (coords[thin] - minThin) / span;
    const slice = Math.max(0, Math.min(sliceCount - 1, Math.floor(t * sliceCount)));
    const u = coords[mid] - center.getComponent(mid);
    const v = coords[wide] - center.getComponent(wide);
    const radius = Math.hypot(u, v);
    if (radius > sliceMax[slice]) sliceMax[slice] = radius;
  }
  let girdleSlice = 0;
  for (let slice = 1; slice < sliceCount; slice++) {
    if (sliceMax[slice] > sliceMax[girdleSlice]) girdleSlice = slice;
  }
  const girdleT = (girdleSlice + 0.5) / sliceCount;
  let bestRadius = 0;
  let bestAngle = 0;
  for (let i = 0; i < pos.count; i++) {
    const coords = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const t = (coords[thin] - minThin) / span;
    if (Math.abs(t - girdleT) > 0.14) continue;
    const u = coords[mid] - center.getComponent(mid);
    const v = coords[wide] - center.getComponent(wide);
    const radius = Math.hypot(u, v);
    if (radius > bestRadius) {
      bestRadius = radius;
      bestAngle = Math.atan2(v, u);
    }
  }
  const quarter = Math.PI / 2;
  let folded = bestAngle % quarter;
  if (folded < 0) folded += quarter;
  return folded;
}

function positionOnlyGeometry(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = flat.getAttribute("position");
  const only = new THREE.BufferGeometry();
  if (pos) only.setAttribute("position", pos.clone());
  if (flat !== geometry) flat.dispose();
  return only;
}

const diamondGeometryCache = new Map<string, THREE.BufferGeometry>();

export function cachedDiamondGeometry(url: string): THREE.BufferGeometry | null {
  return diamondGeometryCache.get(url) ?? null;
}

export function rememberDiamondGeometry(url: string, geometry: THREE.BufferGeometry): void {
  const previous = diamondGeometryCache.get(url);
  if (previous && previous !== geometry) previous.dispose();
  diamondGeometryCache.set(url, geometry);
}

const diamondLoadInflight = new Map<string, Promise<THREE.BufferGeometry>>();
let sharedStlLoader: STLLoader | null = null;

function shapeIdFromDiamondUrl(url: string): CenterDiamondShapeId | null {
  for (const shape of CENTER_DIAMOND_SHAPES) {
    if (url.endsWith(encodeURIComponent(shape.file))) return shape.id;
  }
  return null;
}

/**
 * Catalog cuts are the real diamond STLs in public/hdris/dimonds — they carry
 * the authentic facet pattern of each cut. The procedural brilliant is only a
 * fallback if a file is missing or the fetch fails, so the stone is never gray.
 */
export const GENERATED_CUT_REV = "stl8";

/** Weld coincident STL vertices so the pavilion is watertight for total internal reflection. */
function prepareStlDiamond(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  raw.computeBoundingBox();
  const size = raw.boundingBox ? raw.boundingBox.getSize(new THREE.Vector3()).length() : 1;
  const tolerance = Math.max(size * 2e-4, 1e-5);
  let geometry = raw;
  try {
    geometry = mergeVertices(raw, tolerance);
    if (geometry !== raw) raw.dispose();
  } catch {
    geometry = raw;
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Shapes whose supplied STL renders poorly use the procedural generator instead.
 * - Pear and marquise STLs leave a gray bowtie and no kite pattern.
 * - Cushion STL is crushed ice, so the table and kites never read.
 * - The baguette STLs are only 32–40 facets, far too coarse to show the step
 *   lines, so the generated step cut draws the real concentric pattern.
 */
const PROCEDURAL_SHAPES = new Set<CenterDiamondShapeId>([
  "marquies",
  "pear",
  "cushion",
  "straight-baguette",
  "tapered-baguette",
]);

export function loadCenterDiamondGeometry(url: string): Promise<THREE.BufferGeometry> {
  const shapeId = shapeIdFromDiamondUrl(url);
  const cacheKey = `${GENERATED_CUT_REV}:${url}`;
  const cached = diamondGeometryCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  if (shapeId && PROCEDURAL_SHAPES.has(shapeId)) {
    const geometry = createCenterDiamondGeometry(shapeId);
    rememberDiamondGeometry(cacheKey, geometry);
    return Promise.resolve(geometry);
  }
  const pending = diamondLoadInflight.get(cacheKey);
  if (pending) return pending;

  const job = (async () => {
    try {
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) throw new Error(`diamond STL ${res.status}`);
      const parsed = (sharedStlLoader ?? (sharedStlLoader = new STLLoader())).parse(
        await res.arrayBuffer()
      );
      const position = parsed.getAttribute("position");
      if (!position || position.count < 9) {
        parsed.dispose();
        throw new Error("empty diamond STL");
      }
      const geometry = prepareStlDiamond(parsed);
      rememberDiamondGeometry(cacheKey, geometry);
      return geometry;
    } catch (err) {
      // Never leave the picker broken on a bad fetch — fall back to the
      // procedural cut so the stone still appears.
      if (shapeId) {
        const geometry = createCenterDiamondGeometry(shapeId);
        rememberDiamondGeometry(cacheKey, geometry);
        return geometry;
      }
      throw err;
    }
  })().finally(() => {
    diamondLoadInflight.delete(cacheKey);
  });

  diamondLoadInflight.set(cacheKey, job);
  return job;
}

/** Bake every mesh in a diamond GLB into one position-only geometry. */
export function collectDiamondGeometry(root: THREE.Object3D): THREE.BufferGeometry | null {
  root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry?.getAttribute("position")) return;
    const cloned = mesh.geometry.clone();
    unpackGeometryAttributes(cloned);
    cloned.applyMatrix4(mesh.matrixWorld);
    const only = positionOnlyGeometry(cloned);
    cloned.dispose();
    if (only.getAttribute("position")) parts.push(only);
    else only.dispose();
  });
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0];
  const merged = mergeGeometries(parts, false);
  for (const part of parts) {
    if (part !== merged) part.dispose();
  }
  return merged;
}

function fingerDirectionLocal(seat: THREE.Mesh, metalMeshes: THREE.Mesh[]): THREE.Vector3 {
  const worldBox = new THREE.Box3();
  for (const metal of metalMeshes) {
    if (metal.visible === false) continue;
    metal.updateMatrixWorld(true);
    worldBox.expandByObject(metal);
  }
  const worldDir = new THREE.Vector3(0, 0, 1);
  if (!worldBox.isEmpty()) {
    const size = new THREE.Vector3();
    worldBox.getSize(size);
    const [thin] = sortedAxes(size);
    worldDir.set(0, 0, 0).setComponent(thin, 1);
  }
  seat.updateMatrixWorld(true);
  return worldDir.transformDirection(new THREE.Matrix4().copy(seat.matrixWorld).invert());
}

/**
 * Scale and rotate a loose diamond so its girdle fills the center stone already
 * in the ring. The result is in the seat mesh's geometry space — copy the seat
 * mesh transform onto the replacement.
 */
export function fitDiamondGeometryToSeat(
  source: THREE.BufferGeometry,
  seat: THREE.Mesh,
  metalMeshes: THREE.Mesh[],
  orientation: CenterDiamondOrientation = "vertical",
  setting: CenterDiamondSetting = "prong"
): THREE.BufferGeometry | null {
  const pos = source.getAttribute("position");
  if (!pos || pos.count < 9) return null;

  source.computeBoundingBox();
  const sourceBox = source.boundingBox;
  seat.geometry.computeBoundingBox();
  const seatBox = seat.geometry.boundingBox;
  if (!sourceBox || sourceBox.isEmpty() || !seatBox || seatBox.isEmpty()) return null;

  const sourceSize = new THREE.Vector3();
  const seatSize = new THREE.Vector3();
  sourceBox.getSize(sourceSize);
  seatBox.getSize(seatSize);
  const [sourceThin, sourceMid, sourceWide] = sortedAxes(sourceSize);
  const [seatThin] = sortedAxes(seatSize);
  // Table faces away from the band on every ring. The old center stone's
  // own winding is not used, so one model cannot flip the cut culet-up.
  const facing = outwardTableAxis(seat, metalMeshes);
  const tableAxis: Axis = facing?.axis ?? seatThin;
  const girdle = ([0, 1, 2] as Axis[])
    .filter((axis) => axis !== tableAxis)
    .sort((a, b) => seatSize.getComponent(a) - seatSize.getComponent(b));
  const girdleShortAxis = girdle[0];
  const girdleLongAxis = girdle[1];

  const sourceWidth = sourceSize.getComponent(sourceMid);
  const sourceLength = sourceSize.getComponent(sourceWide);
  const seatWidth = seatSize.getComponent(girdleShortAxis);
  const seatLength = seatSize.getComponent(girdleLongAxis);
  if (sourceWidth < 1e-6 || seatWidth < 1e-6) return null;

  const sourceElongation = sourceLength / sourceWidth;
  const seatElongation = seatLength / Math.max(seatWidth, 1e-6);
  // Only a very long cut (baguette) stays inside a square head. An oval or
  // marquise fills the width and runs up the finger; shrinking it left a
  // small stone floating in the old square gallery.
  const squareSeat = seatElongation < 1.22;
  const veryLongCut = sourceElongation > 2.35;
  const fitInsideLength = squareSeat && veryLongCut;
  let uniform = fitInsideLength
    ? seatLength / sourceLength
    : seatWidth / sourceWidth;
  const sourceDepth = sourceSize.getComponent(sourceThin);
  const seatDepth = seatSize.getComponent(tableAxis);
  // A shallow CAD seat used to squash every new cut and open a gray window.
  // Keep the pavilion. Only a very deep stone is limited, and the extra
  // depth goes down so the table stays where the old crown sat.
  let thinMul = 1;
  let depthDrop = 0;
  let crownLift = seatDepth * 0.26;
  if (setting !== "none") {
    const designedDepth = sourceDepth * uniform;
    if (designedDepth > seatDepth * 1.65) {
      thinMul = (seatDepth * 1.65) / designedDepth;
    }
    const keptDepth = Math.min(designedDepth, seatDepth * 1.02);
    depthDrop = Math.max(0, (designedDepth * thinMul - keptDepth) * 0.5);
  }

  const sourceTable = axisVector(sourceThin, tableSignAlongAxis(source, sourceThin));
  const sourceLong = axisVector(sourceWide, 1);
  const sourceShort = axisVector(sourceMid, 1);

  const seatTable = axisVector(
    tableAxis,
    facing?.sign ?? tableSignAlongAxis(seat.geometry, seatThin)
  );
  const girdleShort = axisVector(girdleShortAxis, 1);
  const girdleLong = axisVector(girdleLongAxis, 1);
  let seatLong = girdleLong;
  let seatShort = girdleShort;
  const finger = fingerDirectionLocal(seat, metalMeshes);
  const shortOnFinger = Math.abs(girdleShort.dot(finger));
  const longOnFinger = Math.abs(girdleLong.dot(finger));
  // Vertical: length runs up the finger. Horizontal: length runs across it.
  const wantLongOnFinger = orientation !== "horizontal";
  const useShortAsLong = wantLongOnFinger ? shortOnFinger >= longOnFinger : shortOnFinger < longOnFinger;
  if (useShortAsLong) {
    seatLong = girdleShort;
    seatShort = girdleLong;
  }

  // Nothing keeps the old head. The new cut has to stay inside the old
  // diamond, centered where that stone already sat.
  if (setting === "none") {
    const along = useShortAsLong ? seatWidth : seatLength;
    const across = useShortAsLong ? seatLength : seatWidth;
    uniform = Math.min(across / sourceWidth, along / Math.max(sourceLength, 1e-6));
    const designedDepth = sourceDepth * uniform;
    thinMul = designedDepth > seatDepth ? seatDepth / designedDepth : 1;
    depthDrop = 0;
    crownLift = 0;
  }

  const squareCut = sourceElongation < 1.18;
  const seatShortAxis: Axis = Math.abs(seatShort.x) > 0.5 ? 0 : Math.abs(seatShort.y) > 0.5 ? 1 : 2;
  const seatLongAxis: Axis = Math.abs(seatLong.x) > 0.5 ? 0 : Math.abs(seatLong.y) > 0.5 ? 1 : 2;
  let rollAngle =
    squareSeat && squareCut
      ? girdleCornerAngle(seat.geometry, tableAxis, seatShortAxis, seatLongAxis) -
        girdleCornerAngle(source, sourceThin, sourceMid, sourceWide)
      : 0;
  if (orientation === "cross") rollAngle += Math.PI / 4;

  const rotation = new THREE.Matrix4()
    .makeRotationAxis(seatTable, rollAngle)
    .multiply(
      rightHandedBasis(seatTable, seatLong, seatShort).multiply(
        rightHandedBasis(sourceTable, sourceLong, sourceShort).invert()
      )
    );

  const fitted = source.clone();
  const sourceCenter = sourceBox.getCenter(new THREE.Vector3());
  const seatCenter = seatBox.getCenter(new THREE.Vector3());
  fitted.translate(-sourceCenter.x, -sourceCenter.y, -sourceCenter.z);
  fitted.applyMatrix4(rotation);
  fitted.scale(
    tableAxis === 0 ? uniform * thinMul : uniform,
    tableAxis === 1 ? uniform * thinMul : uniform,
    tableAxis === 2 ? uniform * thinMul : uniform
  );
  fitted.translate(seatCenter.x, seatCenter.y, seatCenter.z);
  // Prongs and bezel sit the crown up in the claws. Nothing stays on the old center.
  // depthDrop pulls a deeper pavilion down so the table does not rise with it.
  const lift = crownLift - depthDrop;
  fitted.translate(seatTable.x * lift, seatTable.y * lift, seatTable.z * lift);
  fitted.computeVertexNormals();
  fitted.computeBoundingBox();
  fitted.computeBoundingSphere();
  return fitted;
}
