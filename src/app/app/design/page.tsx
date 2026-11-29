import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ChatBubble } from "@/components/ui/ChatBubble";
import { Input } from "@/components/ui/Input";
import { PenIcon } from "@/components/ui/icons";
import { ProfileCard } from "@/components/ui/ProfileCard";
import { ProfileScrapbook } from "@/components/profile/ProfileScrapbook";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

/** Living copy of the Figma "Design system" page. Hidden in production unless SHOW_DESIGN=1. */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-12 bg-app px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-display-l text-ink">Design system</h1>
        <p className="text-body-l text-ink-muted">
          Lagos Sunset tokens with Nunito. Mirrors the design file (design/amor.fig).
        </p>
      </header>

      <section aria-labelledby="buttons" className="flex flex-col gap-4">
        <h2 id="buttons" className="text-heading-m text-ink">
          Buttons
        </h2>
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface p-6">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="gold">Gold</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-brand p-6">
          <Button variant="primary" size="lg">
            Join Amor free
          </Button>
          <Button variant="gold" size="lg">
            See Top Picks
          </Button>
        </div>
      </section>

      <section aria-labelledby="inputs" className="flex flex-col gap-4">
        <h2 id="inputs" className="text-heading-m text-ink">
          Inputs
        </h2>
        <div className="grid gap-6 rounded-lg bg-surface p-6 sm:grid-cols-2">
          <Input
            label="Phone number"
            type="tel"
            inputMode="tel"
            placeholder="0803 000 0000"
            hint="We'll text you a 6-digit code."
          />
          <Input
            label="Phone number"
            type="tel"
            defaultValue="0803 12"
            error="Enter an 11-digit Nigerian number, e.g. 0803 123 4567."
          />
        </div>
      </section>

      <section aria-labelledby="badges" className="flex flex-col gap-4">
        <h2 id="badges" className="text-heading-m text-ink">
          Badges
        </h2>
        <div className="flex flex-wrap gap-2 rounded-lg bg-surface p-6">
          <Badge tone="verified">✓ Verified</Badge>
          <Badge tone="compat">82% compatible</Badge>
          <Badge tone="type">Your type</Badge>
          <Badge tone="neutral">Yaba</Badge>
        </div>
      </section>

      <section aria-labelledby="wallpaper" className="flex flex-col gap-4">
        <h2 id="wallpaper" className="text-heading-m text-ink">
          Wallpaper
        </h2>
        <p className="max-w-[45rem] text-body-m text-ink-muted">
          58 Amor doodles in one repeating tile. Light (wine ink) goes on peach app screens and page
          headers; dark (cream ink) goes on wine heroes and closing bands.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div
            data-testid="wallpaper-light"
            className="flex h-56 items-end rounded-lg bg-app bg-doodle-light p-4 ring-1 ring-line-subtle"
          >
            <span className="rounded-md bg-surface px-3 py-1 text-label-s text-ink">
              bg-doodle-light
            </span>
          </div>
          <div
            data-testid="wallpaper-dark"
            className="flex h-56 items-end rounded-lg bg-brand bg-doodle-dark p-4"
          >
            <span className="rounded-md bg-surface px-3 py-1 text-label-s text-ink">
              bg-doodle-dark
            </span>
          </div>
        </div>
      </section>

      <section aria-labelledby="scrapbook" className="flex flex-col gap-4">
        <h2 id="scrapbook" className="text-heading-m text-ink">
          Profile scrapbook
        </h2>
        <div className="bg-doodle-light rounded-lg bg-app p-4 ring-1 ring-line-subtle lg:p-8">
          <ProfileScrapbook
            profile={{
              name: "Temi",
              age: 27,
              area: "Yaba, Lagos",
              verified: false,
              photos: [{ src: "/samples/lagoon-wide.jpg" }, { src: "/samples/palm-tall.jpg" }, {}],
              prompts: [
                {
                  question: "My perfect Lagos Saturday looks like…",
                  answer: "Suya at Yaba, then live music in Lekki",
                },
                { question: "Jollof, fried rice or ofada?", answer: "Party jollof. No contest." },
              ],
              voiceIntroSeconds: 24,
              myType: ["Ambitious", "Funny", "Loves an owambe"],
            }}
            actions={
              <Button variant="primary">
                <PenIcon />
                Edit profile
              </Button>
            }
          />
        </div>
      </section>

      <section aria-labelledby="cards" className="grid gap-8 sm:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 id="cards" className="text-heading-m text-ink">
            Profile card
          </h2>
          <ProfileCard
            name="Temi"
            age={27}
            area="Yaba, Lagos"
            compatibility={82}
            isYourType
            topPick
          />
        </div>
        <div className="flex flex-col gap-4">
          <h2 className="text-heading-m text-ink">Chat</h2>
          <div
            data-testid="chat-backdrop"
            className="flex flex-col gap-3 rounded-lg bg-app bg-doodle-light p-4 ring-1 ring-line-subtle"
          >
            <ChatBubble from="them" time="8:40 pm">
              Okay, your Saturday answer has me curious. Suya in Yaba?
            </ChatBubble>
            <ChatBubble from="me" time="8:42 pm">
              Party jollof, no contest. When are we testing that theory?
            </ChatBubble>
            <ChatBubble
              from="them"
              time="8:45 pm"
              safetyTip="Heads up: Amor members never need to send money to someone they haven't met."
            >
              Can you send me ₦20k for transport?
            </ChatBubble>
          </div>
        </div>
      </section>
    </main>
  );
}
