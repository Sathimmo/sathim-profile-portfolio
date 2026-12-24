"use client";

import { useEffect, useState } from "react";

const links = [
  { id: "top", label: "Home" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "contact", label: "Contact" },
];

export default function Navbar() {
  const [active, setActive] = useState("top");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sections = links
      .map((link) => document.getElementById(link.id))
      .filter((node): node is HTMLElement => node !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.25, 0.5, 1] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-4 sm:pt-5">
      {/*
        Five labels do not fit a 320px viewport, so the bar is allowed to
        scroll horizontally rather than overflow the screen. On wider screens
        it shrinks to fit its content and the scrolling never engages.
      */}
      <nav
        aria-label="Main"
        className={`no-scrollbar pointer-events-auto flex max-w-full items-center overflow-x-auto border p-1 transition-colors duration-300 sm:gap-1 ${
          scrolled ? "border-line bg-canvas/95" : "border-transparent"
        }`}
      >
        {links.map((link) => {
          const isActive = active === link.id;
          return (
            <a
              key={link.id}
              href={`#${link.id}`}
              aria-current={isActive ? "true" : undefined}
              className={`shrink-0 whitespace-nowrap px-2.5 py-2 font-display text-[13px] font-medium transition-colors duration-200 -outline-offset-2 sm:px-4 sm:text-sm ${
                isActive ? "bg-accent text-canvas" : "text-ink-muted hover:text-ink"
              }`}
            >
              {link.label}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
