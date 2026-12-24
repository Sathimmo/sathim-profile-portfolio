export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `from`, 1 after `to`, with a slow start and a slow stop. */
export const ramp = (value: number, from: number, to: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
export const shortestTurn = (from: number, to: number) => {
  const turn = (to - from) % (Math.PI * 2);
  return ((turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
};

/**
 * Critically damped spring: starts slowly, stops slowly, never overshoots, and
 * can be given a new target at any moment without a jump.
 */
export class Spring {
  velocity = 0;
  constructor(public value = 0) {}

  /** `time` is roughly how many seconds it takes to arrive. */
  step(target: number, time: number, delta: number) {
    const omega = 2 / time;
    const x = omega * delta;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = this.value - target;
    const pull = (this.velocity + omega * change) * delta;
    this.velocity = (this.velocity - omega * pull) * decay;
    this.value = target + (change + pull) * decay;
    return this.value;
  }

  set(value: number) {
    this.value = value;
    this.velocity = 0;
  }
}
