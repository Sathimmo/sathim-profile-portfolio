import {
  applyTilt,
  COLORS,
  MOON_RADIUS,
  MOON_START,
  ORBIT_TILT,
  orbitPoint,
  PLANET_TILT,
  sphereLines,
  type Tilt,
  type Vec3,
} from "@/lib/space/sky";

/** SVG path for the parts of the lines on the near (or far) side. */
function project(lines: Vec3[][], tilt: Tilt, side: "near" | "far") {
  let path = "";
  for (const line of lines) {
    let drawing = false;
    for (const point of line) {
      const [x, y, z] = applyTilt(point, tilt);
      if (side === "near" ? z < 0 : z > 0) {
        drawing = false;
        continue;
      }
      path += `${drawing ? "L" : "M"}${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`;
      drawing = true;
    }
  }
  return path;
}

const orbit = [Array.from({ length: 97 }, (_, i) => orbitPoint((i / 96) * Math.PI * 2))];
const planetPath = project(sphereLines(15), PLANET_TILT, "near");
const orbitFar = project(orbit, ORBIT_TILT, "far");
const orbitNear = project(orbit, ORBIT_TILT, "near");
const moonPath = project(sphereLines(30, 15), PLANET_TILT, "near");
const [moonX, moonY] = applyTilt(orbitPoint(MOON_START), ORBIT_TILT);

/**
 * The planet as a server-rendered picture. Phones, reduced motion and browsers
 * without WebGL keep it; otherwise the 3D planet measures this element and
 * takes over its exact place and size.
 */
export default function StillPlanet({ className = "" }: { className?: string }) {
  return (
    <svg
      data-planet=""
      aria-hidden="true"
      viewBox="-100 -100 200 200"
      className={`still-planet pointer-events-none overflow-visible ${className}`}
      fill="none"
    >
      <g stroke={COLORS.planet}>
        <path d={orbitFar} vectorEffect="non-scaling-stroke" />
        <circle r="100" fill={COLORS.canvas} stroke={COLORS.rim} vectorEffect="non-scaling-stroke" />
        <path d={planetPath} vectorEffect="non-scaling-stroke" />
        <path d={orbitNear} vectorEffect="non-scaling-stroke" />
      </g>
      <g
        transform={`translate(${(moonX * 100).toFixed(1)} ${(-moonY * 100).toFixed(1)}) scale(${MOON_RADIUS})`}
        stroke={COLORS.moon}
      >
        <circle r="100" fill={COLORS.canvas} vectorEffect="non-scaling-stroke" />
        <path d={moonPath} vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
