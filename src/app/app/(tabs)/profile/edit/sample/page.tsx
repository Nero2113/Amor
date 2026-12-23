import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditSections } from "@/components/profile/EditSections";
import app from "@/content/app.json";

const ED = app.profile.editor;
export const metadata: Metadata = { title: "Edit profile preview", robots: { index: false } };

/** Edit profile with sample data, for design reviews and the prototype.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex w-full max-w-[48rem] flex-1 flex-col gap-5 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{ED.title}</h1>
      <p className="text-body-m text-ink-muted">{ED.lead}</p>
      <EditSections uid="sample" photos={4} voice={false} />
    </div>
  );
}
