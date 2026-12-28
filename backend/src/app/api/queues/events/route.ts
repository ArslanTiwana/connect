import { dispatchNews } from "@/lib/announcement-push";
import { handleCallback } from "@vercel/queue";
import { z } from "zod";
import { dispatch } from "@/lib/event-push";

export const POST = handleCallback(async (message: unknown) => {
  const post = z.object({ postId: z.uuid() }).strict().safeParse(message);
  if (post.success) {
    await dispatchNews(post.data.postId);
    return;
  }
  const { eventId } = z.object({ eventId: z.uuid() }).strict().parse(message);
  await dispatch(eventId);
});
