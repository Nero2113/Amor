"use client";

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import app from "@/content/app.json";
import { usePathname } from "next/navigation";
import { toPublicAppPath } from "@/lib/routing/host";
import { cn } from "./cn";
import { NAV_ITEMS } from "./nav-items";
import { setChatsDot, useChatsDot } from "./chats-dot";
import { useEffect, type ReactNode } from "react";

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
      data-tabbar
      className="[view-transition-name:amor-bottom-nav] [view-transition-class:chrome] fixed inset-x-0 bottom-0 z-20 flex justify-between border-t border-line-subtle bg-surface px-1 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden"
    >
      {NAV_ITEMS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            data-tab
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
            <span data-tab-label>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Design: Sidebar. Desktop, 1024px and up. */
export function Sidebar({ logo }: { logo?: ReactNode }) {
  const pathname = toPublicAppPath(usePathname());
  const dot = useDot(pathname);
  return (
    <nav
      aria-label="Main"
      className="[view-transition-name:amor-sidebar] [view-transition-class:chrome] sticky top-0 hidden h-dvh w-62 shrink-0 flex-col gap-2 border-r border-line-subtle bg-surface px-4 pt-6 lg:flex"
    >
      <Link href="/discover" className="mb-4 min-h-11 text-heading-l" aria-label={app.nav.home}>
        {logo ?? <Logo />}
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
            <span data-tab-label>{label}</span>
          </Link>
        );
      })}
      <QuickLinks layout="side" />
    </nav>
  );
}

/** Amor Plus and Settings, one tap away: in the phone's top bar and the PC's side menu. */
export function QuickLinks({ layout }: { layout: "bar" | "side" }) {
  const pathname = toPublicAppPath(usePathname());
  const onSettings = pathname === "/settings" || pathname.startsWith("/settings/");
  if (layout === "bar")
    return (
      <div className="flex items-center gap-1">
        <Link
          data-quick
          href="/plus?from=nav"
          className="inline-flex min-h-11 items-center gap-1 rounded-full bg-[linear-gradient(135deg,#FFD66B,#FFB547)] px-3 text-label-s text-[#2E0A14] shadow-[0_2px_6px_rgba(46,10,20,0.15)]"
        >
          <SparkleDoodle />
          {app.nav.plus}
        </Link>
        <Link
          data-quick
          href="/settings"
          aria-current={onSettings ? "page" : undefined}
          className="grid size-11 place-items-center rounded-full text-ink-muted hover:bg-app focus-visible:outline-3 focus-visible:outline-focus aria-[current=page]:text-ink-brand"
        >
          <GearIcon />
          <span className="sr-only">{app.nav.settings}</span>
        </Link>
      </div>
    );
  return (
    <div className="mt-auto flex flex-col gap-2 pb-6">
      <Link
        data-quick
        href="/plus?from=nav"
        className="flex min-h-12 items-center gap-3 rounded-md bg-[linear-gradient(135deg,#FFD66B,#FFB547)] px-4 text-label-s text-[#2E0A14]"
      >
        <SparkleDoodle />
        {app.nav.plus}
      </Link>
      <Link
        data-quick
        href="/settings"
        aria-current={onSettings ? "page" : undefined}
        className={cn(
          "flex min-h-12 items-center gap-3 rounded-md px-4 text-label-s transition-colors",
          onSettings ? "bg-app text-ink-brand" : "text-ink-muted hover:bg-app",
        )}
      >
        <GearIcon />
        {app.nav.settings}
      </Link>
    </div>
  );
}

/** Amor Plus: a hand-drawn sparkle (Amor's own doodle, matching the Plus sparkles on the logo pin). */
function SparkleDoodle() {
  return (
    <svg
      aria-hidden="true"
      data-testid="plus-doodle"
      viewBox="0 0 28 28"
      className="size-5 shrink-0 overflow-visible"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M12 3.5c.6 4.3 2.4 6.6 7.2 7.6-4.6 1.1-6.4 3.3-7.1 8.1-.8-4.7-2.7-7-7.4-8 4.6-1.1 6.6-3.4 7.3-7.7Z"
        fill="#FFF3D1"
      />
      <path d="M21.5 17.5v5M19 20h5" />
      <path d="M22.6 4.4l.3 1.6M24.6 6.2l-1.5.6" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}
