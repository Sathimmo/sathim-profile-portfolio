import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { seededRandom } from "../sky";

/**
 * Hull plating drawn in code: panel lines, bolts, vents and worn edges, as a
 * colour, a normal and a roughness map that all line up and repeat.
 */
export function createHullMaps(size = 1024) {
  const random = seededRandom(4242);
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    return [canvas, canvas.getContext("2d", { willReadFrequently: true })!] as const;
  };
  const [colorCanvas, color] = layer();
  const [heightCanvas, height] = layer();
  const [roughCanvas, rough] = layer();
  const grey = (value: number, alpha = 1) => `rgba(${value},${value},${value},${alpha})`;
  const unit = size / 1024;

  color.fillStyle = grey(215);
  height.fillStyle = grey(128);
  // Roughness lives in the green channel, metalness in the blue one.
  rough.fillStyle = "rgb(0,110,235)";
  for (const context of [color, height, rough]) context.fillRect(0, 0, size, size);

  type Rect = { x: number; y: number; w: number; h: number };
  const panels: Rect[] = [];
  const split = (rect: Rect, depth: number) => {
    const { x, y, w, h } = rect;
    if (depth === 0 || (depth < 3 && random() < 0.16) || Math.max(w, h) < 90 * unit) {
      panels.push(rect);
      return;
    }
    const cut = 0.3 + random() * 0.4;
    if (w > h * (0.7 + random() * 0.6)) {
      split({ x, y, w: w * cut, h }, depth - 1);
      split({ x: x + w * cut, y, w: w * (1 - cut), h }, depth - 1);
    } else {
      split({ x, y, w, h: h * cut }, depth - 1);
      split({ x, y: y + h * cut, w, h: h * (1 - cut) }, depth - 1);
    }
  };
  split({ x: 0, y: 0, w: size, h: size }, 5);

  for (const { x, y, w, h } of panels) {
    const tone = 178 + random() * 62;
    color.fillStyle = grey(tone);
    color.fillRect(x, y, w, h);
    rough.fillStyle = `rgb(0,${Math.round(78 + random() * 62)},${Math.round(215 + random() * 40)})`;
    rough.fillRect(x, y, w, h);
    height.fillStyle = grey(124 + random() * 10);
    height.fillRect(x, y, w, h);

    // Worn, brighter metal along the edges.
    for (let i = 0; i < (w + h) / (9 * unit); i++) {
      const alongX = random() < w / (w + h);
      const length = (3 + random() * 16) * unit;
      const inset = (3 + random() * 3) * unit;
      const px = alongX ? x + random() * w : random() < 0.5 ? x + inset : x + w - inset;
      const py = alongX ? (random() < 0.5 ? y + inset : y + h - inset) : y + random() * h;
      const [sx, sy] = alongX ? [length, 1.4 * unit] : [1.4 * unit, length];
      color.fillStyle = grey(255, 0.25 + random() * 0.4);
      color.fillRect(px, py, sx, sy);
      rough.fillStyle = `rgba(0,50,255,${0.3 + random() * 0.4})`;
      rough.fillRect(px, py, sx, sy);
    }

    // Grooves between panels.
    height.strokeStyle = grey(30);
    height.lineWidth = 5 * unit;
    height.strokeRect(x, y, w, h);
    color.strokeStyle = grey(38, 0.9);
    color.lineWidth = 3.4 * unit;
    color.strokeRect(x, y, w, h);
    rough.strokeStyle = "rgb(0,215,120)";
    rough.lineWidth = 4 * unit;
    rough.strokeRect(x, y, w, h);

    const kind = random();
    if (kind < 0.22 && w > 70 * unit && h > 50 * unit) {
      // Vent: a sunk frame with slats.
      const vw = Math.min(w * 0.6, 120 * unit);
      const vh = Math.min(h * 0.55, 70 * unit);
      const vx = x + (w - vw) / 2;
      const vy = y + (h - vh) / 2;
      height.fillStyle = grey(60);
      height.fillRect(vx, vy, vw, vh);
      color.fillStyle = grey(52);
      color.fillRect(vx, vy, vw, vh);
      for (let line = vy + 4 * unit; line < vy + vh - 5 * unit; line += 11 * unit) {
        height.fillStyle = grey(190);
        height.fillRect(vx + 4 * unit, line, vw - 8 * unit, 5 * unit);
        color.fillStyle = grey(150);
        color.fillRect(vx + 4 * unit, line, vw - 8 * unit, 5 * unit);
      }
    } else if (kind < 0.45 && w > 80 * unit && h > 80 * unit) {
      // Hatch: a raised inner plate.
      const inset = Math.min(w, h) * 0.2;
      height.fillStyle = grey(158);
      height.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
      color.strokeStyle = grey(70, 0.55);
      color.lineWidth = 2 * unit;
      color.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
    }

    // Bolts in the corners and along long sides.
    const step = (28 + random() * 16) * unit;
    const margin = 11 * unit;
    if (random() < 0.7 && w > margin * 3 && h > margin * 3) {
      for (let bx = x + margin; bx <= x + w - margin; bx += step) {
        for (const by of [y + margin, y + h - margin]) {
          height.fillStyle = grey(205);
          height.beginPath();
          height.arc(bx, by, 2.8 * unit, 0, 7);
          height.fill();
          color.fillStyle = grey(110, 0.8);
          color.beginPath();
          color.arc(bx, by, 2.4 * unit, 0, 7);
          color.fill();
        }
      }
    }
  }

  // Faint streaks and stains.
  for (let i = 0; i < 90; i++) {
    const [x, y] = [random() * size, random() * size];
    const length = (40 + random() * 160) * unit;
    const fade = color.createLinearGradient(x, y, x, y + length);
    fade.addColorStop(0, grey(40, 0.16 * random()));
    fade.addColorStop(1, grey(40, 0));
    color.fillStyle = fade;
    color.fillRect(x, y, (2 + random() * 9) * unit, length);
  }

  const texture = (canvas: HTMLCanvasElement) => {
    const map = new CanvasTexture(canvas);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 8;
    return map;
  };
  const map = texture(colorCanvas);
  map.colorSpace = SRGBColorSpace;
  return {
    map,
    normalMap: texture(normalFromHeight(heightCanvas, height, 2.2)),
    roughnessMap: texture(roughCanvas),
  };
}

function normalFromHeight(
  source: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  strength: number
) {
  const size = source.width;
  const heights = context.getImageData(0, 0, size, size).data;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const target = canvas.getContext("2d")!;
  const image = target.createImageData(size, size);
  const at = (x: number, y: number) =>
    heights[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * size + x) * 4;
      image.data[i] = dx * scale + 127.5;
      image.data[i + 1] = dy * scale + 127.5;
      image.data[i + 2] = scale + 127.5;
      image.data[i + 3] = 255;
    }
  }
  target.putImageData(image, 0, 0);
  return canvas;
}
