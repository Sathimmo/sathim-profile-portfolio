"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, type LineSegments, type ShaderMaterial } from "three";
import type { Flight } from "@/lib/space/flight";
import { COLORS, STAR_LAYERS, starCount, starPositions } from "@/lib/space/sky";

// Each star is a line whose far end moves away from the middle of the screen.
const vertexShader = /* glsl */ `
  uniform float uWarp;
  varying float vAlong;
  void main() {
    vAlong = position.z;
    vec2 from = position.xy * 2.0 - 1.0;
    gl_Position = vec4(from * (1.0 + position.z * uWarp * 0.55), 0.998, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uWarp;
  varying float vAlong;
  void main() {
    gl_FragColor = vec4(uColor, uWarp * 0.4 * (1.0 - vAlong * 0.8));
    #include <colorspace_fragment>
  }
`;

/** Light speed lines, visible only during the opening. */
export default function Warp({ flight }: { flight: Flight }) {
  const lines = useRef<LineSegments>(null);
  const { width, height } = useThree((state) => state.size);
  const count = starCount(STAR_LAYERS[1], width, height, 2);

  const positions = useMemo(
    () =>
      new Float32Array(starPositions(1, count).flatMap(([x, y]) => [x, y, 0, x, y, 1])),
    [count]
  );
  const uniforms = useMemo(
    () => ({ uWarp: { value: 0 }, uColor: { value: new Color(COLORS.star) } }),
    []
  );

  useFrame(() => {
    if (!lines.current) return;
    const { warp } = flight.view;
    lines.current.visible = warp > 0;
    (lines.current.material as ShaderMaterial).uniforms.uWarp.value = warp;
  });

  return (
    <lineSegments ref={lines} visible={false} frustumCulled={false}>
      <bufferGeometry key={count}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </lineSegments>
  );
}
