import {
  type BufferGeometry,
  Color,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  type Texture,
  Vector3,
} from "three";
import { GLOW_LAYER } from "../glow";
import { createFlame } from "./flame";
import {
  ball,
  block,
  capsule,
  countTriangles,
  creased,
  join,
  lathe,
  mirrored,
  pebble,
  pebblePoint,
  place,
  type Point,
  rod,
  sheet,
  tube,
} from "./shapes";
import { markSolid } from "./ship";

const GREEN = "#34d399";

/** One arm: where its two halves point (robot space) and what the hand does. */
export type ArmPose = {
  upper: Vector3;
  fore: Vector3;
  /** Turn of the hand around the forearm. */
  twist: number;
  /** 0 open, 1 fist: index finger, other fingers, thumb. */
  index: number;
  fingers: number;
  thumb: number;
};

export type RobotPose = {
  headYaw: number;
  headPitch: number;
  headRoll: number;
  eyeX: number;
  eyeY: number;
  /** 1 open, 0 shut. */
  eyes: number;
  /** 0 round eyes, 1 happy curved eyes. */
  smile: number;
  left: ArmPose;
  right: ArmPose;
  thrust: number;
};

export const restArm = (side: 1 | -1): ArmPose => ({
  upper: new Vector3(side * 0.42, -0.9, 0.08).normalize(),
  fore: new Vector3(side * 0.16, -0.72, 0.62).normalize(),
  twist: side * -1.2,
  index: 0.3,
  fingers: 0.42,
  thumb: 0.3,
});

export type Robot = ReturnType<typeof createRobot>;

const HEAD: Point = [0.62, 0.5, 0.52];
const HEAD_SHAPE = 2.7;

