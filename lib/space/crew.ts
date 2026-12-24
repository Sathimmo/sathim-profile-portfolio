import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { GLOW_LAYER } from "./glow";
import { createRobot, disposeModel } from "./models/robot";
import { createMeteor } from "./models/meteor";
import { ball, creased, join, lathe, place, plate } from "./models/shapes";
import { createShip, markSolid } from "./models/ship";
import type { Stage } from "./stage";

/** Distance from the camera to the plane where one unit is one CSS pixel. */
export const CAMERA_DISTANCE = 1600;

/** Eight-sided metal platform with lights, about 7 wide. */
function createPlatform() {
  const group = new Group();
  const outline = (radius: number): [number, number][] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      return [Math.cos(a) * radius, Math.sin(a) * radius * 0.8];
    });
  const flat = (radius: number, depth: number, bevel: number, y: number) =>
    place(plate(outline(radius), depth, bevel), [0, y, 0], [-Math.PI / 2, 0, 0]);
  const deck = new MeshStandardMaterial({ color: "#3a4249", roughness: 0.5, metalness: 0.85 });
  const edge = new MeshStandardMaterial({ color: "#7d868e", roughness: 0.35, metalness: 0.95 });
  const lights = new MeshBasicMaterial({ color: "#34d399", toneMapped: false });
  const ring = new MeshBasicMaterial({ color: "#1f5a48", toneMapped: false, side: DoubleSide });
  const lamps = join(
    outline(3.05).map(([x, z]) => place(ball(0.07, 12), [x, 0.03, z])),
    lights,
    false
  );
  lamps.layers.enable(GLOW_LAYER);
  group.add(
    join([flat(3.3, 0.16, 0.05, -0.12)], edge),
    join([flat(2.75, 0.1, 0.03, -0.045)], deck),
    join([creased(flat(2.2, 0.5, 0.12, -0.45), 25)], deck),
    join([place(lathe([[1.5, 0], [1.56, 0]], 56), [0, 0.012, 0], [0, 0, 0], [1, 1, 0.8])], ring, false),
    lamps
  );
  return {
    group,
    update(landed: boolean, delta: number) {
      const goal = landed ? 1 : 0.22;
      lights.userData.power = (lights.userData.power ?? goal) + (goal - (lights.userData.power ?? goal)) * Math.min(1, delta * 4);
      lights.color.set("#34d399").multiplyScalar(lights.userData.power);
    },
  };
}

const dustVertex = /* glsl */ `
  attribute vec3 seed;
  uniform float uTime;
  uniform float uSize;
  varying float vFade;
  void main() {
    float life = 1.3 + seed.y * 0.9;
    float t = clamp(uTime / life, 0.0, 1.0);
    float out_ = 1.0 - pow(1.0 - t, 2.6);
    float angle = seed.x * 6.2832;
    float reach = 0.5 + out_ * (1.6 + seed.z * 1.9);
    vec3 p = vec3(cos(angle) * reach, 0.05 + out_ * seed.y * 0.55, sin(angle) * reach * 0.8);
    vFade = (1.0 - t) * smoothstep(0.0, 0.06, t);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.35 + seed.z * 0.5 + out_ * 0.8);
  }
`;
const dustFragment = /* glsl */ `
  varying float vFade;
  void main() {
    float soft = 1.0 - smoothstep(0.0, 0.5, distance(gl_PointCoord, vec2(0.5)));
    gl_FragColor = vec4(vec3(0.52, 0.56, 0.6), soft * soft * vFade * 0.34);
  }
`;

