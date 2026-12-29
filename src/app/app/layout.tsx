import type { Metadata } from "next";
import { RegisterSW } from "@/components/app/RegisterSW";
import { Splash } from "@/components/app/Splash";

// Everything under app.amor.example: installable PWA.
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Amor", statusBarStyle: "default" },
  // The Amor pin on the browser tab too (setting `icons` here replaces the site's default icon).
  icons: { icon: "/icons/192.png", apple: "/icons/apple-touch-icon.png" },
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <>
      <Splash />
      {children}
      <RegisterSW />
    </>
  );
}
