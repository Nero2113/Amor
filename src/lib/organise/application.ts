import app from "@/content/app.json";
import type { Application } from "./types";

const P = app.organise.problems;

/** Tidies an application before it's sent: trims, and drops the dashes, dots and brackets people
 *  write phone numbers with (the database keeps digits, spaces and a leading +). */
export function cleanApplication(a: Application): Application {
  return {
    name: a.name.trim(),
    organisation: a.organisation.trim(),
    phone: a.phone
      .replace(/[-().]/g, "")
      .replace(/\s+/g, " ")
      .trim(),
    link: a.link.trim(),
    note: a.note.trim(),
  };
}

/** What's wrong with an application, in the same terms as the database's rules (or nothing). */
export function applicationProblem(a: Application): string | undefined {
  if (a.name.length < 1 || a.name.length > 80) return P.name;
  if (a.organisation.length < 1 || a.organisation.length > 80) return P.organisation;
  if (!/^\+?[0-9 ]{7,20}$/.test(a.phone)) return P.phone;
  if (!/^https:\/\//.test(a.link) || a.link.length > 300) return P.link;
  if (a.note.length > 300) return P.note;
  return undefined;
}
