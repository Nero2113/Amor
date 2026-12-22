import { redirect } from "next/navigation";

/** Organising moved to Organiser Studio; old links keep working. */
export default function OrganisePage() {
  redirect("/studio");
}
