import { PageTransition } from "@/components/ui/PageTransition";
import site from "@/content/site.json";

/** Design: "Sign in — Desktop 1440": wine brand panel on the left, the step on the right.
 *  On phones only the step shows (each step sets its own background). */
export default function SignInLayout({ children }: LayoutProps<"/app/sign-in">) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17fr_15fr]">
      <aside className="bg-doodle-dark hidden flex-col justify-center gap-6 bg-brand px-24 lg:flex">
        <p className="text-display-l text-on-brand-accent" aria-hidden="true">
          amor
        </p>
        <p className="animate-rise text-display-xl whitespace-pre-line text-on-brand">
          {site.home.title}
        </p>
        <p className="max-w-[28rem] text-body-l text-on-brand">{site.home.intro}</p>
      </aside>
      <PageTransition>{children}</PageTransition>
    </div>
  );
}
