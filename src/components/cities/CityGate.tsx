import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { loadCityStatus } from "@/lib/cities/data";
import { createServerClient } from "@/lib/supabase/server";
import { Waiting } from "./Waiting";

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
  if (status && !status.open) return <Waiting status={status} compact={compact} />;
  return <>{children}</>;
}