/** Original floating helper robot. Faces +z, about 2.75 tall. */
export function createRobot(quality: "high" | "low" = "high") {
  const group = new Group();
  const fine = quality === "high";
  const smooth = fine ? 44 : 28;
  const white = new MeshPhysicalMaterial({
    color: "#d9dee2",
    roughness: 0.24,
    metalness: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.14,
  });
  const grey = new MeshPhysicalMaterial({
    color: "#7d868f",
    roughness: 0.36,
    metalness: 0.85,
    clearcoat: 0.3,
    side: DoubleSide,
  });
  const dark = new MeshStandardMaterial({ color: "#22282e", roughness: 0.42, metalness: 0.8, side: DoubleSide });
  const glass = new MeshPhysicalMaterial({
    color: "#04070a",
    roughness: 0.07,
    metalness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.3,
  });
  const light = new MeshBasicMaterial({ color: new Color(GREEN).multiplyScalar(0.86), toneMapped: false, side: DoubleSide });
  const glowing = (parts: BufferGeometry[]) => {
    const mesh = join(parts, light, false);
    mesh.layers.enable(GLOW_LAYER);
    return mesh;
  };

  /** Rounded patch that follows the front of the head. x, y in radians. */
  const patch = (rx: number, ry: number, square: number, lift: (r: number) => number, x = 0, y = 0) => {
    const rings = 12;
    const around = 44;
    const rows = Array.from({ length: rings + 1 }, (_, i) => {
      const r = i / rings;
      return Array.from({ length: around }, (_, k): Point => {
        const a = (k / around) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const u = Math.sign(c) * Math.abs(c) ** (2 / square) * r * rx + x;
        const v = Math.sign(s) * Math.abs(s) ** (2 / square) * r * ry + y;
        const direction = new Vector3(Math.sin(u) * Math.cos(v), Math.sin(v), Math.cos(u) * Math.cos(v));
        const p = pebblePoint(direction, HEAD, HEAD_SHAPE).multiplyScalar(lift(r));
        return [p.x, p.y, p.z];
      });
    });
    return creased(sheet(rows, true), 50);
  };

  // --- Body: an egg that narrows into the jet ---------------------------
  const body = new Group();
  group.add(body);
  const shell = place(
    lathe([
      ...Array.from({ length: 16 }, (_, i): [number, number] => {
        const a = 0.01 + (i / 15) * (Math.PI / 2 - 0.01);
        return [0.492 * Math.sin(a) ** 0.86, 0.02 - 0.48 * (1 - Math.cos(a))];
      }),
      [0.488, -0.475], [0.472, -0.485], [0.472, -0.515], [0.484, -0.525],
      ...Array.from({ length: 12 }, (_, i): [number, number] => [
        0.27 + 0.219 * Math.cos((i / 11) * 1.42), -0.535 - (i / 11) * 0.44,
      ]),
      [0.28, -0.985],
    ], smooth, 32),
    [0, 0, 0], [0, 0, 0], [1, 1, 0.88]
  );
  const hips = place(
    lathe([[0.285, -0.98], [0.25, -1.0], [0.25, -1.04], [0.27, -1.055], [0.235, -1.13], [0.16, -1.2], [0.14, -1.2], [0.12, -1.08]], smooth, 28),
    [0, 0, 0], [0, 0, 0], [1, 1, 0.9]
  );
  body.add(
    join([shell], white),
    join(
      [
        hips,
        place(rod(0.476, 0.476, 0.03, smooth), [0, -0.5, 0], [0, 0, 0], [1, 1, 0.88]),
        ...[0, 1, 2, 3].map((i) => place(block(0.26, 0.022, 0.02, 0.006), [0, -0.19 - i * 0.05, -0.502])),
        // Neck rings.
        ...[0.05, 0.095, 0.14].map((y, i) => place(lathe([[0.1, -0.018], [0.135 - i * 0.008, 0], [0.1, 0.018]], 28, 60), [0, y, 0])),
        ...mirrored([place(rod(0.128, 0.14, 0.12, 32), [0.455, -0.2, 0], [0, 0, Math.PI / 2])]),
      ],
      dark
    ),
    join(
      [
        // Ring around the chest light, and two small bolts.
        place(lathe([[0.1, -0.03], [0.128, 0.0], [0.122, 0.022], [0.098, 0.026], [0.088, 0.0]], 36), [0, -0.27, 0.425], [Math.PI / 2 - 0.12, 0, 0]),
        ...mirrored([place(rod(0.017, 0.017, 0.02, 14), [0.2, -0.42, 0.392], [Math.PI / 2, 0, 0])]),
        // Pack on the back with cooling slots.
        place(block(0.4, 0.34, 0.16, 0.05), [0, -0.27, -0.42]),
      ],
      grey
    ),
    glowing([
      place(lathe([[0.001, 0.02], [0.05, 0.018], [0.085, 0.004]], 32), [0, -0.27, 0.425], [Math.PI / 2 - 0.12, 0, 0]),
      place(lathe([[0.252, -0.012], [0.262, 0], [0.252, 0.012]], smooth), [0, -1.02, 0], [0, 0, 0], [1, 1, 0.9]),
    ])
  );
  const jet = createFlame("#7df0c4", fine ? 26 : 0);
  jet.group.position.y = -1.13;
  jet.group.scale.setScalar(0.13);
  body.add(jet.group);

  // --- Head -------------------------------------------------------------
  const neck = new Group();
  neck.position.y = 0.17;
  group.add(neck);
  const head = new Group();
  head.position.y = 0.46;
  neck.add(head);
  const visor = (r: number) => 1.012 + 0.012 * (1 - r * r) - (r > 0.95 ? 0.03 : 0);
  const rim = Array.from({ length: 48 }, (_, k): Point => {
    const a = (k / 48) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const u = Math.sign(c) * Math.abs(c) ** (2 / 3.4) * 0.93;
    const v = Math.sign(s) * Math.abs(s) ** (2 / 3.4) * 0.6 - 0.04;
    const p = pebblePoint(
      new Vector3(Math.sin(u) * Math.cos(v), Math.sin(v), Math.cos(u) * Math.cos(v)), HEAD, HEAD_SHAPE
    ).multiplyScalar(1.0);
    return [p.x, p.y, p.z];
  });
  head.add(
    join([pebble(...HEAD, HEAD_SHAPE, fine ? 56 : 32)], white),
    join([patch(0.92, 0.59, 3.4, visor, 0, -0.04)], glass),
    join([
      tube(rim, 0.022, true, 120, 8),
      ...mirrored([
        place(lathe([[0.001, 0.1], [0.11, 0.095], [0.15, 0.06], [0.17, 0]], 32), [0.585, -0.02, 0], [0, 0, -Math.PI / 2]),
      ]),
      place(lathe([[0.075, 0], [0.06, 0.035], [0.03, 0.05]], 24), [0.22, 0.475, -0.05], [0, 0, -0.18]),
    ], dark),
    join([
      ...mirrored([
        place(lathe([[0.17, 0], [0.19, 0.012], [0.19, 0.045], [0.165, 0.055]], 32), [0.57, -0.02, 0], [0, 0, -Math.PI / 2]),
      ]),
      place(rod(0.011, 0.018, 0.26, 12), [0.25, 0.63, -0.05], [0, 0, -0.18]),
    ], grey),
    glowing([
      place(ball(0.05, 22), [0.277, 0.785, -0.05]),
      ...mirrored([place(lathe([[0.075, 0.1], [0.085, 0.108], [0.095, 0.1]], 32), [0.585, -0.02, 0], [0, 0, -Math.PI / 2])]),
    ])
  );
  // Thin seam over the top of the head.
  head.add(
    join([
      tube(
        Array.from({ length: 22 }, (_, i): Point => {
          const a = 0.68 + (i / 21) * 3.4;
          const p = pebblePoint(new Vector3(0, Math.sin(a), Math.cos(a)), HEAD, HEAD_SHAPE);
          return [0, p.y, p.z];
        }),
        0.007, false, 60, 6
      ),
    ], grey)
  );

  // Each eye turns around the middle of the head, so it stays on the glass.
  const eyes = [-1, 1].map((side) => {
    const pivot = new Group();
    const mount = new Group();
    const round = glowing([place(pebble(0.088, 0.13, 0.03, 2.3, 26), [0, 0, 0])]);
    const happy = glowing([
      tube(
        Array.from({ length: 9 }, (_, i): Point => {
          const a = Math.PI * (0.1 + (0.8 * i) / 8);
          return [Math.cos(a) * 0.1, Math.sin(a) * 0.1 - 0.05, 0];
        }),
        0.024, false, 20, 8
      ),
    ]);
    mount.add(round, happy);
    pivot.add(mount);
    head.add(pivot);
    return { pivot, mount, round, happy, side };
  });

  // --- Arms -------------------------------------------------------------
  const down = new Vector3(0, -1, 0);
  const finger = (length: number, radius: number) => {
    const root = new Group();
    const middle = new Group();
    middle.position.y = -length * 0.52;
    root.add(
      join([place(capsule(radius, length * 0.4, 12), [0, -length * 0.26, 0])], white),
      join([ball(radius * 1.12, 12)], dark),
      middle
    );
    middle.add(
      join([place(capsule(radius * 0.92, length * 0.34, 12), [0, -length * 0.24, 0])], white),
      join([ball(radius * 1.05, 12)], dark)
    );
    return { root, middle };
  };

  const arm = (side: 1 | -1) => {
    const shoulder = new Group();
    shoulder.position.set(side * 0.56, -0.2, 0);
    body.add(shoulder);
    shoulder.add(
      join([ball(0.115, 26)], dark),
      join([
        place(lathe([
          ...Array.from({ length: 10 }, (_, i): [number, number] => {
            const a = 0.01 + (i / 9) * 1.75;
            return [0.158 * Math.sin(a), 0.152 * Math.cos(a)];
          }),
          [0.14, -0.03], [0.135, 0],
        ], 34, 50), [0, 0.012, 0]),
        place(lathe([[0.062, 0], [0.084, -0.02], [0.088, -0.18], [0.07, -0.21], [0.05, -0.2]], 28), [0, -0.12, 0]),
      ], white),
      join([place(rod(0.045, 0.045, 0.4, 16), [0, -0.22, 0])], grey)
    );
    const elbow = new Group();
    elbow.position.y = -0.4;
    shoulder.add(elbow);
    elbow.add(
      join([
        ball(0.085, 24),
        place(lathe([[0.065, 0], [0.078, -0.015], [0.078, -0.03], [0.05, -0.04]], 24), [0, -0.405, 0]),
      ], dark),
      join([place(rod(0.05, 0.05, 0.19, 24), [0, 0, 0], [0, 0, Math.PI / 2])], grey),
      join([place(lathe([[0.05, -0.05], [0.07, -0.062], [0.082, -0.1], [0.096, -0.16], [0.107, -0.22], [0.112, -0.29], [0.108, -0.35], [0.095, -0.385], [0.06, -0.392]], 32, 40), [0, 0, 0])], white),
      glowing([place(lathe([[0.112, -0.305], [0.119, -0.315], [0.119, -0.327], [0.112, -0.337]], 32), [0, 0, 0])])
    );
    const hand = new Group();
    hand.position.y = -0.45;
    elbow.add(hand);
    hand.add(
      join([place(pebble(0.1, 0.105, 0.056, 2.8, 26), [0, -0.09, 0])], white),
      join([place(pebble(0.075, 0.075, 0.02, 2.8, 18), [0, -0.09, 0.048])], grey),
      join([place(ball(0.055, 18), [0, 0, 0])], dark)
    );
    const fingers = [-0.068, 0.0, 0.068].map((x, i) => {
      const part = finger(i === 0 ? 0.2 : 0.23, 0.029);
      part.root.position.set(x * -side, -0.18, 0.004);
      part.root.rotation.z = x * -side * 1.6;
      hand.add(part.root);
      return part;
    });
    const thumb = finger(0.16, 0.03);
    thumb.root.position.set(-side * 0.095, -0.075, 0.015);
    thumb.root.rotation.z = -side * 0.95;
    hand.add(thumb.root);
    return { shoulder, elbow, hand, fingers, thumb, side };
  };
  const arms = { left: arm(1), right: arm(-1) };

  markSolid(group);

  const gaze = new Quaternion();
  const forward = new Vector3();
  const upperTurn = new Quaternion();
  const foreTurn = new Quaternion();
  const applyArm = (part: ReturnType<typeof arm>, pose: ArmPose) => {
    upperTurn.setFromUnitVectors(down, pose.upper);
    foreTurn.setFromUnitVectors(down, pose.fore);
    part.shoulder.quaternion.copy(upperTurn);
    part.elbow.quaternion.copy(upperTurn).invert().multiply(foreTurn);
    part.hand.rotation.y = pose.twist;
    part.fingers.forEach(({ root, middle }, i) => {
      // The first finger is the one next to the thumb.
      const curl = i === 2 ? pose.index : pose.fingers;
      root.rotation.x = -curl * 1.45;
      middle.rotation.x = -curl * 1.6;
    });
    part.thumb.root.rotation.x = -pose.thumb * 0.9;
    part.thumb.middle.rotation.x = -pose.thumb * 1.0;
  };

  return {
    group,
    triangles: countTriangles(group),
    shoulders: { left: arms.left.shoulder, right: arms.right.shoulder },
    update(pose: RobotPose, time: number, sparkSize: number) {
      neck.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll, "YXZ");
      for (const { pivot, mount, round, happy, side } of eyes) {
        pivot.rotation.set(0.05 - pose.eyeY * 0.13, side * 0.36 + pose.eyeX * 0.17, 0, "YXZ");
        // Slide the eye over the curved glass.
        gaze.setFromEuler(pivot.rotation);
        mount.position.z = pebblePoint(forward.set(0, 0, 1).applyQuaternion(gaze), HEAD, HEAD_SHAPE).length() * 1.035;
        mount.rotation.y = -side * 0.2;
        round.visible = pose.smile < 0.5;
        happy.visible = !round.visible;
        round.scale.y = MathUtils.lerp(0.07, 1, pose.eyes);
      }
      applyArm(arms.left, pose.left);
      applyArm(arms.right, pose.right);
      jet.update(time, 3.2 + pose.thrust * 5, 0.7 + pose.thrust * 0.5, sparkSize);
    },
  };
}

export function disposeModel(root: Group) {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const value of Object.values(object.material)) {
      if (value && typeof value === "object" && "isTexture" in value) (value as Texture).dispose();
    }
    object.material.dispose();
  });
}
