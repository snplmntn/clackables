// The print look: flat paint shaded with halftone dots, a drawn outline, a crisp highlight and
// cast shadows printed as dots. A toy only talks to the Kit this makes.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "./motion";

export type Mode = "light" | "dark";
type Ink = { base: string; dot: string };

const same = (base: string, dot: string): Record<Mode, Ink> => ({ light: { base, dot }, dark: { base, dot } });

// One paintbox for the whole set, so five toys look like one collection.
const PAINTS = {
  red: { light: { base: "#e0151d", dot: "#4a0307" }, dark: { base: "#f5262e", dot: "#4a0307" } },
  orange: same("#ff6b1f", "#6b1c00"),
  yellow: same("#ffc21a", "#8a3d00"),
  mint: same("#6fd6ae", "#0c4a3c"),
  blue: same("#3f8fe0", "#0b2350"),
  pink: same("#ff86a8", "#8a1240"),
  cream: { light: { base: "#fff4dc", dot: "#7a5a38" }, dark: { base: "#f6e8cc", dot: "#5e4227" } },
  steel: { light: { base: "#d9dee4", dot: "#2b3440" }, dark: { base: "#c3cad3", dot: "#1b222c" } },
  black: same("#3d3d45", "#08080a"),
  brown: same("#a4663a", "#371705"),
} satisfies Record<string, Record<Mode, Ink>>;
export type Paint = keyof typeof PAINTS;

const LINE: Record<Mode, string> = { light: "#131316", dark: "#f4f4f5" };
// what a shadow is printed in on the page behind the toy
const SHADE: Record<Mode, string> = { light: "#131316", dark: "#55555e" };

