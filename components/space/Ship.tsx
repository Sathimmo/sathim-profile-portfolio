"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  type BufferAttribute,
  type Group,
  type LineBasicMaterial,
  type LineSegments,
  type Mesh,
} from "three";
import { TRAIL_POINTS, type Flight } from "@/lib/space/flight";
import {
  ENGINE_WIDTH,
  ENGINE_Y,
  SHIP_COLORS,
  SHIP_DETAIL,
  SHIP_FACES,
  SHIP_OUTLINE,
  SHIP_VERTICES,
  VIEW_TILT,
} from "@/lib/space/ship";

/** In front of the planet and its moon. */
const SHIP_Z = 600;
const TRAIL_Z = 500;

const flat = (indices: number[][]) => indices.flat().flatMap((i) => SHIP_VERTICES[i]);
const geometry = (values: number[]) =>
  new BufferGeometry().setAttribute("position", new Float32BufferAttribute(values, 3));

const trailVertex = /* glsl */ `
  attribute float life;
  varying float vLife;
  void main() {
    vLife = life;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const trailFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vLife;
  void main() {
    gl_FragColor = vec4(uColor, vLife * vLife * 0.6);
    #include <colorspace_fragment>
  }
`;

function Trail({ flight }: { flight: Flight }) {
  const lines = useRef<LineSegments>(null);
  const shape = useMemo(() => {
    const segments = TRAIL_POINTS - 1;
    return geometry(new Array(segments * 6).fill(0)).setAttribute(
      "life",
      new Float32BufferAttribute(new Array(segments * 2).fill(0), 1)
    );
  }, []);
  const uniforms = useMemo(() => ({ uColor: { value: new Color(SHIP_COLORS.trail) } }), []);

  useFrame(({ size }) => {
    if (!lines.current) return;
    const { trail } = flight.view;
    const { geometry: target } = lines.current;
    const position = target.getAttribute("position") as BufferAttribute;
    const life = target.getAttribute("life") as BufferAttribute;
    const segments = Math.max(trail.length - 1, 0);
    for (let i = 0; i < segments; i++) {
      for (let end = 0; end < 2; end++) {
        const point = trail[i + end];
        position.setXYZ(
          i * 2 + end,
          point.x - size.width / 2,
          size.height / 2 - (point.y - window.scrollY),
          TRAIL_Z
        );
        life.setX(i * 2 + end, point.life);
      }
    }
    target.setDrawRange(0, segments * 2);
    position.needsUpdate = true;
    life.needsUpdate = true;
  });

  return (
    <lineSegments ref={lines} geometry={shape} frustumCulled={false}>
      <shaderMaterial
        vertexShader={trailVertex}
        fragmentShader={trailFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </lineSegments>
  );
}

/** Thin line from the ship to the light line crossing a project card. */
function Beam({ flight }: { flight: Flight }) {
  const line = useRef<LineSegments>(null);
  const shape = useMemo(() => geometry([0, 0, 0, 0, 0, 0]), []);

  useFrame(({ size }) => {
    if (!line.current) return;
    const { beam, x, y } = flight.view;
    line.current.visible = beam !== null;
    if (!beam) return;
    const position = line.current.geometry.getAttribute("position") as BufferAttribute;
    position.setXYZ(0, x - size.width / 2, size.height / 2 - y, TRAIL_Z);
    position.setXYZ(1, beam.x - size.width / 2, size.height / 2 - beam.y, TRAIL_Z);
    position.needsUpdate = true;
    (line.current.material as LineBasicMaterial).opacity = beam.strength * 0.8;
  });

  return (
    <lineSegments ref={line} geometry={shape} visible={false} frustumCulled={false}>
      <lineBasicMaterial color={SHIP_COLORS.hull} transparent depthWrite={false} />
    </lineSegments>
  );
}

export default function Ship({ flight }: { flight: Flight }) {
  const root = useRef<Group>(null);
  const heading = useRef<Group>(null);
  const roll = useRef<Group>(null);
  const flame = useRef<Mesh>(null);
  const time = useRef(0);

  const shapes = useMemo(
    () => ({
      body: geometry(flat(SHIP_FACES)),
      edges: geometry(flat([...SHIP_OUTLINE, ...SHIP_DETAIL])),
      // Unit length, pointing backwards from the engine.
      flame: geometry([
        -ENGINE_WIDTH, 0, 0.08, ENGINE_WIDTH, 0, 0.08, 0, -1, 0.08,
        0, 0, 0.08 - ENGINE_WIDTH, 0, 0, 0.08 + ENGINE_WIDTH, 0, -1, 0.08,
      ]),
    }),
    []
  );

  // Before everything else that reads the flight in this frame.
  useFrame(({ size }, delta) => {
    flight.update(delta);
    if (!root.current || !heading.current || !roll.current || !flame.current) return;
    const { view } = flight;
    time.current += Math.min(delta, 0.05);

    root.current.visible = view.visible;
    root.current.position.set(view.x - size.width / 2, size.height / 2 - view.y, SHIP_Z);
    root.current.scale.setScalar(view.scale);
    heading.current.rotation.z = view.heading;
    roll.current.rotation.y = view.roll;
    const flicker = 1 + Math.sin(time.current * 11) * 0.07;
    flame.current.scale.y = Math.max((0.3 + view.thrust * 1.7) * flicker * view.engine, 0.001);
  });

  return (
    <>
      <group ref={root} visible={false}>
        <group rotation-x={VIEW_TILT}>
          <group ref={heading}>
            <group ref={roll}>
              <mesh geometry={shapes.body}>
                <meshBasicMaterial
                  color={SHIP_COLORS.fill}
                  side={DoubleSide}
                  polygonOffset
                  polygonOffsetFactor={2}
                  polygonOffsetUnits={2}
                />
              </mesh>
              <lineSegments geometry={shapes.edges}>
                <lineBasicMaterial color={SHIP_COLORS.hull} />
              </lineSegments>
              <mesh ref={flame} geometry={shapes.flame} position-y={ENGINE_Y}>
                <meshBasicMaterial
                  color={SHIP_COLORS.flame}
                  side={DoubleSide}
                  transparent
                  opacity={0.9}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>
      <Trail flight={flight} />
      <Beam flight={flight} />
    </>
  );
}
