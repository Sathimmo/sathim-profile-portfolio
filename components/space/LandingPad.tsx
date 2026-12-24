const LIGHTS = 8;

/**
 * The platform at the end of the flight. The route ends in the middle of this
 * element. Its lights are on by default; while the ship is flying they wait
 * for it to land (see `data-landed` in globals.css).
 */
export default function LandingPad() {
  return (
    <div data-landing="" aria-hidden="true" className="mx-auto mt-6 h-28 w-56">
      <svg viewBox="0 0 224 112" className="landing-pad h-full w-full overflow-visible" fill="none">
        {/* Deck seen at the same angle as the ship, with its edge below. */}
        <path className="pad-line" d="M62 18H162L214 56L162 94H62L10 56Z" />
        <path className="pad-line" d="M10 56V64L62 102H162L214 64V56M62 94V102M162 94V102" />
        <path className="pad-line" d="M75 28H149L187 56L149 84H75L37 56Z" strokeDasharray="4 5" />
        {Array.from({ length: LIGHTS }, (_, i) => {
          const corners = [
            [62, 18], [112, 18], [162, 18], [214, 56],
            [162, 94], [112, 94], [62, 94], [10, 56],
          ];
          const [cx, cy] = corners[i];
          return (
            <circle
              key={i}
              className="pad-light"
              cx={cx}
              cy={cy}
              r="3"
              style={{ "--i": i } as React.CSSProperties}
            />
          );
        })}
      </svg>
    </div>
  );
}
