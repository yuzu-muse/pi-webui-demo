// Three layout tiers, set by content not device names. Phone gets the
// drawer layout, tablet keeps the sidebar inline but narrower with touch
// targets, desktop gets the full resizable sidebar and dense controls.
// Boundaries match Tailwind md (768) and lg (1024) so CSS and JS agree.

export type LayoutTier = "phone" | "tablet" | "desktop";

export const TABLET_MIN_WIDTH = 768;
export const DESKTOP_MIN_WIDTH = 1024;

export function layoutTier(width: number): LayoutTier {
  if (width < TABLET_MIN_WIDTH) return "phone";
  if (width < DESKTOP_MIN_WIDTH) return "tablet";
  return "desktop";
}

/** Sidebar width the tier starts at before the user drags it. */
export function defaultSidebarWidth(tier: LayoutTier): number {
  return tier === "tablet" ? 288 : 320;
}
