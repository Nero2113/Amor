import site from "@/content/site.json";

/** Fills {name}, {cac}, {address}, {email}, {privacyEmail} and {legalEmail} with the business details in site.json. */
export function withBusiness(s: string): string {
  return s.replace(
    /\{(name|cac|address|email|privacyEmail|legalEmail)\}/g,
    (_, k: keyof typeof site.business) => String(site.business[k]),
  );
}
