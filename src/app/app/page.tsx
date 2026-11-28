import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { siteUrl } from "@/lib/site/urls";

/** Design: "Welcome — Mobile 390" / "Welcome — Desktop 1440". Sign-up arrives in Phase 2. */
export default function WelcomePage() {
  return (
    <main className="animate-doodle-drift bg-doodle-dark flex min-h-dvh flex-col items-center justify-center gap-6 bg-brand px-6 py-12 text-center">
      <p className="text-display-l text-on-brand-accent" aria-hidden="true">
        amor
      </p>
      <h1 className="animate-rise text-display-l text-on-brand lg:text-display-xl">
        {app.welcome.title}
      </h1>
      <p className="max-w-[20rem] text-body-l text-on-brand lg:max-w-[32.5rem]">
        {app.welcome.body}
      </p>
      <Button href={siteUrl()} size="lg">
        {app.welcome.back}
      </Button>
    </main>
  );
}
