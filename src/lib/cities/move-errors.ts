import app from "@/content/app.json";

const M = app.settings.move;

/** What a member sees when asking to move fails, by the database's error code. */
export function moveRequestError(code: string | undefined): string {
  if (code === "23505") return M.alreadyAsked;
  if (code === "23514") return M.needArea;
  return M.failed;
}
