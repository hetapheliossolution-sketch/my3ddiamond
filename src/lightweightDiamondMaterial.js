import * as THREE from 'three';

/** Approximate diamond reflections without per-pixel ray tracing. */
export function createLightweightDiamondMaterial(gemTint, gemBlack) {
  return new THREE.ShaderMaterial({
    uniforms: {
      gemTint,
      gemBlack,
      stoneSize: { value: new THREE.Vector3(1, 1, 1) },
    },
    vertexShader: `
      varying vec3 localPosition;
      varying vec3 localNormal;
      varying vec3 worldPosition;
      varying vec3 worldNormal;
      void main() {
        localPosition = position;
        localNormal = normal;
        vec4 p = modelMatrix * vec4(position, 1.0);
        worldPosition = p.xyz;
        worldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader: `
      uniform vec3 gemTint;
      uniform float gemBlack;
      uniform vec3 stoneSize;
      varying vec3 localPosition;
      varying vec3 localNormal;
      varying vec3 worldPosition;
      varying vec3 worldNormal;

      float studio(vec3 d) {
        d = normalize(d);
        float key = smoothstep(0.72, 0.90, dot(d, vec3(-0.48, 0.72, 0.50)));
        float fill = smoothstep(0.75, 0.92, dot(d, vec3(0.72, 0.30, -0.62)));
        float front = smoothstep(0.78, 0.94, dot(d, vec3(0.30, 0.45, 0.84)));
        float back = smoothstep(0.72, 0.90, dot(d, vec3(-0.55, -0.25, -0.80)));
        float stripe = sin(d.x * 8.0 - d.z * 6.0 + d.y * 5.0);
        float panel = smoothstep(0.15, 0.35, stripe);
        return 0.06 + 0.10 * (d.y * 0.5 + 0.5)
          + 1.8 * key + 1.5 * fill + 1.4 * front + 1.1 * back
          + 0.48 * panel;
      }

      void main() {
        vec3 incident = normalize(worldPosition - cameraPosition);
        vec3 n = normalize(worldNormal);
        if (dot(n, incident) > 0.0) n = -n;

        vec3 ln = normalize(localNormal);
        if (dot(ln, incident) > 0.0) ln = -ln;
        vec3 rd = refract(incident, ln, 0.4137);

        vec2 q = (localPosition.xz + rd.xz * stoneSize.y * 0.35)
          / max(stoneSize.xz * 0.5, vec2(0.001));
        float angle = atan(q.y + 0.00001, q.x + 0.00001);
        float stepAngle = 0.78539816;
        float sector = floor((angle + 3.14159265) / stepAngle);
        float a = (sector + 0.5) * stepAngle - 3.14159265;
        float radius = dot(q, vec2(cos(a), sin(a)));

        // Straight triangular divisions mimic the reflections beneath the table.
        float side = sin(angle - a);
        float split = radius > 0.22 + abs(side) * 0.65 ? 1.0 : 0.0;
        float facetAngle = a + (side < 0.0 ? -0.22 : 0.22) * split;
        float slope = 0.55 + 0.22 * split;
        vec3 pavilion = vec3(cos(facetAngle) * slope, -sqrt(1.0 - slope * slope), sin(facetAngle) * slope);

        vec3 bounceNormal = pavilion;
        if (ln.y < -0.15) {
          bounceNormal = normalize(vec3(-cos(facetAngle) * 0.35, 0.94, -sin(facetAngle) * 0.35));
        }
        if (dot(rd, bounceNormal) > 0.0) bounceNormal = -bounceNormal;
        vec3 bounced = reflect(rd, bounceNormal);
        vec3 second = normalize(vec3(bounced.x, -abs(bounced.y), bounced.z) + vec3(ln.x, 0.0, ln.z));

        float internal = studio(bounced);
        float alternate = studio(second);
        float selector = mod(sector + split, 2.0);
        internal = mix(internal, alternate, 0.25 + 0.5 * selector);

        // Outer facets follow the actual geometry of each cut.
        if (ln.y < 0.92) {
          vec3 outer = reflect(rd, -normalize(vec3(ln.x * 1.4, -abs(ln.y) - 0.3, ln.z * 1.4)));
          float outerLight = studio(outer);
          float variation = fract(sin(dot(floor(ln * 24.0 + 0.5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          internal = mix(internal, outerLight, 0.55) * (0.65 + 0.65 * variation);
        }

        vec3 body = max(vec3(internal), vec3(0.035));
        body = mix(body * gemTint, body * 0.035, gemBlack);
        vec3 mirror = vec3(studio(reflect(incident, n)));
        float facing = clamp(dot(-incident, n), 0.0, 1.0);
        float fresnel = 0.10 + 0.65 * pow(1.0 - facing, 5.0);
        vec3 surface = mix(mirror, mirror * 0.65 + body, gemBlack);
        vec3 radiance = mix(body, surface, fresnel);

        vec3 halfDir = normalize(vec3(-0.35, 0.85, 0.39) - incident);
        float sparkle = pow(max(dot(n, halfDir), 0.0), 90.0);
        radiance += vec3(sparkle * 0.8);

        float luminance = max(dot(radiance, vec3(0.2126, 0.7152, 0.0722)), 0.00001);
        float shaped = 0.68 * pow(luminance / 0.68, 1.25);
        radiance *= shaped / luminance;
        gl_FragColor = vec4(radiance, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.FrontSide,
    toneMapped: true,
  });
}
