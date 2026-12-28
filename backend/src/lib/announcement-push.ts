import { after } from "next/server";
import { send } from "@vercel/queue";
import { getDb } from "./db";
import { deliver } from "./event-push";

const day = 86400000;
const enqueue = (postId: string) =>
  send("family-event-alerts", { postId }, { retentionSeconds: 86400 });
export function announceAfter(id?: string) {
  if (!id || process.env.VERCEL_ENV !== "production") return;
  after(async () => {
    try {
      await enqueue(id);
    } catch {
      await dispatchNews(id);
    }
  });
}
// Recheck current audience, account, module and preferences per batch.
export async function dispatchNews(postId: string) {
  const db = getDb(),
    now = Date.now();
  await db.feedNotice.deleteMany({
    where: { created: { lt: new Date(now - 30 * day) } },
  });
  const post = await db.feedPost.findUnique({
    where: { id: postId },
    select: {
      tenant: true,
      role: true,
      everyone: true,
      audience: true,
      family: { select: { disabled: true } },
    },
  });
  if (
    !post ||
    post.role === "member" ||
    post.family.disabled.some((x) =>
      ["Registry", "Member accounts", "Newsfeed", "Notifications"].includes(x),
    )
  )
    return;
  const scope = {
    tenant: post.tenant,
    postId,
    pushed: false,
    created: { gt: new Date(now - day) },
  };
  const rows = await db.feedNotice.findMany({
    where: scope,
    take: 40,
    orderBy: { attempts: "asc" },
    include: {
      account: {
        select: {
          active: true,
          notifyPush: true,
          announcementAlerts: true,
          eventDevices: true,
          person: { select: { archived: true, deceased: true } },
        },
      },
    },
  });
  let retry = false;
  for (let i = 0; i < rows.length; i += 10)
    await Promise.all(
      rows.slice(i, i + 10).map(async (n) => {
        const { member, account } = n;
        if (
          !(
            await db.feedNotice.updateMany({
              where: { ...scope, member, attempts: n.attempts },
              data: { pushed: true, attempts: { increment: 1 } },
            })
          ).count
        )
          return;
        if (
          (!post.everyone && !post.audience.includes(member)) ||
          !account.active ||
          !account.notifyPush ||
          account.person.archived ||
          account.person.deceased ||
          !account.announcementAlerts ||
          n.read
        )
          return;
        const ttl = Math.max(
          1,
          Math.ceil((n.created.getTime() + day - Date.now()) / 1000),
        );
        const results = await Promise.allSettled(
          account.eventDevices.map((d) =>
            deliver(d.id, d.subscription, "post:" + postId, false, ttl),
          ),
        );
        if (
          n.attempts < 2 &&
          results.length &&
          results.every((r) => r.status === "rejected")
        ) {
          await db.feedNotice.updateMany({
            where: { tenant: post.tenant, postId, member },
            data: { pushed: false },
          });
          retry = true;
        }
      }),
    );
  if (retry) throw Error("Retry announcement delivery");
  if (rows.length === 40 && (await db.feedNotice.count({ where: scope })))
    await enqueue(postId);
}
