import * as THREE from "three";

/** Sentinel path — not a file. GenericModel builds a procedural equirect instead. */
export const CUSTOM_DIAMOND_ENV_PATH = "procedural:custom-diamond-env";

export const CUSTOM_DIAMOND_PROCEDURAL_PATH = CUSTOM_DIAMOND_ENV_PATH;

/** Optional file HDR — kept so saved designs still resolve to this preset. */
export const CUSTOM_DIAMOND_HDR_PATH = "/hdris/customDiamondStudio.hdr";

/** Bump after lighting tweaks. It only labels the texture. */
export const CUSTOM_DIAMOND_ENV_REVISION = 38;

/**
 * Catalog diamond look. The BVH shader reads CUSTOM_DIAMOND_SHADER;
 * GenericModel + studioGemEnvironments read these dials for underlay / fallback.
 */
export const CUSTOM_DIAMOND_LOOK = {
  ior: 2.417,
  bounces: 5 as 3 | 5,
  aberrationStrength: 0.008,
  envMapIntensityScale: 1.12,
  refractColorGain: 1.0,
  refractFresnel: 0.08,
  refractEnvFloor: 0.08,
  refractColorCap: 1.45,
  physicalEnvScale: 0.92,
  physicalUnderlayEnvMult: 0.72,
  physicalUnderlayEnvFloor: 0.55,
  physicalUnderlayEnvCeil: 1.18,
  physicalUnderlaySpecular: 2.0,
  physicalUnderlayRoughness: 0.015,
  physicalUnderlayColor: "#c5cdd6",
  sparkleEnvBoost: 1.08,
  sparkleFlashStart: 1.8,
  sparkleFlashFull: 5.0,
  internalContrastLo: 0.62,
  internalContrastHi: 1.22,
  fresnelKeep: 0.08,
  bodyMin: 0.08,
  sparkleSurfMix: 0.16,
  sparkleTopMix: 0.10,
  sparkleGlint: 0.18,
  sparkleZenithLift: 0.08,
  sparkleTopStart: 0.08,
  sparkleTopEnd: 0.9,
  sparkleMirrorAdd: 0.02,
  sparkleRadius: 0,
} as const;

/** Share / embed — same tent as studio. Extra boost made shared stones chalk-white. */
export const CUSTOM_DIAMOND_SHARE_LOOK = CUSTOM_DIAMOND_LOOK;

/**
 * Jewelry-catalog optics. White table, mild fire, silver-gray arrows.
 * Side sparkle comes from the equatorial ring; do not dark-field the stone.
 */
export const CUSTOM_DIAMOND_SHADER = {
  dispersion: 0.005,
  intensity: 1.22,
  facetContrast: 1.26,
  centerBounces: 12,
  smallBounces: 6,
  frontDim: 0.28,
  tableLift: 0,
  envFloor: 0.045,
} as const;

/**
 * Fitted center stone only. The mesh is a real brilliant, so the table can
 * stay open and the fire can show. The catalog shader stays dimmer for pavé.
 */
export const FITTED_BRILLIANT_SHADER = {
  dispersion: 0.018,
  intensity: 1.5,
  facetContrast: 1.22,
  centerBounces: 12,
  smallBounces: 6,
  frontDim: 0,
  tableLift: 0,
  envFloor: 0.02,
} as const;

export function isCustomDiamondEnvPath(path: string | null | undefined): boolean {
  if (!path) return false;
  const trimmed = path.trim().toLowerCase();
  return (
    trimmed === CUSTOM_DIAMOND_ENV_PATH ||
    trimmed === CUSTOM_DIAMOND_HDR_PATH.toLowerCase() ||
    trimmed === "procedural:custom-diamond" ||
    trimmed.endsWith("custom-diamond-env") ||
    trimmed.endsWith("customdiamondstudio.hdr")
  );
}

function circDist01(a: number, b: number): number {
  let d = Math.abs(a - b) % 1;
  if (d > 0.5) d = 1 - d;
  return d;
}

/** Hard-edged rectangle with a thin soft border — blurry gaussians melt facets together. */
function panelMask(
  du: number,
  dv: number,
  halfU: number,
  halfV: number,
  softness: number
): number {
  const edgeU = halfU * softness;
  const edgeV = halfV * softness;
  const su = 1 - THREE.MathUtils.smoothstep(Math.abs(du), halfU - edgeU, halfU + edgeU);
  const sv = 1 - THREE.MathUtils.smoothstep(Math.abs(dv), halfV - edgeV, halfV + edgeV);
  return su * sv;
}

