"use client";

import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { endOpening } from "@/lib/space/opening";

const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false });
const PhoneSky = dynamic(() => import("./PhoneSky"), { ssr: false });

type Mode = "still" | "phone" | "3d";

const REDUCED = "(prefers-reduced-motion: reduce)";
const WIDE = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const queries = [REDUCED, WIDE].map((query) => window.matchMedia(query));
  queries.forEach((query) => query.addEventListener("change", onChange));
  return () => queries.forEach((query) => query.removeEventListener("change", onChange));
}

function getMode(): Mode {
  if (window.matchMedia(REDUCED).matches) return "still";
  return window.matchMedia(WIDE).matches ? "3d" : "phone";
}

const getServerMode = (): Mode => "still";

/** False without WebGL, and where it would be emulated on the CPU. */
function hasFastWebGL() {
  try {
    const context = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

/** Any failure in the moving sky leaves the still picture in place. */
class StillOnError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    endOpening();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Fixed sky behind the page. `children` is the still, server-rendered picture. */
export default function SpaceBackground({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore(subscribe, getMode, getServerMode);
  const [ready, setReady] = useState(false);
  const [webgl, setWebgl] = useState(true);

  // Wait until the page has loaded and is idle: text always comes first.
  useEffect(() => {
    let cancel = () => {};
    const start = () => {
      const begin = () => {
        const fast = hasFastWebGL();
        const mode = getMode();
        // The still picture stays, so its parked ship has to show.
        if (mode === "still" || (mode === "3d" && !fast)) endOpening();
        setWebgl(fast);
        setReady(true);
      };
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(begin, { timeout: 1500 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = setTimeout(begin, 200);
        cancel = () => clearTimeout(id);
      }
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      cancel();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden"
    >
      {children}
      {ready && (
        <StillOnError key={mode}>
          {mode === "3d" && webgl && <Scene3D onLost={() => setWebgl(false)} />}
          {mode === "phone" && <PhoneSky />}
        </StillOnError>
      )}
    </div>
  );
}
