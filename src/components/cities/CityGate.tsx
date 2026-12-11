import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { loadCityStatus, loadUpcomingTickets } from "@/lib/cities/data";
import { createServerClient } from "@/lib/supabase/server";
import { Waiting, type WaitingTicket } from "./Waiting";

/** Shows `children` when the member's city is open; the waiting card (or its one-line version) when not.
 *  If the status can't be read, the page shows as usual (its own queries hide people anyway). */
export async function CityGate({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  await connection();
  let status = null;
  try {
    status = await loadCityStatus(await createServerClient());
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  if (status && !status.open) {
    // Tickets bought before a move stay reachable (their mixer page holds the QR for the door).
    let tickets: WaitingTicket[] = [];
    if (!compact) {
      try {
        tickets = await loadUpcomingTickets(await createServerClient());
      } catch (e) {
        unstable_rethrow(e);
        console.error(e);
      }
    }
    return <Waiting status={status} compact={compact} tickets={tickets} />;
  }
  return <>{children}</>;
}
