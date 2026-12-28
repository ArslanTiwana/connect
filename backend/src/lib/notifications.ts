import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { id, ensure } from "./registry";
import { directory, registerDevice } from "./family-content";
import { deviceSchema } from "./event-push";
import { eventPreferences } from "./event-preferences";
import { flag, notify } from "./notice-push";
import {
  categoryModule,
  recipients,
  historyWindow,
  type Sender,
  type Category,
  type Center,
  type Notice,
} from "../../../notifications";

type Tx = Prisma.TransactionClient;
const send = z
  .object({
    op: z.literal("send"),
    nonce: id,
    title: z.string().trim().min(1).max(100),
    message: z.string().trim().min(1).max(800),
    mode: z.enum(["all", "branches", "individuals"]),
    ids: z.array(id).max(2000),
    expected: z.array(id).min(1).max(5000),
  })
  .strict();
const read = z.object({ op: z.literal("read") }).strict();
const disabled = "Notifications are unavailable.";
export async function sender(
  tx: Tx,
  tenant: string,
  actor: { id: string; name: string; registry: boolean },
  input: unknown,
): Promise<Sender> {
  const a = z.union([read, send]).parse(input);
  if (a.op === "send")
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({ where: { id: tenant } });
  ensure(
    !family.disabled.some((m) =>
      ["Registry", "Member accounts", "Notifications"].includes(m),
    ),
    disabled,
  );
  const { people } = await directory(
    tx,
    tenant,
    { ...actor, admin: true },
    family.policy,
  );
  const result = { people, nonce: randomUUID() };
  if (a.op === "read") return result;
  const audience = recipients(people, a.mode, a.ids);
  ensure(
    audience.length > 0 && audience.join() === a.expected.join(),
    "The audience changed. Refresh and review it again.",
  );
  const event = "Notifications · Send",
    subject = a.nonce;
  ensure(
    !(await tx.audit.findFirst({ where: { tenant, event, subject } })),
    "This notification has already been submitted.",
  );
  await notify(tx, tenant, "custom", "message", audience, {
    title: a.title,
    message: a.message,
  });
  await tx.audit.create({
    data: {
      tenant,
      event,
      subject,
      actorId: actor.id,
      actor: actor.name,
      fields: [a.mode, String(audience.length)],
    },
  });
  return { ...result, accepted: true };
}

