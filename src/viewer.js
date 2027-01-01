import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCenterDiamondGeometry } from './brilliantCut.ts';
import { createDiamondMaterial, createGemFacets } from './customDiamondMaterial.ts';
import { createWhiteDiamondEquirect } from './whiteDiamondEnvironment.ts';
import {
  createCustomDiamondEquirect,
  CUSTOM_DIAMOND_SHADER,
} from './customDiamondEnvironment.ts';

const loader = new STLLoader();
const geometryCache = new Map();

const SHAPES = {
  '/models/brilliant.stl': 'round',
  '/models/princess.stl': 'prince',
  '/models/radiant.stl': 'radient',
  '/models/emerald.stl': 'emrald',
  '/models/oval.stl': 'ovak',
  '/models/pear.stl': 'pear',
  '/models/marquies.stl': 'marquies',
  '/models/cushion.stl': 'cushion',
  '/models/heart.stl': 'heart',
  '/models/asscher.stl': 'assher',
  '/models/hexagon.stl': 'hexagon',
  '/models/shield.stl': 'shield',
  '/models/baguette.stl': 'straight-baguette',
  '/models/tapered-baguette.stl': 'tapered-baguette',
  '/models/calf-head.stl': 'calfs-head',
  '/models/trocar.stl': 'trocut',
};

const PROCEDURAL_SHAPES = new Set([
  'straight-baguette',
  'tapered-baguette',
]);

// The source files named emerald and radiant contain each other's facet patterns.
const MODEL_OVERRIDES = {
  '/models/emerald.stl': '/models/radiant.stl',
  '/models/radiant.stl': '/models/emerald.stl',
};

function orientAndCenter(geometry) {
  geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  geometry.boundingBox.getSize(size);

  const axes = [
    { axis: 'x', value: size.x },
    { axis: 'y', value: size.y },
    { axis: 'z', value: size.z },
  ].sort((a, b) => a.value - b.value);

  const heightAxis = axes[0].axis;
  if (heightAxis === 'x') geometry.rotateZ(Math.PI / 2);
  if (heightAxis === 'z') geometry.rotateX(-Math.PI / 2);

  geometry.computeBoundingBox();
  geometry.center();
  geometry.computeBoundingBox();

  const box = geometry.boundingBox;
  const height = box.max.y - box.min.y;
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const center = new THREE.Vector3();
  let topArea = 0;
  let bottomArea = 0;
  let topRadius = 0;
  let bottomRadius = 0;
  let topCount = 0;
  let bottomCount = 0;

  for (let i = 0; i + 2 < count; i += 3) {
    a.fromBufferAttribute(position, index ? index.getX(i) : i);
    b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1);
    c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2);
    normal.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    const length = normal.length();
    if (length < 2e-12) continue;
    center.copy(a).add(b).add(c).divideScalar(3);
    const along = (center.y - box.min.y) / height;
    const radius = Math.hypot(center.x, center.z);
    const flat = Math.abs(normal.y / length) >= 0.92;
    if (along <= 0.22) {
      if (flat) bottomArea += length / 2;
      bottomRadius += radius;
      bottomCount += 1;
    } else if (along >= 0.78) {
      if (flat) topArea += length / 2;
      topRadius += radius;
      topCount += 1;
    }
  }

  let flip = false;
  if (topArea > bottomArea * 1.08) flip = false;
  else if (bottomArea > topArea * 1.08) flip = true;
  else {
    const topAvg = topCount ? topRadius / topCount : 0;
    const bottomAvg = bottomCount ? bottomRadius / bottomCount : 0;
    flip = topAvg < bottomAvg;
  }
  if (flip) geometry.rotateX(Math.PI);

  geometry.computeBoundingBox();
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}

