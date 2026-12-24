"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { createCrew } from "@/lib/space/crew";
import { createGlow } from "@/lib/space/glow";
import type { Stage } from "@/lib/space/stage";
import { createEnvironment, createLights } from "@/lib/space/studio";

/**
 * The ship, the robot, their light and the glow. It also draws the whole scene:
 * a frame callback with a priority takes rendering over from R3F.
 */
export default function Crew({
  stage,
  phone,
  glow,
}: {
  stage: Stage;
  phone: boolean;
  glow: boolean;
}) {
  const { gl, scene, size } = useThree();
  const [crew] = useState(() => createCrew(stage, phone ? "low" : "high"));
  const [lights] = useState(() => createLights(!phone));
  const bloom = useRef<ReturnType<typeof createGlow>>(null);

  useEffect(() => {
    const environment = createEnvironment(gl);
    Object.assign(scene, { environment: environment.texture });
    return () => {
      Object.assign(scene, { environment: null });
      environment.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    lights.setSize(size.width, size.height);
    if (!glow) return;
    const effect = createGlow();
    effect.setSize(size.width, size.height);
    bloom.current = effect;
    return () => {
      bloom.current = null;
      effect.dispose();
    };
  }, [glow, lights, size]);

  useFrame(({ gl, scene, camera, size, viewport }, delta) => {
    stage.update(delta);
    crew.update(Math.min(delta, 0.05), size.width, size.height, viewport.dpr);
    gl.render(scene, camera);
    if (crew.visible) bloom.current?.render(gl, scene, camera);
  }, 1);

  return (
    <>
      <primitive object={lights.group} />
      <primitive object={crew.group} />
    </>
  );
}
