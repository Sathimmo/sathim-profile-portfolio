import type { Vec3 } from "./sky";

/**
 * The spaceship: a slim hull inside a crescent wing whose tips point forward.
 * Local axes: +x right wing, +y nose, +z towards the viewer. The wingspan is 2,
 * so drawing at scale `s` makes the ship 2 * s pixels wide.
 */
export const SHIP_COLORS = {
  hull: "#34d399",
  fill: "#05070b",
  flame: "#ffb454",
  trail: "#6ee7b7",
};

const V: Vec3[] = [
  [0, 1.1, 0], // 0 nose
  [0.15, 0.25, 0.04], // 1 shoulder, right
  [-0.15, 0.25, 0.04], // 2 shoulder, left
  [0, 0.3, 0.26], // 3 canopy
  [0.2, -0.75, 0.04], // 4 stern, right
  [-0.2, -0.75, 0.04], // 5 stern, left
  [0, -0.65, 0.3], // 6 spine
  [0.17, -0.05, 0.02], // 7 wing root, right
  [0.66, -0.12, -0.04], // 8 inner crescent, right
  [1, 0.5, -0.1], // 9 wing tip, right
  [0.86, -0.42, -0.06], // 10 outer crescent, right
  [0.2, -0.6, 0.02], // 11 trailing root, right
  [-0.17, -0.05, 0.02], // 12 wing root, left
  [-0.66, -0.12, -0.04], // 13 inner crescent, left
  [-1, 0.5, -0.1], // 14 wing tip, left
  [-0.86, -0.42, -0.06], // 15 outer crescent, left
  [-0.2, -0.6, 0.02], // 16 trailing root, left
];

export const SHIP_VERTICES = V;

/** Triangles filled with the sky colour, so the wireframe looks solid. */
export const SHIP_FACES = [
  [0, 1, 3], [0, 3, 2], [0, 2, 1],
  [1, 4, 6], [1, 6, 3], [2, 3, 6], [2, 6, 5], [4, 5, 6],
  [1, 2, 5], [1, 5, 4],
  [7, 8, 11], [8, 10, 11], [8, 9, 10],
  [12, 16, 13], [13, 16, 15], [13, 15, 14],
];

/** Edges that still read when the ship is tiny. */
export const SHIP_OUTLINE = [
  [0, 1], [0, 2], [1, 4], [2, 5], [4, 5],
  [7, 8], [8, 9], [9, 10], [10, 11],
  [12, 13], [13, 14], [14, 15], [15, 16],
];

export const SHIP_DETAIL = [
  [0, 3], [1, 3], [2, 3], [3, 6], [6, 4], [6, 5], [8, 10], [8, 11], [13, 15], [13, 16],
];

/** Engine outlet, from which the flame points backwards. */
export const ENGINE_Y = -0.77;
export const ENGINE_WIDTH = 0.13;

/** Constant lean away from the viewer, so the ship never looks flat. */
export const VIEW_TILT = -0.6;
/** Pose beside the name: nose up and to the right, wings open to the viewer. */
export const REST_HEADING = -0.8;
export const REST_ROLL = 0.15;

/**
 * Ship space to screen (x right, y down, unscaled). Same order as the nested
 * groups in Ship.tsx: roll about y, heading about z, then the view tilt.
 */
export function projectShip([x, y, z]: Vec3, heading: number, roll: number): [number, number] {
  const x1 = x * Math.cos(roll) + z * Math.sin(roll);
  const z1 = -x * Math.sin(roll) + z * Math.cos(roll);
  const x2 = x1 * Math.cos(heading) - y * Math.sin(heading);
  const y2 = x1 * Math.sin(heading) + y * Math.cos(heading);
  const y3 = y2 * Math.cos(VIEW_TILT) - z1 * Math.sin(VIEW_TILT);
  return [x2, -y3];
}
