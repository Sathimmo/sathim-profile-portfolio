import {
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  Mesh,
} from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Shape helpers shared by the ship and the robot. */

export type Point = [number, number, number];

const signedPower = (value: number, power: number) =>
  Math.sign(value) * Math.pow(Math.abs(value), power);

/** A sheet of points (rows x columns) as triangles. */
export function sheet(rows: Point[][], closed = false): BufferGeometry {
  const columns = rows[0].length;
  const positions = rows.flat().flat();
  const index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < (closed ? columns : columns - 1); c++) {
      const next = (c + 1) % columns;
      const a = r * columns + c;
      const b = r * columns + next;
      const d = (r + 1) * columns + c;
      const e = (r + 1) * columns + next;
      index.push(a, d, b, b, d, e);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Sharp edges stay sharp, curved surfaces stay smooth. */
export const creased = (geometry: BufferGeometry, degrees = 32) =>
  toCreasedNormals(geometry, (degrees * Math.PI) / 180);

/**
 * Flat texture mapping from the side each triangle faces, so panels and bolts
 * keep one size on every part.
 */
export function boxMap(source: BufferGeometry, size: number, offset = 0): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  const position = geometry.getAttribute("position");
  const uv = new Float32Array(position.count * 2);
  const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    n.copy(b).sub(a).cross(c.sub(a));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    for (let k = 0; k < 3; k++) {
      a.fromBufferAttribute(position, i + k);
      const [u, v] = y >= x && y >= z ? [a.x, a.z] : x >= z ? [a.y, a.z] : [a.x, a.y];
      uv[(i + k) * 2] = u / size + offset;
      uv[(i + k) * 2 + 1] = v / size + offset * 1.7;
    }
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return geometry;
}

export function place(
  geometry: BufferGeometry,
  position: Point = [0, 0, 0],
  rotation: Point = [0, 0, 0],
  scale: Point = [1, 1, 1]
) {
  geometry.scale(...scale);
  geometry.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]);
  return geometry.translate(...position);
}

export function mirrorX(source: BufferGeometry): BufferGeometry {
  const geometry = source.clone().applyMatrix4(new Matrix4().makeScale(-1, 1, 1));
  // Mirroring turns triangles inside out: swap two corners of each.
  if (geometry.index) {
    const index = geometry.index.array;
    for (let i = 0; i < index.length; i += 3) {
      [index[i], index[i + 1]] = [index[i + 1], index[i]];
    }
  } else {
    for (const attribute of Object.values(geometry.attributes)) {
      const { array, itemSize } = attribute;
      for (let i = 0; i < attribute.count; i += 3) {
        for (let k = 0; k < itemSize; k++) {
          const p = i * itemSize + k;
          [array[p], array[p + itemSize]] = [array[p + itemSize], array[p]];
        }
      }
    }
  }
  return geometry;
}

