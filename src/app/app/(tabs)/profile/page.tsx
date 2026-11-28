import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { NAV_ITEMS } from "@/components/ui/nav-items";
import app from "@/content/app.json";
import { signOut } from "@/lib/auth/actions";

const tab = NAV_ITEMS.find((t) => t.href === "/profile")!;
export const metadata: Metadata = { title: tab.label };

// Placeholder until this tab is built (Phase 2, task 8). Sign out works now.
export default function Page() {
  return (
    <EmptyState title={tab.label} body={tab.body}>
      <form action={signOut}>
        <Button type="submit" variant="secondary">
          {app.settings.signOut}
        </Button>
      </form>
    </EmptyState>
  );
}
