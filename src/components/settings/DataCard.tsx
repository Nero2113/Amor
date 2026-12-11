import { buttonClasses } from "@/components/ui/Button";
import app from "@/content/app.json";
import { Card } from "./SettingsCards";

const D = app.settings.data;

/** Settings: download a copy of your data (a JSON file from /api/me/export). */
export function DataCard({ index }: { index: number }) {
  return (
    <Card title={D.title} index={index}>
      <p className="text-body-m text-ink-muted">{D.body}</p>
      <a href="/api/me/export" download className={buttonClasses("secondary", "md", "w-fit")}>
        {D.download}
      </a>
    </Card>
  );
}
