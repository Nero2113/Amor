import { Suspense } from "react";
import { StandingGate } from "@/components/standing/StandingGate";

/** A chat opens full screen without the tab bar; the chat draws its own header (like WhatsApp). */
export default function ChatLayout({ children }: LayoutProps<"/app/chats">) {
  return (
    <div className="flex h-dvh flex-col bg-app">
      <Suspense>
        <StandingGate />
      </Suspense>
      {children}
    </div>
  );
}
