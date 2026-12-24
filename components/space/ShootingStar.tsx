"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, type Mesh, type ShaderMaterial } from "three";
import { CAMERA_DISTANCE } from "@/lib/space/crew";
import { COLORS } from "@/lib/space/sky";
import { createShootingStar } from "@/lib/space/shootingStar";

/** Far behind everything, enlarged so that it looks the same size. */
const DEPTH = 1400;
const FAR = (CAMERA_DISTANCE + DEPTH) / CAMERA_DISTANCE;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
    gl_FragColor = vec4(uColor, uOpacity * vUv.x * across);
    #include <colorspace_fragment>
  }
`;

export default function ShootingStar() {
  const mesh = useRef<Mesh>(null);
  const [star] = useState(createShootingStar);
  const [uniforms] = useState(() => ({
    uColor: { value: new Color(COLORS.streak) },
    uOpacity: { value: 0 },
  }));

  useFrame(({ size }, delta) => {
    const node = mesh.current;
    if (!node) return;
    const streak = star.update(Math.min(delta, 0.05), size.width, size.height);
    node.visible = streak !== null;
    if (!streak) return;
    const centreX = streak.x - (streak.dx * streak.length) / 2;
    const centreY = streak.y - (streak.dy * streak.length) / 2;
    node.position.set((centreX - size.width / 2) * FAR, (size.height / 2 - centreY) * FAR, -DEPTH);
    node.rotation.z = Math.atan2(-streak.dy, streak.dx);
    node.scale.set(Math.max(streak.length, 1) * FAR, 3 * FAR, 1);
    (node.material as ShaderMaterial).uniforms.uOpacity.value = streak.opacity;
  });

  return (
    <mesh ref={mesh} visible={false}>
      <planeGeometry />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
