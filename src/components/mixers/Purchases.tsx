import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { naira, type Purchase } from "@/lib/mixers/types";

const P = app.settings.purchases;

/** Design: Settings → Purchases. Each payment as a till receipt: ticket, Paystack's fee, total, reference. */
export function Purchases({ purchases }: { purchases: Purchase[] }) {
  return (
    <div className="flex w-full max-w-[40rem] flex-col gap-5 self-center">
      <h1 className="text-heading-l text-ink lg:text-display-l">{P.title}</h1>
      {purchases.length === 0 ? (
        <p className="text-body-m text-ink-muted">{P.none}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {purchases.map((p) => (
            <li
              key={p.reference}
              data-testid="purchase"
              className="flex flex-col gap-2 rounded-[2px] border-y-4 border-dotted border-line bg-surface px-5 py-4 font-mono text-body-s text-ink shadow-[0_3px_10px_rgba(46,10,20,0.1)]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 font-sans">
                <p className="text-label-l">
                  {p.mixerName} · {p.className}
                </p>
                <p className="text-label-s text-ink-muted">{P.status[p.status]}</p>
              </div>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                <dt>{P.price}</dt>
                <dd className="text-right">{naira(p.priceKobo)}</dd>
                <dt>{P.fee}</dt>
                <dd className="text-right">{naira(p.feeKobo)}</dd>
                <dt className="font-bold">{P.total}</dt>
                <dd className="text-right font-bold">{naira(p.amountKobo)}</dd>
                <dt>{P.reference}</dt>
                <dd className="text-right break-all">{p.reference}</dd>
              </dl>
              {p.paidAt && <p className="text-ink-muted">{lagosLabel(p.paidAt)}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
