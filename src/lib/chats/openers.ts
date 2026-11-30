import app from "@/content/app.json";

const O = app.chats.openers;
const fill = (s: string, v: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

/** At most 40 characters, cut at a word, with "…" when shortened. */
export function shorten(text: string, max = 40): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
}

/**
 * Suggested first messages, made from templates and what the other person shared (their
 * prompts, voice intro and area). No AI, nothing sent anywhere. Up to 3, at least 1.
 */
export function openers(person: {
  name: string;
  area?: string;
  sameArea: boolean;
  hasVoice: boolean;
  prompts: { question: string; answer: string }[];
}): string[] {
  const list: string[] = [];
  const [first, second] = person.prompts;
  if (first) list.push(fill(O.answer, { answer: shorten(first.answer), prompt: first.question }));
  if (person.hasVoice) list.push(O.voice);
  if (person.sameArea && person.area) list.push(fill(O.area, { area: person.area }));
  if (second) list.push(fill(O.curious, { prompt: second.question }));
  if (!list.length) list.push(fill(O.hello, { name: person.name }));
  return list.slice(0, 3);
}
