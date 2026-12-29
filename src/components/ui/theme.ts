/** Appearance (Settings): kept on this device. Applied to <html data-theme> before first paint by
 *  THEME_SCRIPT, so a dark-mode member never sees a light flash. With nothing saved, Amor matches
 *  the phone ("system"). */
export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "amor-theme";
/** Style (Settings → Appearance): Playful (the scrapbook look) or Lounge (grown-up, its own light and dark,
 *  for members who find the doodles too young). Kept on this device, on <html data-style>. */
export type Style = "playful" | "lounge";
export const STYLE_KEY = "amor-style";
export const THEME_SCRIPT = `(function(d){try{var t=localStorage.getItem("${THEME_KEY}");d.dataset.theme=t==="dark"||t==="light"?t:"system"}catch(e){d.dataset.theme="system"}try{d.dataset.style=localStorage.getItem("${STYLE_KEY}")==="lounge"?"lounge":"playful"}catch(e){d.dataset.style="playful"}})(document.documentElement)`;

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

export function readStyle(): Style {
  try {
    return localStorage.getItem(STYLE_KEY) === "lounge" ? "lounge" : "playful";
  } catch {
    return "playful";
  }
}

export function applyStyle(s: Style) {
  document.documentElement.dataset.style = s;
  try {
    localStorage.setItem(STYLE_KEY, s);
  } catch {
    // private mode: it lasts until the page closes
  }
}
