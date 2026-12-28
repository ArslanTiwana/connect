import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { send } from "@vercel/queue";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";
import { deliver } from "./event-push";
import { categoryModule, day } from "../../../notifications";

type Group = "requests" | "custom" | "elections" | "welfare" | "campaigns";
export const flag = {
  custom: "notifyCustom",
  elections: "notifyElections",
  welfare: "notifyWelfare",
  requests: "notifyRequests",
  campaigns: "notifyCampaigns",
} as const;
const topic = "family-event-alerts";
const delay = 6 * 86400;
function enqueue(batch: string, due: Date) {
  const seconds = Math.max(0, Math.ceil((+due - Date.now()) / 1000));
  return send(
    topic,
    { batch },
    { delaySeconds: Math.min(seconds, delay), retentionSeconds: 604800 },
  );
}
// The queue contains only a random batch ID. Nothing leaves a rolled-back transaction.
export async function notify(
  tx: Prisma.TransactionClient,
  tenant: string,
  category: Group,
  kind: string,
  ids: (string | null | undefined)[],
  options: {
    resource?: string;
    title?: string;
    message?: string;
    due?: Date;
    until?: Date;
  } = {},
) {
  const recipients = ids.filter((id): id is string => !!id);
  if (!recipients.length) return;
  const batch = randomUUID();
  const due = options.due ?? new Date();
  const accounts = await tx.memberAccount.findMany({
    where: {
      tenant,
      personId: { in: recipients },
      active: true,
      person: {
        archived: false,
        deceased: false,
        family: { NOT: { disabled: { has: "Notifications" } } },
      },
    },
    select: {
      personId: true,
      notifyInbox: true,
      notifyPush: true,
      notifyCustom: true,
      notifyElections: true,
      notifyWelfare: true,
      notifyCampaigns: true,
      notifyRequests: true,
    },
  });
  const future = +due > Date.now();
  const rows = accounts
    .filter(
      (p) => future || (p[flag[category]] && (p.notifyInbox || p.notifyPush)),
    )
    .map((p) => ({
      tenant,
      member: p.personId,
      batch,
      kind,
      category,
      due,
      until: new Date(
        Math.min(+due + day, options.until?.getTime() ?? Infinity),
      ),
      resource: options.resource,
      title: options.title,
      message: options.message,
      inApp: p.notifyInbox && p[flag[category]],
      pushed: !future && !p.notifyPush,
    }));
  if (!rows.length) return;
  await tx.notification.createMany({ data: rows });
  if (process.env.VERCEL_ENV === "production")
    after(async () => {
      try {
        await enqueue(batch, due);
      } catch {
        await dispatchNotices(batch);
      }
    });
}

export async function dispatchNotices(batch: string) {
  const db = getDb(),
    now = new Date();
  const where = { batch, read: false, pushed: false, until: { gt: now } };
  const rows = await db.notification.findMany({
    where: { ...where, due: { lte: now } },
    take: 40,
    orderBy: { attempts: "asc" },
    include: {
      account: {
        select: {
          active: true,
          eventDevices: true,
          notifyPush: true,
          notifyElections: true,
          notifyWelfare: true,
          notifyCampaigns: true,
          notifyRequests: true,
          notifyCustom: true,
          person: {
            select: {
              archived: true,
              deceased: true,
              family: { select: { disabled: true } },
            },
          },
        },
      },
    },
  });
  let retry = false;
  for (let i = 0; i < rows.length; i += 10)
    await Promise.all(
      rows.slice(i, i + 10).map(async (n) => {
        const p = n.account,
          c = n.category as Group;
        if (
          !(
            await db.notification.updateMany({
              where: { ...where, id: n.id, attempts: n.attempts, read: false },
              data: { pushed: true, attempts: { increment: 1 } },
            })
          ).count
        )
          return;
        if (
          !p.active ||
          !p.notifyPush ||
          !p[flag[c]] ||
          p.person.deceased ||
          p.person.archived ||
          p.person.family.disabled.some((k) =>
            [
              "Registry",
              "Member accounts",
              "Notifications",
              categoryModule[c],
            ].includes(k),
          )
        )
          return;
        const ttl = Math.max(1, Math.ceil((+n.until - Date.now()) / 1000));
        const results = await Promise.allSettled(
          p.eventDevices.map((d) =>
            deliver(d.id, d.subscription, "notice:" + n.id, false, ttl),
          ),
        );
        if (
          n.attempts < 2 &&
          results.length &&
          results.every((r) => r.status === "rejected")
        ) {
          await db.notification.updateMany({
            where: { id: n.id, read: false },
            data: { pushed: false },
          });
          retry = true;
        }
      }),
    );
  if (retry) throw Error("Retry family notifications");
  const next = await db.notification.findFirst({
    where: { ...where, read: false },
    select: { due: true },
  });
  if (next) await enqueue(batch, next.due);
}

// Coalesce maintenance across all three sources. No public deletion endpoint.
export async function scheduleExpiry() {
  const nextDay = Math.floor(Date.now() / day) + 1;
  await send(
    topic,
    { expire: true },
    {
      delaySeconds: Math.max(1, Math.ceil((nextDay * day - Date.now()) / 1000)),
      retentionSeconds: 172800,
      idempotencyKey: "expire-" + nextDay,
    },
  );
}
export async function expire() {
  const db = getDb(),
    old = { lte: new Date(Date.now() - 30 * day) };
  await db.$transaction([
    db.notification.deleteMany({ where: { due: old } }),
    db.eventNotice.deleteMany({ where: { due: old } }),
    db.feedNotice.deleteMany({ where: { created: old } }),
  ]);
  if (
    (await db.notification.count()) ||
    (await db.eventNotice.count()) ||
    (await db.feedNotice.count())
  )
    await scheduleExpiry();
}
