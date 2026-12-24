import { ArrowDown, Mail, Zap } from "lucide-react";
import Image from "next/image";
import { profile } from "@/data/portfolio";
import Button from "@/components/ui/Button";
import Panel from "@/components/ui/Panel";
import StillPlanet from "@/components/space/StillPlanet";

export default function Hero() {
  return (
    <section id="top" className="deck relative pb-6 pt-24 sm:pt-28">
      <div className="grid gap-12 md:grid-cols-[1.2fr_1fr] md:gap-y-0">
        <div className="relative">
          <StillPlanet className="absolute -top-4 left-1/2 -z-10 h-[300px] w-[300px] -translate-x-1/2 md:h-[400px] md:w-[400px] lg:-top-14 lg:h-[540px] lg:w-[540px]" />

          <div className="mb-5 inline-flex items-center gap-2 border border-signal/40 bg-canvas px-3 py-1.5 font-mono text-xs font-medium text-signal">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
            {profile.availability.toUpperCase()}
          </div>

          <h1 className="text-5xl font-bold tracking-tight text-ink sm:text-6xl">
            {profile.name}
          </h1>
          <p className="mb-5 mt-3 font-display text-lg font-medium text-accent sm:text-xl">
            {profile.role}
          </p>

          <p className="mb-6 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {profile.description}
          </p>

          <div className="mb-7 flex flex-wrap gap-3">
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

          <div data-dock="ship" className="dock-ship relative hidden md:block" aria-hidden="true">
            <div className="still-model still-ship" />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-5">
          <div className="scanner w-64 sm:w-72 md:w-full md:max-w-[min(20rem,36svh)]">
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

          <div data-dock="robot" className="dock-robot relative hidden w-full md:block" aria-hidden="true">
            <div className="still-model still-robot" />
          </div>
        </div>
      </div>

      {/* Phones: both in one row, under the photo. */}
      <div className="mt-8 flex h-44 justify-between md:hidden" aria-hidden="true">
        <div data-dock="ship" className="relative w-[52%]">
          <div className="still-model still-ship" />
        </div>
        <div data-dock="robot" className="relative w-[44%]">
          <div className="still-model still-robot" />
        </div>
      </div>

      <div className="mt-6 flex justify-center md:absolute md:bottom-10 md:left-1/2 md:mt-0">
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