/** Keep brilliant-cut facet edges — smooth normals make gems look flat/mirror-like. */
function prepareDiamondFacetGeometry(geometry) {
  const cloned = geometry.clone();
  const faceted = cloned.index !== null ? cloned.toNonIndexed() : cloned;
  if (faceted !== cloned) cloned.dispose();
  geometry.dispose();

  faceted.computeBoundingBox();
  const center = faceted.boundingBox.getCenter(new THREE.Vector3());
  const position = faceted.getAttribute('position');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const faceCenter = new THREE.Vector3();

  for (let i = 0; i + 2 < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    normal.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    faceCenter.copy(a).add(b).add(c).divideScalar(3).sub(center);
    if (normal.dot(faceCenter) < 0) {
      position.setXYZ(i + 1, c.x, c.y, c.z);
      position.setXYZ(i + 2, b.x, b.y, b.z);
    }
  }

  faceted.computeVertexNormals();
  return faceted;
}

function prepareStlDiamond(raw) {
  const position = raw.getAttribute('position');
  if (!position || position.count < 9) {
    raw.dispose();
    throw new Error('Empty diamond STL');
  }
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  raw.computeBoundingBox();
  const size = raw.boundingBox.getSize(new THREE.Vector3()).length();
  const tolerance = Math.max(size * 2e-4, 1e-5);
  try {
    const merged = mergeVertices(raw, tolerance);
    if (merged !== raw) raw.dispose();
    return merged;
  } catch {
    return raw;
  }
}

async function loadGeometry(url) {
  if (geometryCache.has(url)) return geometryCache.get(url);

  const pending = (async () => {
    const shape = SHAPES[url];
    let geometry;
    let generated = false;

    if (shape && PROCEDURAL_SHAPES.has(shape)) {
      geometry = createCenterDiamondGeometry(shape);
      generated = true;
    } else {
      try {
        geometry = prepareStlDiamond(await loader.loadAsync(MODEL_OVERRIDES[url] || url));
      } catch (error) {
        if (!shape) throw error;
        geometry = createCenterDiamondGeometry(shape);
        generated = true;
      }
    }

    if (generated) {
      geometry.computeBoundingBox();
      geometry.center();
    } else {
      orientAndCenter(geometry);
    }

    const prepared = prepareDiamondFacetGeometry(geometry);
    prepared.computeBoundingSphere();
    const radius = prepared.boundingSphere?.radius || 1;
    prepared.scale(1 / radius, 1 / radius, 1 / radius);
    prepared.computeBoundingBox();
    prepared.computeBoundingSphere();
    return { geometry: prepared, facets: createGemFacets(prepared) };
  })();

  geometryCache.set(url, pending);
  try {
    return await pending;
  } catch (error) {
    geometryCache.delete(url);
    throw error;
  }
}

