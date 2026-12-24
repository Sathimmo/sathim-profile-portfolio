"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { startScan } from "@/lib/space/scan";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

/**
 * A card that opens like a mission file: only its header strip shows until it
 * scrolls into view, then a light line crosses it once and uncovers the rest.
 * Rendered open, so it needs no JavaScript to be read.
 */
export default function ScanReveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion) return;
    if (node.getBoundingClientRect().top < window.innerHeight) return;

    node.dataset.scan = "closed";
    const observer = new IntersectionObserver(
      ([entry]) => {
        const passed = entry.boundingClientRect.bottom < 0;
        if (!entry.isIntersecting && !passed) return;
        node.dataset.scan = passed ? "" : "open";
        if (!passed) startScan(node);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px" }
    );
    // Watch the wrapper: a closed card is clipped to its header, so after a jump
    // past the header the browser would report the card itself as out of view.
    observer.observe(node.parentElement ?? node);

    return () => {
      observer.disconnect();
      node.dataset.scan = "";
    };
  }, [reducedMotion]);

  return (
    <div className={className}>
      <div ref={ref} data-scan="" className="relative h-full">
        {children}
        <span className="scan-line" aria-hidden="true" />
      </div>
    </div>
  );
}
