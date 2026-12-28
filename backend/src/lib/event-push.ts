import { after } from "next/server";
import { send } from "@vercel/queue";
import push from "web-push";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";

const provider = z
  .string()
  .max(1500)
  .url()
  .refine((s) => {
    const u = new URL(s);
    if (u.protocol !== "https:" || u.port || u.username || u.password || u.hash)
      return false;
    return (
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
        "push.services.mozilla.com",
      ].includes(u.hostname) ||
      u.hostname.endsWith(".notify.windows.com") ||
      u.hostname.endsWith(".push.apple.com")
    );
  });
export const deviceSchema = z.union([
  z
    .object({
      expo: z.string().regex(/^(?:Expo|Exponent)PushToken\[[\w-]{8,200}\]$/),
    })
    .strict(),
  z
    .object({
      endpoint: provider,
      keys: z
        .object({
          p256dh: z.string().regex(/^[\w-]{87}=?$/),
          auth: z.string().regex(/^[\w-]{22}={0,2}$/),
        })
        .strict(),
    })
    .strict(),
]);
export async function keys(tx: Prisma.TransactionClient) {
  const id = "tiwana-web";
  const current = await tx.webPushKey.findUnique({ where: { id } });
  return (
    current ||
    tx.webPushKey.upsert({
      where: { id },
      create: { id, ...push.generateVAPIDKeys() },
      update: {},
    })
  );
}
const topic = "family-event-alerts";
const delay = 6 * 86400;
async function enqueue(eventId: string, seconds = 0, idempotencyKey?: string) {
  await send(
    topic,
    { eventId },
    {
      idempotencyKey,
      delaySeconds: Math.min(seconds, delay),
      retentionSeconds: 604800,
    },
  );
}
export function notifyAfter(eventId?: string) {
  if (eventId && process.env.VERCEL_ENV === "production")
    after(async () => {
      try {
        await enqueue(eventId);
      } catch {
        await dispatch(eventId);
      }
    });
}
export async function deliver(
  id: string,
  subscription: unknown,
  eventId: string,
  urgent: boolean,
  ttl: number,
) {
  const device = deviceSchema.parse(subscription);
  const title = urgent ? "TiwanaConnect · Priority" : "TiwanaConnect";
  const body = eventId.startsWith("notice:")
    ? "Open TiwanaConnect to view your update."
    : eventId.startsWith("post:")
      ? "Open TiwanaConnect to read a family announcement."
      : "Open the app to view your event update.";
  if ("expo" in device) {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: device.expo,
        title,
        body,
        sound: "default",
        priority: urgent ? "high" : "normal",
        channelId: urgent ? "priority" : "events",
        ttl,
        data: { eventId },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error("Push delivery failed");
    const receipt = (await response.json()).data;
    if (receipt?.status === "ok") return;
    if (receipt?.details?.error !== "DeviceNotRegistered")
      throw Error("Push was declined");
  } else {
    const key = await getDb().webPushKey.findUniqueOrThrow({
      where: { id: "tiwana-web" },
    });
    try {
      await push.sendNotification(
        device,
        JSON.stringify({ title, body, eventId, urgent }),
        {
          TTL: ttl,
          urgency: urgent ? "high" : "normal",
          timeout: 8000,
          vapidDetails: {
            subject: "https://tiwanaconnect-mobile.vercel.app",
            publicKey: key.publicKey,
            privateKey: key.privateKey,
          },
        },
      );
      return;
    } catch (err) {
      if (![404, 410].includes((err as { statusCode: number }).statusCode))
        throw err;
    }
  }
  await getDb().eventDevice.deleteMany({ where: { id } });
}
// Queue messages contain only the event ID. Re-read eligibility and settings at delivery.
export async function dispatch(eventId: string) {
  const db = getDb(),
    now = new Date();
  await db.eventNotice.deleteMany({
    where: { due: { lt: new Date(Date.now() - 30 * 86400000) } },
  });
  const event = await db.familyEvent.findUnique({
    where: { id: eventId },
    select: { tenant: true, family: { select: { disabled: true } } },
  });
  if (
    !event ||
    event.family.disabled.some((k) =>
      ["Events", "Member accounts", "Registry", "Notifications"].includes(k),
    )
  )
    return;
  const scope = {
    eventId,
    tenant: event.tenant,
    pushed: false,
    until: { gt: now },
  };
  const rows = await db.eventNotice.findMany({
    where: { ...scope, due: { lte: now } },
    orderBy: [{ attempts: "asc" }, { due: "asc" }],
    take: 40,
    include: {
      guest: {
        select: {
          account: {
            select: {
              active: true,
              notifyPush: true,
              person: { select: { archived: true, deceased: true } },
              eventPreference: true,
              eventDevices: true,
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
        const { account } = n.guest,
          p = account.eventPreference;
        if (
          !(
            await db.eventNotice.updateMany({
              where: { id: n.id, pushed: false, attempts: n.attempts },
              data: { pushed: true, attempts: { increment: 1 } },
            })
          ).count
        )
          return;
        if (
          n.read ||
          !account.active ||
          !account.notifyPush ||
          account.person.deceased ||
          account.person.archived ||
          (p && !(n.urgent ? p.urgent : p.regular))
        )
          return;
        const ttl = Math.max(
          1,
          Math.ceil((n.until.getTime() - Date.now()) / 1000),
        );
        const sent = await Promise.allSettled(
          account.eventDevices.map((d) =>
            deliver(d.id, d.subscription, eventId, n.urgent, ttl),
          ),
        );
        if (
          n.attempts < 2 &&
          sent.length &&
          sent.every((x) => x.status === "rejected")
        ) {
          await db.eventNotice.updateMany({
            where: { id: n.id },
            data: { pushed: false },
          });
          retry = true;
        }
      }),
    );
  if (retry) throw Error("Retry event delivery");
  const next = await db.eventNotice.findFirst({
    where: scope,
    orderBy: { due: "asc" },
    select: { id: true, due: true },
  });
  if (next) {
    const seconds = Math.max(
      0,
      Math.ceil((next.due.getTime() - Date.now()) / 1000),
    );
    // A single wake-up for the same future reminder, even if several users edited their settings.
    await enqueue(
      eventId,
      seconds,
      seconds ? next.id + "-" + Math.ceil(seconds / delay) : undefined,
    );
  }
}
