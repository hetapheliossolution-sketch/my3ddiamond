import * as THREE from 'three';

/** High-contrast studio lighting used only by the colorless white diamond. */
export function createWhiteDiamondEquirect(): THREE.DataTexture {
  const width = 1024;
  const height = 512;
  const data = new Float32Array(width * height * 4);

  let seed = 173;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Linear radiance and subtle studio colors: cool silver, blue-gray, and warm white.
  const palette: [number, number, number][] = [
    [0.025, 0.030, 0.042],
    [0.055, 0.065, 0.085],
    [0.10, 0.16, 0.26],
    [0.16, 0.18, 0.21],
    [0.30, 0.32, 0.35],
    [0.48, 0.49, 0.50],
    [0.85, 0.86, 0.88],
    [1.65, 1.65, 1.65],
    [2.60, 2.60, 2.60],
    [0.42, 0.37, 0.28],
    [0.10, 0.19, 0.32],
    [0.035, 0.038, 0.045],
  ];

  const columns = 20;
  const rows = 10;
  const cells: [number, number, number][] = [];
  for (let i = 0; i < columns * rows; i++) {
    cells.push(palette[Math.floor(random() * palette.length)]);
  }

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const row = Math.min(rows - 1, Math.floor(v * rows));
      const localV = v * rows - row;
      const shifted = u * columns + (row % 2) * 0.5 + (localV - 0.5) * 0.35;
      const column = ((Math.floor(shifted) % columns) + columns) % columns;
      const c = cells[row * columns + column];
      const gradient = 0.78 + 0.32 * localV;
      const i = (y * width + x) * 4;
      data[i] = c[0] * gradient;
      data[i + 1] = c[1] * gradient;
      data[i + 2] = c[2] * gradient;
      data[i + 3] = 1;
    }
  }

  // Bright, narrow softboxes create crisp white flashes across the facets.
  for (let p = 0; p < 46; p++) {
    const cu = random();
    const cv = 0.08 + random() * 0.84;
    const hu = 0.008 + random() * 0.025;
    const hv = 0.025 + random() * 0.085;
    const tilt = (random() - 0.5) * 0.6;
    const peak = 1.8 + random() * 3.2;
    const tint = p % 7 === 0 ? [1.0, 0.88, 0.70]
      : p % 5 === 0 ? [0.76, 0.88, 1.0] : [1, 1, 1];

    for (let y = Math.max(0, Math.floor((cv - hv - 0.01) * height));
      y <= Math.min(height - 1, Math.ceil((cv + hv + 0.01) * height)); y++) {
      const v = (y + 0.5) / height;
      for (let dx = -Math.ceil((hu + 0.08) * width); dx <= Math.ceil((hu + 0.08) * width); dx++) {
        const x = ((Math.floor(cu * width) + dx) % width + width) % width;
        let du = (x + 0.5) / width - cu;
        du -= Math.round(du);
        const dv = v - cv;
        const edgeU = 1 - THREE.MathUtils.smoothstep(Math.abs(du - tilt * dv), hu * 0.85, hu);
        const edgeV = 1 - THREE.MathUtils.smoothstep(Math.abs(dv), hv * 0.9, hv);
        const mask = edgeU * edgeV;
        if (mask <= 0) continue;
        const i = (y * width + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          data[i + ch] = THREE.MathUtils.lerp(data[i + ch], peak * tint[ch], mask);
        }
      }
    }
  }

  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const texture = new THREE.DataTexture(half, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.name = 'WhiteDiamondEnv';
  texture.needsUpdate = true;
  return texture;
}
