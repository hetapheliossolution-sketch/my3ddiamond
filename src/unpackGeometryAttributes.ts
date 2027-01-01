import * as THREE from "three";

/**
 * Shopper GLBs used to quantize positions into a unit cube (KHR_mesh_quantization)
 * and store the real size on the node. Writing those normalized integers back
 * with applyMatrix4 clamps every vertex onto that cube, so a ring becomes a
 * block of shards. Copy attributes out to plain Float32 before any bake.
 */
export function unpackGeometryAttributes(geometry: THREE.BufferGeometry): void {
  for (const name of Object.keys(geometry.attributes)) {
    const attr = geometry.getAttribute(name) as
      | THREE.BufferAttribute
      | THREE.InterleavedBufferAttribute
      | undefined;
    if (!attr || attr.count < 1 || attr.itemSize < 1) continue;
    const interleaved =
      (attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute === true;
    const float32 = attr.array instanceof Float32Array;
    if (!interleaved && float32 && !attr.normalized) continue;

    const itemSize = attr.itemSize;
    const dst = new Float32Array(attr.count * itemSize);
    for (let i = 0; i < attr.count; i++) {
      for (let k = 0; k < itemSize; k++) {
        dst[i * itemSize + k] = attr.getComponent(i, k);
      }
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(dst, itemSize, false));
  }
}
