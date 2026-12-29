import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { blankPromo, type PromoRow } from "@/lib/events/tickets";

const T = app.studio.tickets;
const input = "min-h-11 w-full rounded-md border border-line bg-app px-3 text-body-m text-ink";
const digits = (v: string) => v.replace(/[^0-9]/g, "");

/** Up to 20 promo codes, each a percentage off the ticket price. */
export function PromosEditor({
  rows,
  onChange,
}: {
  rows: PromoRow[];
  onChange: (rows: PromoRow[]) => void;
}) {
  const set = (key: string, patch: Partial<PromoRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const field = (
    text: string,
    value: string,
    onValue: (v: string) => void,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="flex min-w-0 flex-col gap-1 text-label-m text-ink">
      {text}
      <input className={input} value={value} onChange={(e) => onValue(e.target.value)} {...props} />
    </label>
  );
  return (
    <div className="flex flex-col gap-3">
      <p className="text-label-m text-ink">{T.promos}</p>
      {rows.map((r, i) => (
        <fieldset
          key={r.key}
          className="flex min-w-0 flex-col gap-2 rounded-[4px] bg-surface p-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
        >
          <legend className="float-left w-full text-label-l text-ink">
            {T.promo.replace("{n}", String(i + 1))}
            {r.uses > 0 && ` · ${T.uses.replace("{n}", String(r.uses))}`}
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {field(
              T.code,
              r.code,
              (v) => set(r.key, { code: v.toUpperCase().replace(/[^A-Z0-9]/g, "") }),
              { maxLength: 16, autoCapitalize: "characters", autoComplete: "off" },
            )}
            {field(T.percent, r.percent, (v) => set(r.key, { percent: digits(v) }), {
              inputMode: "numeric",
              maxLength: 2,
            })}
            {field(T.maxUses, r.maxUses, (v) => set(r.key, { maxUses: digits(v) }), {
              inputMode: "numeric",
            })}
            {field(T.endsAt, r.endsAt, (endsAt) => set(r.key, { endsAt }), {
              type: "datetime-local",
            })}
          </div>
          <p className="text-body-s text-ink-muted">{T.codeHint}</p>
          <Button
            type="button"
            variant="ghost"
            className="self-start"
            onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
          >
            {T.removePromo.replace("{n}", String(i + 1))}
          </Button>
        </fieldset>
      ))}
      {rows.length < 20 && (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          onClick={() => onChange([...rows, blankPromo(crypto.randomUUID())])}
        >
          {T.addPromo}
        </Button>
      )}
    </div>
  );
}
