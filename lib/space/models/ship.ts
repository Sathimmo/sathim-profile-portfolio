import {
  type BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Vector2,
} from "three";
import { GLOW_LAYER, SOLID_LAYER } from "../glow";
import { createFlame } from "./flame";
import {
  ball,
  block,
  boxMap,
  capsule,
  countTriangles,
  createHull,
  creased,
  join,
  lathe,
  mirrored,
  mirrorX,
  place,
  type Point,
  rod,
  sheet,
  tube,
  wing,
} from "./shapes";
import { createHullMaps } from "./surface";

const GREEN = "#34d399";
const AMBER = "#ffb454";

/** Everything the choreography can change on the ship. Angles in radians. */
export type ShipPose = {
  /** 0 folded, 1 open. */
  wings: number;
  /** Engine gimbals. */
  steerX: number;
  steerY: number;
  /** 0 idle, 1 full. */
  thrust: number;
  /** Side jets, left and right, 0 to 1. */
  jetLeft: number;
  jetRight: number;
  /** 0 retracted, 1 down. */
  legs: number;
  /** 0 engines off, 1 on. */
  engines: number;
};

export type Ship = ReturnType<typeof createShip>;

/**
 * Original two-engine courier. Nose along +z, top along +y; about 6 long and,
 * with open wings, 5.6 wide.
 */