/** One mesh from many parts that share a material. */
export function join(parts: BufferGeometry[], material: Material, shadows = true): Mesh {
  const plain = parts.map((part) => {
    const geometry = part.index ? part.toNonIndexed() : part;
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    if (!geometry.getAttribute("uv")) {
      const { count } = geometry.getAttribute("position");
      geometry.setAttribute("uv", new Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    return geometry;
  });
  const mesh = new Mesh(mergeGeometries(plain), material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  return mesh;
}

/** Spun around the y axis from [radius, height] pairs. */
/** Turned shape. The outside is found from the profile, so its order is free. */
export function lathe(profile: [number, number][], segments = 40, crease = 30) {
  const outline = [...profile, [0, profile[profile.length - 1][1]], [0, profile[0][1]]];
  const area = outline.reduce((sum, [r, y], i) => {
    const [r2, y2] = outline[(i + 1) % outline.length];
    return sum + r * y2 - r2 * y;
  }, 0);
  const points = (area < 0 ? [...profile].reverse() : profile).map(([r, y]) => new Vector2(r, y));
  return creased(new LatheGeometry(points, segments), crease);
}

export const rod = (radiusTop: number, radiusBottom: number, length: number, segments = 10) =>
  creased(new CylinderGeometry(radiusTop, radiusBottom, length, segments), 50);

export const capsule = (radius: number, length: number, segments = 16) =>
  new CapsuleGeometry(radius, length, 6, segments).toNonIndexed();

export const ball = (radius: number, segments = 24) =>
  new SphereGeometry(radius, segments, Math.round(segments * 0.7)).toNonIndexed();

export const tube = (points: Point[], radius: number, closed = false, steps = 40, sides = 8) =>
  new TubeGeometry(
    new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed),
    steps, radius, sides, closed
  ).toNonIndexed();

/** Extruded outline with a bevelled rim. Depth runs along z, centred. */
export function plate(outline: [number, number][], depth: number, bevel: number, steps = 2) {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  const geometry = new ExtrudeGeometry(shape, {
    depth: Math.max(depth - bevel * 2, 0.001),
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: steps,
    bevelOffset: -bevel,
    curveSegments: 6,
  });
  geometry.translate(0, 0, -depth / 2 + bevel);
  return creased(geometry, 25);
}

/** Box with bevelled edges. */
export const block = (width: number, height: number, depth: number, bevel = 0.012) =>
  plate(
    [[-width / 2, -height / 2], [width / 2, -height / 2], [width / 2, height / 2], [-width / 2, height / 2]],
    depth,
    Math.min(bevel, width / 3, height / 3, depth / 3)
  );

/** Rounded box / pebble: exponent 2 is an ellipsoid, higher is boxier. */
export function pebble(rx: number, ry: number, rz: number, exponent = 2.6, segments = 40) {
  const geometry = new SphereGeometry(1, segments, Math.round(segments * 0.7));
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    v.copy(pebblePoint(v, [1, 1, 1], exponent));
    position.setXYZ(i, v.x * rx, v.y * ry, v.z * rz);
    v.set(
      signedPower(v.x, exponent - 1) / rx,
      signedPower(v.y, exponent - 1) / ry,
      signedPower(v.z, exponent - 1) / rz
    ).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry.toNonIndexed();
}

/** Where a ray from the middle leaves a pebble. */
export function pebblePoint(direction: Vector3, [rx, ry, rz]: Point, exponent: number) {
  const reach =
    Math.abs(direction.x / rx) ** exponent +
    Math.abs(direction.y / ry) ** exponent +
    Math.abs(direction.z / rz) ** exponent;
  return direction.clone().multiplyScalar(reach ** (-1 / exponent));
}

/** Outline of a hull: half width, height above and below its middle line. */
export type Section = {
  z: number;
  width: number;
  top: number;
  bottom: number;
  y: number;
  /** 2 is round, 4 is nearly square. */
  square: number;
};

/** Smooth hull through a few sections. */
export function createHull(sections: Section[]) {
  const keys = ["width", "top", "bottom", "y", "square"] as const;
  const first = sections[0].z;
  const last = sections[sections.length - 1].z;

  const at = (z: number): Section => {
    let i = 0;
    while (i < sections.length - 2 && (z - sections[i + 1].z) * (last - first) > 0) i++;
    const [p0, p1, p2, p3] = [i - 1, i, i + 1, i + 2].map(
      (k) => sections[Math.min(Math.max(k, 0), sections.length - 1)]
    );
    const t = Math.min(Math.max((z - p1.z) / (p2.z - p1.z), 0), 1);
    const result = { z } as Section;
    for (const key of keys) {
      const slope1 = ((p2[key] - p0[key]) / (p2.z - p0.z || 1)) * (p2.z - p1.z);
      const slope2 = ((p3[key] - p1[key]) / (p3.z - p1.z || 1)) * (p2.z - p1.z);
      const [t2, t3] = [t * t, t * t * t];
      result[key] =
        (2 * t3 - 3 * t2 + 1) * p1[key] + (t3 - 2 * t2 + t) * slope1 +
        (-2 * t3 + 3 * t2) * p2[key] + (t3 - t2) * slope2;
    }
    return result;
  };

  /** Angle 0 is the right side, 90 degrees is the top. */
  const point = (z: number, angle: number, lift = 0): Point => {
    const s = at(z);
    const [c, n] = [Math.cos(angle), Math.sin(angle)];
    const power = 2 / s.square;
    return [
      (s.width + lift) * signedPower(c, power),
      s.y + (n > 0 ? s.top + lift : s.bottom + lift) * signedPower(n, power),
      z,
    ];
  };

  const body = (rings: number, sides: number) => {
    const rows = Array.from({ length: rings + 1 }, (_, r) => {
      const z = first + ((last - first) * r) / rings;
      return Array.from({ length: sides }, (_, k) => point(z, (k / sides) * Math.PI * 2));
    });
    const middle = (z: number): Point[] => Array(sides).fill([0, at(z).y, z]);
    return creased(sheet([middle(first), ...rows, middle(last)], true), 34);
  };

  /**
   * An armour plate lying on the hull. `lean` slides an end along z with
   * distance from the top, which gives slanted, angular seams.
   */
  const armour = (o: {
    z: [number, number];
    angle: [number, number];
    lift: number;
    lean?: [number, number];
    rings?: number;
    sides?: number;
  }) => {
    const { rings = 14, sides = 12, lean = [0, 0] } = o;
    const [from, to] = o.angle.map((degrees) => (degrees * Math.PI) / 180);
    const bevel = Math.min(o.lift * 0.6, 0.02);
    const spot = (r: number, k: number, lift: number): Point => {
      const angle = from + (to - from) * k;
      const slide = Math.abs(Math.cos(angle));
      const z0 = o.z[0] + lean[0] * slide;
      const z1 = o.z[1] + lean[1] * slide;
      return point(z0 + (z1 - z0) * r, angle, lift);
    };
    const edge = 0.02;
    const steps = (count: number) => [
      0, 0,
      ...Array.from({ length: count + 1 }, (_, i) => edge + ((1 - 2 * edge) * i) / count),
      1, 1,
    ];
    const rs = steps(rings);
    const ks = steps(sides);
    // Outer ring sunk in the hull, then the bevel, then the flat face.
    const level = (i: number, length: number) =>
      i === 0 || i === length - 1 ? -0.05 : i === 1 || i === length - 2 ? o.lift - bevel : o.lift;
    const rows = rs.map((r, i) =>
      ks.map((k, j) => spot(r, k, Math.min(level(i, rs.length), level(j, ks.length))))
    );
    return creased(sheet(rows), 22);
  };

  return { at, point, body, armour };
}

/** A wing from stations along its span. Chord runs along z, thickness along y. */
export type Station = { x: number; front: number; back: number; thick: number; y: number };

export function wing(stations: Station[], detail = 7) {
  // Upper half of a flat, sharp-nosed profile.
  const profile = Array.from({ length: detail + 1 }, (_, i) => {
    const t = i / detail;
    const eased = t * t * (3 - 2 * t);
    return [eased, Math.min(1, 3.2 * eased ** 0.75) * Math.min(1, (1 - eased) * 2.6 + 0.16)];
  });
  const rows = stations.map(({ x, front, back, thick, y }) => [
    ...profile.map(([t, h]): Point => [x, y + (h * thick) / 2, front + (back - front) * t]),
    ...profile
      .slice()
      .reverse()
      .map(([t, h]): Point => [x, y - (h * thick) / 2, front + (back - front) * t]),
  ]);
  const cap = (row: Point[]) => {
    const middle: Point = [row[0][0], row[0][1], (row[0][2] + row[detail][2]) / 2];
    return row.map(() => middle);
  };
  return creased(sheet([cap(rows[0]), ...rows, cap(rows[rows.length - 1])], true), 28);
}

export function mirrored(parts: BufferGeometry[]) {
  return [...parts, ...parts.map(mirrorX)];
}

export function countTriangles(root: { traverse(callback: (o: unknown) => void): void }) {
  let total = 0;
  root.traverse((object) => {
    const { geometry } = object as Partial<Mesh>;
    if (geometry) total += (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
  });
  return Math.round(total);
}
