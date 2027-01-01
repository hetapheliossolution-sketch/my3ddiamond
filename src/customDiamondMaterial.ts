import * as THREE from "three";
import { MeshBVH, MeshBVHUniformStruct, SAH } from "three-mesh-bvh";

/**
 * Ray-traced diamond shader shared by every cut and color.
 *
 * Performance notes, because small edits here can be very expensive on Windows:
 * - There is ONE program. Cuts swap textures and colors swap uniforms, so nothing recompiles.
 * - The facet tree is packed so a branch costs 4 fetches and a triangle costs 3.
 * - textureLod is required inside the bounce loop. A plain texture2D needs screen-space
 *   gradients there, which makes the Direct3D compiler unroll the loop.
 * - Loop limits are uniforms for the same reason: constant limits invite unrolling.
 * - Call traceRadiance once. Every call is inlined with the whole traversal.
 */

/** Texels per row in the packed textures. Must match the & 63 / >> 6 in the shader. */
const ROW = 64;
/** Deepest traversal stack. The supplied cuts need at most 14 entries. */
const STACK = 24;
const LEAF_STRIDE = 256;

export type GemFacets = {
  nodes: THREE.DataTexture;
  triangles: THREE.DataTexture;
  rayBias: number;
};

function floatTexture(texels: number): THREE.DataTexture {
  const height = Math.max(1, Math.ceil(texels / ROW));
  const texture = new THREE.DataTexture(
    new Float32Array(ROW * height * 4), ROW, height, THREE.RGBAFormat, THREE.FloatType
  );
  texture.internalFormat = "RGBA32F";
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** Pack a cut's facets for the shader. References >= 0 are branches, negative ones are leaves. */
export function createGemFacets(geometry: THREE.BufferGeometry): GemFacets {
  const tree = new MeshBVH(geometry, { strategy: SAH, maxLeafTris: 4 });
  const source = new MeshBVHUniformStruct();
  source.updateFrom(tree);
  const bounds = source.bvhBounds.image.data as unknown as Float32Array;
  const contents = source.bvhContents.image.data as unknown as Uint32Array;

  const isLeaf = (node: number) => (contents[node * 2] & 0xffff0000) !== 0;
  const branches: number[] = [];
  const branchId = new Map<number, number>();
  const depthOf = (node: number): number => {
    if (isLeaf(node)) return 1;
    branchId.set(node, branches.length);
    branches.push(node);
    return 1 + Math.max(depthOf(node + 1), depthOf(contents[node * 2 + 1]));
  };
  if (isLeaf(0) || depthOf(0) >= STACK) throw new Error("Unsupported diamond geometry");

  const reference = (node: number) => {
    if (!isLeaf(node)) return branchId.get(node) as number;
    const count = contents[node * 2] & 0xffff;
    if (count >= LEAF_STRIDE) throw new Error("Unsupported diamond geometry");
    return -(contents[node * 2 + 1] * LEAF_STRIDE + count);
  };

  const nodes = floatTexture(branches.length * 4);
  const nodeData = nodes.image.data as unknown as Float32Array;
  branches.forEach((node, i) => {
    [node + 1, contents[node * 2 + 1]].forEach((child, side) => {
      const at = i * 16 + side * 8;
      for (let k = 0; k < 3; k++) {
        nodeData[at + k] = bounds[child * 8 + k];
        nodeData[at + 4 + k] = bounds[child * 8 + 4 + k];
      }
      nodeData[at + 3] = reference(child);
    });
  });

  // Corner, two edges, and the face normal split across the spare w channels.
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex() as THREE.BufferAttribute;
  const count = index.count / 3;
  const triangles = floatTexture(count * 3);
  const triData = triangles.image.data as unknown as Float32Array;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    a.fromBufferAttribute(position, index.getX(i * 3));
    b.fromBufferAttribute(position, index.getX(i * 3 + 1)).sub(a);
    c.fromBufferAttribute(position, index.getX(i * 3 + 2)).sub(a);
    n.crossVectors(b, c);
    triData.set([a.x, a.y, a.z, n.x, b.x, b.y, b.z, n.y, c.x, c.y, c.z, n.z], i * 12);
  }
  source.dispose();

  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const radius = geometry.boundingSphere?.radius || 1;
  return { nodes, triangles, rayBias: THREE.MathUtils.clamp(radius * 2e-4, 1e-5, radius * 0.01) };
}

