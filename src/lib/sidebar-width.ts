export const SIDEBAR_MIN_WIDTH = 220;
export const SIDEBAR_MAX_WIDTH = 480;
export const SIDEBAR_KEYBOARD_STEP = 16;

export function clampSidebarWidth(width: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width));
}

export function resizeSidebarWithKey(width: number, key: string): number {
  if (key === "ArrowLeft")
    return clampSidebarWidth(width - SIDEBAR_KEYBOARD_STEP);
  if (key === "ArrowRight")
    return clampSidebarWidth(width + SIDEBAR_KEYBOARD_STEP);
  if (key === "Home") return SIDEBAR_MIN_WIDTH;
  if (key === "End") return SIDEBAR_MAX_WIDTH;
  return width;
}
