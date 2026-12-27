import type { Metadata, Viewport } from "next";
import { Manrope, Nunito } from "next/font/google";
import { DoodleWave } from "@/components/ui/PageTransition";
import { THEME_SCRIPT } from "@/components/ui/theme";
import "./globals.css";

// Self-hosted at build time by next/font: no requests to Google from users' phones.
// One family everywhere: Nunito (ExtraBold headings, Bold labels, Regular text).
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

// Night lounge style (Settings): a sleeker family for a grown-up look.
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Amor: real people, real dates", template: "%s · Amor" },
  description:
    "Nigerian dating for real dates. Swipe, match and plan a date. Safety tools are always free, and NIN verification is coming soon.",
};

export const viewport: Viewport = {
  themeColor: "#6B1D2F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${manrope.variable}`}
      data-theme="system"
      data-style="playful"
      suppressHydrationWarning
    >
      <head>
        {/* Appearance (Settings) before the first paint: no light flash in dark mode. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <DoodleWave />
      </body>
    </html>
  );
}
