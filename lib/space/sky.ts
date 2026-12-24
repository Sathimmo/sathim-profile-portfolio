/**
 * Shapes shared by every version of the sky (3D, phone and still picture), so
 * switching from one to another never makes anything jump.
 */

export const COLORS = {
  canvas: "#05070b",
  /** Dim enough that body text stays above WCAG AA where it crosses a line. */
  planet: "#17483a",
  rim: "#194d3e",
  moon: "#194d3e",
  star: "#cfe9df",
  streak: "#a7f3d0",
};

export type StarLayer = {
  /** Stars per million square pixels of viewport. */
  density: number;
  /** Diameter in pixels. */
  size: number;
  opacity: number;
  /** Pixels moved per scrolled pixel. */
  parallax: number;
  /** Idle movement, in pixels per second. */
  drift: number;
};

/** Far, middle and near. Nearer stars are fewer, larger and faster. */
export const STAR_LAYERS: StarLayer[] = [
  { density: 170, size: 1.2, opacity: 0.45, parallax: 0.04, drift: 1.2 },
  { density: 80, size: 1.7, opacity: 0.65, parallax: 0.11, drift: 2.6 },
  { density: 26, size: 2.4, opacity: 0.85, parallax: 0.24, drift: 5 },
];

/** Small seeded generator: the same stars on the server and in the browser. */
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Star positions as fractions (0 to 1) of the viewport. */
export function starPositions(layer: number, count: number): [number, number][] {
  const random = seededRandom(layer * 7919 + 17);
  return Array.from({ length: count }, () => [random(), random()]);
}

export function starCount(layer: StarLayer, width: number, height: number, scale = 1) {
  return Math.round((layer.density * scale * width * height) / 1_000_000);
}

export type Vec3 = [number, number, number];
/** Rotation about x, applied after a rotation about z. Radians. */
export type Tilt = { x: number; z: number };

export const PLANET_TILT: Tilt = { x: 0.38, z: -0.32 };
export const ORBIT_TILT: Tilt = { x: 0.3, z: 0.24 };
/** Measured in planet radii. */
export const ORBIT_RADIUS = 1.34;
export const MOON_RADIUS = 0.075;
export const MOON_START = 0.5;

export function applyTilt([x, y, z]: Vec3, tilt: Tilt): Vec3 {
  const x1 = x * Math.cos(tilt.z) - y * Math.sin(tilt.z);
  const y1 = x * Math.sin(tilt.z) + y * Math.cos(tilt.z);
  return [
    x1,
    y1 * Math.cos(tilt.x) - z * Math.sin(tilt.x),
    y1 * Math.sin(tilt.x) + z * Math.cos(tilt.x),
  ];
}

const DEG = Math.PI / 180;

/** Latitude and longitude lines of a unit sphere whose axis is y. */
export function sphereLines(stepDegrees: number, resolution = 7.5): Vec3[][] {
  const point = (lat: number, lon: number): Vec3 => [
    Math.cos(lat * DEG) * Math.cos(lon * DEG),
    Math.sin(lat * DEG),
    Math.cos(lat * DEG) * Math.sin(lon * DEG),
  ];
  const range = (from: number, to: number, step: number) =>
    Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

  const pole = 90 - stepDegrees;
  return [
    ...range(-pole, pole, stepDegrees).map((lat) =>
      range(0, 360, resolution).map((lon) => point(lat, lon))
    ),
    ...range(0, 360 - stepDegrees, stepDegrees).map((lon) =>
      range(-pole, pole, resolution).map((lat) => point(lat, lon))
    ),
  ];
}

/** A circle around the planet at the moon's distance, before tilting. */
export function orbitPoint(angle: number): Vec3 {
  return [Math.cos(angle) * ORBIT_RADIUS, 0, Math.sin(angle) * ORBIT_RADIUS];
}
