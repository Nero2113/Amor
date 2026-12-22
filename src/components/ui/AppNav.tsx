"use client";

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import app from "@/content/app.json";
import { usePathname } from "next/navigation";
import { toPublicAppPath } from "@/lib/routing/host";
import { cn } from "./cn";
import { NAV_ITEMS } from "./nav-items";
import { setChatsDot, useChatsDot } from "./chats-dot";
import { useEffect } from "react";

/** The dot on Chats: on for a new match, cleared once you open Chats. */
function useDot(pathname: string) {
  const inChats = pathname === "/chats" || pathname.startsWith("/chats/");
  const dot = useChatsDot();
  useEffect(() => {
    if (inChats) setChatsDot(false);
  }, [inChats]);
  return dot && !inChats;
}

function Dot() {
  return (
    <span
      data-testid="chats-dot"
      className="absolute top-0 right-0 size-2.5 rounded-full bg-brand ring-2 ring-surface"
    >
      <span className="sr-only">{app.nav.newInChats}</span>
    </span>
  );
}

/** Design: NavItem (Layout = Bottom). Phones and tablets below 1024px. */
export function BottomNav() {
  const pathname = toPublicAppPath(usePathname());
  const dot = useDot(pathname);
  return (
    <nav
      aria-label="Main"
      className="[view-transition-name:amor-bottom-nav] [view-transition-class:chrome] fixed inset-x-0 bottom-0 z-20 flex justify-between border-t border-line-subtle bg-surface px-1 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden"
    >
      {NAV_ITEMS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md text-label-s",
              active ? "text-ink-brand" : "text-ink-muted",
            )}
          >
            <span className="relative">
              <Icon active={active} className={active ? "animate-tab-bounce" : undefined} />
              {dot && href === "/chats" && <Dot />}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Design: Sidebar. Desktop, 1024px and up. */
export function Sidebar() {
  const pathname = toPublicAppPath(usePathname());
  const dot = useDot(pathname);
  return (
    <nav
      aria-label="Main"
      className="[view-transition-name:amor-sidebar] [view-transition-class:chrome] sticky top-0 hidden h-dvh w-62 shrink-0 flex-col gap-2 border-r border-line-subtle bg-surface px-4 pt-6 lg:flex"
    >
      <Link href="/discover" className="mb-4 min-h-11 text-heading-l" aria-label="Amor home">
        <Logo />
      </Link>
      {NAV_ITEMS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center gap-3 rounded-md px-4 text-label-s transition-colors",
              active ? "bg-app text-ink-brand" : "text-ink-muted hover:bg-app",
            )}
          >
            <span className="relative">
              <Icon active={active} className={active ? "animate-tab-bounce" : undefined} />
              {dot && href === "/chats" && <Dot />}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
