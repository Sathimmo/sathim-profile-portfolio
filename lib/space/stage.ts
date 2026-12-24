import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { Vector3 } from "three";
import { createHunt } from "./hunt";
import { type ArmPose, restArm, type RobotPose } from "./models/robot";
import type { ShipPose } from "./models/ship";
import { clamp, lerp, ramp, shortestTurn, Spring } from "./motion";
import { scanPoint } from "./scan";

gsap.registerPlugin(ScrollToPlugin);

/** Size of the models in their own units, used to fit them into the page. */
const SHIP = { width: 6.5, height: 3.5, span: 4.45, shift: 0.36 };
const ROBOT_HEIGHT = 3.15;
/** How far a pointing robot reaches, and how much room its other side needs. */
const ROBOT_REACH = 1.68;
const ROBOT_BACK = 0.85;

const OPENING_SECONDS = 2.8;
const JUMP_SECONDS = 0.6;
const POINT_SECONDS = 1.5;
const WAVE_SECONDS = 2.6;
const HOP_SECONDS = 0.75;
const SPIN_SECONDS = 1.1;
const TRICK_SECONDS = 3.6;
/** Pause between two waypoints lighting up. */
const LIGHT_SECONDS = 0.24;

const REST_HEADING = 0.73;
const REST_TILT = 0.35;

type Box = { x: number; y: number; width: number; height: number };
type Card = Box & { element: HTMLElement; section: string; mail: boolean };
type Dock = Box & { scale: number };

export type Stage = ReturnType<typeof createStage>;

/** Page position of an element's middle, or null while it is not displayed. */
function boxOf(element: Element | null | undefined): Box | null {
  const rect = element?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) return null;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + window.scrollY + rect.height / 2,
    width: rect.width,
    height: rect.height,
  };
}

const visibleDock = (name: string) =>
  Array.from(document.querySelectorAll(`[data-dock="${name}"]`), boxOf).find(Boolean) ?? null;

/** Smooth curve through the given points; t runs from 0 to 1. */
function curve(points: number[][], t: number) {
  const at = clamp(t, 0, 1) * (points.length - 1);
  const i = Math.min(Math.floor(at), points.length - 2);
  const f = at - i;
  const p = (k: number) => points[clamp(k, 0, points.length - 1)];
  return points[0].map((_, axis) => {
    const [a, b, c, d] = [p(i - 1)[axis], p(i)[axis], p(i + 1)[axis], p(i + 2)[axis]];
    return (
      0.5 *
      (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)
    );
  });
}

/**
 * Directs the ship and the robot. It reads the page (layout, scroll, mouse) and
 * writes `ship`, `robot`, `warp` and `beam`, in viewport pixels with y down.
 * The renderer only draws what it finds there.
 */
