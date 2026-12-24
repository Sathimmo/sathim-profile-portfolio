"use client";

import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";

const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false });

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

/** Pictures of the ship and the robot take the place of the 3D models. */
const showPictures = () => document.documentElement.setAttribute("data-still", "");

/** Any failure in the moving sky leaves the still picture in place. */
class StillOnError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    showPictures();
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

  // Text always comes first: wait until the page has loaded and is idle. Phones
  // also wait for the first touch (or a few quiet seconds), because their ship
  // and robot are further down the page.
  useEffect(() => {
    const cancels: (() => void)[] = [];
    const begin = () => {
      cancels.splice(0).forEach((cancel) => cancel());
      const fast = hasFastWebGL();
      if (!fast) showPictures();
      setWebgl(fast);
      setReady(true);
    };
    const whenIdle = () => {
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(begin, { timeout: 1500 });
        cancels.push(() => window.cancelIdleCallback(id));
      } else {
        const id = setTimeout(begin, 200);
        cancels.push(() => clearTimeout(id));
      }
    };
    const start = () => {
      if (getMode() !== "phone" || window.scrollY > 0) return whenIdle();
      const events = ["touchstart", "scroll", "keydown", "pointerdown"] as const;
      events.forEach((name) => window.addEventListener(name, begin, { passive: true }));
      const id = setTimeout(whenIdle, 5000);
      cancels.push(() => {
        clearTimeout(id);
        events.forEach((name) => window.removeEventListener(name, begin));
      });
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      cancels.forEach((cancel) => cancel());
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
          {mode !== "still" && webgl && (
            <Scene3D
              phone={mode === "phone"}
              onLost={() => {
                showPictures();
                setWebgl(false);
              }}
            />
          )}
        </StillOnError>
      )}
    </div>
  );
}