export function createDiamondViewer(container, assetBase = '') {
  loader.setPath(assetBase);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(1.15, 1.85, 3.15);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'default',
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  // A soft, static shadow avoids rendering the scene a second time.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const shadowContext = shadowCanvas.getContext('2d');
  const gradient = shadowContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(50, 42, 32, 0.24)');
  gradient.addColorStop(0.5, 'rgba(50, 42, 32, 0.12)');
  gradient.addColorStop(1, 'rgba(50, 42, 32, 0)');
  shadowContext.fillStyle = gradient;
  shadowContext.fillRect(0, 0, 64, 64);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  shadowTexture.colorSpace = THREE.SRGBColorSpace;
  const blackShadowCanvas = document.createElement('canvas');
  blackShadowCanvas.width = 64;
  blackShadowCanvas.height = 64;
  const blackShadowContext = blackShadowCanvas.getContext('2d');
  const blackGradient = blackShadowContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  blackGradient.addColorStop(0, 'rgba(40, 40, 40, 0.22)');
  blackGradient.addColorStop(0.5, 'rgba(40, 40, 40, 0.10)');
  blackGradient.addColorStop(1, 'rgba(40, 40, 40, 0)');
  blackShadowContext.fillStyle = blackGradient;
  blackShadowContext.fillRect(0, 0, 64, 64);
  const blackShadowTexture = new THREE.CanvasTexture(blackShadowCanvas);
  blackShadowTexture.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.18;
  scene.add(ground);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.enableZoom = false;
  // Let vertical swipes scroll the page; sideways swipes still rotate the diamond.
  renderer.domElement.style.touchAction = 'pan-y';
  controls.autoRotate = !reducedMotion.matches;
  controls.autoRotateSpeed = 1.15;
  controls.target.set(0, 0, 0);

  const group = new THREE.Group();
  scene.add(group);

  let currentUrl = '';
  let loadToken = 0;
  let frame = 0;
  let lastRender = 0;
  let visible = true;
  const frameInterval = 1000 / 30;

  // Slow GPUs trade resolution for smoothness while the stone moves. It is always
  // redrawn at full resolution once it stops, and fast GPUs never leave full resolution.
  const MOTION_SCALES = [1, 0.85, 0.7, 0.58];
  const SLOW_FRAME_MS = 46;
  let motionLevel = 0;
  let bestLevel = 0;
  let appliedScale = 1;
  let fullPixelRatio = 1;
  let frameSamples = [];
  let smoothFrames = 0;
  let settleTimer = 0;

  // One material for every cut and color, so the shader compiles once.
  const material = createDiamondMaterial({
    intensity: CUSTOM_DIAMOND_SHADER.intensity,
    facetContrast: CUSTOM_DIAMOND_SHADER.facetContrast,
    frontDim: CUSTOM_DIAMOND_SHADER.frontDim,
    envFloor: CUSTOM_DIAMOND_SHADER.envFloor,
    bounces: 6,
  });
  const gem = material.uniforms;
  // Placeholder with the same attributes as a stone, or Three.js would compile a second variant.
  const diamond = new THREE.Mesh(ground.geometry, material);
  diamond.onBeforeRender = () => {
    gem.inverseModel.value.copy(diamond.matrixWorld).invert();
  };
  // Compile in the background so the page stays responsive while the shader builds.
  const shaderReady = renderer.compileAsync(diamond, camera, scene).catch(() => {});

  const environments = {};
  function syncEnvironment() {
    const id = gem.gemWhite.value > 0.5 ? 'white' : 'studio';
    if (!environments[id]) {
      const texture = id === 'white' ? createWhiteDiamondEquirect() : createCustomDiamondEquirect();
      // The GPU has its own copy after upload, so drop the one in RAM.
      texture.onUpdate = () => {
        texture.image.data = null;
        texture.onUpdate = null;
      };
      environments[id] = texture;
    }
    gem.envMap.value = environments[id];
  }

  function canRender() {
    return visible && !document.hidden;
  }

  function requestRender() {
    if (!canRender() || frame) return;
    frame = requestAnimationFrame(animate);
  }

  function applyResolution(scale) {
    if (scale === appliedScale) return;
    appliedScale = scale;
    renderer.setPixelRatio(fullPixelRatio * scale);
  }

  function resetMotionSamples() {
    frameSamples = [];
    smoothFrames = 0;
  }

  /** Step the moving resolution down when frames run late, and carefully back up. */
  function trackMotion(elapsed) {
    if (elapsed > 400) {
      resetMotionSamples();
      return;
    }
    frameSamples.push(elapsed);
    if (frameSamples.length < 12) return;
    const median = frameSamples.sort((a, b) => a - b)[6];
    frameSamples = [];
    if (median > SLOW_FRAME_MS) {
      if (motionLevel < MOTION_SCALES.length - 1) {
        // A level that was only just retried is too heavy, so do not try it again.
        if (smoothFrames < 0) bestLevel = motionLevel + 1;
        motionLevel += 1;
      }
      smoothFrames = 0;
    } else {
      smoothFrames += 12;
      if (smoothFrames >= 240 && motionLevel > bestLevel) {
        motionLevel -= 1;
        smoothFrames = -48;
      }
    }
  }

  function settle() {
    settleTimer = 0;
    if (!canRender() || appliedScale === 1) return;
    applyResolution(1);
    renderer.render(scene, camera);
  }

  function animate(now) {
    frame = 0;
    if (!canRender()) return;
    if (lastRender && now - lastRender < frameInterval - 2) {
      requestRender();
      return;
    }
    const delta = lastRender ? Math.min((now - lastRender) / 1000, 0.1) : 1 / 30;
    if (lastRender && diamond.parent && controls.autoRotate) trackMotion(now - lastRender);
    lastRender = now;
    controls.update(delta);
    applyResolution(MOTION_SCALES[motionLevel]);
    renderer.render(scene, camera);
    if (controls.autoRotate) requestRender();
    clearTimeout(settleTimer);
    if (!frame && appliedScale < 1) settleTimer = setTimeout(settle, 160);
  }

  function syncVisibility() {
    if (canRender()) {
      lastRender = 0;
      resetMotionSamples();
      requestRender();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function resize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    // Fit the largest diamond at every rotation angle, leaving room around its edges.
    const verticalFov = THREE.MathUtils.degToRad(camera.fov) / 2;
    const limitingFov = Math.atan(Math.tan(verticalFov) * Math.min(camera.aspect, 1));
    const maxRadius = 1.2;
    const fill = 0.78;
    const angle = Math.atan(Math.tan(limitingFov) * fill);
    const distance = maxRadius / Math.sin(angle);
    const direction = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    controls.update(0);
    const pixelLimit = Math.sqrt(1200000 / (width * height));
    fullPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, pixelLimit);
    renderer.setPixelRatio(fullPixelRatio * appliedScale);
    renderer.setSize(width, height, false);
    resetMotionSamples();
    requestRender();
  }

  function applyLook(color) {
    gem.gemWhite.value = color.id === 'white' ? 1 : 0;
    syncEnvironment();
    gem.gemBlack.value = color.id === 'black' ? 1 : 0;
    gem.gemColored.value = color.id === 'white' || color.id === 'black' ? 0 : 1;
    const black = color.id === 'black';
    scene.background.set(black ? '#ffffff' : '#000000');
    const nextShadow = black ? blackShadowTexture : shadowTexture;
    if (ground.material.map !== nextShadow) {
      ground.material.map = nextShadow;
      ground.material.needsUpdate = true;
    }
    gem.gemDeep.value.set(color.lo);
    gem.gemBody.value.set(color.mid);
    gem.gemLight.value.set(color.hi);
  }

  function applyScale(carat, mm) {
    const minMm = 3.0;
    const maxMm = 11;
    const diameter = Number.isFinite(mm) ? mm : 3.0 * Math.cbrt(carat / 0.10);
    const t = (diameter - minMm) / (maxMm - minMm);
    group.scale.setScalar(0.82 + Math.min(Math.max(t, 0), 1) * 0.38);
    ground.scale.setScalar(group.scale.x);
  }

  async function setCut(url) {
    const token = ++loadToken;
    if (url === currentUrl) return;
    const [{ geometry, facets }] = await Promise.all([loadGeometry(url), shaderReady]);
    if (token !== loadToken) return;

    diamond.geometry = geometry;
    gem.gemNodes.value = facets.nodes;
    gem.gemTriangles.value = facets.triangles;
    gem.rayBias.value = facets.rayBias;
    gem.gemNeutral.value = url === '/models/brilliant.stl' ? 1 : 0;
    material.uniformsNeedUpdate = true;
    if (!diamond.parent) group.add(diamond);
    currentUrl = url;
    resetMotionSamples();
    requestRender();
  }

  function update({ cutUrl, color, carat, mm }) {
    applyLook(color);
    applyScale(carat, mm);
    requestRender();
    return setCut(cutUrl);
  }

  controls.addEventListener('change', requestRender);
  renderer.domElement.addEventListener('pointerdown', () => {
    controls.autoRotate = false;
    requestRender();
  });
  reducedMotion.addEventListener('change', (event) => {
    if (event.matches) controls.autoRotate = false;
    requestRender();
  });
  document.addEventListener('visibilitychange', syncVisibility);
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    for (const id of Object.keys(environments)) {
      environments[id].dispose();
      delete environments[id];
    }
    syncEnvironment();
    requestRender();
  });

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  if ('IntersectionObserver' in window) {
    const intersection = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      syncVisibility();
    });
    intersection.observe(container);
  }
  resize();

  return { update };
}
