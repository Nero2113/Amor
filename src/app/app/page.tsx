import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { siteUrl } from "@/lib/site/urls";
import { RememberPlus } from "@/components/app/RememberPlus";

/** Design: "Welcome — Mobile 390" / "Welcome — Desktop 1440". Signed-in members skip it (proxy). */
export default function WelcomePage() {
  return (
    <main className="bg-doodle-dark flex min-h-dvh flex-col items-center justify-center gap-6 bg-brand px-6 py-12 text-center">
      {/* Signed-out page: forget this device's Plus status (the opening title's gold heart). */}
      <RememberPlus active={false} />
      <p className="text-display-l text-on-brand-accent" aria-hidden="true">
        amor
      </p>
      <h1 className="animate-rise text-display-l text-on-brand lg:text-display-xl">
        {app.welcome.title}
      </h1>
      <p className="max-w-[20rem] text-body-l text-on-brand lg:max-w-[32.5rem]">
        {app.welcome.body}
      </p>
      <div className="flex w-full max-w-[20rem] flex-col gap-3">
        <Button href="/sign-in" size="lg" className="shine">
          {app.welcome.start}
        </Button>
        <Button href={siteUrl()} variant="ghost" size="lg" className="self-center text-on-brand">
          {app.welcome.back}
        </Button>
      </div>
    </main>
  );
}
