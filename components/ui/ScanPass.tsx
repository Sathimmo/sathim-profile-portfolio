"use client";

import { useEffect, useRef } from "react";
import { startScan } from "@/lib/space/scan";
import { usePrefersReducedMotion } from "@/lib/usePrefersReducedMotion";

/**
 * Light line that crosses its (positioned) parent once, when most of the parent
 * is on screen. The ship aims its beam at it. The card itself never changes.
 */
export default function ScanPass({ delay = 0 }: { delay?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const line = ref.current;
    const card = line?.parentElement;
    if (!line || !card || reducedMotion) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = setTimeout(() => {
          line.dataset.pass = "";
          startScan(card);
        }, 250 + delay);
      },
      { threshold: 0.6 }
    );
    observer.observe(card);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [delay, reducedMotion]);

  return <span ref={ref} className="scan-line" aria-hidden="true" />;
}
