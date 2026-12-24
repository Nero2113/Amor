import { connection } from "next/server";
import { Logo } from "@/components/ui/Logo";
import { RememberPlus } from "./RememberPlus";
import { loadPlus, NO_PLUS } from "@/lib/plus/data";
import { createServerClient } from "@/lib/supabase/server";

/** The app's logo, with the Plus star for members who have Amor Plus. */
export async function AppLogo({ className }: { className?: string }) {
  await connection();
  const plus = await loadPlus(await createServerClient()).catch(() => NO_PLUS);
  return (
    <>
      <Logo className={className} plus={plus.active} />
      <RememberPlus active={plus.active} />
    </>
  );
}
