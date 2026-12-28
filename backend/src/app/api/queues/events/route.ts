import { handleCallback } from "@vercel/queue";
import { z } from "zod";
import { dispatch } from "@/lib/event-push";

export const POST = handleCallback(async (message: unknown) => {
  const { eventId } = z.object({ eventId: z.uuid() }).strict().parse(message);
  await dispatch(eventId);
});