const action = z.union([
  read,
  z.object({ op: z.literal("markAll") }).strict(),
  z
    .object({
      op: z.enum(["delete", "open"]),
      source: z.enum(["notice", "event", "post"]),
      id,
    })
    .strict(),
  z
    .object({
      op: z.literal("settings"),
      key: z.enum([
        "push",
        "inbox",
        "regular",
        "urgent",
        "announcements",
        "elections",
        "welfare",
        "requests",
        "campaigns",
        "custom",
      ]),
      enabled: z.boolean(),
    })
    .strict(),
  z.object({ op: z.literal("unlink") }).strict(),
  z.object({ op: z.literal("webKey") }).strict(),
  z
    .object({ op: z.enum(["register", "unregister"]), device: deviceSchema })
    .strict(),
]);
export async function notifications(
  tx: Tx,
  tenant: string,
  member: string,
  session: string,
  input: unknown,
): Promise<Center> {
  const a = action.parse(input),
    person = { tenant, member },
    tenant_personId = { tenant, personId: member };
  if (a.op === "settings")
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const account = await tx.memberAccount.findFirst({
    where: {
      ...tenant_personId,
      active: true,
      person: { archived: false, deceased: false },
    },
    select: {
      notifyPush: true,
      notifyInbox: true,
      notifyWelfare: true,
      notifyCampaigns: true,
      notifyRequests: true,
      notifyCustom: true,
      notifyElections: true,
      announcementAlerts: true,
      eventPreference: true,
      person: { select: { family: { select: { disabled: true } } } },
    },
  });
  ensure(account, disabled);
  const blocked = account.person.family.disabled;
  ensure(!blocked.includes("Notifications"), disabled);
  const settings = {
    push: account.notifyPush,
    inbox: account.notifyInbox,
    regular: account.eventPreference?.regular ?? true,
    urgent: account.eventPreference?.urgent ?? true,
    announcements: account.announcementAlerts,
    elections: account.notifyElections,
    requests: account.notifyRequests,
    campaigns: account.notifyCampaigns,
    welfare: account.notifyWelfare,
    custom: account.notifyCustom,
  };
  const now = new Date(),
    window = historyWindow(now);
  if (a.op === "unlink")
    await tx.eventDevice.deleteMany({ where: { ...person, session } });
  let webKey: string | undefined;
  if (a.op === "register" || a.op === "unregister" || a.op === "webKey")
    webKey = await registerDevice(tx, person, session, a);
  if (a.op === "settings") {
    const { key, enabled } = a;
    settings[key] = enabled;
    if (key === "regular" || key === "urgent")
      await eventPreferences(
        tx,
        person,
        { regular: settings.regular, urgent: settings.urgent },
        now,
      );
    else {
      const field = (
        {
          push: "notifyPush",
          inbox: "notifyInbox",
          announcements: "announcementAlerts",
          ...flag,
        } as const
      )[key];
      await tx.memberAccount.update({
        where: { tenant_personId },
        data: { [field]: enabled },
      });
      if (!enabled) {
        const data = {
          pushed: true,
          ...(key === "push" ? {} : { read: true }),
        };
        if (key === "push" || key === "announcements")
          await tx.feedNotice.updateMany({ where: person, data });
        if (key === "push")
          await tx.eventNotice.updateMany({
            where: { ...person, due: { lte: now } },
            data,
          });
        if (key in flag || key === "push")
          await tx.notification.updateMany({
            where: {
              ...person,
              due: { lte: now },
              ...(key === "push" ? {} : { category: key }),
            },
            data,
          });
      }
      if (key === "inbox")
        await tx.eventNotice.updateMany({
          where: { ...person, due: { gt: now } },
          data: { inApp: enabled },
        });
      if (key === "inbox" || key === "elections")
        await tx.notification.updateMany({
          where: { ...person, category: "elections", due: { gt: now } },
          data: { inApp: settings.inbox && settings.elections },
        });
    }
  }
  const scope = { ...person, due: window },
    feedScope = {
      ...person,
      created: window,
      post: { OR: [{ everyone: true }, { audience: { has: member } }] },
    };
  if (a.op === "markAll") {
    const data = { read: true, pushed: true };
    await tx.notification.updateMany({
      where: { ...scope, inApp: true },
      data,
    });
    await tx.eventNotice.updateMany({ where: { ...scope, inApp: true }, data });
    await tx.feedNotice.updateMany({
      where: { ...feedScope, inApp: true },
      data,
    });
  }
  if (a.op === "delete") {
    if (a.source === "event")
      await tx.eventNotice.deleteMany({ where: { ...scope, id: a.id } });
    if (a.source === "post")
      await tx.feedNotice.deleteMany({ where: { ...feedScope, postId: a.id } });
    if (a.source === "notice")
      await tx.notification.deleteMany({ where: { ...scope, id: a.id } });
  }
  const result: Center = {
    settings,
    disabled: blocked,
    items: [],
    webKey,
    registered: !!(await tx.eventDevice.findFirst({
      where: { ...person, session },
      select: { id: true },
    })),
  };
  const add = (n: Notice, inApp: boolean) => {
    if (blocked.includes(categoryModule[n.category]) || !settings[n.category])
      return;
    if (a.op === "open" && a.source === n.source && a.id === n.id)
      result.opened = { ...n, read: true };
    if (inApp && settings.inbox)
      result.items.push(
        result.opened?.id === n.id && result.opened.source === n.source
          ? result.opened
          : n,
      );
  };
  const rows = await tx.notification.findMany({
    where: {
      ...scope,
      OR: [
        { inApp: true },
        ...(a.op === "open" && a.source === "notice" ? [{ id: a.id }] : []),
      ],
    },
  });
  for (const n of rows)
    add(
      {
        id: n.id,
        source: "notice",
        kind: n.kind,
        category: n.category as Category,
        title: n.title ?? undefined,
        message: n.message ?? undefined,
        resource: n.resource ?? undefined,
        due: n.due.toISOString(),
        read: n.read,
      },
      n.inApp,
    );
  if (settings.inbox && !blocked.includes("Events")) {
    const events = await tx.eventNotice.findMany({
      where: { ...scope, inApp: true },
      include: {
        guest: { select: { invitation: { select: { title: true } } } },
      },
    });
    for (const n of events)
      add(
        {
          id: n.id,
          source: "event",
          kind: n.kind,
          category: n.urgent ? "urgent" : "regular",
          title: n.guest.invitation.title,
          resource: n.eventId,
          due: n.due.toISOString(),
          read: n.read,
        },
        true,
      );
  }
  if (
    settings.inbox &&
    settings.announcements &&
    !blocked.includes("Newsfeed")
  ) {
    const posts = await tx.feedNotice.findMany({
      where: { ...feedScope, inApp: true },
    });
    for (const n of posts)
      add(
        {
          id: n.postId,
          source: "post",
          kind: "announcement",
          category: "announcements",
          resource: n.postId,
          due: n.created.toISOString(),
          read: n.read,
        },
        true,
      );
  }
  if (a.op === "open" && result.opened) {
    const data = { read: true, pushed: true };
    if (a.source === "event")
      await tx.eventNotice.updateMany({ where: { ...scope, id: a.id }, data });
    if (a.source === "post")
      await tx.feedNotice.updateMany({
        where: { ...feedScope, postId: a.id },
        data,
      });
    if (a.source === "notice")
      await tx.notification.updateMany({ where: { ...scope, id: a.id }, data });
  }
  result.items.sort((a, b) => b.due.localeCompare(a.due));
  return result;
}
