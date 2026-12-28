import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

/** "Open door scanner", on an event whose door is open (or about to). */
export function DoorLink({ event }: { event: { id: string } }) {
  return (
    <Button href={`/studio/events/${event.id}/door`} variant="gold">
      {app.studio.door.open}
    </Button>
  );
}
