"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

type Direction = "up" | "left" | "right";

type RevealProps = {
  children: ReactNode;
  /** Side the element enters from. */
  direction?: Direction;
  /** Stagger delay in milliseconds, capped so text is readable within 0.5s. */
  delay?: number;
  as?: ElementType;
  className?: string;
};

const MAX_DELAY = 150;

const offsets: Record<Direction, { x: string; y: string }> = {
  up: { x: "0", y: "18px" },
  left: { x: "18px", y: "0" },
  right: { x: "-18px", y: "0" },
};

/**
 * Entrance on scroll. The markup is rendered visible; only elements still below
 * the fold when this mounts are hidden, then shown as they scroll into view.
 */
export default function Reveal({
  children,
  direction = "up",
  delay = 0,
  as: Tag = "div",
  className = "",
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion) return;
    if (node.getBoundingClientRect().top < window.innerHeight) return;

    node.dataset.reveal = "hidden";
    const observer = new IntersectionObserver(([entry]) => {
      // Also show anything already scrolled past, e.g. after a jump to an anchor.
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
      node.dataset.reveal = "visible";
      observer.disconnect();
    });
    observer.observe(node);

    return () => {
      observer.disconnect();
      node.dataset.reveal = "visible";
    };
  }, [reducedMotion]);

  const { x, y } = offsets[direction];

  return (
    <Tag
      ref={ref}
      data-reveal=""
      className={className}
      style={
        {
          "--reveal-x": x,
          "--reveal-y": y,
          "--reveal-delay": `${Math.min(delay, MAX_DELAY)}ms`,
        } as React.CSSProperties
      }
    >
      {children}
    </Tag>
  );
}
