import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { SiteNav } from "./SiteNav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line-subtle bg-surface [view-transition-class:chrome] [view-transition-name:amor-site-header]">
      <div className="relative mx-auto flex max-w-[90rem] items-center justify-between gap-8 px-4 py-3 lg:px-16 lg:py-[1.125rem] xl:px-30">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-heading-l"
          aria-label="Amor home"
        >
          <Logo />
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
