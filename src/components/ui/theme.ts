/** Appearance (Settings): kept on this device. Applied to <html data-theme> before first paint by
 *  THEME_SCRIPT, so a dark-mode member never sees a light flash. With nothing saved, Amor matches
 *  the phone ("system"). */
export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "amor-theme";
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=t==="dark"||t==="light"?t:"system"}catch(e){document.documentElement.dataset.theme="system"}`;

export function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "dark" || t === "light" ? t : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    // private mode: it lasts until the page closes
  }
}
