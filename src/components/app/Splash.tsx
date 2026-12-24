import { Logo } from "@/components/ui/Logo";
import { PLUS_KEY } from "./plus-key";

/** Runs before first paint: shows the splash once per visit (tab), not on every reload (CSS hides it;
 *  removing the element would make React put it back while hydrating). */
const ONCE = `try{var d=document.documentElement.dataset;if(localStorage.getItem("${PLUS_KEY}")==="1")d.plus="";if(sessionStorage.getItem("amor_splash"))d.splashSeen="";else sessionStorage.setItem("amor_splash","1")}catch(e){}`;

/**
 * Design: the title screen (wine, the heart pin and "amor" in the middle) when the app opens. It fades
 * by itself after about a second and never blocks a tap (pointer-events: none). Decorative only.
 * Follows light and dark mode (the page's own colours), and Plus members see the gold heart.
 */
export function Splash() {
  return (
    <>
      <div
        id="amor-splash"
        data-testid="app-splash"
        aria-hidden="true"
        className="app-splash pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-app"
      >
        <Logo className="splash-std animate-[pop_0.5s_ease-out_both] text-[4.5rem] lg:text-[6rem]" />
        <Logo
          plus
          className="splash-plus animate-[pop_0.5s_ease-out_both] text-[4.5rem] lg:text-[6rem]"
        />
      </div>
      <script dangerouslySetInnerHTML={{ __html: ONCE }} />
    </>
  );
}
