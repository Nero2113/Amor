import { ReadReceiptsCard } from "@/components/settings/ReadReceiptsCard";
import { IncognitoCard } from "@/components/settings/IncognitoCard";
import { NO_PLUS, loadPerks, loadPlus } from "@/lib/plus/data";
import type { Metadata } from "next";
import { StaffCard } from "@/components/settings/StaffCard";
import { DataCard } from "@/components/settings/DataCard";
import { cityText } from "@/lib/cities/copy";
import { MoveCity } from "@/components/settings/MoveCity";
import { cancelMoveAction, loadMyMove, requestMoveAction } from "@/lib/cities/moves";
import { CITY_IDS, CITY_NAMES, isCityId, type CityId } from "@/lib/cities/types";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  Card,
  DeleteCard,
  NotificationsCard,
  PauseCard,
} from "@/components/settings/SettingsCards";
import { BlockedCard } from "@/components/settings/BlockedCard";
import { PushCard } from "@/components/settings/PushCard";
import { AppearanceCard } from "@/components/settings/AppearanceCard";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { signOut } from "@/lib/auth/actions";
import { hasUnusedTickets } from "@/lib/mixers/data";
import { loadSettings } from "@/lib/settings/data";
import { createServerClient } from "@/lib/supabase/server";

const S = app.settings;
export const metadata: Metadata = { title: S.title };

/** The member's city and area, and every Amor city's areas (for Move city). Null on the "Somewhere else" list. */
async function loadPlace(supabase: Awaited<ReturnType<typeof createServerClient>>, uid: string) {
  const [{ data: me }, { data: areas }] = await Promise.all([
    supabase.from("profiles").select("city_id, areas(name)").eq("id", uid).maybeSingle(),
    supabase
      .from("areas")
      .select("id, name, city_id")
      .in("city_id", [...CITY_IDS])
      .order("name"),
  ]);
  if (!me || !isCityId(me.city_id)) return null;
  return {
    city: { id: me.city_id, name: CITY_NAMES[me.city_id] },
    area: (me.areas as unknown as { name: string } | null)?.name ?? null,
    areas: ((areas ?? []) as { id: number; name: string; city_id: CityId }[]).map((a) => ({
      id: a.id,
      name: a.name,
      cityId: a.city_id,
    })),
  };
}

async function Body() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fsettings");
  const [
    settings,
    { data: blocks },
    { data: staff },
    { data: venues },
    { data: admin },
    { data: org },
    unusedTickets,
    place,
    move,
    plus,
    perks,
  ] = await Promise.all([
    loadSettings(supabase, uid),
    supabase.rpc("my_blocks"),
    supabase.rpc("i_am_staff"),
    supabase.rpc("i_manage_spots"),
    supabase.rpc("i_am_admin"),
    supabase.rpc("my_organiser"),
    hasUnusedTickets(supabase),
    loadPlace(supabase, uid),
    loadMyMove().catch(() => null),
    loadPlus(supabase).catch(() => NO_PLUS),
    loadPerks(supabase).catch(() => null),
  ]);

  const blocked = ((blocks ?? []) as { person_id: string; first_name: string }[]).map((b) => ({
    id: b.person_id,
    name: b.first_name,
  }));
  const pending = settings.status === "pending_deletion";
  return (
    <div className="flex flex-col gap-7">
      {pending ? (
        <DeleteCard erasesOn={settings.erasesOn} index={0} />
      ) : (
        <>
          <PauseCard paused={settings.status === "paused"} index={0} />
          <PushCard />
          <AppearanceCard />
          <NotificationsCard values={settings.notifications} index={1} />
          <ReadReceiptsCard on={settings.readReceipts} index={2} />
          <IncognitoCard plus={plus.active} on={!!perks?.incognito} index={0} />
          <BlockedCard people={blocked} index={2} />
          {place && (
            <MoveCity
              city={place.city}
              area={place.area}
              areas={place.areas}
              initial={move}
              actions={{ request: requestMoveAction, cancel: cancelMoveAction }}
              index={1}
            />
          )}
          <DeleteCard erasesOn={null} index={3} unusedTickets={unusedTickets} />
        </>
      )}
      <StaffCard staff={staff === true} admin={admin === true} venues={venues === true} index={4} />
      <Card title={app.plus.settingsTitle} index={4} tone="bg-[#FFE7B8]">
        <p className="text-body-m text-ink-muted">{app.plus.settingsBody}</p>
        <Button href="/plus" variant="gold">
          {app.plus.open}
        </Button>
      </Card>
      <Card title={app.settings.purchases.link} index={5}>
        <p className="text-body-m text-ink-muted">{app.settings.purchases.linkBody}</p>
        <Button href="/settings/purchases" variant="secondary">
          {app.settings.purchases.open}
        </Button>
      </Card>
      <Card title={app.settings.events.title} index={6}>
        <p className="text-body-m text-ink-muted">
          {cityText(app.settings.events.body, place?.city.name ?? "Lagos")}
        </p>
        <Button href="/events" variant="secondary">
          {app.settings.events.open}
        </Button>
      </Card>
      {(org as { status: string }[] | null)?.[0]?.status === "approved" ? (
        <Card title={app.studio.title} index={7}>
          <p className="text-body-m text-ink-muted">{app.studio.notice.approvedBody}</p>
          <Button href="/studio" variant="secondary">
            {app.studio.notice.open}
          </Button>
        </Card>
      ) : (
        <Card title={app.settings.organise.title} index={7}>
          <p className="text-body-m text-ink-muted">
            {cityText(app.settings.organise.body, place?.city.name ?? "Lagos")}
          </p>
          <Button href="/studio" variant="secondary">
            {app.settings.organise.open}
          </Button>
        </Card>
      )}
      <DataCard index={2} />
      <Card title={S.account} index={3}>
        <form action={signOut}>
          <Button type="submit" variant="secondary">
            {S.signOut}
          </Button>
        </form>
      </Card>
    </div>
  );
}

/** Design: Settings (scrapbook index cards). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[40rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{S.title}</h1>
      <Suspense>
        <Body />
      </Suspense>
    </div>
  );
}