export type DiamondOptics = {
  intensity: number;
  facetContrast: number;
  bounces: number;
  /** 0–1. Dims rays aimed back at the camera (small aperture, not a black table). */
  frontDim: number;
  /** Floor on environment samples so arrows stay silver-gray, not black. */
  envFloor: number;
};

const vertexShader = /* glsl */ `
varying vec3 worldPosition;
varying vec3 worldNormal;
void main(){
  vec4 p=modelMatrix*vec4(position,1.0);
  worldPosition=p.xyz;
  worldNormal=normalize(transpose(inverse(mat3(modelMatrix)))*normal);
  gl_Position=projectionMatrix*viewMatrix*p;
}`;

const fragmentShader = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
varying vec3 worldPosition; varying vec3 worldNormal;
uniform sampler2D envMap; uniform sampler2D gemNodes; uniform sampler2D gemTriangles;
uniform mat4 inverseModel; uniform mat4 modelMatrix;
uniform float ior; uniform float intensity; uniform float facetContrast;
uniform float frontDim; uniform float envFloor; uniform float rayBias;
uniform vec3 gemDeep; uniform vec3 gemBody; uniform vec3 gemLight;
uniform float gemBlack; uniform float gemColored; uniform float gemWhite; uniform float gemNeutral;
uniform int bounceLimit; uniform int visitLimit;
#include <common>
#define LUMA vec3(0.2126,0.7152,0.0722)
#define NO_HIT 1e20

// Constant across the stone, so main() works them out once instead of per light sample.
vec3 viewer; float turnCos; float turnSin;

vec4 fetchRow(sampler2D map,int i){ return texelFetch(map,ivec2(i&63,i>>6),0); }

float boxEntry(vec3 lo,vec3 hi,vec3 ro,vec3 inverseRd,float nearest){
  vec3 t0=inverseRd*(lo-ro),t1=inverseRd*(hi-ro);
  vec3 tn=min(t0,t1),tf=max(t0,t1);
  float entry=max(max(tn.x,max(tn.y,tn.z)),0.0);
  float leave=min(tf.x,min(tf.y,tf.z));
  return leave>=entry && entry<=nearest ? entry : NO_HIT;
}

