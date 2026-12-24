import { Server, Monitor, Smartphone, BrainCircuit, Sparkles } from "lucide-react";
import { skillGroups, SkillGroup } from "@/data/portfolio";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";
import ScanPass from "@/components/ui/ScanPass";
import Panel from "@/components/ui/Panel";

const icons: Record<SkillGroup["icon"], typeof Server> = {
  server: Server,
  monitor: Monitor,
  smartphone: Smartphone,
  brain: BrainCircuit,
};

export default function Skills() {
  return (
    <section id="skills" className="deck py-16">
      <SectionHeading
        icon={Sparkles}
        eyebrow="Capabilities"
        title="Skills & Tech Stack"
        description="Production-tested tools, language frameworks, and development environments."
      />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {skillGroups.map((group, index) => {
          const Icon = icons[group.icon];
          return (
            <Reveal key={group.title} delay={index * 50} className="relative h-full">
              <Panel
                data-card=""
                className="h-full"
                headerAs="h3"
                header={
                  <>
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {group.title}
                  </>
                }
              >
                <p className="mb-4 text-sm leading-relaxed text-ink-muted">
                  {group.description}
                </p>
                <ul className="space-y-2.5">
                  {group.tags.map((tag) => (
                    <li key={tag} className="flex items-center gap-2.5 text-sm text-ink">
                      <span className="h-1 w-1 shrink-0 bg-accent" aria-hidden="true" />
                      {tag}
                    </li>
                  ))}
                </ul>
              </Panel>
              <ScanPass delay={index * 260} />
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