export const readMode = (): Mode => (document.documentElement.classList.contains("dark") ? "dark" : "light");
/** Calls `cb` when the `dark` class on <html> flips. */
export function watchMode(cb: (m: Mode) => void) {
  let mode = readMode();
  const mo = new MutationObserver(() => {
    const next = readMode();
    if (next !== mode) cb((mode = next));
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
}

// Colours reach the shader as written: no sRGB round trip.
const raw = (c: THREE.Color, hex: string) => c.setStyle(hex, THREE.LinearSRGBColorSpace);

const LIT_VS = `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main(){
  /*start*/
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vN = normalize(transformedNormal);
  vV = -mvPosition.xyz;
}`;
const LIT_HEAD = `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform float uDot; varying vec3 vN; varying vec3 vV;
float halftone(float ink){
  vec2 g = mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/uDot;
  float r = ink*.78;
  return ink <= .02 ? 0. : 1.-smoothstep(r-.08,r+.08,length(fract(g)-.5));
}`;
// Dot size follows shade on a 45° screen; the highlight is a hard-edged spot, like a gloss varnish.
const INK_FS = `${LIT_HEAD}
varying vec3 vBase; varying vec3 vInk; varying float vGloss;
void main(){
  if(vGloss < -.5){ gl_FragColor = vec4(vBase,1.); return; }
  vec3 n = normalize(vN); vec3 l = directionalLights[0].direction;
  float nl = dot(n,l);
  float lit = clamp(nl*.62+.44,0.,1.);
  float sh = mix(1., getShadowMask(), smoothstep(-.05,.25,nl));
  lit = min(lit, mix(.34,1.,sh));
  float spec = pow(max(dot(n,normalize(l+normalize(vV))),0.), 60.)*sh;
  vec3 c = mix(vBase,vInk,halftone(1.-lit));
  c = mix(c, vec3(1.), smoothstep(.5,.6,spec)*vGloss);
  gl_FragColor = vec4(c,1.);
}`;
// Every paint sits in one palette and each vertex names its own, so a joint made of six colours
// still draws in one go.
const SLOTS = 40;
const INK_VS = LIT_VS.replace("void main(){", `attribute float slot; uniform vec3 uBase[${SLOTS}]; uniform vec3 uInk[${SLOTS}]; uniform float uGloss[${SLOTS}];
varying vec3 vBase; varying vec3 vInk; varying float vGloss;
void main(){`).replace("/*start*/", "int k = int(slot+.5); vBase = uBase[k]; vInk = uInk[k]; vGloss = uGloss[k];");
const GROUND_FS = `${LIT_HEAD}
uniform vec3 uInk; uniform float uFar; varying vec2 vAt;
void main(){
  float sh = 1.-getShadowMask();
  float a = halftone(sh*.56*(1.-smoothstep(uFar*.35,uFar,length(vAt))));
  if(a<.01) discard;
  gl_FragColor = vec4(uInk,a);
}`;
const GROUND_VS = LIT_VS.replace("void main(){", "varying vec2 vAt;\nvoid main(){ vAt = position.xy;");
// The line is as thick on screen wherever the part stands, so it follows distance.
const LINE_VS = `attribute vec3 outN; uniform float uT;
void main(){
  mat4 m = modelViewMatrix;
  #ifdef USE_INSTANCING
  m = m*instanceMatrix;
  #endif
  vec4 mv = m*vec4(position,1.);
  vec3 n = (m*vec4(outN,0.)).xyz;
  mv.xyz += n/max(length(n),1e-6)*uT*-mv.z;
  gl_Position = projectionMatrix*mv;
}`;
const LINE_FS = `uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}`;
const GLASS_FS = `uniform vec3 uC; uniform float uDot; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(vV);
  float nv = dot(n,v);
  float rim = 1.-smoothstep(.13,.17,nv);
  vec2 g = mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/uDot;
  float shade = clamp((.62-nv)*1.1,0.,.6)*smoothstep(-.3,.9,dot(n,normalize(vec3(.7,-.6,.2))));
  float dots = shade<.03 ? 0. : 1.-smoothstep(shade*.78-.08,shade*.78+.08,length(fract(g)-.5));
  // a window's reflection: a curved band following the rim, split by a glazing bar
  float ang = atan(n.y,n.x); float rad = length(n.xy);
  float streak = smoothstep(.74,.75,rad)*(1.-smoothstep(.87,.88,rad))*smoothstep(2.12,2.15,ang)*(1.-smoothstep(3.02,3.05,ang))*(1.-smoothstep(2.4,2.42,ang)*(1.-smoothstep(2.49,2.51,ang)));
  float spot = smoothstep(.82,.83,rad)*(1.-smoothstep(.88,.89,rad))*smoothstep(-.75,-.73,ang)*(1.-smoothstep(-.42,-.4,ang));
  float a = max(max(rim,dots*.5),max(streak*.92,spot*.8));
  gl_FragColor = vec4(mix(uC,vec3(1.),max(streak,spot)*(1.-rim)), max(a,.05));
}`;
const GLASS_VS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`;

// One outward direction per position, averaged over the faces that meet there, so the outline
// stays closed around a hard corner.
function outward(geo: THREE.BufferGeometry) {
  if (geo.attributes.outN) return geo;
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const sums = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(key(i)) ?? new THREE.Vector3();
    sums.set(key(i), s.add(v.fromBufferAttribute(n, i)));
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) v.copy(sums.get(key(i))!).normalize().toArray(out, i * 3);
  geo.setAttribute("outN", new THREE.BufferAttribute(out, 3));
  return geo;
}

/** What a part is finished in: a slot in the shared palette, or a material of its own. */
export type Finish = { slot: number } | THREE.Material;

const named = (geo: THREE.BufferGeometry, slot: number) =>
  geo.setAttribute("slot", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(slot), 1));

export type Place = { at?: Vec3; rot?: Vec3; scale?: Vec3 | number; line?: boolean };

export type Kit = {
  /** The turntable: everything a toy builds hangs from here. */
  root: THREE.Group;
  scene: THREE.Scene;
  dotTex: THREE.Texture;
  /** Keeps a loose material in the toy's `color`, or in `plain` while it has none. */
  tint(to: THREE.Color, plain: string): void;
  /** Halftone-shaded paint. "main" is the toy's own colour, which its `color` prop replaces. */
  ink(paint: Paint | "main" | `#${string}`, gloss?: number): Finish;
  /** Flat unlit colour, for things that glow. */
  glow(color: string): Finish;
  /** The outline ink on its own. */
  line: THREE.ShaderMaterial;
  glass(): THREE.ShaderMaterial;
  /** A group that will move. Parts added straight to it are welded together after the build. */
  joint(parent: THREE.Object3D, at?: Vec3, rot?: Vec3): THREE.Group;
  /** A part fixed to its joint. */
  add(parent: THREE.Group, geo: THREE.BufferGeometry, finish: Finish, place?: Place): void;
  /** Many copies of one shape, each with its own matrix. */
  many(parent: THREE.Object3D, geo: THREE.BufferGeometry, finish: Finish, count: number, line?: boolean): THREE.InstancedMesh;
  /** The floor the toy's shadow is printed on. */
  ground(y?: number): void;
};

// a custom colour gets its halftone dots from a darker shade of itself
const custom = (base: string) => same(base, `#${new THREE.Color().setStyle(base, THREE.LinearSRGBColorSpace).multiplyScalar(0.3).getHexString(THREE.LinearSRGBColorSpace)}`);

export function createKit(cam: THREE.PerspectiveCamera, reach: number, main: Paint, color?: string) {
  let own = color ? custom(color) : PAINTS[main];
  const scene = new THREE.Scene();
  scene.add(cam);
  const root = new THREE.Group();
  scene.add(root);
  let mode = readMode();
  let dpr = 1;
  const paints: ((m: Mode) => void)[] = [];
  const onMode = (fn: (m: Mode) => void) => {
    paints.push(fn);
    fn(mode);
  };
  const screens: { mat: THREE.ShaderMaterial; dot: number }[] = [];
  const screen = (mat: THREE.ShaderMaterial, dot: number) => {
    screens.push({ mat, dot });
    return mat;
  };

  const sun = new THREE.DirectionalLight();
  sun.position.set(-0.42, 0.78, 0.5).multiplyScalar(reach * 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.045 * (reach / 3);
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 2;
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -reach * 1.25;
  sc.right = sc.top = reach * 1.25;
  sc.near = 0.1;
  sc.far = reach * 5;
  scene.add(sun, sun.target);

  const lit = (uniforms: Record<string, THREE.IUniform>, frag: string, vert = LIT_VS, transparent = false) =>
    new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...uniforms },
      vertexShader: vert,
      fragmentShader: frag,
      lights: true,
      transparent,
      depthWrite: !transparent,
    });

  const line = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0.003 }, uC: { value: new THREE.Color() } },
    side: THREE.BackSide,
    vertexShader: LINE_VS,
    fragmentShader: LINE_FS,
  });
  onMode((m) => raw(line.uniforms.uC.value, LINE[m]));

  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.arc(32, 32, 28, 0, 7);
  x.fill();
  const dotTex = new THREE.CanvasTexture(c);

  const blank = () => Array.from({ length: SLOTS }, () => new THREE.Color());
  const paintwork = screen(
    lit({ uDot: { value: 5 }, uBase: { value: blank() }, uInk: { value: blank() }, uGloss: { value: new Array<number>(SLOTS).fill(1) } }, INK_FS, INK_VS),
    4.6,
  );
  const slots = new Map<string, { slot: number }>();
  const slotFor = (id: string, gloss: number, colors: (m: Mode) => Ink) => {
    const had = slots.get(id);
    if (had) return had;
    const slot = slots.size;
    if (slot >= SLOTS) throw new Error(`a toy can use ${SLOTS} finishes at most`);
    slots.set(id, { slot });
    paintwork.uniforms.uGloss.value[slot] = gloss;
    onMode((m) => {
      raw(paintwork.uniforms.uBase.value[slot], colors(m).base);
      raw(paintwork.uniforms.uInk.value[slot], colors(m).dot);
    });
    return { slot };
  };
  const place = (o: THREE.Object3D, p: Place) => {
    if (p.at) o.position.set(...p.at);
    if (p.rot) o.rotation.set(...p.rot);
    if (typeof p.scale === "number") o.scale.setScalar(p.scale);
    else if (p.scale) o.scale.set(...p.scale);
  };
  const casts = (m: THREE.Material) => m instanceof THREE.ShaderMaterial && m.lights === true;

  const dress = (geo: THREE.BufferGeometry, finish: Finish) => {
    if (finish instanceof THREE.Material) return finish;
    named(geo, finish.slot);
    return paintwork;
  };

  const kit: Kit = {
    root,
    scene,
    dotTex,
    line,
    tint: (to, plain) => onMode(() => to.set(color ?? plain)),
    ink(paint, gloss = 1) {
      const fixed = paint === "main" ? null : paint in PAINTS ? PAINTS[paint as Paint] : custom(paint);
      return slotFor(`${paint}/${gloss}`, gloss, (m) => (fixed ?? own)[m]);
    },
    glow: (color) => slotFor(color, -1, () => ({ base: color, dot: color })), // below zero means unlit
    glass() {
      const mat = screen(
        new THREE.ShaderMaterial({
          uniforms: { uC: { value: new THREE.Color() }, uDot: { value: 5 } },
          vertexShader: GLASS_VS,
          fragmentShader: GLASS_FS,
          transparent: true,
          depthWrite: false,
        }),
        4.6,
      );
      onMode((m) => raw(mat.uniforms.uC.value, LINE[m]));
      return mat;
    },
    joint(parent, at = [0, 0, 0], rot = [0, 0, 0]) {
      const g = new THREE.Group();
      place(g, { at, rot });
      parent.add(g);
      return g;
    },
    add(parent, geo, finish, p = {}) {
      const mat = dress(geo, finish);
      const mesh = new THREE.Mesh(outward(geo), mat);
      place(mesh, p);
      mesh.userData.weld = p.line ?? true ? "lined" : "bare";
      parent.add(mesh);
    },
    many(parent, geo, finish, count, lined = true) {
      const mat = dress(geo, finish);
      const mesh = new THREE.InstancedMesh(outward(geo), mat, count);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = casts(mat);
      parent.add(mesh);
      if (lined) {
        const l = new THREE.InstancedMesh(geo, line, count);
        l.instanceMatrix = mesh.instanceMatrix; // the outline rides on the same matrices
        l.frustumCulled = false;
        parent.add(l);
      }
      return mesh;
    },
    ground(y = 0) {
      const mat = screen(
        lit({ uDot: { value: 5 }, uInk: { value: new THREE.Color() }, uFar: { value: reach * 1.2 } }, GROUND_FS, GROUND_VS, true),
        4.6,
      );
      onMode((m) => raw(mat.uniforms.uInk.value, SHADE[m]));
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2.4, reach * 2.4), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.receiveShadow = true;
      mesh.renderOrder = -1;
      scene.add(mesh);
    },
  };

  // Weld the fixed parts of every joint into one mesh per material: hundreds of parts, few draws.
  const weld = () => {
    const groups: THREE.Object3D[] = [];
    scene.traverse((o) => groups.push(o));
    for (const g of groups) {
      const parts = g.children.filter((o): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => o.userData.weld !== undefined);
      if (!parts.length) continue;
      const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
      const file = (m: THREE.Material, geo: THREE.BufferGeometry) => byMat.set(m, [...(byMat.get(m) ?? []), geo]);
      for (const part of parts) {
        part.updateMatrix();
        const src = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
        const geo = new THREE.BufferGeometry();
        for (const name of ["position", "normal", "outN"]) geo.setAttribute(name, src.attributes[name].clone());
        if (part.material === paintwork) geo.setAttribute("slot", src.attributes.slot.clone());
        geo.applyMatrix4(part.matrix);
        geo.attributes.outN.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(part.matrix));
        file(part.material, geo);
        if (part.userData.weld === "lined") {
          const edge = geo.clone();
          edge.deleteAttribute("slot");
          edge.deleteAttribute("normal");
          file(line, edge);
        }
        g.remove(part);
      }
      for (const [mat, geos] of byMat) {
        const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
        mesh.castShadow = mesh.receiveShadow = casts(mat);
        g.add(mesh);
      }
    }
  };

  return {
    kit,
    weld,
    setColor(next?: string) {
      color = next;
      own = color ? custom(color) : PAINTS[main];
      for (const fn of paints) fn(mode);
    },
    setMode(m: Mode) {
      mode = m;
      for (const fn of paints) fn(m);
    },
    /** `px` is the canvas height in CSS pixels; keeps line and dots the same size on screen. */
    setSize(px: number, ratio: number) {
      dpr = ratio;
      for (const { mat, dot } of screens) mat.uniforms.uDot.value = dot * dpr * (px < 420 ? 0.82 : 1);
      const width = px < 420 ? 1.35 : 1.7;
      line.uniforms.uT.value = (width * 2 * Math.tan((cam.fov * Math.PI) / 360)) / px;
    },
    dispose() {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>([line, paintwork]);
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          geos.add(o.geometry);
          mats.add(o.material);
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      dotTex.dispose();
      sun.dispose();
    },
  };
}
