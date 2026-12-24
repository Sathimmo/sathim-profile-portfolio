"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFShadowMap } from "three";
import Crew from "./Crew";
import Planet from "./Planet";
import ShootingStar from "./ShootingStar";
import Stars from "./Stars";
import Warp from "./Warp";
import { CAMERA_DISTANCE } from "@/lib/space/crew";
import { COLORS } from "@/lib/space/sky";
import { createStage } from "@/lib/space/stage";

/** Keeps the plane z = 0 at one unit per CSS pixel, whatever the window size. */
function PixelCamera() {
  const camera = useThree((state) => state.camera);
  const height = useThree((state) => state.size.height);
  useEffect(() => {
    if (!("fov" in camera)) return;
    Object.assign(camera, { fov: (Math.atan(height / 2 / CAMERA_DISTANCE) * 360) / Math.PI });
    camera.updateProjectionMatrix();
  }, [camera, height]);
  return null;
}

/** Draws fewer pixels when the computer cannot keep up. */
function Pace({ onSlow }: { onSlow: () => void }) {
  const count = useRef({ frames: 0, seconds: 0 });
  useFrame((_, delta) => {
    const clock = count.current;
    if (delta > 0.25) return; // The tab was hidden.
    clock.frames++;
    clock.seconds += delta;
    if (clock.frames < 90) return;
    if (clock.seconds / clock.frames > 1 / 42) onSlow();
    clock.frames = 0;
    clock.seconds = 0;
  });
  return null;
}

/**
 * The page's only WebGL canvas. The origin is the middle of the viewport and
 * one unit is one CSS pixel, so anything measured in the DOM can be placed in
 * the scene directly.
 */
export default function Scene3D({ phone, onLost }: { phone: boolean; onLost: () => void }) {
  const [hidden, setHidden] = useState(false);
  const [slow, setSlow] = useState(0);
  const [stage] = useState(createStage);

  useEffect(() => stage.start(), [stage]);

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
      camera={{ position: [0, 0, CAMERA_DISTANCE], near: 200, far: 6000 }}
      dpr={slow > 0 ? 1 : [1, 1.5]}
      frameloop={hidden ? "never" : "always"}
      shadows={phone ? false : { type: PCFShadowMap }}
      gl={{
        antialias: true,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
        toneMapping: ACESFilmicToneMapping,
      }}
      className="sky-canvas !absolute inset-0"
      style={{ pointerEvents: "none" }}
      onCreated={({ gl }) => {
        gl.setClearColor(COLORS.canvas, 1);
        gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
        // Fades the still picture out; see globals.css.
        document.documentElement.dataset.sky = "3d";
      }}
    >
      <PixelCamera />
      {slow < 2 && <Pace onSlow={() => setSlow((steps) => steps + 1)} />}
      <Stars />
      <Warp stage={stage} />
      <ShootingStar />
      <Planet />
      <Crew stage={stage} phone={phone} glow={!phone && slow < 2} />
    </Canvas>
  );
}
