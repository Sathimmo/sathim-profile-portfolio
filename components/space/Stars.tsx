"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, type ShaderMaterial } from "three";
import { COLORS, STAR_LAYERS, starCount, starPositions, type StarLayer } from "@/lib/space/sky";

// Positions are fractions of the viewport; wrapping in the shader means the
// buffers never change. Drawn at the far plane, so the planet covers them.
const vertexShader = /* glsl */ `
  uniform float uOffset;
  uniform float uSize;
  void main() {
    float y = fract(position.y + uOffset);
    gl_Position = vec4(position.x * 2.0 - 1.0, y * 2.0 - 1.0, 0.999, 1.0);
    gl_PointSize = uSize;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    float edge = 1.0 - smoothstep(0.3, 0.5, distance(gl_PointCoord, vec2(0.5)));
    gl_FragColor = vec4(uColor, uOpacity * edge);
    #include <colorspace_fragment>
  }
`;

function Layer({ layer, index }: { layer: StarLayer; index: number }) {
  const material = useRef<ShaderMaterial>(null);
  const time = useRef(0);
  const { width, height } = useThree((state) => state.size);
  const count = starCount(layer, width, height);

  const positions = useMemo(
    () => new Float32Array(starPositions(index, count).flatMap(([x, y]) => [x, y, 0])),
    [index, count]
  );
  const uniforms = useMemo(
    () => ({
      uOffset: { value: 0 },
      uSize: { value: 1 },
      uColor: { value: new Color(COLORS.star) },
      uOpacity: { value: layer.opacity },
    }),
    [layer]
  );

  useFrame(({ viewport }, delta) => {
    if (!material.current) return;
    time.current += Math.min(delta, 0.05);
    const offset = window.scrollY * layer.parallax + time.current * layer.drift;
    material.current.uniforms.uOffset.value = (offset / height) % 1;
    // The soft edge eats part of the dot, so draw it slightly larger.
    material.current.uniforms.uSize.value = layer.size * 1.4 * viewport.dpr;
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry key={count}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

export default function Stars() {
  return STAR_LAYERS.map((layer, index) => (
    <Layer key={layer.size} layer={layer} index={index} />
  ));
}
