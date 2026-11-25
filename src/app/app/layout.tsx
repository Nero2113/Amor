import type { Metadata } from "next";
import { RegisterSW } from "@/components/app/RegisterSW";

// Everything under app.amor.example: installable PWA.
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Amor", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <>
      {children}
      <RegisterSW />
    </>
  );
}
