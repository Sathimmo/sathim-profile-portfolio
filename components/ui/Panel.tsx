"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";

type PanelProps = {
  children: ReactNode;
  /** Contents of the header strip. */
  header?: ReactNode;
  /** Element for the header strip, e.g. "h3" when it is the panel's title. */
  headerAs?: ElementType;
  as?: ElementType;
  size?: "md" | "sm";
  className?: string;
  bodyClassName?: string;
  /** Maximum 3D tilt toward the mouse, in degrees. 0 keeps the panel flat. */
  tilt?: number;
  [key: string]: unknown;
};

/**
 * Spaceship control panel. The shape lives in the `.panel` CSS class; the tilt
 * only writes custom properties, so moving the mouse never re-renders.
 */
export default function Panel({
  children,
  header,
  headerAs: Header = "div",
  as: Tag = "div",
  size = "md",
  className = "",
  bodyClassName = "p-5",
  tilt = 0,
  ...rest
}: PanelProps) {
  const ref = useRef<HTMLElement | null>(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const handleMove = (event: React.PointerEvent<HTMLElement>) => {
    // Touch and pen have no hover, so a tap would leave the panel tilted.
    if (event.pointerType !== "mouse") return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width - 0.5;
      const y = (clientY - rect.top) / rect.height - 0.5;
      node.style.setProperty("--ry", `${x * 2 * tilt}deg`);
      node.style.setProperty("--rx", `${-y * 2 * tilt}deg`);
    });
  };

  const reset = () => {
    cancelAnimationFrame(frame.current);
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };

  const pointer = tilt > 0 ? { onPointerMove: handleMove, onPointerLeave: reset } : {};

  return (
    <Tag
      ref={ref}
      className={`panel flex flex-col ${size === "sm" ? "panel-sm" : ""} ${className}`}
      {...pointer}
      {...rest}
    >
      <span className="panel-marks" aria-hidden="true" />
      {header && <Header className="panel-header">{header}</Header>}
      <div className={`flex-1 ${bodyClassName}`}>{children}</div>
    </Tag>
  );
}
