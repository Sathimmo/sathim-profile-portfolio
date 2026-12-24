import { Folder, Layers, Users, ArrowUpRight } from "lucide-react";
import { projects } from "@/data/portfolio";
import SectionHeading from "@/components/ui/SectionHeading";
import Button from "@/components/ui/Button";
import Tag from "@/components/ui/Tag";
import Reveal from "@/components/ui/Reveal";
import Panel from "@/components/ui/Panel";

export default function FeaturedProjects() {
  return (
    <section id="projects" className="mx-auto max-w-6xl px-6 py-16">
      <SectionHeading
        icon={Layers}
        eyebrow="Portfolio Highlights"
        title="Featured Projects"
        description="Production software systems, collaborative enterprise RAG platforms, and distributed microservices."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {projects.map((project, index) => (
          <Reveal
            key={project.title}
            delay={index * 80}
            className="h-full"
          >
            <Panel
              as="article"
              tilt={3}
              className="h-full"
              bodyClassName="flex flex-col p-5 sm:p-6"
              header={
                <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span>{project.statusLabel}</span>
                  <span className="text-ink-faint">{project.group}</span>
                  <span className="inline-flex items-center gap-1.5">
                    {project.statusVariant === "active" && (
                      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                    )}
                    {project.rightTag}
                  </span>
                </div>
              }
            >
              <h3 className="mb-2 flex items-center gap-2 text-2xl font-semibold text-ink">
                <Folder className="h-5 w-5 text-accent" aria-hidden="true" />
                {project.title}
              </h3>

              <p className="mb-5 text-sm leading-relaxed text-ink-muted">
                {project.description}
              </p>

              {project.role.length > 0 && (
                <div className="mb-5 space-y-3 border-l border-line bg-canvas/60 p-4">
                  {project.role.map((item) => (
                    <div key={item.heading}>
                      <div className="mb-1 flex items-center gap-1.5 font-mono text-xs font-medium text-accent">
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {item.heading}
                      </div>
                      <p className="text-sm leading-relaxed text-ink-muted">{item.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {project.highlightTags.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {project.highlightTags.map((tag) => (
                    <Tag key={tag}>{tag}</Tag>
                  ))}
                </div>
              )}

              {project.mutedTags.length > 0 && (
                <div className="mb-5 flex flex-wrap gap-x-4 gap-y-2">
                  {project.mutedTags.map((tag) => (
                    <Tag key={tag} variant="muted">
                      {tag}
                    </Tag>
                  ))}
                </div>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
                {project.actions.map((action) =>
                  action.variant === "ghost" ? (
                    <Button
                      key={action.label}
                      href={action.href}
                      variant="ghost"
                      icon={Folder}
                      iconPosition="left"
                      className="ml-auto !px-0"
                    >
                      {action.label}
                    </Button>
                  ) : (
                    <Button
                      key={action.label}
                      href={action.href}
                      variant={action.variant}
                      icon={action.variant === "primary" ? ArrowUpRight : Users}
                      iconPosition={action.variant === "primary" ? "right" : "left"}
                    >
                      {action.label}
                    </Button>
                  )
                )}
              </div>
            </Panel>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
