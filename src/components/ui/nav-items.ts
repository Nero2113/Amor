import type { ComponentType, SVGProps } from "react";
import app from "@/content/app.json";
import { ChatsIcon, DiscoverIcon, LikesIcon, ProfileIcon } from "./icons";

export type NavHref = "/discover" | "/likes" | "/chats" | "/profile";
export interface NavItem {
  href: NavHref;
  label: string;
  body: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const ICONS: Record<NavHref, NavItem["Icon"]> = {
  "/discover": DiscoverIcon,
  "/likes": LikesIcon,
  "/chats": ChatsIcon,
  "/profile": ProfileIcon,
};

/** The four app tabs. Labels and copy come from src/content/app.json (shared with the design). */
export const NAV_ITEMS: NavItem[] = app.tabs.map((t) => ({
  href: t.href as NavHref,
  label: t.label,
  body: t.body,
  Icon: ICONS[t.href as NavHref],
}));
