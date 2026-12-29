import { SampleReadReceipts } from "./SampleReadReceipts";
import { SampleIncognito } from "./SampleIncognito";
import { Suspense } from "react";
import type { Metadata } from "next";
import { StaffCard } from "@/components/settings/StaffCard";
import { DataCard } from "@/components/settings/DataCard";
import { SampleMoveCity } from "./SampleMoveCity";
import { notFound } from "next/navigation";
import {
  Card,
  DeleteCard,
  NotificationsCard,
  PauseCard,
} from "@/components/settings/SettingsCards";
import { PushCard } from "@/components/settings/PushCard";
import { AppearanceCard } from "@/components/settings/AppearanceCard";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Settings preview", robots: { index: false } };

/** Settings with example values, for design reviews and the prototype (buttons don't save).
 *  Hidden in production unless SHOW_DESIGN=1. The last card shows the "deletion pending" state. */
async function SampleStaffSlot({ searchParams }: { searchParams: Promise<{ staff?: string }> }) {
  const { staff } = await searchParams;
  return (
    <StaffCard
      staff={staff === "admin" || staff === "moderator"}
      admin={staff === "admin"}
      venues={staff === "admin" || staff === "venue"}
      index={4}
    />
  );
}

async function SampleIncognitoSlot({ searchParams }: { searchParams: Promise<{ plus?: string }> }) {
  const { plus } = await searchParams;
  return <SampleIncognito plus={plus === "1"} />;
}

export default function SettingsPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ plus?: string; staff?: string }>;
}) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const S = app.settings;
  return (
    <div className="flex w-full max-w-[40rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{S.title}</h1>
      <div className="flex flex-col gap-7">
        <PauseCard paused={false} index={0} />
        <PushCard />
        <AppearanceCard />
        <NotificationsCard
          values={{
            matches: true,
            messages: true,
            expiry_warnings: true,
            dates: true,
            date_night: true,
            mixers: false,
            plus: true,
          }}
          index={1}
        />
        <SampleReadReceipts index={2} />
        <Suspense>
          <SampleIncognitoSlot searchParams={searchParams} />
        </Suspense>
        <SampleMoveCity />
        <DeleteCard erasesOn={null} index={2} unusedTickets />
        <DataCard index={2} />
        <Suspense>
          <SampleStaffSlot searchParams={searchParams} />
        </Suspense>
        <Card title={S.account} index={3}>
          <Button type="button" variant="secondary">
            {S.signOut}
          </Button>
        </Card>
        <DeleteCard erasesOn="2026-12-13T12:00:00Z" index={4} />
      </div>
    </div>
  );
}
