import { dispatchNotices, expire, scheduleExpiry } from "@/lib/notice-push";
import { dispatchNews } from "@/lib/announcement-push";
import { handleCallback } from "@vercel/queue";
import { z } from "zod";
import { dispatch } from "@/lib/event-push";

export const POST = handleCallback(async (message: unknown) => {
  if (
    z
      .object({ expire: z.literal(true) })
      .strict()
      .safeParse(message).success
  )
    return expire();
  const batch = z.object({ batch: z.uuid() }).strict().safeParse(message);
  if (batch.success) {
    await dispatchNotices(batch.data.batch);
    return scheduleExpiry();
  }
  const post = z.object({ postId: z.uuid() }).strict().safeParse(message);
  if (post.success) {
    await dispatchNews(post.data.postId);
    return scheduleExpiry();
  }
  const { eventId } = z.object({ eventId: z.uuid() }).strict().parse(message);
  await dispatch(eventId);
  await scheduleExpiry();
});
