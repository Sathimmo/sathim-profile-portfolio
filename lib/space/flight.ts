import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { endOpening, VISITED_KEY } from "./opening";
import { scanPoint } from "./scan";
import { REST_HEADING, REST_ROLL } from "./ship";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const OPENING_SECONDS = 1.8;
/** Seconds the ship needs to catch up with the scroll position. */
const CATCH_UP = 0.3;
/** Menu flights: this plus CATCH_UP stays under one second. */
const JUMP_SECONDS = 0.6;
const MAX_SCALE = 42;
const TRAIL_SECONDS = 0.9;
export const TRAIL_POINTS = 48;

/** A stop on the route. x and y are viewport pixels at scroll position s. */
type Stop = {
  s: number;
  x: number;
  y: number;
  scale: number;
  /** Extra size reached halfway to the next stop. */
  swell?: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const ramp = (value: number, from: number, to: number) =>
  smooth(clamp((value - from) / (to - from), 0, 1));
/** Frame-rate independent easing towards a target. */
const damp = (a: number, b: number, rate: number, delta: number) =>
  lerp(a, b, 1 - Math.exp(-rate * delta));
const shortestTurn = (from: number, to: number) => {
  const turn = (to - from) % (Math.PI * 2);
  return ((turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
};

function isFirstVisit() {
  try {
    const first = !localStorage.getItem(VISITED_KEY);
    localStorage.setItem(VISITED_KEY, "1");
    return first;
  } catch {
    return false; // Without storage we cannot tell, so never repeat the opening.
  }
}

/** Reads the page layout and plans a route through its empty space. */
function planRoute(maxScroll: number): Stop[] {
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const scroll = window.scrollY;
  const phone = width < 768;

  const left = document.querySelector("#projects .panel")?.getBoundingClientRect().left ?? 24;
  const cruise = clamp((left - 12) / 2, 13, MAX_SCALE);
  // In a narrow margin, keep the inner wing clear of the text that starts there.
  const roomy = left > cruise * 2 + 24;
  const edge = roomy ? left - cruise - 18 : left - cruise - 3;
  const sides = { left: edge, right: width - edge };
  const cruiseY = height * 0.45;

  // Start beside the name; on tiny screens there is only room at the edge.
  const anchor = document.querySelector("[data-ship]")?.getBoundingClientRect();
  const start: Stop =
    anchor && anchor.width > 0
      ? {
          s: 0,
          x: anchor.left + anchor.width / 2,
          y: anchor.top + scroll + anchor.height / 2,
          scale: anchor.width / 2,
        }
      : { s: 0, x: sides.right, y: height * 0.3, scale: cruise };

  const stops: Stop[] = [
    start,
    { s: height * 0.42, x: sides.right, y: cruiseY, scale: cruise },
  ];

  // Beside each row of projects the ship drifts back against the page, so it
  // passes the cards slowly while it scans them.
  const firstCrossing =
    (document.getElementById("skills")?.getBoundingClientRect().top ?? Infinity) +
    scroll - 170 - cruiseY;
  const rows = new Map<number, number>();
  for (const card of document.querySelectorAll("#projects [data-scan]")) {
    const { top, bottom } = card.getBoundingClientRect();
    rows.set(Math.round(top + scroll), bottom + scroll);
  }
  for (const [top, bottom] of rows) {
    const from = Math.max(top - height * 0.72, stops[stops.length - 1].s + 80);
    const to = Math.min(bottom - height * 0.5, firstCrossing - 120);
    if (to - from < 200) continue;
    stops.push(
      { s: from, x: sides.right, y: height * 0.56, scale: cruise },
      { s: to, x: sides.right, y: height * 0.34, scale: cruise }
    );
  }

  // Change sides in the gap above each section; phones stay on one edge.
  let side: "left" | "right" = "right";
  if (!phone) {
    for (const id of ["skills", "experience", "contact"]) {
      const section = document.getElementById(id);
      if (!section) continue;
      const gap = section.getBoundingClientRect().top + scroll;
      const next: "left" | "right" = side === "right" ? "left" : "right";
      stops.push(
        {
          s: gap - 170 - cruiseY,
          x: sides[side],
          y: cruiseY,
          scale: cruise,
          swell: Math.max(30 - cruise, 0),
        },
        { s: gap + 36 - cruiseY, x: sides[next], y: cruiseY, scale: cruise }
      );
      side = next;
    }
  }

  // Keep only stops that can be reached, then come in to land.
  const approach = maxScroll - Math.min(300, maxScroll * 0.2);
  const route = stops.filter((stop, i) => i === 0 || stop.s < approach - 20);
  const last = route[route.length - 1];
  if (route.length > 1) {
    route.push({ s: approach, x: last.x, y: cruiseY, scale: cruise });
  }

  const pad = document.querySelector("[data-landing]")?.getBoundingClientRect();
  if (pad && maxScroll > 0) {
    route.push({
      s: maxScroll,
      x: pad.left + pad.width / 2,
      y: pad.top + scroll + pad.height * 0.5 - maxScroll,
      scale: Math.min(pad.height * 0.3, MAX_SCALE),
    });
  }
  return route;
}

function sampleRoute(route: Stop[], s: number) {
  let i = 0;
  while (i < route.length - 2 && s > route[i + 1].s) i++;
  const a = route[i];
  const b = route[i + 1] ?? a;
  const t = b.s > a.s ? clamp((s - a.s) / (b.s - a.s), 0, 1) : 0;
  // The first leg starts at full sideways speed: the ship leaves nose first and
  // is past the end of the bio before it gets down to that line.
  const across = i === 0 ? 1 - (1 - t) ** 3 : smooth(t);
  return {
    x: lerp(a.x, b.x, across),
    y: lerp(a.y, b.y, smooth(t)),
    scale: lerp(a.scale, b.scale, smooth(t)) + (a.swell ?? 0) * Math.sin(Math.PI * t),
  };
}

export type Flight = ReturnType<typeof createFlight>;

/**
 * Flies the ship. `view` holds what to draw this frame, in viewport pixels with
 * y down; both the 3D and the phone sky only read it.
 */
export function createFlight() {
  const view = {
    visible: false,
    x: 0,
    y: 0,
    scale: 1,
    heading: REST_HEADING,
    roll: REST_ROLL,
    /** 0 idle to 1 full speed. */
    thrust: 0,
    /** Fades to 0 once the ship has landed. */
    engine: 1,
    /** 0 still stars to 1 light speed. */
    warp: 0,
    /** Newest first. y is a page position; life runs from 1 to 0. */
    trail: [] as { x: number; y: number; life: number }[],
    /** Where the scanning beam ends, while a card is being scanned. */
    beam: null as { x: number; y: number; strength: number } | null,
  };

  // GSAP eases `scroll.s` towards the real scroll position.
  const scroll = { s: 0 };
  let route: Stop[] = [];
  let maxScroll = 0;
  let previous = { s: 0, x: 0, y: 0 };
  let started = false;
  let direction = 1;
  let speed = 0;
  let turnRate = 0;
  let landed = false;
  let waypoints: { element: HTMLElement; y: number; lit: boolean }[] = [];
  let time = 0;
  /** Seconds into the opening, or null when it is not playing. */
  let opening: number | null = null;

  const skipOpening = () => {
    opening = null;
  };

  function plan() {
    maxScroll = ScrollTrigger.maxScroll(window);
    route = planRoute(maxScroll);
    waypoints = Array.from(document.querySelectorAll<HTMLElement>("[data-waypoint]"), (element) => ({
      element,
      y: element.getBoundingClientRect().top + window.scrollY + 12,
      lit: "lit" in element.dataset,
    }));
  }

  /** Lights up what the ship has reached; CSS does the rest. */
  function updatePage(pageY: number, s: number) {
    for (const waypoint of waypoints) {
      const lit = pageY >= waypoint.y;
      if (lit === waypoint.lit) continue;
      waypoint.lit = lit;
      waypoint.element.toggleAttribute("data-lit", lit);
    }
    const down = maxScroll > 0 && maxScroll - s < (landed ? 24 : 6) && (landed || speed < 60);
    if (down !== landed) {
      landed = down;
      document.documentElement.toggleAttribute("data-landed", landed);
    }
  }

  /** In-page links fly to their section. Scrolling by hand takes over. */
  function onLinkClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
    const id = link?.getAttribute("href")?.slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;

    event.preventDefault();
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const y = target.getBoundingClientRect().top + window.scrollY - padding;
    if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
    // Keep what a normal link does: the next Tab continues from the section.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    gsap.to(window, {
      duration: JUMP_SECONDS,
      ease: "power2.inOut",
      overwrite: true,
      scrollTo: { y: clamp(y, 0, maxScroll), autoKill: true },
    });
  }

  function start() {
    plan();
    const tween = gsap.fromTo(scroll, { s: 0 }, {
      immediateRender: false,
      s: () => ScrollTrigger.maxScroll(window),
      ease: "none",
      scrollTrigger: {
        start: 0,
        end: "max",
        scrub: CATCH_UP,
        invalidateOnRefresh: true,
        onRefresh: plan,
      },
    });
    scroll.s = window.scrollY;

    let height = document.body.offsetHeight;
    let timer = 0;
    const observer = new ResizeObserver(() => {
      if (document.body.offsetHeight === height) return;
      height = document.body.offsetHeight;
      clearTimeout(timer);
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    observer.observe(document.body);

    const skipEvents = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    if (window.scrollY < 10 && isFirstVisit()) {
      opening = 0;
      skipEvents.forEach((name) => window.addEventListener(name, skipOpening, { passive: true }));
    }
    document.addEventListener("click", onLinkClick);

    return () => {
      skipEvents.forEach((name) => window.removeEventListener(name, skipOpening));
      document.removeEventListener("click", onLinkClick);
      observer.disconnect();
      clearTimeout(timer);
      gsap.killTweensOf(window);
      tween.scrollTrigger?.kill();
      tween.kill();
      endOpening();
      started = false;
      view.visible = false;
      view.trail.length = 0;
      landed = false;
      document.documentElement.removeAttribute("data-landed");
      waypoints.forEach(({ element }) => element.removeAttribute("data-lit"));
    };
  }

  function update(rawDelta: number) {
    if (route.length === 0) return;
    const delta = clamp(rawDelta, 0.001, 0.05);
    time += delta;

    const s = scroll.s;
    const here = sampleRoute(route, s);
    let { x, y, scale } = here;

    // A gentle weave along the side of the page.
    const cruising = ramp(s, route[1]?.s ?? 0, (route[1]?.s ?? 0) + 200) * ramp(maxScroll - s, 0, 300);
    x += Math.sin(s / 170) * (scale > 30 ? 12 : 0) * cruising;

    // When the page moves faster than the ship, let it fall behind a little.
    y += clamp((s - window.scrollY) * 0.25, -110, 110);

    // Opening: light speed first, then the ship swoops in from the top right.
    view.warp = 0;
    view.visible = true;
    let arriving = 0;
    if (opening !== null) {
      opening += delta;
      const t = opening / OPENING_SECONDS;
      if (t >= 1) opening = null;
      else {
        view.warp = ramp(t, 0, 0.3) * (1 - ramp(t, 0.42, 0.62));
        const arrival = clamp((t - 0.5) / 0.5, 0, 1);
        view.visible = arrival > 0;
        arriving = (1 - arrival) ** 3;
        x += arriving * 360;
        y -= arriving * (y + 80);
        scale *= 1 - arriving * 0.4;
      }
    }

    const pageY = y + window.scrollY;
    if (!started) {
      started = true;
      previous = { s, x, y: pageY };
    }

    const scrollSpeed = (s - previous.s) / delta;
    const travelled = view.visible ? Math.hypot(x - previous.x, pageY - previous.y) : 0;
    speed = damp(speed, travelled / delta, 9, delta);
    if (Math.abs(scrollSpeed) > 30) direction = Math.sign(scrollSpeed);

    // Point along the route (backwards when flying up), or rest beside the name.
    // On final approach, turn nose up and settle flat on the platform.
    const landing = maxScroll > 0 ? 1 - clamp((maxScroll - s) / 90, 0, 1) : 0;
    let heading = REST_HEADING;
    if (arriving > 0.02) {
      heading = Math.atan2(-(x - previous.x), -(pageY - previous.y));
    } else if (landing > 0) {
      heading = 0;
    } else if (s > 4) {
      const ahead = sampleRoute(route, s + 3);
      const behind = sampleRoute(route, s - 3);
      const dx = (ahead.x - behind.x) * direction;
      const dy = (6 + ahead.y - behind.y) * direction;
      heading = Math.atan2(-dx, -dy);
    }
    const turn = shortestTurn(view.heading, heading) * (1 - Math.exp(-9 * delta));
    view.heading += turn;
    turnRate = damp(turnRate, turn / delta, 8, delta);

    // Lean into turns, and a little into sideways flight.
    const lean = clamp(-turnRate * 0.28, -0.9, 0.9) - Math.sin(view.heading) * -0.35;
    view.roll = damp(view.roll, s <= 4 && arriving === 0 ? REST_ROLL : lean * (1 - landing), 7, delta);

    view.thrust = damp(view.thrust, clamp(speed / 1600, 0, 1), 8, delta);

    // Float when almost still.
    const idle = 1 - clamp(speed / 120, 0, 1);
    const reach = scale * 0.11 * idle * (1 - landing);
    view.x = x + Math.sin(time * 0.9) * reach * 0.6;
    view.y = y + Math.sin(time * 1.4) * reach;
    view.scale = scale;
    view.engine = damp(view.engine, landed ? 0 : 1, 5, delta);
    view.beam = view.visible ? scanPoint(view.x) : null;
    updatePage(pageY, s);

    // Trail, left behind on the page.
    for (const point of view.trail) point.life -= delta / TRAIL_SECONDS;
    while (view.trail.length && view.trail[view.trail.length - 1].life <= 0) view.trail.pop();
    if (view.visible && travelled > 1.5) {
      view.trail.unshift({ x, y: pageY, life: 1 });
      view.trail.length = Math.min(view.trail.length, TRAIL_POINTS);
    }

    previous = { s, x, y: pageY };
  }

  return { view, start, update };
}