export function createShip(quality: "high" | "low" = "high") {
  const group = new Group();
  const fine = quality === "high";
  const maps = createHullMaps(fine ? 1024 : 512);
  const metal = (color: string, roughness: number, metalness: number, bump = 1) =>
    new MeshPhysicalMaterial({
      ...maps,
      color,
      roughness,
      metalness,
      metalnessMap: maps.roughnessMap,
      normalScale: new Vector2(bump, bump),
      clearcoat: 0.25,
      clearcoatRoughness: 0.45,
    });
  const light = metal("#a2abb3", 1, 0.8);
  const dark = metal("#4d555d", 0.95, 0.9, 1.2);
  const black = new MeshStandardMaterial({ color: "#14181c", roughness: 0.55, metalness: 0.75, side: DoubleSide });
  const steel = new MeshStandardMaterial({ color: "#8d959c", roughness: 0.28, metalness: 1, side: DoubleSide });
  const glass = new MeshPhysicalMaterial({
    color: "#05090c",
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });
  const strip = new MeshBasicMaterial({ color: new Color(GREEN).multiplyScalar(0.92), toneMapped: false });
  const ember = new MeshBasicMaterial({ color: new Color(AMBER).multiplyScalar(1.3), toneMapped: false, side: DoubleSide });
  const mapped = (geometry: BufferGeometry, offset = 0, size = 2.1) => boxMap(geometry, size, offset);
  const glowing = (parts: BufferGeometry[], material: MeshBasicMaterial) => {
    const mesh = join(parts, material, false);
    mesh.layers.enable(GLOW_LAYER);
    return mesh;
  };

  // --- Body -------------------------------------------------------------
  const hull = createHull([
    { z: 3.75, width: 0.03, top: 0.02, bottom: 0.025, y: -0.13, square: 2 },
    { z: 3.35, width: 0.11, top: 0.055, bottom: 0.07, y: -0.12, square: 2.3 },
    { z: 2.5, width: 0.25, top: 0.13, bottom: 0.14, y: -0.08, square: 2.7 },
    { z: 1.6, width: 0.39, top: 0.24, bottom: 0.21, y: -0.03, square: 3 },
    { z: 0.7, width: 0.5, top: 0.36, bottom: 0.28, y: 0, square: 3.1 },
    { z: -0.2, width: 0.56, top: 0.42, bottom: 0.33, y: 0.01, square: 3.2 },
    { z: -1.2, width: 0.52, top: 0.4, bottom: 0.34, y: 0.02, square: 3.3 },
    { z: -2, width: 0.4, top: 0.3, bottom: 0.27, y: 0.03, square: 3 },
    { z: -2.45, width: 0.24, top: 0.19, bottom: 0.18, y: 0.03, square: 2.8 },
  ]);
  const lightParts: BufferGeometry[] = [];
  const darkParts: BufferGeometry[] = [mapped(hull.body(46, 44))];
  const blackParts: BufferGeometry[] = [];
  const steelParts: BufferGeometry[] = [];
  const stripParts: BufferGeometry[] = [];

  // Light armour over the dark body: separate plates with slanted seams.
  const sides = (o: Parameters<typeof hull.armour>[0], offset: number) => {
    const part = mapped(hull.armour(o), offset);
    lightParts.push(part, mirrorX(part));
  };
  lightParts.push(
    mapped(hull.armour({ z: [3.3, 2.3], angle: [22, 158], lift: 0.018, lean: [0, -0.28], sides: 18 }), 0.1),
    mapped(hull.armour({ z: [-0.42, -1.18], angle: [52, 128], lift: 0.05, lean: [0, 0.12] }), 0.62),
    mapped(hull.armour({ z: [-1.24, -2.05], angle: [48, 132], lift: 0.04, lean: [0.12, 0.2] }), 0.37)
  );
  sides({ z: [2.22, 1.02], angle: [-6, 48], lift: 0.032, lean: [-0.28, 0.2] }, 0.24);
  sides({ z: [1.0, 0.1], angle: [-4, 44], lift: 0.05, lean: [0.2, -0.16] }, 0.51);
  sides({ z: [0.06, -0.72], angle: [2, 47], lift: 0.036, lean: [-0.16, 0.1] }, 0.83);
  sides({ z: [2.9, 1.5], angle: [-62, -14], lift: 0.02, lean: [-0.2, 0.25] }, 0.7);
  sides({ z: [0.9, -0.5], angle: [-78, -30], lift: 0.03, lean: [0.1, -0.2] }, 0.15);

  // Glowing lines set in the seam under the side armour.
  const seam = (from: number, to: number, angle: number, lift: number, width: number) => {
    const a = (angle * Math.PI) / 180;
    const steps = 18;
    const rows = Array.from({ length: steps + 1 }, (_, i) => {
      const z = from + ((to - from) * i) / steps;
      const half = width * Math.sin(Math.PI * Math.min(1, Math.max(0.12, i / steps)) ** 0.6) + 0.004;
      return [a + half, a + half * 0.4, a - half * 0.4, a - half].map((angle, k) =>
        hull.point(z, angle, lift + (k === 0 || k === 3 ? -0.02 : 0))
      );
    });
    const part = creased(sheet(rows), 40);
    stripParts.push(part, mirrorX(part));
  };
  seam(2.6, 0.75, -10.5, 0.03, 0.035);
  seam(0.5, -0.95, -9, 0.034, 0.03);

  // Cockpit: curved dark glass in a metal frame.
  const canopy = (angle: number, along: number, grow = 0): Point => {
    const s = Math.sin(along * Math.PI) ** 0.62;
    const z = 2.0 - along * 1.62;
    const base = hull.at(z);
    const w = (0.27 + grow) * s * (0.72 + 0.35 * along);
    const h = (0.25 + grow) * s * (0.75 + 0.4 * along);
    return [Math.cos(angle) * w, base.y + base.top * 0.82 + Math.sin(angle) * h, z];
  };
  const arc = (k: number) => -0.22 + ((Math.PI + 0.44) * k) / 28;
  const glassRows = Array.from({ length: 33 }, (_, r) =>
    Array.from({ length: 29 }, (_, k) => canopy(arc(k), 0.004 + (r / 32) * 0.992))
  );
  const glassMesh = join([creased(sheet(glassRows), 60)], glass);
  const rib = (along: number, radius: number) =>
    tube(Array.from({ length: 13 }, (_, k) => canopy((Math.PI * k) / 12, along, 0.004)), radius, false, 26, 6);
  steelParts.push(rib(0.34, 0.016), rib(0.68, 0.02));
  blackParts.push(
    tube(
      [
        ...Array.from({ length: 12 }, (_, i) => canopy(0.02, 0.03 + (i / 11) * 0.94, 0.012)),
        ...Array.from({ length: 12 }, (_, i) => canopy(Math.PI - 0.02, 0.97 - (i / 11) * 0.94, 0.012)),
      ],
      0.03, true, 90, 7
    )
  );

  // Machinery behind the cockpit: vents, boxes, pipes, antennas.
  const topAt = (z: number) => hull.point(z, Math.PI / 2)[1];
  blackParts.push(place(block(0.42, 0.09, 0.62, 0.02), [0, topAt(-0.05) + 0.03, -0.05]));
  for (let i = 0; i < 7; i++) {
    steelParts.push(place(block(0.32, 0.022, 0.045, 0.006), [0, topAt(-0.05) + 0.085, 0.18 - i * 0.078], [0.5, 0, 0]));
  }
  steelParts.push(
    ...mirrored([
      tube([[0.24, topAt(0.2) - 0.02, 0.22], [0.27, topAt(-0.2) + 0.03, -0.2], [0.25, topAt(-0.7) + 0.05, -0.75], [0.2, topAt(-1.1) + 0.02, -1.15]], 0.02, false, 24, 7),
      place(rod(0.028, 0.028, 0.16, 12), [0.31, topAt(-0.35) - 0.03, -0.42], [Math.PI / 2, 0, 0]),
    ])
  );
  darkParts.push(
    mapped(place(block(0.2, 0.1, 0.34, 0.025), [0, topAt(-1.55) + 0.06, -1.5]), 0.4),
    ...mirrored([mapped(place(block(0.12, 0.07, 0.24, 0.018), [0.2, topAt(-1.45) + 0.02, -1.42], [0, 0, -0.2]), 0.3)])
  );
  steelParts.push(
    place(rod(0.004, 0.011, 0.62, 8), [0.05, topAt(-1.5) + 0.38, -1.6], [-0.35, 0, 0]),
    place(rod(0.004, 0.009, 0.4, 8), [-0.06, topAt(-1.5) + 0.28, -1.5], [-0.35, 0, 0.12]),
    place(rod(0.004, 0.012, 0.5, 8), [0, -0.13, 3.95], [Math.PI / 2, 0, 0]),
    place(lathe([[0.001, 0], [0.05, 0.012], [0.085, 0.05], [0.08, 0.05], [0.045, 0.02], [0.001, 0.012]], 20), [-0.17, topAt(-0.9) + 0.09, -0.92], [0.7, 0, 0.3]),
    ...mirrored([place(rod(0.005, 0.008, 0.34, 6), [0.2, -0.16, 3.0], [Math.PI / 2 - 0.06, 0.1, 0])])
  );
  // Chin intake.
  blackParts.push(place(block(0.34, 0.12, 0.5, 0.03), [0, -0.3, 0.95], [0.1, 0, 0]));
  lightParts.push(mapped(place(block(0.42, 0.03, 0.66, 0.012), [0, -0.385, 0.86], [0.1, 0, 0]), 0.2));
  // Tail plate between the engines.
  steelParts.push(place(lathe([[0.2, 0], [0.17, -0.12], [0.1, -0.16], [0.1, -0.05], [0.001, -0.04]], 28), [0, 0.03, -2.42], [Math.PI / 2, 0, 0]));

  // --- Engines ----------------------------------------------------------
  const ENGINE: Point = [0.74, 0.12, -1.35];
  const alongZ = (geometry: BufferGeometry, z = 0) =>
    place(geometry, [ENGINE[0], ENGINE[1], ENGINE[2] + z], [Math.PI / 2, 0, 0]);
  const segments = fine ? 44 : 26;
  const cowl = mapped(alongZ(lathe([
    [0.27, 0.9], [0.31, 0.955], [0.345, 0.93], [0.385, 0.72], [0.415, 0.42], [0.42, 0.24], [0.4, 0.22], [0.4, 0.17],
    [0.425, 0.15], [0.42, -0.22], [0.395, -0.24], [0.395, -0.3], [0.41, -0.32], [0.37, -0.68], [0.33, -0.7],
  ], segments, 24)), 0.13, 1.7);
  lightParts.push(...mirrored([cowl]));
  darkParts.push(
    ...mirrored([
      // Three raised ribs along the cowling, and the pylon to the body.
      ...[0.35, 1.45, 2.55].map((a) =>
        mapped(place(block(0.09, 0.05, 0.82, 0.018), [
          ENGINE[0] + Math.cos(a) * 0.425, ENGINE[1] + Math.sin(a) * 0.425, ENGINE[2] - 0.02,
        ], [0, 0, a - Math.PI / 2]), a)
      ),
      mapped(place(block(0.42, 0.24, 1.1, 0.05), [0.42, 0.08, -1.3]), 0.55),
    ])
  );
  blackParts.push(
    ...mirrored([
      alongZ(lathe([[0.275, 0.9], [0.27, 0.6], [0.12, 0.42], [0.001, 0.72]], segments, 40)),
      alongZ(lathe([[0.335, -0.69], [0.33, -0.76], [0.29, -0.78]], segments)),
    ])
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    steelParts.push(
      ...mirrored([
        place(block(0.2, 0.012, 0.07, 0.004), [
          ENGINE[0] + Math.cos(a) * 0.16, ENGINE[1] + Math.sin(a) * 0.16, ENGINE[2] + 0.68,
        ], [0.6, 0, a]),
      ])
    );
  }
  stripParts.push(...mirrored([alongZ(lathe([[0.4, 0.207], [0.409, 0.202], [0.409, 0.188], [0.4, 0.183]], segments))]));

  // Nozzles sit on gimbals, so they can steer.
  const nozzle = () => {
    const pivot = new Group();
    const rim: BufferGeometry[] = [];
    const petals = 14;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const petal = place(block(0.145, 0.03, 0.34, 0.01), [0, 0.315, -0.16], [-0.17, 0, 0]);
      rim.push(petal.rotateZ(a));
    }
    pivot.add(
      join(rim.map((part, i) => mapped(part, i * 0.09, 1.4)), dark),
      join([place(lathe([[0.3, 0.02], [0.29, -0.08], [0.25, -0.3], [0.235, -0.3], [0.2, 0.0]], segments), [0, 0, 0], [Math.PI / 2, 0, 0])], steel)
    );
    const heat = glowing(
      [
        place(lathe([[0.001, 0.05], [0.1, 0.02], [0.2, 0.0], [0.215, -0.1]], 32), [0, 0, 0], [Math.PI / 2, 0, 0]),
      ],
      ember.clone()
    );
    const flame = createFlame(AMBER, fine ? 46 : 0);
    flame.group.rotation.x = Math.PI / 2;
    flame.group.position.z = -0.2;
    flame.group.scale.setScalar(0.215);
    pivot.add(heat, flame.group);
    return { pivot, flame, heat: heat.material as MeshBasicMaterial };
  };
  const nozzles = [-1, 1].map((side) => {
    const part = nozzle();
    part.pivot.position.set(side * ENGINE[0], ENGINE[1], ENGINE[2] - 0.74);
    group.add(part.pivot);
    return part;
  });

  // Fins on top of the engines and below the tail.
  const fin = (height: number, front: number, back: number, slide: number) =>
    wing([
      { x: 0, front, back, thick: 0.075, y: 0 },
      { x: height * 0.55, front: front - slide * 0.62, back: back - slide * 0.36, thick: 0.05, y: 0 },
      { x: height, front: front - slide, back: back - slide * 0.6, thick: 0.022, y: 0 },
    ]);
  const topFin = place(fin(0.74, 0.32, -0.42, 0.62), [ENGINE[0] + 0.05, ENGINE[1] + 0.38, -1.5], [0, 0, 0]);
  const upright = (geometry: BufferGeometry, x: number, y: number, z: number, tilt: number) =>
    geometry.translate(-x, -y, -z).rotateZ(Math.PI / 2 - tilt).translate(x, y, z);
  lightParts.push(
    ...mirrored([mapped(upright(topFin, ENGINE[0] + 0.05, ENGINE[1] + 0.38, -1.5, 0.42), 0.33)])
  );
  darkParts.push(
    ...mirrored([
      mapped(upright(place(fin(0.36, 0.25, -0.3, 0.32), [0.3, -0.26, -1.55]), 0.3, -0.26, -1.55, Math.PI - 0.5), 0.9),
    ])
  );
  const finLight = place(block(0.02, 0.018, 0.42, 0.005), [ENGINE[0] + 0.05, ENGINE[1] + 0.4, -1.5]);
  stripParts.push(...mirrored([finLight.translate(0.055, 0.0, 0)]));

  // Landing leg wells.
  blackParts.push(
    place(block(0.2, 0.03, 0.36, 0.01), [0, -0.285, 1.75]),
    ...mirrored([place(block(0.2, 0.03, 0.4, 0.01), [0.42, -0.2, -1.05])])
  );

  // --- Wings, folding around their roots --------------------------------
  const ROOT: Point = [0.5, 0.0, -0.35];
  const wings = [1, -1].map((side) => {
    const pivot = new Group();
    pivot.position.set(ROOT[0] * side, ROOT[1], ROOT[2]);
    const flip = (parts: BufferGeometry[]) => (side === 1 ? parts : parts.map(mirrorX));
    const upper = (z: number) => 0.085 - z * 0;
    const main = wing([
      { x: -0.12, front: 0.98, back: -0.82, thick: 0.2, y: 0 },
      { x: 0.35, front: 0.62, back: -0.86, thick: 0.17, y: -0.01 },
      { x: 1.2, front: -0.12, back: -1.02, thick: 0.11, y: -0.04 },
      { x: 1.95, front: -0.78, back: -1.3, thick: 0.06, y: -0.07 },
      { x: 2.16, front: -1.06, back: -1.42, thick: 0.025, y: -0.08 },
    ]);
    // Raised armour, leaving the dark wing visible as a border.
    const cover = (x0: number, x1: number, f0: number, f1: number, b0: number, b1: number, t0: number, t1: number) =>
      wing([
        { x: x0, front: f0, back: b0, thick: t0, y: -0.01 },
        { x: x0 + 0.015, front: f0, back: b0, thick: t0 + 0.03, y: -0.01 },
        { x: x1 - 0.015, front: f1, back: b1, thick: t1 + 0.03, y: -0.04 },
        { x: x1, front: f1, back: b1, thick: t1, y: -0.04 },
      ], 9);
    pivot.add(
      join(flip([mapped(main, 0.21)]), dark),
      join(
        flip([
          mapped(cover(0.12, 0.82, 0.66, 0.12, -0.42, -0.55, 0.19, 0.145), 0.44),
          mapped(cover(0.86, 1.42, 0.08, -0.38, -0.56, -0.7, 0.14, 0.1), 0.72),
          mapped(cover(1.47, 1.9, -0.43, -0.8, -0.76, -1.06, 0.095, 0.065), 0.08),
          // Flaps along the back edge.
          mapped(place(block(0.62, 0.04, 0.2, 0.012), [0.5, 0.0, -0.74], [0.06, 0.12, 0]), 0.6),
          mapped(place(block(0.5, 0.035, 0.18, 0.012), [1.12, -0.03, -0.86], [0.06, 0.18, 0]), 0.25),
        ]),
        light
      ),
      join(
        flip([
          // Tip pod with a long sensor.
          place(lathe([[0.001, 0.42], [0.03, 0.38], [0.055, 0.2], [0.06, -0.3], [0.045, -0.42], [0.001, -0.44]], 20), [2.12, -0.08, -1.12], [Math.PI / 2, 0, 0]),
          place(rod(0.008, 0.014, 0.7, 8), [2.12, -0.08, -0.42], [Math.PI / 2, 0, 0]),
          // Hinge at the root.
          place(rod(0.1, 0.1, 0.62, 20), [-0.02, 0.0, 0.0], [Math.PI / 2, 0, 0]),
          place(rod(0.045, 0.045, 0.5, 12), [0.62, -0.13, -0.2], [Math.PI / 2, 0, 0]),
        ]),
        steel
      ),
      join(
        flip([
          place(block(0.16, 0.05, 0.62, 0.015), [0.62, -0.1, -0.2]),
          ...[0, 1, 2, 3].map((i) => place(block(0.3, 0.014, 0.03, 0.004), [0.4, 0.105, -0.12 - i * 0.055], [0.4, 0, -0.03])),
        ]),
        black
      )
    );
    const edge = (x0: number, z0: number, x1: number, z1: number, y: number, thickness: number) => {
      const length = Math.hypot(x1 - x0, z1 - z0);
      return place(block(length, thickness, 0.02, 0.005), [(x0 + x1) / 2, y, (z0 + z1) / 2], [0, -Math.atan2(z1 - z0, x1 - x0), 0]);
    };
    pivot.add(
      glowing(
        flip([
          edge(0.2, 0.7, 1.08, -0.055, -0.018, 0.03),
          edge(1.16, -0.13, 1.92, -0.8, -0.055, 0.022),
          edge(0.84, 0.05, 0.84, -0.5, upper(0) - 0.02, 0.02),
        ]),
        strip
      )
    );
    const tip = join(flip([place(ball(0.035, 12), [2.12, -0.08, -1.56])]), strip, false);
    tip.layers.enable(GLOW_LAYER);
    pivot.add(tip);
    group.add(pivot);
    return { pivot, side };
  });

  // --- Side jets --------------------------------------------------------
  const jets = [1, -1].map((side) =>
    [
      [0.3, -0.06, 2.0],
      [0.56, -0.12, -0.95],
    ].map(([x, y, z]) => {
      steelParts.push(place(rod(0.045, 0.032, 0.09, 14), [side * (x + 0.03), y, z], [0, 0, side * -Math.PI / 2]));
      const jet = createFlame("#c9fbe6", 0);
      jet.group.position.set(side * (x + 0.07), y, z);
      jet.group.rotation.z = side * (Math.PI / 2);
      jet.group.scale.setScalar(0.04);
      group.add(jet.group);
      return jet;
    })
  );

  // --- Landing legs -----------------------------------------------------
  const legs = ([[0, -0.2, 1.72, 0], [0.44, -0.14, -1.05, 1], [-0.44, -0.14, -1.05, -1]] as const).map(
    ([x, y, z, side]) => {
      const pivot = new Group();
      pivot.position.set(x, y, z);
      const splay = side * 0.22;
      const strut = join(
        [
          place(rod(0.05, 0.045, 0.34, 14), [0, -0.16, 0]),
          place(rod(0.028, 0.028, 0.34, 12), [0, -0.4, 0]),
          place(rod(0.018, 0.018, 0.4, 8), [0, -0.24, 0.1], [0.45, 0, 0]),
        ],
        steel
      );
      const foot = join(
        [
          place(lathe([[0.001, 0.05], [0.05, 0.045], [0.12, 0.01], [0.13, -0.02], [0.001, -0.025]], 24), [0, -0.58, 0]),
          place(ball(0.045, 14), [0, -0.54, 0]),
        ],
        dark
      );
      pivot.add(strut, foot);
      pivot.rotation.z = splay;
      group.add(pivot);
      return { pivot, foldedY: y + 0.52, openY: y };
    }
  );

  group.add(
    join(darkParts, dark),
    join(lightParts, light),
    join(blackParts, black),
    join(steelParts, steel),
    glassMesh,
    glowing(stripParts, strip)
  );
  // A small capsule-shaped sensor under the nose, for the scanning beam.
  const sensor = glowing([place(capsule(0.03, 0.08, 12), [0, -0.26, 1.35], [Math.PI / 2, 0, 0])], strip);
  group.add(sensor);

  markSolid(group);

  return {
    group,
    triangles: countTriangles(group),
    /** Where the scanning beam leaves the ship, in ship space. */
    beamFrom: sensor,
    update(pose: ShipPose, time: number, sparkSize: number) {
      for (const { pivot, side } of wings) {
        const folded = 1 - pose.wings;
        pivot.rotation.y = side * folded * 0.42;
        pivot.rotation.z = side * (0.07 - folded * 0.34);
      }
      for (const { pivot, flame, heat } of nozzles) {
        pivot.rotation.set(pose.steerX, pose.steerY, 0);
        flame.update(time, (2.6 + pose.thrust * 9) * (1 + Math.sin(time * 13) * 0.05), pose.engines * (0.75 + pose.thrust * 0.6), sparkSize);
        heat.color.set(AMBER).multiplyScalar(0.12 + pose.engines * (1 + pose.thrust * 0.7));
      }
      const power = [pose.jetRight, pose.jetLeft];
      jets.forEach((pair, i) =>
        pair.forEach((jet) => jet.update(time, 5 + power[i] * 5, power[i], 0))
      );
      for (const { pivot, foldedY, openY } of legs) {
        pivot.visible = pose.legs > 0.02;
        pivot.position.y = foldedY + (openY - foldedY) * pose.legs;
      }
    },
  };
}

/** Solid parts hide the glow of what is behind them. */
export function markSolid(root: Object3D) {
  root.traverse((object) => {
    if (object instanceof Mesh && !object.material.transparent) object.layers.enable(SOLID_LAYER);
  });
}
