import {
  ENGINE_WIDTH,
  ENGINE_Y,
  projectShip,
  REST_HEADING,
  REST_ROLL,
  SHIP_COLORS,
  SHIP_DETAIL,
  SHIP_FACES,
  SHIP_OUTLINE,
  SHIP_VERTICES,
} from "@/lib/space/ship";
import type { Vec3 } from "@/lib/space/sky";

const at = (vertex: Vec3) =>
  projectShip(vertex, REST_HEADING, REST_ROLL)
    .map((value) => (value * 100).toFixed(1))
    .join(" ");
const points = SHIP_VERTICES.map(at);
const line = (edges: number[][]) => edges.map(([a, b]) => `M${points[a]}L${points[b]}`).join("");

const body = SHIP_FACES.map((face) => `M${face.map((i) => points[i]).join("L")}Z`).join("");
const flame = `M${at([-ENGINE_WIDTH, ENGINE_Y, 0.08])}L${at([ENGINE_WIDTH, ENGINE_Y, 0.08])}L${at([0, ENGINE_Y - 0.35, 0.08])}Z`;

/**
 * The parked ship, rendered on the server. It marks where the flight begins,
 * and stays as the picture when nothing is allowed to move.
 */
export default function StillShip({ className = "" }: { className?: string }) {
  return (
    <svg
      data-ship=""
      aria-hidden="true"
      viewBox="-100 -100 200 200"
      className={`still-ship pointer-events-none overflow-visible ${className}`}
      strokeLinejoin="round"
    >
      <path d={flame} fill={SHIP_COLORS.flame} />
      <path d={body} fill={SHIP_COLORS.fill} />
      <path
        d={line(SHIP_OUTLINE) + line(SHIP_DETAIL)}
        fill="none"
        stroke={SHIP_COLORS.hull}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
