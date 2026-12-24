import { clamp, lerp, ramp } from "./motion";

/** Pixels scrolled between two meteors. */
const EVERY = 320;
/** Seconds after a meteor appears. */
const SHOTS = [0.95, 1.09, 1.23];
const BOLT_SECONDS = 0.17;
const BURST_SECONDS = 1.2;
const LEAVE_SECONDS = 0.3;

type Situation = {
  time: number;
  /** 1 while the visitor scrolls down, -1 while scrolling up. */
  way: 1 | -1;
  /** Pixels scrolled that way since the last frame. */
  scrolled: number;
  /** The nose points at the meteor. */
  aimed: boolean;
  /** The ship is in its lane and has nothing more important to do. */
  free: boolean;
  laneX: number;
  height: number;
  nose: { x: number; y: number };
};

/**
 * Meteors that fly into the ship's lane ahead of it: from below while the
 * visitor scrolls down, from above while scrolling up. Each one is shot three times and breaks apart. Once started it runs on time, not
 * on scrolling, so it always finishes. Positions are viewport pixels.
 */
export function createHunt() {
  const view = {
    meteor: null as {
      id: number;
      x: number;
      y: number;
      radius: number;
      /** 1 when it came from below, -1 from above. */
      way: 1 | -1;
      age: number;
      /** Seconds since it broke, or -1. */
      burst: number;
    } | null,
    bolts: [] as { x: number; y: number; angle: number }[],
  };
  let travelled = EVERY * 0.6;
  let lastWay: 1 | -1 = 1;
  let count = 0;
  let born = 0;
  let side = 1;
  let leaving = -1;
  let shots: { x: number; y: number; at: number }[] = [];

  function update({ time, way, scrolled, aimed, free, laneX, height, nose }: Situation) {
    view.bolts.length = 0;
    if (!view.meteor) {
      // After turning round, the ship needs a moment before the next one.
      if (way !== lastWay) travelled = Math.min(travelled, EVERY * 0.4);
      lastWay = way;
      if (free) travelled += scrolled;
      if (!free || travelled < EVERY) return;
      travelled = 0;
      born = time;
      leaving = -1;
      shots = [];
      side = count % 2 ? -1 : 1;
      view.meteor = { id: count++, x: laneX, y: -100, radius: 0, way, age: 0, burst: -1 };
    }

    const { meteor } = view;
    // Hold fire until the nose is on target.
    if (meteor.burst < 0 && shots.length === 0 && !aimed) born = Math.max(born, time - SHOTS[0]);
    const age = time - born;
    meteor.age = age;
    if (meteor.burst >= 0) {
      meteor.burst = age - (SHOTS[2] + BOLT_SECONDS);
      if (meteor.burst > BURST_SECONDS) view.meteor = null;
      return;
    }

    // The visitor went somewhere else: it shrinks away instead of exploding.
    if (!free && leaving < 0) leaving = time;
    const left = leaving < 0 ? 1 : 1 - (time - leaving) / LEAVE_SECONDS;
    if (left <= 0) {
      view.meteor = null;
      return;
    }

    const arrive = ramp(age, 0, 1.15);
    const size = clamp(laneX * 0.31, 18, 26);
    meteor.x = laneX + side * lerp(laneX * 0.5, laneX * 0.2, arrive);
    const depth = lerp(height + size * 2, height * 0.83, arrive) - age * 5;
    meteor.y = meteor.way > 0 ? depth : height - depth;
    // Every hit pushes it a little.
    const hit = shots.findLast((shot) => time - shot.at >= BOLT_SECONDS);
    if (hit) meteor.y += Math.sin(clamp((time - hit.at - BOLT_SECONDS) / 0.14, 0, 1) * Math.PI) * 5 * meteor.way;
    meteor.radius = size * left;
    if (leaving >= 0) return;

    if (shots.length < SHOTS.length && age >= SHOTS[shots.length]) {
      shots.push({ x: nose.x, y: nose.y, at: time });
    }
    for (const shot of shots) {
      const along = (time - shot.at) / BOLT_SECONDS;
      if (along >= 1) continue;
      view.bolts.push({
        x: lerp(shot.x, meteor.x, along),
        y: lerp(shot.y, meteor.y - size * 0.5 * meteor.way, along),
        angle: Math.atan2(meteor.x - shot.x, meteor.y - shot.y),
      });
    }
    if (age > SHOTS[2] + BOLT_SECONDS) meteor.burst = 0;
  }

  return {
    view,
    update,
    /** The meteor the ship should aim at, if there is one. */
    get target() {
      return view.meteor && view.meteor.burst < 0.15 && leaving < 0 ? view.meteor : null;
    },
  };
}
