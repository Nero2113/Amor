"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { CloseIcon, MenuIcon } from "@/components/ui/icons";
import site from "@/content/site.json";
import { appUrl } from "@/lib/site/urls";

/** Design: website Header. Inline links from 1024px; a "Menu" button with a drop-down panel below that. */
export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Esc closes the menu and returns focus to the Menu button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const links = site.nav.map((l) => {
    const active = pathname === l.path;
    return { ...l, active };
  });

  return (
    <>
      {/* Desktop */}
      <nav aria-label="Main" className="hidden flex-1 items-center justify-center gap-8 lg:flex">
        {links.map((l) => (
          <Link
            key={l.path}
            href={l.path}
            aria-current={l.active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 min-w-11 items-center justify-center text-label-m",
              l.active
                ? "text-ink-brand underline underline-offset-4"
                : "text-ink hover:text-ink-brand",
            )}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="hidden lg:block">
        <a href={appUrl()} className={buttonClasses("primary", "md")}>
          {site.cta}
        </a>
      </div>

      {/* Phones and tablets */}
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 min-w-[5.75rem] items-center justify-center gap-2 rounded-md border-[1.5px] border-line-strong px-3 text-label-s text-ink-brand lg:hidden"
      >
        {open ? <CloseIcon width={18} height={18} /> : <MenuIcon width={18} height={18} />}
        Menu
      </button>
      <div
        id="site-menu"
        hidden={!open}
        className="absolute inset-x-0 top-full z-30 animate-menu-in border-b border-line-subtle bg-surface px-4 pb-6 shadow-[0_12px_24px_-12px_rgb(46_10_20/0.25)] lg:hidden"
      >
        <nav aria-label="Main" className="flex flex-col py-2">
          {links.map((l) => (
            <Link
              key={l.path}
              href={l.path}
              aria-current={l.active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                "flex min-h-12 items-center border-b border-line-subtle text-heading-s",
                l.active ? "text-ink-brand" : "text-ink",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <a href={appUrl()} className={buttonClasses("primary", "lg", "mt-4 w-full")}>
          {site.cta}
        </a>
      </div>
    </>
  );
}
