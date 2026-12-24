import type { Flight } from "./flight";
import {
  ENGINE_WIDTH,
  ENGINE_Y,
  projectShip,
  SHIP_COLORS,
  SHIP_DETAIL,
  SHIP_FACES,
  SHIP_OUTLINE,
  SHIP_VERTICES,
} from "./ship";
import type { Vec3 } from "./sky";

/** Draws the ship and its trail on a 2D canvas, in viewport pixels. */
export function drawShip(context: CanvasRenderingContext2D, view: Flight["view"], time: number) {
  context.lineWidth = 1;
  context.strokeStyle = SHIP_COLORS.trail;
  for (let i = 1; i < view.trail.length; i++) {
    const a = view.trail[i - 1];
    const b = view.trail[i];
    context.globalAlpha = b.life * b.life * 0.6;
    context.beginPath();
    context.moveTo(a.x, a.y - window.scrollY);
    context.lineTo(b.x, b.y - window.scrollY);
    context.stroke();
  }
  context.globalAlpha = 1;
  if (!view.visible) return;

  const place = (vertex: Vec3) => {
    const [x, y] = projectShip(vertex, view.heading, view.roll);
    return [view.x + x * view.scale, view.y + y * view.scale] as const;
  };
  const trace = (corners: (readonly [number, number])[]) => {
    corners.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  };

  const length = (0.3 + view.thrust * 1.7) * (1 + Math.sin(time * 11) * 0.07) * view.engine;
  context.fillStyle = SHIP_COLORS.flame;
  context.beginPath();
  trace([
    place([-ENGINE_WIDTH, ENGINE_Y, 0.08]),
    place([ENGINE_WIDTH, ENGINE_Y, 0.08]),
    place([0, ENGINE_Y - length, 0.08]),
  ]);
  context.fill();

  if (view.beam) {
    context.globalAlpha = view.beam.strength * 0.8;
    context.strokeStyle = SHIP_COLORS.hull;
    context.beginPath();
    trace([[view.x, view.y], [view.beam.x, view.beam.y]]);
    context.stroke();
    context.globalAlpha = 1;
  }

  const points = SHIP_VERTICES.map(place);
  context.fillStyle = SHIP_COLORS.fill;
  for (const face of SHIP_FACES) {
    context.beginPath();
    trace(face.map((i) => points[i]));
    context.fill();
  }

  // Inner lines would only smudge a very small ship.
  const edges = view.scale > 18 ? [...SHIP_OUTLINE, ...SHIP_DETAIL] : SHIP_OUTLINE;
  context.strokeStyle = SHIP_COLORS.hull;
  context.beginPath();
  for (const edge of edges) trace(edge.map((i) => points[i]));
  context.stroke();
}
