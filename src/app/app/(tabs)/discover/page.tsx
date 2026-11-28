import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";
import { NAV_ITEMS } from "@/components/ui/nav-items";

const tab = NAV_ITEMS.find((t) => t.href === "/discover")!;
export const metadata: Metadata = { title: tab.label };

// Placeholder until this tab is built in a later phase (see docs/PLAN.md).
export default function Page() {
  return <EmptyState title={tab.label} body={tab.body} />;
}
