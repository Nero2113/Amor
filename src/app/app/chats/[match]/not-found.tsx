import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

export default function ChatNotFound() {
  return (
    <main
      data-testid="chat-not-found"
      className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 pt-10 text-center"
    >
      <h1 className="text-heading-m text-ink">{app.chats.notFound}</h1>
      <p className="text-body-m text-ink-muted">{app.chats.notFoundBody}</p>
      <Button href="/chats" variant="secondary">
        {app.chats.back}
      </Button>
    </main>
  );
}