function createDust(count: number) {
  const seeds = new Float32Array(count * 3).map(() => Math.random());
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("seed", new BufferAttribute(seeds, 3));
  const material = new ShaderMaterial({
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    uniforms: { uTime: { value: 0 }, uSize: { value: 30 } },
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** A soft cone of light from the ship to the card it scans. */
function createBeam() {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(9), 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("along", new BufferAttribute(new Float32Array([0, 1, 1]), 1));
  const material = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float along;
      varying float vAlong;
      void main() {
        vAlong = along;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uPower;
      varying float vAlong;
      void main() {
        gl_FragColor = vec4(uColor, uPower * mix(0.75, 0.22, vAlong));
        #include <colorspace_fragment>
      }
    `,
    uniforms: { uColor: { value: new Color("#34d399") }, uPower: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, position, material };
}

/** The ship, the robot and the platform, placed where the stage wants them. */
export function createCrew(stage: Stage, quality: "high" | "low") {
  const group = new Group();
  const ship = createShip(quality);
  const robot = createRobot(quality);
  const platform = createPlatform();
  const dust = createDust(quality === "high" ? 90 : 50);
  const beam = createBeam();
  const meteor = quality === "high" ? createMeteor() : null;
  markSolid(platform.group);
  platform.group.add(dust);
  group.add(ship.group, robot.group, platform.group, beam.mesh);
  if (meteor) {
    markSolid(meteor.group);
    group.add(meteor.group, meteor.shots);
  }

  const turn = new Euler();
  const facing = new Quaternion();
  const own = new Quaternion();
  const from = new Vector3();
  let time = 0;

  /** Turns an object to face the camera from wherever it is on the screen. */
  const pose = (object: Group, x: number, y: number, pitch: number, yaw: number, roll: number, near = 0) => {
    turn.set(Math.atan2(y, CAMERA_DISTANCE), -Math.atan2(x, CAMERA_DISTANCE), 0, "YXZ");
    facing.setFromEuler(turn);
    own.setFromEuler(turn.set(pitch, yaw, roll, "XYZ"));
    // Nearer to the camera but the same size and place on the screen.
    const shrink = 1 - near / CAMERA_DISTANCE;
    object.position.set(x * shrink, y * shrink, near);
    object.quaternion.copy(facing).multiply(own);
  };

  return {
    group,
    triangles: ship.triangles + robot.triangles,
    get visible() {
      return ship.group.visible || robot.group.visible || platform.group.visible;
    },
    update(delta: number, width: number, height: number, dpr: number) {
      time += delta;
      const { view } = stage;
      const toX = (x: number) => x - width / 2;
      const toY = (y: number) => height / 2 - y;

      ship.group.visible = view.ship.visible;
      if (view.ship.visible) {
        const { x, y, scale, tilt, heading, roll } = view.ship;
        const near = view.ship.front * 260;
        pose(ship.group, toX(x), toY(y), tilt, heading, roll, near);
        ship.group.scale.setScalar(scale * (1 - near / CAMERA_DISTANCE));
        ship.update(view.ship.pose, time, scale * 0.055 * dpr);
      }

      robot.group.visible = view.robot.visible;
      if (view.robot.visible) {
        const { x, y, scale, yaw, pitch, roll } = view.robot;
        pose(robot.group, toX(x), toY(y), pitch, yaw, roll);
        robot.group.scale.setScalar(scale);
        robot.update(view.robot.pose, time, scale * 0.045 * dpr);
      }

      meteor?.update(view.hunt, time, width, height, dpr);

      const { pad } = view;
      platform.group.visible = pad !== null && pad.y > -120 && pad.y < height + 160;
      if (pad && platform.group.visible) {
        pose(platform.group, toX(pad.x), toY(pad.y), 0.35, 0, 0);
        platform.group.scale.setScalar(pad.scale);
        platform.update(view.landed, delta);
        dust.visible = view.dust >= 0 && view.dust < 2.4;
        dust.material.uniforms.uTime.value = Math.max(view.dust, 0);
        dust.material.uniforms.uSize.value = pad.scale * 0.95 * dpr;
      }

      beam.mesh.visible = view.beam !== null && ship.group.visible;
      if (view.beam && beam.mesh.visible) {
        ship.beamFrom.getWorldPosition(from);
        const x = toX(view.beam.x);
        const y = toY(view.beam.y);
        const spread = CAMERA_DISTANCE / (CAMERA_DISTANCE - from.z);
        beam.position.setXYZ(0, from.x * spread, from.y * spread, 0);
        beam.position.setXYZ(1, x, y + 30, 0);
        beam.position.setXYZ(2, x, y - 30, 0);
        beam.position.needsUpdate = true;
        beam.material.uniforms.uPower.value = view.beam.strength;
      }
    },
    dispose() {
      disposeModel(group);
    },
  };
}


