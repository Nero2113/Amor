import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { DoodleCurtain } from "@/components/ui/PageTransition";
import "./globals.css";

// Self-hosted at build time by next/font: no requests to Google from users' phones.
// One family everywhere: Nunito (ExtraBold headings, Bold labels, Regular text).
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Amor: real people, real dates", template: "%s · Amor" },
  description:
    "Nigerian dating where everyone is NIN-verified. Swipe, match and plan a real date. Safety tools are always free.",
};

export const viewport: Viewport = {
  themeColor: "#6B1D2F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={nunito.variable}>
      <body>
        {children}
        <DoodleCurtain />
      </body>
    </html>
  );
}
