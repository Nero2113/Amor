import app from "@/content/app.json";

const O = app.chats.openers;

/** Suggested first messages on sticky notes; tapping one puts it in the message box to edit. */
export function Openers({ ideas, onPick }: { ideas: string[]; onPick: (text: string) => void }) {
  if (!ideas.length) return null;
  return (
    <div className="flex flex-col gap-2 px-1 pb-3">
      <p id="openers-title" className="text-label-s text-ink-muted">
        {O.title}
      </p>
      <ul aria-labelledby="openers-title" className="flex flex-col gap-2">
        {ideas.map((idea, i) => (
          <li key={idea}>
            <button
              type="button"
              onClick={() => onPick(idea)}
              className={`w-full rounded-[3px] px-3 py-2 text-left text-body-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.12)] transition-transform hover:rotate-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${i % 2 ? "rotate-[0.6deg] bg-[#FFD9CC]" : "-rotate-[0.6deg] bg-[#FFE7B8]"}`}
            >
              {idea}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
