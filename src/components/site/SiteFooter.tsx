import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import site from "@/content/site.json";
import { BusinessDetails } from "./LegalPage";

export function SiteFooter() {
  return (
    <footer className="bg-brand-strong text-on-brand">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-4 pt-8 pb-10 lg:flex-row lg:items-center lg:gap-8 lg:px-16 lg:pb-12 xl:px-30">
        <p className="text-heading-m">
          <Logo onBrand />
        </p>
        <nav aria-label="Footer" className="flex flex-1 flex-wrap gap-x-4 lg:gap-x-6">
          {site.footer.map((l) => (
            <Link
              key={l.path}
              href={l.path}
              className="inline-flex min-h-11 min-w-11 items-center text-body-s hover:underline"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-1 text-body-s lg:max-w-[24rem] lg:text-right">
          <p>{site.copyright}</p>
          <BusinessDetails className="opacity-90" testId="footer-business" />
        </div>
      </div>
    </footer>
  );
}
