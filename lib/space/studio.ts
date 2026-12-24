import {
  BackSide,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type WebGLRenderer,
} from "three";

/** What the metal reflects: a dark room with large soft lamps, built in code. */
export function createEnvironment(gl: WebGLRenderer) {
  const room = new Scene();
  const lamp = (
    [r, g, b]: [number, number, number],
    width: number,
    height: number,
    [x, y, z]: [number, number, number]
  ) => {
    const mesh = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({ color: new Color(r, g, b), side: DoubleSide, toneMapped: false })
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  room.add(
    new Mesh(
      new SphereGeometry(20, 24, 16),
      new MeshBasicMaterial({ color: new Color(0.035, 0.045, 0.06), side: BackSide, toneMapped: false })
    )
  );
  lamp([11, 11.4, 12], 7, 4.5, [-8, 8, 6]); // key, top left
  lamp([2.4, 2.6, 3], 2, 11, [11, 2, 5]); // tall strip, right
  lamp([1.4, 1.5, 1.7], 12, 1, [0, 1, 12]); // thin line in front
  lamp([0.3, 3.4, 2.2], 10, 2.4, [4, 5, -11]); // green, behind
  lamp([0.35, 0.4, 0.5], 14, 14, [0, -10, 0]); // weak bounce from below

  const generator = new PMREMGenerator(gl);
  const target = generator.fromScene(room, 0.02);
  generator.dispose();
  room.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
  return target;
}

/** Key from the top left with shadows, soft fill, green rim from behind. */
export function createLights(shadows: boolean) {
  const group = new Group();
  const key = new DirectionalLight("#fff6ea", 3.1);
  key.position.set(-700, 900, 900);
  key.castShadow = shadows;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3.5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.9;
  const fill = new HemisphereLight("#c9d8ea", "#1a222c", 0.55);
  const rim = new DirectionalLight("#34d399", 2.3);
  rim.position.set(500, 420, -900);
  group.add(key, key.target, fill, rim);

  return {
    group,
    /** Fits the shadow to the visible area, in pixels. */
    setSize(width: number, height: number) {
      const camera = key.shadow.camera;
      const reach = Math.max(width, height) / 2 + 80;
      camera.left = -reach;
      camera.right = reach;
      camera.top = camera.right * 0.85;
      camera.bottom = -camera.right * 0.85;
      camera.near = 100;
      camera.far = 3200;
      camera.updateProjectionMatrix();
    },
    dispose() {
      key.dispose();
      rim.dispose();
    },
  };
}
