import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";
import site from "@/content/site.json";

const page = site.pages.refunds;
export const metadata: Metadata = { title: page.title, description: page.intro };

export default function Page() {
  return <LegalPage page={page} />;
}
