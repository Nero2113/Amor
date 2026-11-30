import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { MyValues, ValuesQuestion } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

export async function loadValues(supabase: Client): Promise<ValuesQuestion[]> {
  const [{ data: qs, error }, { data: opts, error: e2 }] = await Promise.all([
    supabase.from("values_questions").select("id, text, position").order("position"),
    supabase.from("values_options").select("question_id, key, label, position").order("position"),
  ]);
  if (error || e2) throw new Error(`values: could not read questions (${(error ?? e2)!.code})`);
  return (qs ?? []).map((q) => ({
    id: q.id as number,
    text: q.text as string,
    options: (opts ?? [])
      .filter((o) => o.question_id === q.id)
      .map((o) => ({ key: o.key as string, label: o.label as string })),
  }));
}

export async function loadMyValues(supabase: Client, uid: string): Promise<MyValues> {
  const { data, error } = await supabase
    .from("values_answers")
    .select("question_id, answer, dealbreaker")
    .eq("user_id", uid);
  if (error) throw new Error(`values: could not read answers (${error.code})`);
  return Object.fromEntries(
    (data ?? []).map((r) => [
      r.question_id as number,
      { answer: r.answer as string, dealbreaker: !!r.dealbreaker },
    ]),
  );
}