export function createStage() {
  const ship = {
    visible: false,
    x: 0,
    y: 0,
    scale: 1,
    /** 1 in front of the platform, 0 standing on it. */
    front: 1,
    /** 0 is nose towards the viewer or, tilted, down the page. */
    heading: REST_HEADING,
    tilt: REST_TILT,
    roll: 0,
    pose: {
      wings: 0, steerX: 0, steerY: 0, thrust: 0, jetLeft: 0, jetRight: 0, legs: 0, engines: 1,
    } as ShipPose,
  };
  const robot = {
    visible: false,
    x: 0,
    y: 0,
    scale: 1,
    yaw: 0,
    pitch: 0,
    roll: 0,
    pose: {
      headYaw: 0, headPitch: 0, headRoll: 0, eyeX: 0, eyeY: 0, eyes: 1, smile: 0,
      left: restArm(1), right: restArm(-1), thrust: 0.2,
    } as RobotPose,
  };
  const hunt = createHunt();
  const view = {
    ship,
    /** Meteors, and what the ship shoots at them. */
    hunt: hunt.view,
    robot,
    /** 0 still stars to 1 light speed. */
    warp: 0,
    beam: null as { x: number; y: number; strength: number } | null,
    /** Landing platform, in viewport pixels. */
    pad: null as { x: number; y: number; scale: number } | null,
    /** Seconds since the ship touched the platform, or -1. */
    dust: -1,
    landed: false,
  };

  // --- What the page looks like -----------------------------------------
  let width = 0;
  let height = 0;
  let maxScroll = 0;
  let phone = false;
  let shipLane = false;
  let shipDock: Dock | null = null;
  let robotDock: Dock | null = null;
  let robotEnd: Dock | null = null;
  let landing: Dock | null = null;
  let laneLeft = { x: 0, scale: 1 };
  let laneRight = { x: 0, scale: 1 };
  let cards: Card[] = [];
  let waypoints: { element: HTMLElement; y: number; lit: boolean }[] = [];
  let sections: { id: string; top: number }[] = [];

  function measure() {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    maxScroll = Math.max(0, document.documentElement.scrollHeight - height);
    phone = width < 768;
    shipLane = width >= 1200;
    const scroll = window.scrollY;

    const shipFit = (box: Box | null) =>
      box && { ...box, scale: Math.min(box.width / SHIP.width, box.height / SHIP.height) };
    const robotFit = (box: Box | null) =>
      box && { ...box, scale: Math.min(box.height, box.width * 1.15, 310) / ROBOT_HEIGHT };
    shipDock = shipFit(visibleDock("ship"));
    robotDock = robotFit(visibleDock("robot"));
    robotEnd = robotFit(visibleDock("robot-end"));
    const pad = boxOf(document.querySelector("[data-landing]"));
    landing = pad && { ...pad, scale: Math.min(pad.width / 7.4, pad.height / 4.9) };

    const content = document.querySelector("#skills [data-card]")?.closest(".deck");
    const style = content && getComputedStyle(content);
    const rect = content?.getBoundingClientRect();
    const left = rect && style ? rect.left + parseFloat(style.paddingLeft) : 24;
    const right = rect && style ? rect.right - parseFloat(style.paddingRight) : width - 24;
    laneLeft = shipLane
      ? { x: left / 2, scale: Math.min(left - 12, 160) / SHIP.span }
      : { x: -170, scale: 24 };
    const robotScale = Math.min((width - right - 10) / (ROBOT_REACH + ROBOT_BACK), 156 / ROBOT_HEIGHT);
    laneRight = {
      x: Math.max((right + width) / 2, right + 6 + robotScale * ROBOT_REACH),
      scale: robotScale,
    };

    cards = Array.from(document.querySelectorAll<HTMLElement>("[data-card]"), (element) => ({
      ...(boxOf(element) ?? { x: 0, y: 0, width: 0, height: 0 }),
      element,
      section: element.closest("section")?.id ?? "",
      mail: element.dataset.card === "mail",
    }));
    waypoints = Array.from(document.querySelectorAll<HTMLElement>("[data-waypoint]"), (element) => ({
      element,
      y: element.getBoundingClientRect().top + scroll + 12,
      lit: "lit" in element.dataset,
    })).sort((a, b) => a.y - b.y);
    sections = Array.from(document.querySelectorAll<HTMLElement>("main > section[id]"), (element) => ({
      id: element.id,
      top: element.getBoundingClientRect().top + scroll,
    }));
  }

  // --- What is going on -------------------------------------------------
  let time = 0;
  let scroll = 0;
  let direction: 1 | -1 = 1;
  let quickSince = 0;
  let lastInput = 0;
  let boostUntil = -1;
  const scrollSpeed = new Spring();

  // Ship
  let opening: number | null = null;
  const shipHome = new Spring(1);
  const shipLand = new Spring();
  const settle = new Spring();
  const legs = new Spring();
  const laneY = new Spring();
  const heading = new Spring(REST_HEADING);
  const tilt = new Spring(REST_TILT);
  const lean = new Spring();
  const wings = new Spring();
  const thrust = new Spring();
  const engines = new Spring(1);
  const offset = { x: new Spring(), y: new Spring(), scale: new Spring() };
  let trick: { kind: "roll" | "circle"; start: number } | null = null;
  let nextTrick = 17;
  let tricks = 0;
  let touchdown = -1;
  let before = { x: 0, y: 0 };
  let litAt = 0;
  /** Phones: 1 is off screen, 0 is in place. */
  const shipEnter = new Spring();

  // Robot
  const robotHome = new Spring(1);
  const robotY = new Spring();
  const enter = new Spring(1);
  let enterFrom: "waiting" | "coming" | "here" = "waiting";
  let shownDock: Dock | null = null;
  const body = { yaw: new Spring(), pitch: new Spring(), roll: new Spring() };
  const head = { yaw: new Spring(), pitch: new Spring(), roll: new Spring() };
  const gaze = { x: new Spring(), y: new Spring() };
  const smile = new Spring();
  let waveStart = -10;
  let jumpStart = -10;
  let nextBlink = 2.5;
  let robotBefore = { x: 0, y: 0 };
  let wasHome = true;

  // Pointing
  let mouse: { x: number; y: number } | null = null;
  let hovered: Card | null = null;
  let pointed: Card | null = null;
  let section = "";
  let calmSince = 0;
  let tour: { card: Card; since: number } | null = null;
  let goodbye = false;
  const toured = new Set<Card>();

  const arms = {
    left: { goal: restArm(1), springs: Array.from({ length: 10 }, () => new Spring()), pose: robot.pose.left },
    right: { goal: restArm(-1), springs: Array.from({ length: 10 }, () => new Spring()), pose: robot.pose.right },
  };
  const armValues = (arm: ArmPose) => [
    arm.upper.x, arm.upper.y, arm.upper.z, arm.fore.x, arm.fore.y, arm.fore.z,
    arm.twist, arm.index, arm.fingers, arm.thumb,
  ];
  for (const { goal, springs } of Object.values(arms)) {
    armValues(goal).forEach((value, i) => springs[i].set(value));
  }
  const rest = { left: restArm(1), right: restArm(-1) };
  const aim = new Vector3();

  function setPointed(card: Card | null) {
    if (card === pointed) return;
    pointed?.element.removeAttribute("data-pointed");
    pointed = card;
    pointed?.element.setAttribute("data-pointed", "");
  }

  function endOpening() {
    if (opening === null) return;
    opening = null;
    // Continue from here: the difference melts away like any other movement.
    const home = shipPlace();
    offset.x.set(ship.x - home.x);
    offset.y.set(ship.y - home.y);
    offset.scale.set(ship.scale / home.scale - 1);
  }

  // --- Ship -------------------------------------------------------------

  /** Where the ship belongs right now, without floating or tricks. */
  function shipPlace() {
    const start = shipDock ?? { x: laneLeft.x, y: height / 2, width: 0, height: 0, scale: laneLeft.scale };
    const boosted = time < boostUntil;
    // Leaving: sideways into the lane first, then down. Arriving: the reverse.
    const home = shipHome.value;
    const dockY = clamp(start.y + 0.14 * start.scale - scroll, boosted ? height * 0.25 : -260, height + 260);
    const across = ramp(home, 0.5, 1);
    let x = lerp(laneLeft.x, start.x - SHIP.shift * start.scale, across);
    let y = lerp(laneY.value, dockY, ramp(home, 0, 0.55));
    let scale = lerp(laneLeft.scale, start.scale, across);

    if (landing && shipLand.value > 0.001) {
      const hover = 0.98 + (1 - settle.value) * 0.75;
      const padY = landing.y - scroll + landing.height * 0.2 - hover * Math.cos(REST_TILT) * landing.scale;
      const land = shipLand.value;
      x = lerp(x, landing.x - 0.2 * landing.scale, ramp(land, 0.5, 1));
      y = lerp(y, clamp(padY, -260, height + 260), ramp(land, 0, 0.55));
      scale = lerp(scale, landing.scale, ramp(land, 0.5, 1));
    }
    return { x, y, scale };
  }

  function updateShip(delta: number) {
    const boosted = time < boostUntil;
    const speed = Math.abs(scrollSpeed.value);
    const atHome = scroll < (shipHome.value > 0.5 ? 70 : 30);
    const nearPad =
      landing !== null &&
      maxScroll > 0 &&
      (landing.y - scroll < height - landing.height * 0.35 || maxScroll - scroll < 30);

    if (phone) {
      // On phones the ship is only ever in its dock or on the platform.
      const showPad = nearPad && scroll > height;
      shipHome.set(1);
      if (showPad !== shipLand.value > 0.5) {
        shipLand.set(showPad ? 1 : 0);
        settle.set(0);
        shipEnter.set(1);
      }
      const place = showPad ? landing : shipDock;
      const shown = place !== null && place.y - scroll < height - place.height * 0.2 && place.y > scroll;
      if (shown || shipEnter.value < 0.9) shipEnter.step(0, 0.8, delta);
    } else {
      shipHome.step(atHome ? 1 : 0, boosted ? 0.24 : 0.75, delta);
      const canLeave = settle.value < 0.35;
      shipLand.step(nearPad ? 1 : canLeave ? 0 : 1, boosted ? 0.3 : 0.85, delta);
    }
    settle.step(nearPad && shipLand.value > 0.97 && shipEnter.value < 0.05 ? 1 : 0, nearPad ? 0.7 : 0.3, delta);
    legs.step(nearPad && shipLand.value > 0.6 ? 1 : 0, 0.5, delta);

    const landed = settle.value > 0.97;
    if (landed !== view.landed) {
      view.landed = landed;
      document.documentElement.toggleAttribute("data-landed", landed);
      if (landed) touchdown = time;
    }
    view.dust = landed || settle.value > 0.5 ? (touchdown < 0 ? -1 : time - touchdown) : -1;
    if (view.dust < 0) touchdown = landed ? touchdown : -1;

    // Lane: drift with the page; on the timeline, fly from point to point.
    let goal = height * (0.5 + 0.1 * Math.sin(scroll / 380));
    if (section === "experience") {
      const next = waypoints.find((point) => !point.lit && point.y < scroll + height * 0.64);
      const last = waypoints.findLast((point) => point.lit && point.y < scroll + height * 0.64);
      const stop = next ?? last;
      if (stop) goal = clamp(stop.y - scroll, height * 0.2, height * 0.8);
    }
    // Leave room in front of the nose to shoot.
    if (hunt.target) goal = height * (hunt.target.way > 0 ? 0.42 : 0.6);
    laneY.step(goal, boosted ? 0.2 : 0.45, delta);

    const place = shipPlace();
    let { x, y, scale } = place;
    let nose = REST_HEADING;
    let pitch = REST_TILT;
    let bank = 0;
    let fast = 0;
    view.warp = 0;
    const docked = shipHome.value > 0.97 && shipLand.value < 0.03;
    const cruising = (1 - ramp(shipHome.value, 0.1, 0.9)) * (1 - ramp(shipLand.value, 0.1, 0.9));

    if (cruising > 0) {
      const moving = clamp(speed / 260, 0, 1);
      const swing = Math.sin(scroll / 270) * 0.62;
      const flying = (direction > 0 ? 0 : Math.PI) + swing;
      const idle = 0.34 + Math.sin(time * 0.35) * 0.26;
      const course = shortestTurn(idle, flying) * moving + idle;
      nose = REST_HEADING + shortestTurn(REST_HEADING, course) * cruising;
      pitch = lerp(REST_TILT, lerp(0.6, 0.95, moving), cruising);
      bank = -Math.cos(scroll / 270) * 0.42 * moving * cruising;
    }

    const prey = hunt.target;
    let preyCourse = heading.value;
    if (prey && cruising > 0) {
      const aim = Math.atan2(prey.x - ship.x, Math.max((prey.y - ship.y) * prey.way, 60) * prey.way);
      preyCourse = aim;
      nose += shortestTurn(nose, aim) * cruising;
      pitch = lerp(pitch, 0.95, cruising);
      bank *= 0.3;
    }

    if (opening !== null) {
      opening += delta;
      const t = opening / OPENING_SECONDS;
      view.warp = ramp(t, 0, 0.12) * (1 - ramp(t, 0.2, 0.42));
      if (t >= 1) opening = null;
      else {
        // Light speed ends far away, past the planet, down, and one big turn.
        const arrival = clamp((t - 0.14) / 0.86, 0, 1);
        const along = 1 - (1 - arrival) ** 2.1;
        const gutter = Math.max(laneLeft.x, 60);
        const path = [
          [width * 0.8, height * 0.05, 0.02],
          [width * 0.42, height * 0.08, 0.16],
          [gutter * 1.05, height * 0.24, 0.42],
          [gutter * 0.95, height * 0.62, 0.6],
          [Math.max(place.x - 150, gutter), Math.min(place.y + 34, height - 70), 0.82],
          [place.x, place.y, 1],
        ];
        const now = curve(path, along);
        const then = curve(path, along + 0.02);
        [x, y] = now;
        scale = place.scale * now[2];
        const course = Math.atan2(then[0] - now[0], then[1] - now[1]);
        const arrive = ramp(along, 0.86, 1);
        nose = course + shortestTurn(course, REST_HEADING) * arrive;
        pitch = lerp(0.8, REST_TILT, arrive);
        fast = 1 - ramp(along, 0.7, 0.98);
      }
      ship.visible = t > 0.14;
    } else {
      x += offset.x.step(0, 0.7, delta);
      y += offset.y.step(0, 0.7, delta);
      scale *= 1 + offset.scale.step(0, 0.7, delta);
      ship.visible = true;
    }

    x -= shipEnter.value * (x + scale * 4);
    fast = Math.max(fast, shipEnter.value);

    // Nothing happens for a while: a slow barrel roll or a small circle.
    const quiet = docked && opening === null && time - lastInput > 5 && scroll < 70;
    let rollTurn = 0;
    if (trick) {
      const t = (time - trick.start) / TRICK_SECONDS;
      const turn = ramp(t, 0, 1);
      if (t >= 1) trick = null;
      else if (trick.kind === "roll") {
        rollTurn = turn * Math.PI * 2;
        scale *= 1 - Math.sin(Math.PI * turn) * 0.16;
      } else {
        const angle = turn * Math.PI * 2;
        const reach = Math.min(26, scale * 0.5) * shipHome.value;
        x += Math.sin(angle) * reach;
        y += (Math.cos(angle) - 1) * reach * 0.55 + reach * 0.4 * Math.sin(Math.PI * turn);
        nose += Math.sin(angle) * 0.5;
        bank += Math.sin(angle) * 0.35;
      }
    }
    if (!quiet) nextTrick = Math.max(nextTrick, time + 8);
    else if (!trick && time > nextTrick) {
      trick = { kind: tricks++ % 2 ? "circle" : "roll", start: time };
      nextTrick = time + 15 + Math.random() * 5;
    }

    // Always: float and turn a few degrees, so light moves over the metal.
    const calm = (1 - clamp(speed / 500, 0, 1)) * (1 - settle.value) * (opening === null ? 1 : 0);
    nose += Math.sin(time * 0.42) * 0.13 * calm;
    pitch += Math.sin(time * 0.31 + 1) * 0.05 * calm;
    bank += Math.sin(time * 0.55) * 0.06 * calm;
    y += Math.sin(time * 1.15) * Math.min(6, scale * 0.12) * calm;

    const turnBefore = heading.value;
    heading.step(heading.value + shortestTurn(heading.value, nose), opening !== null ? 0.16 : 0.42, delta);
    const turnRate = (heading.value - turnBefore) / delta;
    tilt.step(pitch, 0.4, delta);
    lean.step(bank - clamp(turnRate * 0.24, -0.75, 0.75), 0.35, delta);

    // A turned ship is wider: keep it between the screen edge and the content.
    const inLane = 1 - ramp(Math.max(shipHome.value, shipLand.value), 0.5, 1);
    if (inLane > 0 && shipLane && opening === null) {
      const [sine, cosine] = [Math.sin(heading.value), Math.abs(Math.cos(heading.value))];
      const nosed = 3.95 * sine;
      const wing = 2.2 * cosine;
      const toRight = Math.max(nosed, wing - 1.2 * Math.min(sine, 0));
      const toLeft = Math.max(-nosed, wing + 1.2 * Math.max(sine, 0));
      const fit = Math.min(1, (laneLeft.x * 2 - 10) / ((toLeft + toRight) * laneLeft.scale));
      scale *= lerp(1, fit, inLane);
      x -= ((toRight - toLeft) / 2) * scale * inLane;
    }

    const ownSpeed = Math.hypot(x - before.x, y - before.y) / delta;
    const push = Math.max(
      fast,
      boosted ? 1 : 0,
      clamp(speed / 2400, 0, 1),
      clamp(ownSpeed / 1500, 0, 0.8) * (opening === null ? 1 : 0)
    );
    thrust.step(landed ? 0 : push, 0.18, delta);
    wings.step(push > 0.22 && !nearPad ? 1 : 0, boosted ? 0.18 : 0.5, delta);
    engines.step(landed ? 0 : 1, 0.4, delta);

    before = { x, y };
    ship.x = x;
    ship.y = y;
    ship.scale = scale;
    ship.front = 1 - settle.value;
    ship.heading = heading.value;
    ship.tilt = tilt.value;
    ship.roll = lean.value + rollTurn;
    const reach = scale * 3.6;
    ship.visible &&= x > -reach && x < width + reach && y > -reach && y < height + reach;
    const jets = clamp(Math.abs(turnRate) * 0.8 - 0.22, 0, 1);
    Object.assign(ship.pose, {
      wings: wings.value,
      thrust: thrust.value,
      steerX: clamp((tilt.velocity || 0) * 0.3, -0.25, 0.25),
      steerY: clamp(-turnRate * 0.16, -0.3, 0.3),
      jetLeft: Math.max(turnRate > 0 ? jets : 0, ramp(settle.velocity, 0.1, 0.8) * 0.8),
      jetRight: Math.max(turnRate < 0 ? jets : 0, ramp(settle.velocity, 0.1, 0.8) * 0.8),
      legs: legs.value,
      engines: engines.value,
    });
    hunt.update({
      time,
      way: direction,
      scrolled: Math.max(scrollSpeed.value * direction, 0) * delta,
      aimed: Math.abs(shortestTurn(heading.value, preyCourse)) < 0.16,
      free: shipLane && cruising > 0.9 && !boosted && !nearPad && opening === null,
      laneX: laneLeft.x,
      height,
      nose: {
        x: x + Math.sin(ship.heading) * scale * 3.9,
        y: y + Math.cos(ship.heading) * Math.sin(ship.tilt) * scale * 3.9,
      },
    });
    view.pad = landing && {
      x: landing.x,
      y: landing.y - scroll + landing.height * 0.2,
      scale: landing.scale,
    };
    view.beam = ship.visible && !phone && x > 0 ? scanPoint(x) : null;
  }

  /** Lights the points of the timeline one after another. */
  function updateWaypoints() {
    const line = scroll + height * 0.64;
    for (const point of waypoints) {
      if (point.lit && point.y > line + 40) {
        point.lit = false;
        point.element.removeAttribute("data-lit");
      }
    }
    const next = waypoints.find((point) => !point.lit && point.y < line);
    if (!next || time - litAt < LIGHT_SECONDS) return;
    // Wait for the ship to get there, unless the point is long gone.
    const inView = next.y > scroll + 60;
    const there = !shipLane || Math.abs(ship.y - (next.y - scroll)) < height * 0.1;
    if (inView && section === "experience" && !there && time - litAt < 1.2) return;
    litAt = inView ? time : litAt;
    next.lit = true;
    next.element.setAttribute("data-lit", "");
  }

  // --- Robot ------------------------------------------------------------

  const inReach = (card: Card) => {
    const top = Math.max(card.y - card.height / 2 - scroll, 70);
    const bottom = Math.min(card.y + card.height / 2 - scroll, height);
    return bottom - top > Math.min(card.height * 0.6, height * 0.38);
  };

  /** Chooses what to point at: the hovered card, or the next one on the tour. */
  function updateTour() {
    const middle = scroll + height * 0.5;
    const atEnd = maxScroll > 0 && maxScroll - scroll < 4;
    const now = atEnd ? "contact" : (sections.findLast(({ top }) => top <= middle)?.id ?? "top");
    if (now !== section) {
      section = now;
      toured.clear();
      goodbye = false;
      tour = null;
    }
    if (Math.abs(scrollSpeed.value) > 500 || time < boostUntil) calmSince = time;

    if (hovered || enterFrom !== "here") {
      tour = null;
      calmSince = Math.max(calmSince, time - 0.2);
    } else {
      if (tour && (time - tour.since > POINT_SECONDS || (!phone && !inReach(tour.card)))) {
        const { card } = tour;
        if (time - tour.since > 0.7) toured.add(card);
        tour = null;
        if (card.mail && toured.has(card) && !goodbye) {
          goodbye = true;
          waveStart = time;
        }
      }
      const waving = time - waveStart < WAVE_SECONDS;
      if (!tour && !waving && time - calmSince > 0.45) {
        // On phones the robot stays below the cards: it shows Gmail, then waves.
        const next = phone
          ? cards.find((card) => card.mail && !goodbye && shownDock === robotEnd)
          : cards.find((card) => card.section === section && !toured.has(card) && inReach(card));
        if (next) tour = { card: next, since: time };
      }
    }
    setPointed(enterFrom === "here" ? (hovered ?? tour?.card ?? null) : null);
  }

  function setArm(arm: ArmPose, upper: number[], fore: number[], hand: number[]) {
    arm.upper.fromArray(upper).normalize();
    arm.fore.fromArray(fore).normalize();
    [arm.twist, arm.index, arm.fingers, arm.thumb] = hand;
  }

  function updateRobot(delta: number) {
    const boosted = time < boostUntil;
    const dock =
      phone && robotEnd && scroll + height > robotEnd.y - robotEnd.height && scroll > height
        ? robotEnd
        : robotDock;
    if (phone && dock !== shownDock) {
      shownDock = dock;
      enterFrom = "waiting";
    }
    const start = dock ?? { ...laneRight, y: height / 2, width: 0, height: 0 };

    // Fly in once: with the ship on large screens, when its place shows on phones.
    if (enterFrom === "waiting") {
      enter.set(1);
      const top = start.y - scroll;
      if (phone ? top < height - start.height * 0.2 && top > 0 : time > 0.7) enterFrom = "coming";
    }
    if (enterFrom === "coming") {
      enter.step(0, 0.85, delta);
      if (enter.value < 0.015) {
        enterFrom = "here";
        const contact = phone && dock === robotEnd;
        if (!contact) waveStart = time;
      }
    } else if (enterFrom === "here") enter.step(0, 0.5, delta);

    const atHome = phone || (robotDock !== null && scroll < (robotHome.value > 0.5 ? 70 : 30));
    if (phone) robotHome.set(1);
    else robotHome.step(atHome ? 1 : 0, boosted ? 0.24 : 0.7, delta);
    const home = robotHome.value;
    if (enterFrom === "here" && atHome && !wasHome && home > 0.96) waveStart = time;
    if (home > 0.96) wasHome = true;
    else if (home < 0.4) wasHome = false;

    const waveTime = time - waveStart;
    // A card under the mouse is more important than waving.
    const waving = waveTime < WAVE_SECONDS && !hovered;
    const jumpTime = time - jumpStart;
    const spinning = jumpTime < SPIN_SECONDS;
    const target = waving || spinning ? null : pointed;

    const cruise = target ? target.y - scroll : height * (0.5 + 0.07 * Math.sin(scroll / 460 + 2));
    robotY.step(clamp(cruise, height * 0.27, height - Math.max(170, height * 0.28)), boosted ? 0.22 : 0.6, delta);
    const dockY = clamp(start.y - scroll, boosted ? height * 0.3 : -260, height + 260);
    const across = ramp(home, 0.5, 1);
    let x = lerp(laneRight.x, start.x, across);
    let y = lerp(robotY.value, dockY, ramp(home, 0, 0.55));
    const scale = lerp(laneRight.scale, start.scale, across);

    x += enter.value * (width - x + scale * 2.4);
    y -= Math.sin(enter.value * Math.PI) * Math.min(40, scale * 0.5);
    const vx = (x - robotBefore.x) / delta;
    const vy = (y - robotBefore.y) / delta;
    robotBefore = { x, y };

    // Float.
    y += Math.sin(time * 1.7 + 1) * Math.min(7, scale * 0.07);
    if (jumpTime < HOP_SECONDS) y -= Math.sin((jumpTime / HOP_SECONDS) * Math.PI) * scale * 0.55;

    robot.x = x;
    robot.y = y;
    robot.scale = scale;
    robot.visible = enterFrom !== "waiting" && x < width + scale * 2.2 && y > -scale * 2 && y < height + scale * 2;

    // Point: turn the body, raise the arm on that side, look at the card.
    const goals = { left: rest.left, right: rest.right };
    let yaw = clamp(-(x - width / 2) / width, -0.5, 0.5) * 0.35;
    let lookX = 0;
    let lookY = 0;
    let attention = 0;
    if (target) {
      const near = target.x + target.width * 0.5 * Math.sign(x - target.x) * 0.55;
      const tx = Math.abs(x - target.x) < target.width / 2 ? x + (target.x - x) * 0.4 : near;
      const ty = clamp(target.y - scroll, 90, height - 40);
      const dx = tx - x;
      const dy = ty - y;
      yaw = clamp(dx / 260, -0.72, 0.72);
      lookX = dx;
      lookY = dy + scale * 0.6;
      attention = 1;
      const side = dx > 0 ? "left" : "right";
      const sign = dx > 0 ? 1 : -1;
      aim.set(dx, -(dy + scale * 0.2), Math.hypot(dx, dy) * 0.42).normalize();
      // From page space into the space of the turned body.
      aim.applyAxisAngle(UP, -body.yaw.value);
      const arm = arms[side].goal;
      setArm(arm, [aim.x + sign * 0.12, aim.y - 0.16, aim.z], aim.toArray(), [sign * -2.5, 0, 1, 0.8]);
      goals[side] = arm;
    } else if (waving || (spinning && jumpTime > 0.3)) {
      const swing = Math.sin(waveTime * 7.5) * 0.34;
      const raise = arms.right.goal;
      setArm(raise, [-0.86, 0.34, 0.25], [-0.3 + swing, 1, 0.18], [Math.PI, 0, 0, 0]);
      goals.right = raise;
    }
    if (!target && mouse && (!phone || waving)) {
      lookX = mouse.x - x;
      lookY = mouse.y - (y - scale * 0.6);
      attention = waving ? 0.4 : 0.85;
    }

    for (const side of ["left", "right"] as const) {
      const { springs, pose } = arms[side];
      const quick = waving && side === "right" && waveTime > 0.45 ? 0.1 : 0.34;
      const v = armValues(goals[side]).map((value, i) => springs[i].step(value, quick, delta));
      setArm(pose, v.slice(0, 3), v.slice(3, 6), v.slice(6));
    }

    body.yaw.step(yaw, 0.4, delta);
    body.pitch.step(clamp(vy / 2600, -0.25, 0.25), 0.3, delta);
    body.roll.step(clamp(-vx / 1500, -0.4, 0.4) + (waving ? 0.06 : 0), 0.3, delta);
    robot.yaw = body.yaw.value + (spinning ? ramp(jumpTime, 0, SPIN_SECONDS) * Math.PI * 2 : 0);
    robot.pitch = body.pitch.value + 0.06;
    robot.roll = body.roll.value;

    const lookYaw = Math.atan2(lookX, target ? 150 : 420) * attention;
    const lookPitch = Math.atan2(lookY, 520) * attention;
    head.yaw.step(clamp(lookYaw - body.yaw.value, -0.85, 0.85), 0.28, delta);
    head.pitch.step(clamp(lookPitch, -0.42, 0.42), 0.28, delta);
    head.roll.step(waving ? -0.12 : Math.sin(time * 0.6) * 0.035, 0.4, delta);
    gaze.x.step(clamp(lookX / 420, -1, 1) * attention, 0.12, delta);
    gaze.y.step(clamp(-lookY / 380, -1, 1) * attention, 0.12, delta);
    smile.step(waving || jumpTime < 2.4 ? 1 : 0, 0.15, delta);

    if (time > nextBlink + 0.2) nextBlink = time + 2.2 + Math.random() * 3;
    const blink = time > nextBlink ? Math.sin(((time - nextBlink) / 0.2) * Math.PI) : 0;
    const flight = Math.hypot(vx, vy) / 900;
    Object.assign(robot.pose, {
      headYaw: head.yaw.value,
      headPitch: head.pitch.value,
      headRoll: head.roll.value,
      eyeX: gaze.x.value,
      eyeY: gaze.y.value,
      eyes: 1 - clamp(blink, 0, 1),
      smile: smile.value,
      thrust: clamp(0.15 + flight + (boosted ? 0.5 : 0) + (jumpTime < HOP_SECONDS ? 0.6 : 0), 0, 1),
    });
  }

  // --- Visitors ---------------------------------------------------------

  const touchInput = () => {
    lastInput = time;
  };
  const cardOf = (event: Event) => {
    const element = (event.target as Element).closest?.("[data-card]");
    return cards.find((card) => card.element === element) ?? null;
  };
  const onRobot = (event: MouseEvent) =>
    robot.visible &&
    Math.abs(event.clientX - robot.x) < robot.scale * 0.8 &&
    Math.abs(event.clientY - robot.y) < robot.scale * 1.45 &&
    !(event.target as Element).closest?.("a, button, input, textarea, select, iframe");

  function onPointerMove(event: PointerEvent) {
    touchInput();
    if (event.pointerType !== "mouse") return;
    mouse = { x: event.clientX, y: event.clientY };
    document.documentElement.classList.toggle("on-robot", onRobot(event));
  }
  function onPointerOver(event: PointerEvent) {
    hovered = event.pointerType === "mouse" ? cardOf(event) : hovered;
  }
  function onFocus(event: FocusEvent) {
    hovered = cardOf(event);
  }
  function onLeave() {
    mouse = null;
    hovered = null;
  }

  function onClick(event: MouseEvent) {
    touchInput();
    if (onRobot(event)) {
      jumpStart = time;
      waveStart = time + 0.35;
      return;
    }
    if (phone) hovered = cardOf(event);
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    // In-page links fly to their section. Scrolling by hand takes over.
    const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
    const id = link?.getAttribute("href")?.slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const y = id === "top" ? 0 : target.getBoundingClientRect().top + window.scrollY - padding;
    if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
    // Keep what a normal link does: the next Tab continues from the section.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    hovered = null;
    endOpening();
    boostUntil = time + JUMP_SECONDS + 0.25;
    gsap.to(window, {
      duration: JUMP_SECONDS,
      ease: "power2.inOut",
      overwrite: true,
      scrollTo: { y: clamp(y, 0, maxScroll), autoKill: true },
    });
  }

  function start() {
    measure();
    scroll = window.scrollY;
    laneY.set(height / 2);
    robotY.set(height / 2);
    if (scroll >= 30) {
      shipHome.set(0);
      robotHome.set(0);
      wasHome = false;
    } else if (!phone) opening = 0;
    if (phone) {
      // Glides in from the side once its place can be seen.
      shipEnter.set(1);
    }
    const first = shipPlace();
    before = { x: first.x, y: first.y };

    let frame = 0;
    const remeasure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(remeasure);
    observer.observe(document.body);
    window.addEventListener("resize", remeasure);
    // Cards may still be moving into place when they are first measured.
    const settled = setTimeout(measure, 1200);

    const passive = { passive: true } as const;
    const root = document.documentElement;
    document.addEventListener("pointermove", onPointerMove, passive);
    document.addEventListener("pointerover", onPointerOver, passive);
    document.addEventListener("focusin", onFocus);
    root.addEventListener("pointerleave", onLeave);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", touchInput);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settled);
      observer.disconnect();
      window.removeEventListener("resize", remeasure);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("focusin", onFocus);
      root.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", touchInput);
      gsap.killTweensOf(window);
      setPointed(null);
      root.classList.remove("on-robot");
      root.removeAttribute("data-landed");
      waypoints.forEach(({ element }) => element.removeAttribute("data-lit"));
    };
  }

  function update(rawDelta: number) {
    if (width === 0) return;
    const delta = clamp(rawDelta, 0.001, 0.05);
    time += delta;
    const y = window.scrollY;
    const speed = (y - scroll) / delta;
    scroll = y;
    scrollSpeed.step(speed, 0.14, delta);
    if (Math.abs(scrollSpeed.value) > 20) lastInput = time;
    // Turn round only when the visitor really scrolls the other way.
    if (scrollSpeed.value * direction < -120) {
      quickSince += delta;
      if (quickSince > 0.12) direction = scrollSpeed.value > 0 ? 1 : -1;
    } else quickSince = 0;
    if (opening !== null && scroll > 30) endOpening();

    updateTour();
    updateShip(delta);
    updateWaypoints();
    updateRobot(delta);
  }

  return { view, start, update };
}

const UP = new Vector3(0, 1, 0);
