/** How long the light line takes to cross a card. Must match globals.css. */
export const SCAN_MS = 450;

let active: { element: HTMLElement; startedAt: number } | null = null;

/** Tells the ship which card is being scanned, so it can aim its beam. */
export function startScan(element: HTMLElement) {
  active = { element, startedAt: performance.now() };
}

/** Where the light line meets the edge nearest the ship, in viewport pixels. */
export function scanPoint(shipX: number) {
  if (!active) return null;
  const progress = (performance.now() - active.startedAt) / SCAN_MS;
  if (progress >= 1) {
    active = null;
    return null;
  }
  const rect = active.element.getBoundingClientRect();
  return {
    x: shipX > rect.right ? rect.right : rect.left,
    y: rect.top + 30 + (rect.height - 60) * progress,
    strength: Math.sin(progress * Math.PI),
  };
}
