import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import { GLOW_LAYER } from "../glow";
import { clamp } from "../motion";
import { seededRandom } from "../sky";
import { createFlame } from "./flame";
import { creased } from "./shapes";

/** Broken stone: a coarse ball with its corners pushed in and out. */
function splinter(seed: number) {
  const random = seededRandom(seed);
  const geometry = new IcosahedronGeometry(1, 1);
  const position = geometry.getAttribute("position");
  const reach = new Map<string, number>();
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const corner = point.toArray().map((value) => value.toFixed(2)).join();
    if (!reach.has(corner)) reach.set(corner, 0.55 + random() * 0.6);
    point.multiplyScalar(reach.get(corner) ?? 1);
    position.setXYZ(i, point.x * 1.3, point.y * 0.85, point.z * 0.7);
  }
  return creased(geometry, 5);
}

/** Lumpy stone with craters, about 1 in radius. */
function rock(seed: number, detail: number, craters: number) {
  const random = seededRandom(seed);
  const direction = () =>
    new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
  const lumps = Array.from({ length: 7 }, () => ({ at: direction(), high: random() * 0.34 - 0.12 }));
  const holes = Array.from({ length: craters }, () => ({ at: direction(), wide: 0.24 + random() * 0.3 }));
  const geometry = new IcosahedronGeometry(1, detail);
  const position = geometry.getAttribute("position");
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize();
    let radius = 0.92;
    for (const { at, high } of lumps) radius += high * Math.max(0, point.dot(at)) ** 3;
    for (const { at, wide } of holes) {
      const d = point.distanceTo(at) / wide;
      if (d < 1.25) radius += d < 1 ? (d * d - 1) * wide * 0.62 + 0.04 : (1.25 - d) * 0.16;
    }
    radius += Math.sin(point.x * 13 + seed) * Math.sin(point.y * 11) * Math.sin(point.z * 12) * 0.035;
    point.multiplyScalar(radius);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  return creased(geometry, 16);
}

const sparkVertex = /* glsl */ `
  attribute vec3 seed;
  uniform float uTime;
  uniform float uSize;
  varying float vFade;
  void main() {
    float life = 0.45 + seed.y * 0.65;
    float t = clamp(uTime / life, 0.0, 1.0);
    float angle = seed.x * 6.2832;
    float reach = (0.8 + seed.z * 3.4) * (1.0 - pow(1.0 - t, 2.4));
    vec3 p = vec3(cos(angle) * reach, sin(angle) * reach, (seed.y - 0.5) * 2.0);
    vFade = (1.0 - t) * smoothstep(0.0, 0.05, t);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.5 + seed.y) * (1.0 - t * 0.5);
  }
`;
const sparkFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vFade;
  void main() {
    float soft = 1.0 - smoothstep(0.1, 0.5, distance(gl_PointCoord, vec2(0.5)));
    gl_FragColor = vec4(mix(uColor, vec3(1.0), vFade * 0.5) * soft * vFade, 1.0);
    #include <colorspace_fragment>
  }
`;
const puffVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/** A soft ball of light with a ring that runs outwards. No hard flash. */
const puffFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    float t = clamp(uTime / 0.7, 0.0, 1.0);
    float rise = smoothstep(0.0, 0.08, uTime);
    float ball = pow(max(0.0, 1.0 - r / (0.35 + t * 0.4)), 2.0) * pow(1.0 - t, 2.0) * 0.8;
    float ring = (1.0 - smoothstep(0.0, 0.09, abs(r - 0.15 - t * 0.75))) * (1.0 - t) * 0.3;
    gl_FragColor = vec4(uColor, (ball + ring) * rise);
    #include <colorspace_fragment>
  }
`;

type Hunt = ReturnType<typeof import("../hunt").createHunt>["view"];

