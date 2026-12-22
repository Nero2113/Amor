export type PromptRow = {
  id: number;
  text: string;
  active: boolean;
  city_scope: string | null;
  /** Set on a member's own question: never offered in the list. */
  owner?: string | null;
};

/** The prompts a member may pick: active ones (city prompts only for their city), plus any they
 *  already answered, even if retired or for another city, so editing never drops an answer. */
export function offeredPrompts(
  prompts: PromptRow[],
  answered: number[],
  cityId: string | null | undefined,
): { id: number; text: string }[] {
  const mine = new Set(answered);
  return prompts
    .filter(
      (p) =>
        !p.owner && (mine.has(p.id) || (p.active && (!p.city_scope || p.city_scope === cityId))),
    )
    .map(({ id, text }) => ({ id, text }));
}
