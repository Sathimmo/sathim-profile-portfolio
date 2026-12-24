export type Streak = { x: number; y: number; dx: number; dy: number; length: number; opacity: number };

const DURATION = 1.1;

/**
 * One shooting star now and then. Positions are viewport pixels, y down.
 * `update` returns null while there is nothing to draw.
 */
export function createShootingStar() {
  let wait = 5;
  let age = -1;
  let from = { x: 0, y: 0 };
  let direction = { x: 1, y: 0.4 };
  let distance = 0;

  return {
    update(delta: number, width: number, height: number): Streak | null {
      if (age < 0) {
        wait -= delta;
        if (wait > 0) return null;
        const side = Math.random() < 0.5 ? 1 : -1;
        const slope = 0.3 + Math.random() * 0.3;
        const norm = Math.hypot(1, slope);
        direction = { x: side / norm, y: slope / norm };
        distance = Math.max(width * 0.45, 260);
        from = {
          x: width * (side > 0 ? Math.random() * 0.5 : 0.5 + Math.random() * 0.5),
          y: height * Math.random() * 0.4,
        };
        age = 0;
      }

      age += delta;
      const t = age / DURATION;
      if (t >= 1) {
        age = -1;
        wait = 10 + Math.random() * 12;
        return null;
      }
      // Fades in and out smoothly, so it never flashes.
      const strength = Math.sin(t * Math.PI);
      return {
        x: from.x + direction.x * distance * t,
        y: from.y + direction.y * distance * t,
        dx: direction.x,
        dy: direction.y,
        length: 130 * strength,
        opacity: 0.7 * strength,
      };
    },
  };
}
