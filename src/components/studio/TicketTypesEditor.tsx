import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { blankType, organiserShare, type TypeRow } from "@/lib/events/tickets";

const T = app.studio.tickets;
const input = "min-h-11 w-full rounded-md border border-line bg-app px-3 text-body-m text-ink";
const digits = (v: string) => v.replace(/[^0-9]/g, "");
const youGet = (naira: string, text: string) =>
  text.replace(
    "{amount}",
    (organiserShare(Number(naira) * 100).organiserKobo / 100).toLocaleString("en-NG"),
  );

/** Up to 5 ticket types, each showing what the organiser gets after Amor's 10%. */
export function TicketTypesEditor({
  rows,
  onChange,
}: {
  rows: TypeRow[];
  onChange: (rows: TypeRow[]) => void;
}) {
  const set = (key: string, patch: Partial<TypeRow>) =>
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
      <p className="text-label-m text-ink">{T.types}</p>
      {rows.map((r, i) => (
        <fieldset
          key={r.key}
          className="flex min-w-0 flex-col gap-2 rounded-[4px] bg-surface p-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
        >
          <legend className="float-left w-full text-label-l text-ink">
            {T.type.replace("{n}", String(i + 1))}
            {r.sold > 0 && ` · ${T.sold.replace("{n}", String(r.sold))}`}
          </legend>
          {field(T.name, r.name, (name) => set(r.key, { name }), { maxLength: 40 })}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {field(T.price, r.price, (v) => set(r.key, { price: digits(v) }), {
              inputMode: "numeric",
              // A sold ticket's price can't change.
              disabled: r.sold > 0,
            })}
            {field(T.places, r.places, (v) => set(r.key, { places: digits(v) }), {
              inputMode: "numeric",
            })}
            {field(T.earlyPrice, r.earlyPrice, (v) => set(r.key, { earlyPrice: digits(v) }), {
              inputMode: "numeric",
            })}
            {field(T.earlyUntil, r.earlyUntil, (earlyUntil) => set(r.key, { earlyUntil }), {
              type: "datetime-local",
            })}
          </div>
          <p className="text-body-s text-ink-muted">{T.priceHint}</p>
          {field(T.perks, r.perks, (perks) => set(r.key, { perks }), { maxLength: 120 })}
          {Number(r.price) >= 500 && (
            <p className="text-label-m text-ink">{youGet(r.price, T.youGet)}</p>
          )}
          {Number(r.earlyPrice) >= 500 && (
            <p className="text-label-m text-ink">{youGet(r.earlyPrice, T.youGetEarly)}</p>
          )}
          {rows.length > 1 && r.sold === 0 && (
            <Button
              type="button"
              variant="ghost"
              className="self-start"
              onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
            >
              {T.removeType.replace("{n}", String(i + 1))}
            </Button>
          )}
        </fieldset>
      ))}
      {rows.length < 5 && (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          onClick={() => onChange([...rows, blankType(crypto.randomUUID())])}
        >
          {T.addType}
        </Button>
      )}
    </div>
  );
}
