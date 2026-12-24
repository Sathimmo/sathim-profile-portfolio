import { COLORS, STAR_LAYERS, starCount, starPositions } from "@/lib/space/sky";

const WIDTH = 1600;
const HEIGHT = 1000;

// Each layer is one path of zero-length strokes: round caps turn them into dots.
const layers = STAR_LAYERS.map((layer, index) => ({
  ...layer,
  path: starPositions(index, starCount(layer, WIDTH, HEIGHT, 0.6))
    .map(([x, y]) => `M${Math.round(x * WIDTH)} ${Math.round(y * HEIGHT)}h0`)
    .join(""),
}));

/** Server-rendered star field, shown until (or instead of) the moving one. */
export default function StillStars() {
  return (
    <svg
      className="still-stars absolute inset-0 h-full w-full"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      stroke={COLORS.star}
      strokeLinecap="round"
    >
      {layers.map((layer) => (
        <path
          key={layer.size}
          d={layer.path}
          strokeWidth={layer.size}
          strokeOpacity={layer.opacity}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
