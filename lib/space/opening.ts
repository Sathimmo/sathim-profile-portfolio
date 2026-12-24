/** Set in localStorage once the opening has played. */
export const VISITED_KEY = "opening-played";

/**
 * Runs before the first paint. When the opening is about to play, the parked
 * ship must not show first and then vanish; `data-opening` hides it.
 */
export const openingScript = `try{if(!localStorage.getItem("${VISITED_KEY}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.opening=""}catch{}`;

/** The opening is over, or will not play after all. */
export function endOpening() {
  delete document.documentElement.dataset.opening;
}
