import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PayPage } from "@/components/payments/PayPage";
import app from "@/content/app.json";
import { payRequestStatusAction, startPayRequestAction } from "@/lib/payments/pay-for-me";
import { loadPayView } from "@/lib/payments/pay-for-me-data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: app.payForMe.page.metaTitle,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function Body({ token, returned }: { token: string; returned: boolean }) {
  await connection();
  const view = await loadPayView(await createServerClient(), token).catch((e: Error) => {
    console.error(e.message);
    return null;
  });
  return (
    <PayPage
      token={token}
      view={view}
      returned={returned}
      actions={{ start: startPayRequestAction, status: payRequestStatusAction }}
    />
  );
}

async function Params({ params, searchParams }: PageProps<"/app/pay/[token]">) {
  const { token } = await params;
  const { paid } = await searchParams;
  return <Body token={token} returned={paid === "1"} />;
}

/** Pay for me: the link a member shares. Anyone can open it, signed out included (src/lib/auth/access.ts). */
export default function Page(props: PageProps<"/app/pay/[token]">) {
  return (
    <Suspense>
      <Params {...props} />
    </Suspense>
  );
}
