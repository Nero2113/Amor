import type { ReactNode } from "react";

/** The page around one Edit profile section: a title, a line about it, then the form. */
export function EditFrame({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex w-full max-w-[40rem] flex-1 flex-col gap-4 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink">{title}</h1>
      {lead && <p className="text-body-m text-ink-muted">{lead}</p>}
      {children}
    </div>
  );
}