type StudioPanel = {
  u: number;
  v: number;
  halfU: number;
  halfV: number;
  softness: number;
  peak: number;
};

/**
 * Jewelry-catalog tent. v = 1 is +Y (zenith) to match three.js equirectUv.
 *
 * Asymmetric studio panels — the same layout as admin/ring-demo.
 * Eight identical lights stamp a snowflake on the table from above.
 */
function buildCatalogPanels(): StudioPanel[] {
  return [
    { u: 0.13, v: 0.81, halfU: 0.085, halfV: 0.045, softness: 0.28, peak: 3.8 },
    { u: 0.46, v: 0.88, halfU: 0.095, halfV: 0.045, softness: 0.28, peak: 4.2 },
    { u: 0.73, v: 0.77, halfU: 0.065, halfV: 0.060, softness: 0.26, peak: 3.2 },
    { u: 0.09, v: 0.59, halfU: 0.027, halfV: 0.160, softness: 0.24, peak: 2.8 },
    { u: 0.36, v: 0.64, halfU: 0.045, halfV: 0.120, softness: 0.26, peak: 1.8 },
    { u: 0.64, v: 0.53, halfU: 0.020, halfV: 0.190, softness: 0.24, peak: 3.4 },
    { u: 0.88, v: 0.69, halfU: 0.033, halfV: 0.100, softness: 0.26, peak: 2.1 },
    { u: 0.22, v: 0.50, halfU: 0.030, halfV: 0.140, softness: 0.24, peak: 2.8 },
    { u: 0.78, v: 0.48, halfU: 0.025, halfV: 0.160, softness: 0.24, peak: 3.0 },
    { u: 0.17, v: 0.73, halfU: 0.009, halfV: 0.016, softness: 0.32, peak: 18 },
    { u: 0.47, v: 0.57, halfU: 0.007, halfV: 0.019, softness: 0.32, peak: 12 },
    { u: 0.72, v: 0.78, halfU: 0.012, halfV: 0.012, softness: 0.30, peak: 22 },
    { u: 0.95, v: 0.44, halfU: 0.008, halfV: 0.022, softness: 0.32, peak: 14 },
  ];
}

const CATALOG_PANELS = buildCatalogPanels();

function studioAmbient(v: number): number {
  let lum = 0.12;
  lum += 0.10 * Math.exp(-0.5 * ((v - 0.50) / 0.20) * ((v - 0.50) / 0.20));
  lum += 0.58 * Math.exp(-0.5 * ((v - 0.96) / 0.07) * ((v - 0.96) / 0.07));
  lum += 0.07 * Math.exp(-0.5 * ((v - 0.12) / 0.13) * ((v - 0.12) / 0.13));
  return lum;
}

/** Builds a new texture each call. The caller owns it and may free its data after upload. */
export function createCustomDiamondEquirect(width = 1024, height = 512): THREE.DataTexture {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
    width < 16 || height < 8 || width > 4096 || height > 2048) {
    throw new RangeError("Environment size must be integer dimensions within 16x8 to 4096x2048.");
  }
  // The studio is neutral gray, so one channel holds it at a quarter of the memory.
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    data.fill(studioAmbient(v), y * width, (y + 1) * width);
  }
  for (const p of CATALOG_PANELS) {
    const reachU = p.halfU * (1 + p.softness);
    const reachV = p.halfV * (1 + p.softness);
    const y0 = Math.max(0, Math.floor((p.v - reachV) * height) - 1);
    const y1 = Math.min(height - 1, Math.ceil((p.v + reachV) * height) + 1);
    let x0 = Math.floor((p.u - reachU) * width) - 1;
    let x1 = Math.ceil((p.u + reachU) * width) + 1;
    if (x1 - x0 >= width) {
      x0 = 0;
      x1 = width - 1;
    }
    for (let y = y0; y <= y1; y++) {
      const v = (y + 0.5) / height;
      const dv = v - p.v;
      for (let x = x0; x <= x1; x++) {
        const xx = ((x % width) + width) % width;
        const u = (xx + 0.5) / width;
        const mask = panelMask(circDist01(u, p.u), dv, p.halfU, p.halfV, p.softness);
        if (mask <= 0) continue;
        data[y * width + xx] += mask * p.peak;
      }
    }
  }
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) {
    half[i] = THREE.DataUtils.toHalfFloat(THREE.MathUtils.clamp(data[i], 0.06, 24));
  }
  const texture = new THREE.DataTexture(half, width, height, THREE.RedFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.name = `CustomDiamondEnv-r${CUSTOM_DIAMOND_ENV_REVISION}`;
  texture.needsUpdate = true;
  return texture;
}