// Nearest facet along the ray. The returned normal always faces the ray.
bool hitFacet(vec3 ro,vec3 rd,out vec3 facing,out float dist){
  vec3 inverseRd=1.0/rd;
  vec2 stack[${STACK}];
  int depth=0;
  int node=0;
  dist=NO_HIT;
  facing=vec3(0.0,1.0,0.0);
  // Each pass handles one branch or one triangle, which keeps this a single flat loop.
  for(int visit=0;visit<visitLimit;visit++){
    bool pop=true;
    if(node<0){
      int packed=-node;
      int i=packed/${LEAF_STRIDE};
      vec4 a=fetchRow(gemTriangles,i*3);
      vec4 e1=fetchRow(gemTriangles,i*3+1);
      vec4 e2=fetchRow(gemTriangles,i*3+2);
      vec3 n=vec3(a.w,e1.w,e2.w);
      float det=-dot(rd,n);
      float inverseDet=1.0/det;
      vec3 ao=ro-a.xyz;
      vec3 dao=cross(ao,rd);
      float u=dot(e2.xyz,dao)*inverseDet;
      float v=-dot(e1.xyz,dao)*inverseDet;
      float t=dot(ao,n)*inverseDet;
      // The small tolerance avoids misses along shared edges.
      if(min(min(u,v),min(t,1.0-u-v))>=-1e-5 && t<dist){
        dist=t;
        facing=det<0.0?-n:n;
      }
      // Move to the next triangle in this leaf: first + 1, count - 1.
      if((packed&${LEAF_STRIDE - 1})>1){ node=-(packed+${LEAF_STRIDE - 1}); pop=false; }
    }else{
      vec4 lo0=fetchRow(gemNodes,node*4);
      vec4 hi0=fetchRow(gemNodes,node*4+1);
      vec4 lo1=fetchRow(gemNodes,node*4+2);
      vec4 hi1=fetchRow(gemNodes,node*4+3);
      float d0=boxEntry(lo0.xyz,hi0.xyz,ro,inverseRd,dist);
      float d1=boxEntry(lo1.xyz,hi1.xyz,ro,inverseRd,dist);
      vec2 near=vec2(lo0.w,d0),far=vec2(lo1.w,d1);
      if(d1<d0){ near=vec2(lo1.w,d1); far=vec2(lo0.w,d0); }
      if(far.y<NO_HIT){ stack[depth]=far; depth++; }
      if(near.y<NO_HIT){ node=int(near.x); pop=false; }
    }
    if(pop){
      // Entries are pushed far-first, so skip any that now start behind the hit.
      bool found=false;
      while(depth>0 && !found){
        depth--;
        vec2 next=stack[depth];
        if(next.y<=dist){ node=int(next.x); found=true; }
      }
      if(!found) break;
    }
  }
  return dist<NO_HIT;
}

vec3 env(vec3 d){
  d=normalize(d);
  float obstruction=smoothstep(0.96,0.995,dot(d,viewer));
  if(gemWhite>0.5) d=vec3(turnCos*d.x+turnSin*d.z,d.y,-turnSin*d.x+turnCos*d.z);
  vec3 light=textureLod(envMap,equirectUv(d),0.0).rgb;
  // The shared studio map is gray, so it is stored in a single channel.
  if(gemWhite<0.5) light=light.rrr;
  light=max(light,vec3(envFloor));
  return light*intensity*(1.0-frontDim*obstruction);
}

float interfaceFresnel(vec3 rd,vec3 n,float eta){
  float ci=clamp(-dot(rd,n),0.0,1.0);
  float st2=eta*eta*(1.0-ci*ci);
  float result=1.0;
  if(st2<1.0){
    float ct=sqrt(max(1.0-st2,0.0));
    float rs=(eta*ci-ct)/max(eta*ci+ct,1e-6);
    float rp=(ci-eta*ct)/max(ci+eta*ct,1e-6);
    result=0.5*(rs*rs+rp*rp);
  }
  return result;
}

vec3 traceRadiance(vec3 incident,vec3 n){
  vec3 rd=refract(incident,n,1.0/ior);
  if(dot(rd,rd)<1e-8) rd=reflect(incident,n);
  rd=normalize((inverseModel*vec4(rd,0.0)).xyz);
  vec3 ro=(inverseModel*vec4(worldPosition,1.0)).xyz+rd*rayBias;
  vec3 radiance=vec3(0.0);
  float throughput=1.0;
  for(int bounce=0;bounce<bounceLimit;bounce++){
    if(throughput<0.005) break;
    vec3 fn; float dist;
    if(!hitFacet(ro,rd,fn,dist)) break;
    fn=normalize(fn);
    vec3 hp=ro+rd*max(dist,rayBias);
    vec3 outgoing=refract(rd,fn,ior);
    float reflection=interfaceFresnel(rd,fn,ior);
    if(dot(outgoing,outgoing)>1e-8){
      vec3 worldExit=normalize((modelMatrix*vec4(outgoing,0.0)).xyz);
      vec3 exitLight=env(worldExit);
      vec3 fire=vec3(0.0);
      if(gemWhite<0.5 && bounce>0 && exitLight.r>0.8){
        vec3 shifted=env(worldExit+fn*0.018);
        fire=(exitLight-shifted)*vec3(0.35,0.0,-0.35);
      }
      radiance+=throughput*(1.0-reflection)*max(exitLight+fire,vec3(0.0));
    }
    throughput*=reflection;
    rd=reflect(rd,fn);
    ro=hp+rd*rayBias;
  }
  // Account for light still inside the stone when the bounce limit is reached.
  if(throughput>0.005) radiance+=throughput*env((modelMatrix*vec4(rd,0.0)).xyz);
  return radiance;
}

