"use client";

import { useState } from "react";
import { BrainCircuit, Monitor, Server, Smartphone } from "lucide-react";
import { skillGroups, type SkillGroup } from "@/data/portfolio";
import Panel from "@/components/ui/Panel";
import Reveal from "@/components/ui/Reveal";

const icons: Record<SkillGroup["icon"], typeof Server> = {
  server: Server,
  monitor: Monitor,
  smartphone: Smartphone,
  brain: BrainCircuit,
};

type Constellation = {
  /** Star positions on wide screens, in percent. Upper stars sit above 50. */
  stars: [number, number][];
  /** Lines besides the one that joins all stars in order. */
  extra: [number, number][];
};

const constellations: Record<SkillGroup["icon"], Constellation> = {
  server: { stars: [[16, 34], [38, 66], [62, 30], [84, 62]], extra: [[0, 2]] },
  monitor: { stars: [[15, 64], [31, 32], [50, 70], [68, 28], [85, 60]], extra: [[1, 3]] },
  smartphone: { stars: [[15, 30], [33, 68], [51, 36], [69, 70], [85, 32]], extra: [[1, 3]] },
  brain: { stars: [[16, 66], [38, 30], [61, 64], [84, 34]], extra: [[1, 3]] },
};

/** On narrow screens the stars run down the panel: row height and x offsets. */
const ROW = 44;
const OFFSETS = [6, 30, 14, 38, 20];

function Lines({ stars, extra }: Constellation) {
  const points = stars.map(([x, y]) => `${x} ${y}`);
  const wide =
    `M${points.join("L")}` + extra.map(([a, b]) => `M${points[a]}L${points[b]}`).join("");
  const narrow = `M${stars.map((_, i) => `${OFFSETS[i]} ${ROW * (i + 0.5)}`).join("L")}`;

  return (
    <>
      <svg
        aria-hidden="true"
        className="constellation-lines absolute inset-0 hidden h-full w-full lg:block"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <path d={wide} vectorEffect="non-scaling-stroke" />
      </svg>
      <svg
        aria-hidden="true"
        className="constellation-lines absolute left-0 top-0 lg:hidden"
        width={48}
        height={ROW * stars.length}
      >
        <path d={narrow} />
      </svg>
    </>
  );
}

/** One constellation per skill group. Hover, tap or focus lights it up. */
export default function SkillMap() {
  const [lit, setLit] = useState<string | null>(null);

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {skillGroups.map((group, index) => {
        const Icon = icons[group.icon];
        const constellation = constellations[group.icon];
        const isLit = lit === group.title;
        return (
          <Reveal key={group.title} delay={index * 50} className="h-full">
            <Panel
              className="constellation panel-link h-full"
              data-lit={isLit ? "" : undefined}
              // The header button makes the same action available to keyboards.
              onClick={() => setLit(isLit ? null : group.title)}
              headerAs="h3"
              header={
                <button
                  type="button"
                  aria-pressed={isLit}
                  className="flex w-full items-center gap-2 text-left"
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {group.title}
                </button>
              }
            >
              <p className="mb-3 text-sm leading-relaxed text-ink-muted">{group.description}</p>
              <div className="relative lg:h-48">
                <Lines {...constellation} />
                <ul>
                  {group.tags.map((tag, i) => {
                    const [x, y] = constellation.stars[i];
                    return (
                      <li
                        key={tag}
                        data-side={y < 50 ? "above" : "below"}
                        className="skill-star text-sm text-ink"
                        style={
                          {
                            "--x": `${x}%`,
                            "--y": `${y}%`,
                            "--offset": `${OFFSETS[i]}px`,
                          } as React.CSSProperties
                        }
                      >
                        {tag}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Panel>
          </Reveal>
        );
      })}
    </div>
  );
}
