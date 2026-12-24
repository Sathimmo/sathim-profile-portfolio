import { Mail, Send, ArrowUpRight, MessageSquareText } from "lucide-react";
import { contactMethods, ContactMethod } from "@/data/portfolio";
import { GithubIcon, LinkedinIcon, FacebookIcon } from "@/components/ui/BrandIcons";
import Reveal from "@/components/ui/Reveal";
import Panel from "@/components/ui/Panel";

const icons: Record<ContactMethod["icon"], React.ComponentType<{ className?: string }>> = {
  mail: Mail,
  send: Send,
  linkedin: LinkedinIcon,
  github: GithubIcon,
  facebook: FacebookIcon,
};

/**
 * Flex-wrap rather than a fixed grid: with 5 cards a 3-up grid leaves a ragged
 * hole in the last row, whereas `justify-center` centres whatever is left over.
 * Widths reproduce a 1 / 2 / 3-up grid exactly, accounting for the gap.
 */
const CARD_WIDTH =
  "w-full sm:w-[calc((100%_-_1rem)/2)] lg:w-[calc((100%_-_2rem)/3)]";

export default function Contact() {
  return (
    <section id="contact" className="deck pt-16">
      <Reveal>
        <Panel
          header={
            <>
              <MessageSquareText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Direct Inquiries
            </>
          }
          // Clips the radio waves, which grow wider than the cards.
          bodyClassName="overflow-clip px-4 py-8 sm:p-8 lg:p-12"
        >
          <div className="mb-10 text-center">
            <h2 className="mx-auto max-w-2xl text-balance text-2xl font-semibold tracking-tight text-ink lg:text-3xl">
              Let&apos;s collaborate on an architectural challenge or frontend project.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-pretty text-sm leading-relaxed text-ink-muted">
              Whether you need a high-scale Spring Boot service, a performant Next.js
              user experience, or local AI pipeline integration, I&apos;m ready to ship
              clean code.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-4">
            {contactMethods.map((method, index) => {
              const Icon = icons[method.icon];
              return (
                <Reveal key={method.label} delay={index * 40} className={`relative ${CARD_WIDTH}`}>
                  {method.icon === "mail" && (
                    <span className="radio-signal" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  )}
                  <Panel
                    as="a"
                    data-card={method.icon}
                    size="sm"
                    href={method.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="panel-link h-full min-w-0"
                    bodyClassName="flex min-w-0 flex-col p-4"
                    headerAs="h3"
                    header={
                      <>
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        {method.label}
                      </>
                    }
                  >
                    {/* Long addresses must wrap instead of overflowing the card. */}
                    <p className="mb-2 break-words text-base font-medium text-ink">
                      {method.handle}
                    </p>

                    {/* flex-1 absorbs the uneven copy lengths so every CTA
                        lands on the same baseline across a row. */}
                    <p className="mb-4 flex-1 text-pretty text-sm leading-relaxed text-ink-faint">
                      {method.description}
                    </p>

                    <span className="inline-flex items-center gap-1 font-display text-sm font-medium text-accent">
                      {method.actionLabel}
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </span>
                  </Panel>
                </Reveal>
              );
            })}
          </div>
        </Panel>
      </Reveal>

      {/* The ship lands on the left; on phones the robot says goodbye beside it. */}
      <div className="mt-4 flex h-44 items-stretch justify-between sm:h-64" aria-hidden="true">
        <div data-landing="" className="relative w-[56%] max-w-[380px]">
          <div className="still-model still-ship" />
        </div>
        <div data-dock="robot-end" className="relative w-[40%] md:hidden">
          <div className="still-model still-robot" />
        </div>
      </div>
    </section>
  );
}
