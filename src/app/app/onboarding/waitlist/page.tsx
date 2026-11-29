import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { buttonClasses } from "@/components/ui/Button";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import Link from "next/link";

const W = app.onboarding.steps.waitlist;
export const metadata: Metadata = { title: W.title };

async function Body() {
  const { position, supabase, uid } = await loadOnboarding();
  guard(position, "verify");
  const { data } = await supabase
    .from("city_waitlist")
    .select("city_name")
    .eq("user_id", uid)
    .maybeSingle();
  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="relative -rotate-1 animate-drop-in rounded-sm bg-surface p-5 shadow-[0_4px_12px_rgba(46,10,20,0.14)] before:absolute before:-top-2.5 before:left-1/2 before:h-4 before:w-14 before:-translate-x-1/2 before:-rotate-3 before:bg-highlight/80 before:content-['']">
        <p className="text-body-m text-ink-muted">
          {W.body.replace("{city}", data?.city_name ?? "your city")}
        </p>
      </div>
      <div className="flex-1" />
      <Link href="/onboarding/verify" className={buttonClasses("primary", "lg", "w-full")}>
        {W.cta}
      </Link>
    </div>
  );
}
export default function Page() {
  return (
    <StepFrame step="area" title={W.title} back="/onboarding/area">
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
