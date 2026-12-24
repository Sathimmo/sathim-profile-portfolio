"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { CAMERA_DISTANCE } from "@/lib/space/crew";
import {
  COLORS,
  MOON_RADIUS,
  MOON_START,
  ORBIT_TILT,
  orbitPoint,
  PLANET_TILT,
  sphereLines,
  type Vec3,
} from "@/lib/space/sky";

/** Less than 1: the planet scrolls away slower than the page, so it looks far. */
const SCROLL_SPEED = 0.8;
const SPIN = 0.05;
const MOON_SPEED = 0.13;
/** Behind the ship and the robot, enlarged so that it looks the same size. */
const DEPTH = 700;
const FAR = (CAMERA_DISTANCE + DEPTH) / CAMERA_DISTANCE;

function toSegments(lines: Vec3[][]) {
  const values: number[] = [];
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) values.push(...line[i - 1], ...line[i]);
  }
  return new Float32Array(values);
}

function Lines({ points, color }: { points: Float32Array; color: string }) {
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} toneMapped={false} />
    </lineSegments>
  );
}

/** Canvas-coloured ball that hides whatever is behind the wireframe. */
function Core() {
  return (
    <mesh>
      <sphereGeometry args={[0.99, 48, 32]} />
      <meshBasicMaterial color={COLORS.canvas} toneMapped={false} />
    </mesh>
  );
}

export default function Planet() {
  const root = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const moon = useRef<Group>(null);
  const place = useRef({ x: 0, y: 0, radius: 0 });
  const time = useRef(0);

  const shapes = useMemo(() => {
    const circle = (point: (angle: number) => Vec3) => [
      Array.from({ length: 129 }, (_, i) => point((i / 128) * Math.PI * 2)),
    ];
    return {
      planet: toSegments(sphereLines(15, 5)),
      moon: toSegments(sphereLines(30, 15)),
      orbit: toSegments(circle(orbitPoint)),
      rim: toSegments(circle((a) => [Math.cos(a), Math.sin(a), 0])),
    };
  }, []);

  // Take the place of the still planet in the page.
  useEffect(() => {
    const anchor = document.querySelector("[data-planet]");
    if (!anchor) return;
    const measure = () => {
      const rect = anchor.getBoundingClientRect();
      place.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + window.scrollY + rect.height / 2,
        radius: rect.width / 2,
      };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  useFrame(({ size }, delta) => {
    if (!root.current || !spin.current || !moon.current) return;
    const { x, y, radius } = place.current;
    const top = y - window.scrollY * SCROLL_SPEED;
    root.current.visible = radius > 0 && top > -radius * 1.5;
    if (!root.current.visible) return;

    time.current += Math.min(delta, 0.05);
    root.current.position.set((x - size.width / 2) * FAR, (size.height / 2 - top) * FAR, -DEPTH);
    root.current.scale.setScalar(radius * FAR);
    spin.current.rotation.y = time.current * SPIN;
    moon.current.position.set(...orbitPoint(MOON_START + time.current * MOON_SPEED));
  });

  return (
    <group ref={root} visible={false}>
      {/* Seen from nearby, a ball shows a little more than its radius. */}
      <group scale={1.022}>
        <Lines points={shapes.rim} color={COLORS.rim} />
      </group>
      <group rotation={[PLANET_TILT.x, 0, PLANET_TILT.z]}>
        <Core />
        <group ref={spin}>
          <Lines points={shapes.planet} color={COLORS.planet} />
        </group>
      </group>
      <group rotation={[ORBIT_TILT.x, 0, ORBIT_TILT.z]}>
        <Lines points={shapes.orbit} color={COLORS.planet} />
        <group ref={moon} scale={MOON_RADIUS}>
          <Core />
          <Lines points={shapes.moon} color={COLORS.moon} />
        </group>
      </group>
    </group>
  );
}
