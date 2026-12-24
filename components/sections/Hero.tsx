import { ArrowDown, Mail, Zap } from "lucide-react";
import Image from "next/image";
import { profile } from "@/data/portfolio";
import Button from "@/components/ui/Button";
import Panel from "@/components/ui/Panel";
import StillPlanet from "@/components/space/StillPlanet";
import StillShip from "@/components/space/StillShip";

export default function Hero() {
  return (
    <section id="top" className="mx-auto max-w-6xl px-6 pb-16 pt-28 sm:pt-36">
      <div className="grid gap-12 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div className="relative">
          <StillPlanet className="absolute -top-4 left-1/2 -z-10 h-[300px] w-[300px] -translate-x-1/2 md:h-[400px] md:w-[400px] lg:-top-14 lg:h-[540px] lg:w-[540px]" />

          <div className="mb-5 inline-flex items-center gap-2 border border-signal/40 bg-canvas px-3 py-1.5 font-mono text-xs font-medium text-signal">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
            {profile.availability.toUpperCase()}
          </div>

          <div className="relative w-fit">
            <h1 className="text-5xl font-bold tracking-tight text-ink sm:text-6xl">
              {profile.name}
            </h1>
            <StillShip className="absolute left-full top-1/2 ml-2 hidden aspect-square w-10 -translate-y-1/2 min-[360px]:block sm:w-12 lg:ml-8 lg:w-20" />
          </div>
          <p className="mb-5 mt-3 font-display text-lg font-medium text-accent sm:text-xl">
            {profile.role}
          </p>

          <p className="mb-8 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {profile.description}
          </p>

          <div className="mb-10 flex flex-wrap gap-3">
            <Button href="#projects" variant="primary" icon={ArrowDown}>
              Explore Projects
            </Button>
            <Button href="#contact" variant="outline" icon={Mail} iconPosition="left">
              Get in Touch
            </Button>
          </div>

          <div className="grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
            {profile.stats.map((stat) => (
              <Panel
                key={stat.label}
                size="sm"
                header={<span className="whitespace-nowrap text-[10px] tracking-tight lg:text-xs lg:tracking-normal">{stat.label}</span>}
                bodyClassName="px-3 py-2.5"
              >
                <div className="font-display text-xl font-bold text-ink sm:text-2xl">
                  {stat.value}
                </div>
              </Panel>
            ))}
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-6">
          <div className="scanner w-64 sm:w-72 md:w-full md:max-w-[20rem]">
            <div className="relative aspect-square overflow-hidden rounded-full bg-surface">
              <Image
                src={profile.avatarSrc}
                alt={profile.name}
                fill
                sizes="(min-width: 768px) 288px, 256px"
                className="object-cover"
                priority
              />
            </div>
          </div>

          <Panel
            size="sm"
            header={
              <>
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {profile.coreStackLabel}
              </>
            }
            bodyClassName="px-3 py-2.5"
          >
            <div className="text-sm font-medium text-ink">{profile.coreStack}</div>
          </Panel>
        </div>
      </div>

      <div className="mt-16 flex justify-center">
        <a
          href="#projects"
          aria-label="Scroll to projects"
          className="flex h-11 w-11 items-center justify-center border border-line text-ink-muted transition-colors duration-200 hover:border-accent hover:text-accent"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