// Fancy colors: brightness picks a shade between the stone's own deep, body, and light colors,
// so dark facets never go black and bright facets never wash out to white.
vec3 fancyColor(float luminance){
  float tone=clamp((log2(max(luminance,1e-4))+4.0)/6.6,0.0,1.0);
  vec3 shade=mix(gemDeep,gemBody,smoothstep(0.30,0.70,tone));
  shade=mix(shade,gemLight,smoothstep(0.64,0.92,tone)*0.9);
  // Only the few brightest glints get close to white.
  return mix(shade,mix(gemLight,vec3(1.0),0.45),smoothstep(0.96,1.0,tone)*0.6);
}
void main(){
  viewer=normalize(cameraPosition-modelMatrix[3].xyz);
  float angle=atan(viewer.z,viewer.x)-atan(0.25,0.15);
  turnCos=cos(angle); turnSin=sin(angle);

  vec3 incident=normalize(worldPosition-cameraPosition);
  vec3 n=normalize(worldNormal);
  if(dot(n,incident)>0.0) n=-n;
  vec3 internal=traceRadiance(incident,n);
  vec3 mirror=env(reflect(incident,n));
  float f0=pow((ior-1.0)/(ior+1.0),2.0);
  float f=f0+(1.0-f0)*pow(1.0-clamp(dot(-incident,n),0.0,1.0),5.0);

  vec3 body=max(internal,vec3(0.04));
  body=mix(body,body*0.22,gemBlack);
  vec3 surface=mix(mirror,body,gemBlack);
  vec3 radiance=mix(body,surface,f);
  float luminance=max(dot(radiance,LUMA),1e-6);
  float shaped=0.68*pow(luminance/0.68,facetContrast);
  radiance*=shaped/luminance;

  // Keep white highlights bright while separating the darker facets.
  if(gemWhite>0.5){
    float whiteLight=max(dot(radiance,LUMA),1e-6);
    float whiteContrast=whiteLight*0.55+0.65*smoothstep(0.8,1.8,whiteLight);
    radiance*=whiteContrast/whiteLight;
  }
  if(gemBlack>0.5) radiance=min(radiance*0.22,vec3(0.13));
  gl_FragColor=vec4(radiance,1.0);
  #include <tonemapping_fragment>
  if(gemColored>0.5) gl_FragColor.rgb=fancyColor(dot(radiance,LUMA));
  #include <colorspace_fragment>
  // The white round diamond has neutral black, gray, and white facets.
  if(gemNeutral>0.5 && gemWhite>0.5) gl_FragColor.rgb=vec3(dot(gl_FragColor.rgb,LUMA));
}`;

export function createDiamondMaterial(optics: DiamondOptics): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      bounceLimit: { value: optics.bounces },
      visitLimit: { value: 1024 },
      envMap: { value: null },
      gemNodes: { value: null },
      gemTriangles: { value: null },
      rayBias: { value: 2e-4 },
      inverseModel: { value: new THREE.Matrix4() },
      ior: { value: 2.417 },
      intensity: { value: optics.intensity },
      facetContrast: { value: optics.facetContrast },
      frontDim: { value: optics.frontDim },
      envFloor: { value: optics.envFloor },
      gemDeep: { value: new THREE.Color() },
      gemBody: { value: new THREE.Color() },
      gemLight: { value: new THREE.Color() },
      gemBlack: { value: 0 },
      gemColored: { value: 0 },
      gemWhite: { value: 0 },
      gemNeutral: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    side: THREE.FrontSide,
    toneMapped: true,
  });
}
