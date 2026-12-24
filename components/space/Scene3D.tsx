"use client";

import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import Stars from "./Stars";
import Planet from "./Planet";
import Ship from "./Ship";
import ShootingStar from "./ShootingStar";
import Warp from "./Warp";
import { createFlight } from "@/lib/space/flight";

/**
 * The page's only WebGL canvas. The camera is orthographic with one unit per
 * CSS pixel and the origin in the middle of the viewport, so anything measured
 * in the DOM can be placed in the scene directly.
 */
export default function Scene3D({ onLost }: { onLost: () => void }) {
  const [hidden, setHidden] = useState(false);
  const [flight] = useState(createFlight);

  useEffect(() => flight.start(), [flight]);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      delete document.documentElement.dataset.sky;
    };
  }, []);

  return (
    <Canvas
      orthographic
      flat
      camera={{ position: [0, 0, 1000], near: 1, far: 2000, zoom: 1 }}
      dpr={[1, 1.5]}
      frameloop={hidden ? "never" : "always"}
      gl={{ antialias: true, alpha: true, stencil: false }}
      className="sky-canvas !absolute inset-0"
      style={{ pointerEvents: "none" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
        // Fades the still picture out; see globals.css.
        document.documentElement.dataset.sky = "3d";
      }}
    >
      {/* First: it moves the flight that the others read. */}
      <Ship flight={flight} />
      <Stars />
      <Warp flight={flight} />
      <ShootingStar />
      <Planet />
    </Canvas>
  );
}
