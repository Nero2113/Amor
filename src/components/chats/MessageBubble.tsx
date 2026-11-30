import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { ChatMessage } from "@/lib/chats/types";

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });

/** Design: chat bubble. Mine on the right in wine; theirs on the left on paper, with any
 *  safety tip under it (only the person receiving a message sees tips). */
export function MessageBubble({
  message,
  voice,
}: {
  message: ChatMessage;
  voice?: React.ReactNode;
}) {
  const { mine } = message;
  return (
    <li
      className={cn(
        "flex max-w-[85%] flex-col gap-1",
        mine ? "self-end items-end" : "self-start items-start",
      )}
    >
      <div
        className={cn(
          "rounded-[14px] px-3.5 py-2 text-body-m whitespace-pre-wrap break-words shadow-[0_2px_6px_rgba(46,10,20,0.1)]",
          mine
            ? "rounded-br-[4px] bg-[#6B1D2F] text-white"
            : "rounded-bl-[4px] bg-surface text-ink",
        )}
      >
        {message.kind === "voice" ? voice : message.body}
        <span
          className={cn(
            "ml-2 inline-block align-bottom text-label-s",
            mine ? "text-white/70" : "text-ink-muted",
          )}
        >
          <span className="sr-only">{mine ? "Sent" : "Received"} </span>
          {clock(message.at)}
        </span>
      </div>
      {message.flags.map((f) => (
        <p
          key={f}
          role="note"
          className="max-w-full -rotate-[0.5deg] rounded-[3px] bg-[#FFE7B8] px-3 py-1.5 text-label-s text-ink shadow-[0_1px_4px_rgba(46,10,20,0.12)]"
        >
          {f === "money" ? app.safety.moneyTip : app.safety.offAppTip}
        </p>
      ))}
    </li>
  );
}
