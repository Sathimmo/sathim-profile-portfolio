import { Briefcase, GraduationCap, Languages as LanguagesIcon, School } from "lucide-react";
import { experience, education, languages, training } from "@/data/portfolio";
import Reveal from "@/components/ui/Reveal";
import Panel from "@/components/ui/Panel";

function PanelTitle({ icon: Icon, title }: { icon: typeof Briefcase; title: string }) {
  return (
    <>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {title}
    </>
  );
}

/** Three looks, so neighbouring planets differ: banded, ringed and cratered. */
const planetDetails = [
  <path key="bands" d="M4.4 9.5Q12 12.5 19.6 9.5M4.4 14.5Q12 17.5 19.6 14.5" />,
  <ellipse key="ring" cx="12" cy="12" rx="11.5" ry="3.4" transform="rotate(-20 12 12)" />,
  <path key="craters" d="M8 10a1.8 1.8 0 1 0 .1 0M15 14.5a2.2 2.2 0 1 0 .1 0M14.5 7a1 1 0 1 0 .1 0" />,
];

/**
 * One stop on the flight path: a small planet, joined to the next by a curve.
 * The planet lights up when the ship passes it (`data-lit`, set by the flight).
 */
function TimelineEntry({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <li data-waypoint="" className="waypoint group/stop relative pb-7 pl-9 last:pb-0">
      <svg
        aria-hidden="true"
        className="waypoint-path absolute left-0 top-7 h-[calc(100%-1.75rem)] w-6 group-last/stop:hidden"
        viewBox="0 0 24 100"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M12 0C26 30 -2 70 12 100"
          strokeDasharray="3 5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <svg
        aria-hidden="true"
        className="waypoint-planet absolute left-0 top-0 h-6 w-6 overflow-visible"
        viewBox="0 0 24 24"
      >
        <circle cx="12" cy="12" r="8" />
        <g fill="none">{planetDetails[index % planetDetails.length]}</g>
      </svg>
      {children}
    </li>
  );
}

function EntryMeta({ period, tag }: { period: string; tag: string }) {
  return (
    <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 font-mono text-xs">
      <span className="text-accent">{period}</span>
      <span className={tag === "In Progress" ? "text-signal" : "text-ink-faint"}>{tag}</span>
    </div>
  );
}

function CareerPanel({
  icon,
  title,
  items,
}: {
  icon: typeof Briefcase;
  title: string;
  items: { period: string; tag: string; title: string; subtitle: string; description: string }[];
}) {
  return (
    <Panel
      className="h-full"
      headerAs="h3"
      header={<PanelTitle icon={icon} title={title} />}
    >
      <ol>
        {items.map((item, index) => (
          <TimelineEntry key={item.title} index={index}>
            <EntryMeta period={item.period} tag={item.tag} />
            <h4 className="text-base font-semibold text-ink">{item.title}</h4>
            <p className="mb-1.5 text-sm text-ink-muted">{item.subtitle}</p>
            <p className="text-sm leading-relaxed text-ink-faint">{item.description}</p>
          </TimelineEntry>
        ))}
      </ol>
    </Panel>
  );
}

export default function ExperienceEducationLanguages() {
  return (
    <section
      id="experience"
      aria-label="Experience"
      className="mx-auto max-w-6xl px-6 py-16"
    >
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Reveal className="h-full">
          <CareerPanel icon={Briefcase} title="Experience" items={experience} />
        </Reveal>

        <Reveal delay={60} className="h-full">
          <CareerPanel icon={GraduationCap} title="Education" items={education} />
        </Reveal>

        <Reveal delay={120} className="md:col-span-2 lg:col-span-1">
          <Panel headerAs="h3" header={<PanelTitle icon={LanguagesIcon} title="Languages" />}>
            <dl className="grid gap-x-8 md:grid-cols-2 lg:grid-cols-1">
              {languages.map((lang) => (
                <div
                  key={lang.name}
                  className="flex items-baseline justify-between gap-4 border-b border-line-dim py-3"
                >
                  <dt className="text-sm text-ink">{lang.name}</dt>
                  <dd className="text-right font-mono text-xs text-accent">{lang.level}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </Reveal>
      </div>

      <Reveal className="mt-6">
        <Panel headerAs="h3" header={<PanelTitle icon={School} title="HRD Center Trainee" />}>
          <ol className="grid gap-8 lg:grid-cols-2">
            {training.map((course, index) => (
              <TimelineEntry key={course.name} index={index + 1}>
                <EntryMeta period={course.period} tag={course.status} />
                <h4 className="text-base font-semibold text-ink">{course.name}</h4>
                <p className="mb-3 font-mono text-xs text-ink-muted">{course.schedule}</p>
                <div className="space-y-4">
                  {course.tracks.map((track) => (
                    <div key={track.title}>
                      <p className="mb-2 text-sm font-semibold text-ink">{track.title}</p>
                      <ul className="space-y-1.5">
                        {track.items.map((item) => (
                          <li
                            key={item.label}
                            className="text-sm leading-relaxed text-ink-faint"
                          >
                            <span className="font-medium text-accent-muted">{item.label}:</span>{" "}
                            {item.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </TimelineEntry>
            ))}
          </ol>
        </Panel>
      </Reveal>
    </section>
  );
}