/** The meteor, its pieces and sparks, and the ship's light bolts. */
export function createMeteor() {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const stone = new MeshStandardMaterial({ color: "#6d7075", roughness: 0.92, metalness: 0.12 });
  const whole = [3, 11, 27].map((seed) => new Mesh(rock(seed, 10, 9), stone));
  const tail = createFlame("#6f9f90", 16);
  tail.group.scale.setScalar(0.72);
  body.add(...whole, tail.group);

  const random = seededRandom(5);
  const pieces = Array.from({ length: 14 }, (_, i) => {
    const mesh = new Mesh(splinter(40 + i), stone);
    const angle = (i / 14) * Math.PI * 2 + random() * 0.4;
    const speed = 1.6 + random() * 3.6;
    group.add(mesh);
    return {
      mesh,
      size: 0.16 + random() * 0.26,
      velocity: new Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed, (random() - 0.3) * 1.5),
      spin: new Vector3(random() * 9 - 4.5, random() * 9 - 4.5, 0),
    };
  });

  const count = 54;
  const dots = new BufferGeometry();
  dots.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
  dots.setAttribute("seed", new BufferAttribute(new Float32Array(count * 3).map(() => random()), 3));
  const color = new Color("#34d399");
  const effect = (vertexShader: string, fragmentShader: string) =>
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uTime: { value: 0 }, uSize: { value: 6 }, uColor: { value: color } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
  const sparks = new Points(dots, effect(sparkVertex, sparkFragment));
  sparks.frustumCulled = false;
  sparks.layers.enable(GLOW_LAYER);
  const puff = new Mesh(new PlaneGeometry(9, 9), effect(puffVertex, puffFragment));
  group.add(sparks, puff);

  const light = new MeshBasicMaterial({ color: "#8ff5cd", toneMapped: false });
  const shape = new CapsuleGeometry(1.9, 20, 4, 8);
  const bolts = Array.from({ length: 3 }, () => {
    const pair = new Group();
    for (const x of [-5, 5]) {
      const mesh = new Mesh(shape, light);
      mesh.position.x = x;
      mesh.layers.enable(GLOW_LAYER);
      pair.add(mesh);
    }
    return pair;
  });
  const shots = new Group();
  shots.add(...bolts);

  return {
    group,
    shots,
    update(hunt: Hunt, time: number, width: number, height: number, dpr: number) {
      const { meteor } = hunt;
      group.visible = meteor !== null && meteor.radius > 0;
      if (meteor && group.visible) {
        const broken = meteor.burst >= 0;
        group.position.set(meteor.x - width / 2, height / 2 - meteor.y, 0);
        group.scale.setScalar(meteor.radius);
        body.visible = !broken;
        whole.forEach((mesh, i) => {
          mesh.visible = i === meteor.id % whole.length;
          mesh.rotation.set(meteor.age * 1.1 + meteor.id, meteor.age * 0.7, meteor.id);
        });
        // The tail is behind it: below when it rises, above when it falls.
        tail.group.rotation.z = meteor.way > 0 ? 0 : Math.PI;
        tail.update(time, 3.4, 0.4, meteor.radius * 0.2 * dpr);
        const t = Math.max(meteor.burst, 0);
        // Thrown out quickly, then slowed down.
        const far = (1 - Math.exp(-t * 3)) / 1.75;
        for (const { mesh, size, velocity, spin } of pieces) {
          mesh.visible = broken;
          mesh.position.copy(velocity).multiplyScalar(far);
          mesh.rotation.set(spin.x * t, spin.y * t, 0);
          mesh.scale.setScalar(size * clamp((1.15 - t) / 0.6, 0, 1));
        }
        sparks.visible = puff.visible = broken;
        sparks.material.uniforms.uTime.value = t;
        sparks.material.uniforms.uSize.value = meteor.radius * 0.27 * dpr;
        puff.material.uniforms.uTime.value = t;
      }
      bolts.forEach((pair, i) => {
        const bolt = hunt.bolts[i];
        pair.visible = bolt !== undefined;
        if (!bolt) return;
        pair.position.set(bolt.x - width / 2, height / 2 - bolt.y, 0);
        pair.rotation.z = bolt.angle;
      });
    },
  };
}
