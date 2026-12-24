import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
} from "three";
import { GLOW_LAYER } from "../glow";

const flameVertex = /* glsl */ `
  uniform float uTime;
  varying float vAlong;
  varying float vFacing;
  void main() {
    // 0 at the nozzle, 1 at the tip.
    vAlong = -position.y;
    vec3 p = position;
    float wave = sin(vAlong * 9.0 - uTime * 21.0) * 0.05 + sin(vAlong * 17.0 - uTime * 34.0) * 0.03;
    p.xz *= (1.0 + wave * vAlong * 2.0) * (1.0 + 1.3 * vAlong * (1.0 - vAlong));
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(normalMatrix * vec3(normal.x, 0.0, normal.z));
    vFacing = abs(dot(n, normalize(-view.xyz)));
    gl_Position = projectionMatrix * view;
  }
`;

const flameFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPower;
  uniform float uTime;
  varying float vAlong;
  varying float vFacing;
  void main() {
    float body = pow(vFacing, 2.4) * pow(1.0 - vAlong, 1.5);
    float rings = 0.86 + 0.14 * sin(vAlong * 30.0 - uTime * 26.0);
    vec3 tone = mix(uColor, vec3(1.0, 0.93, 0.8), pow(1.0 - vAlong, 5.0) * 0.8);
    gl_FragColor = vec4(tone * body * rings * uPower, 1.0);
    #include <colorspace_fragment>
  }
`;

const sparkVertex = /* glsl */ `
  attribute vec3 seed;
  uniform float uTime;
  uniform float uLength;
  uniform float uSize;
  varying float vFade;
  void main() {
    float t = fract(uTime * (0.7 + seed.z * 0.9) + seed.x * 7.3);
    float angle = seed.x * 6.283;
    float spread = (0.15 + seed.y * 0.85) * (0.5 + t * 0.9);
    vec3 p = vec3(cos(angle) * spread, -t * uLength * 1.35, sin(angle) * spread);
    vFade = (1.0 - t) * smoothstep(0.0, 0.1, t);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = uSize * (0.5 + seed.y);
  }
`;

const sparkFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPower;
  varying float vFade;
  void main() {
    float dot = 1.0 - smoothstep(0.1, 0.5, distance(gl_PointCoord, vec2(0.5)));
    gl_FragColor = vec4(uColor * dot * vFade * uPower, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A flame of radius 1 that points down its own -y axis. */
export function createFlame(tint: string, sparks = 46) {
  const group = new Group();
  const color = new Color(tint);
  const uniforms = { uTime: { value: 0 }, uPower: { value: 1 }, uColor: { value: color } };
  const cone = new ConeGeometry(1, 1, 28, 14, true);
  cone.rotateX(Math.PI).translate(0, -0.5, 0);
  const material = () =>
    new ShaderMaterial({
      vertexShader: flameVertex,
      fragmentShader: flameFragment,
      uniforms: { ...uniforms, uPower: { value: 1 } },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    });
  const outer = new Mesh(cone, material());
  const inner = new Mesh(cone, material());
  group.add(outer, inner);

  const seeds = new Float32Array(sparks * 3).map((_, i) => (Math.sin(i * 91.7 + 4) * 43758.5) % 1);
  const cloud = new BufferGeometry();
  cloud.setAttribute("position", new Float32BufferAttribute(new Float32Array(sparks * 3), 3));
  cloud.setAttribute("seed", new Float32BufferAttribute(seeds.map(Math.abs), 3));
  const sparkMaterial = new ShaderMaterial({
    vertexShader: sparkVertex,
    fragmentShader: sparkFragment,
    uniforms: { ...uniforms, uPower: { value: 1 }, uLength: { value: 1 }, uSize: { value: 4 } },
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const points = new Points(cloud, sparkMaterial);
  points.frustumCulled = false;
  if (sparks > 0) group.add(points);
  for (const mesh of [outer, inner]) mesh.layers.enable(GLOW_LAYER);

  return {
    group,
    /** Length in radii; power 0 is off; size of the sparks in pixels. */
    update(time: number, length: number, power: number, size: number) {
      group.visible = power > 0.02;
      uniforms.uTime.value = time;
      outer.scale.set(1, length, 1);
      inner.scale.set(0.55, length * 0.62, 0.55);
      outer.material.uniforms.uPower.value = power * 0.85;
      inner.material.uniforms.uPower.value = power * 1.5;
      sparkMaterial.uniforms.uLength.value = length;
      sparkMaterial.uniforms.uPower.value = power * 1.2;
      sparkMaterial.uniforms.uSize.value = size;
    },
  };
}
