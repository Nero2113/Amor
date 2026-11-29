/** One wallpaper for all onboarding steps, so it keeps drifting while the steps change. */
export default function OnboardingLayout({ children }: LayoutProps<"/app/onboarding">) {
  return <main className="bg-doodle-light min-h-dvh bg-app px-4 pt-3 pb-8">{children}</main>;
}
