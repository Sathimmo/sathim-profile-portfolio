"use client";

import { useEffect, useRef } from "react";
import { COLORS, STAR_LAYERS, starCount, starPositions } from "@/lib/space/sky";
import { createShootingStar } from "@/lib/space/shootingStar";

/** Light 2D sky for phones: fewer stars, no 3D code to download. */
export default function PhoneSky() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let layers: { x: number; y: number }[][] = [];

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      layers = STAR_LAYERS.map((layer, index) =>
        starPositions(index, starCount(layer, width, height, 0.7)).map(([x, y]) => ({
          x: x * width,
          y: y * height,
        }))
      );
    };

    const shootingStar = createShootingStar();
    let frame = 0;
    let last = 0;
    let time = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const delta = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += delta;

      context.clearRect(0, 0, width, height);
      context.fillStyle = COLORS.star;
      layers.forEach((stars, index) => {
        const { size, opacity, parallax, drift } = STAR_LAYERS[index];
        const offset = window.scrollY * parallax + time * drift;
        context.globalAlpha = opacity;
        for (const star of stars) {
          const y = (((star.y - offset) % height) + height) % height;
          context.fillRect(star.x, y, size, size);
        }
      });

      const streak = shootingStar.update(delta, width, height);
      if (streak) {
        const tailX = streak.x - streak.dx * streak.length;
        const tailY = streak.y - streak.dy * streak.length;
        const gradient = context.createLinearGradient(tailX, tailY, streak.x, streak.y);
        gradient.addColorStop(0, "transparent");
        gradient.addColorStop(1, COLORS.streak);
        context.globalAlpha = streak.opacity;
        context.strokeStyle = gradient;
        context.beginPath();
        context.moveTo(tailX, tailY);
        context.lineTo(streak.x, streak.y);
        context.stroke();
      }
      context.globalAlpha = 1;
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    start();
    document.addEventListener("visibilitychange", start);
    document.documentElement.dataset.sky = "phone";

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", start);
      delete document.documentElement.dataset.sky;
    };
  }, []);

  return <canvas ref={ref} className="sky-canvas absolute inset-0 h-full w-full" />;
}
