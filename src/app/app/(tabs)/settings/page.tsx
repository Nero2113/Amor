import type { Metadata } from "next";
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
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { signOut } from "@/lib/auth/actions";
import { hasUnusedTickets } from "@/lib/mixers/data";
import { loadSettings } from "@/lib/settings/data";
import { createServerClient } from "@/lib/supabase/server";

const S = app.settings;
export const metadata: Metadata = { title: S.title };

async function Body() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fsettings");
  const [settings, { data: blocks }, { data: staff }, { data: venues }, unusedTickets] =
    await Promise.all([
      loadSettings(supabase, uid),
      supabase.rpc("my_blocks"),
      supabase.rpc("i_am_staff"),
      supabase.rpc("i_manage_spots"),
      hasUnusedTickets(supabase),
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
          <NotificationsCard values={settings.notifications} index={1} />
          <BlockedCard people={blocked} index={2} />
          <DeleteCard erasesOn={null} index={3} unusedTickets={unusedTickets} />
        </>
      )}
      {staff === true && (
        <Card title={app.moderation.title} index={4}>
          <Button href="/moderation" variant="secondary">
            {app.moderation.queue}
          </Button>
        </Card>
      )}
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
        <p className="text-body-m text-ink-muted">{app.settings.events.body}</p>
        <Button href="/events" variant="secondary">
          {app.settings.events.open}
        </Button>
      </Card>
      <Card title={app.settings.organise.title} index={7}>
        <p className="text-body-m text-ink-muted">{app.settings.organise.body}</p>
        <Button href="/organise" variant="secondary">
          {app.settings.organise.open}
        </Button>
      </Card>
      {venues === true && (
        <Card title={app.settings.venues.title} index={5}>
          <p className="text-body-m text-ink-muted">{app.settings.venues.body}</p>
          <Button href="/venues" variant="secondary">
            {app.settings.venues.open}
          </Button>
        </Card>
      )}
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
