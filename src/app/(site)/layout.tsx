import { CarrySource } from "@/components/site/CarrySource";
import { SiteFooter } from "@/components/site/SiteFooter";
import { appUrl } from "@/lib/site/urls";
import { SiteHeader } from "@/components/site/SiteHeader";
import { PageTransition } from "@/components/ui/PageTransition";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <PageTransition>
        <main className="bg-surface">{children}</main>
      </PageTransition>
      <SiteFooter />
      <CarrySource app={appUrl("")} />
    </>
  );
}
