"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import {
  checkAccountAction,
  listBanksAction,
  savePayoutsAction,
  type Bank,
  type Payouts,
} from "@/lib/organisers/payouts";

const P = app.studio.payouts;
const input = "min-h-11 w-full rounded-md border border-line bg-app px-3 text-body-m text-ink";

/** Studio's "Getting paid": choose a bank, check the account name, confirm it's yours. An account saved before
 *  payouts moved to after the event is asked to be confirmed again. */
export function PayoutsCard({ initial }: { initial: Payouts | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [bank, setBank] = useState("");
  const [number, setNumber] = useState("");
  const [name, setName] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<{ error?: string }>) => {
    setBusy(true);
    setError(undefined);
    const r = await work().catch(() => ({ error: P.failed }));
    setError(r.error);
    setBusy(false);
  };
  const close = () => {
    setBanks(null);
    setBank("");
    setNumber("");
    setName(undefined);
    setError(undefined);
  };

  return (
    <section
      aria-labelledby="payouts-title"
      className="flex max-w-[36rem] flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <h2 id="payouts-title" className="text-heading-m text-ink">
        {P.title}
      </h2>
      {saved ? (
        <>
          <p className="text-body-m break-words text-ink">
            {P.saved
              .replace("{bank}", saved.bank)
              .replace("{last4}", saved.last4)
              .replace("{name}", saved.accountName)}
          </p>
          {!saved.confirmed && (
            <div
              role="status"
              className="flex flex-col gap-1 rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-ink"
            >
              <p className="text-label-l">{P.needsConfirm}</p>
              <p className="text-body-s">{P.needsConfirmHint}</p>
            </div>
          )}
        </>
      ) : (
        <p className="text-body-s text-ink-muted">{P.lead}</p>
      )}
      {!banks ? (
        <>
          <FormError message={error} />
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const r = await listBanksAction();
                if (r.banks) setBanks(r.banks);
                return r;
              })
            }
          >
            {saved ? (saved.confirmed ? P.change : P.confirmAccount) : P.add}
          </Button>
        </>
      ) : (
        <form
          className="flex flex-col gap-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const r = await checkAccountAction(bank, number);
              setName(r.accountName);
              return r;
            });
          }}
        >
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {P.bank}
            <select
              className={input}
              value={bank}
              disabled={busy}
              onChange={(e) => {
                setBank(e.target.value);
                setName(undefined);
              }}
            >
              <option value="">{P.pickBank}</option>
              {banks.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {P.number}
            <input
              className={input}
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              aria-describedby="payouts-number-hint"
              value={number}
              disabled={busy}
              onChange={(e) => {
                setNumber(e.target.value.replace(/\D/g, ""));
                setName(undefined);
              }}
            />
          </label>
          <p id="payouts-number-hint" className="text-body-s text-ink-muted">
            {P.numberHint}
          </p>
          <FormError message={error} />
          {name && (
            <p role="status" className="text-body-s text-ink">
              {P.isThis} <strong className="block text-label-l break-words">{name}</strong>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {name ? (
              // The key stops React reusing the Check button, which would submit the form again.
              <Button
                key="confirm"
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const r = await savePayoutsAction(bank, number, name);
                    if (r.payouts) {
                      setSaved(r.payouts);
                      close();
                      // Each event's "Held" line names the account.
                      router.refresh();
                    }
                    return r;
                  })
                }
              >
                {P.confirm}
              </Button>
            ) : (
              <Button key="check" type="submit" disabled={busy || !bank}>
                {P.check}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={close}>
              {P.cancel}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
