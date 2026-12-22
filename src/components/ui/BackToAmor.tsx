import Link from "next/link";
import app from "@/content/app.json";

/** First thing in the staff and Studio headers: straight back to the dating app. */
export function BackToAmor() {
  return (
    <Link
      href="/discover"
      className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-label-m text-ink-brand hover:bg-app focus-visible:outline-3 focus-visible:outline-focus"
    >
      <span aria-hidden="true">←</span>
      {app.nav.backToAmor}
    </Link>
  );
}
