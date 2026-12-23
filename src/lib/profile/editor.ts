import { redirect } from "next/navigation";
import { loadOnboarding } from "@/lib/onboarding/data";

/** For Edit profile pages: the signed-in member, sent to finish sign-up first if they haven't. */
export async function loadEditor() {
  const o = await loadOnboarding();
  if (o.position !== "done") redirect(`/onboarding/${o.position}`);
  return o;
}
