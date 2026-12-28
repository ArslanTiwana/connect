import { randomUUID } from "node:crypto";
import { z } from "zod";
import sharp from "sharp";
import type { Prisma } from "@/generated/prisma/client";
import { id, ensure, InputError } from "./registry";
import { hash } from "./security";
import { branch, memberView } from "../../../family-graph";
import {
  categories,
  responses,
  validSlot,
  start,
  status,
  recipients,
  reminderTimes,
  type CalendarData,
  type Invitation,
  type FunctionSlot,
  type RSVP,
  type PersonOption,
} from "../../../events";
import { deviceSchema, keys } from "./event-push";

type Tx = Prisma.TransactionClient;
type Actor = {
  id: string;
  name: string;
  admin: boolean;
  registry?: boolean;
  session?: string;
};
const text = (max: number) => z.string().trim().min(1).max(max);
const slot = z
  .object({
    name: text(90),
    day: z.iso.date(),
    time: z.string().length(5),
    venue: text(240),
    map: z.string().trim().max(1200),
  })
  .strict()
  .refine(validSlot, "Check the date, time, venue and map link.");
const fields = z
  .object({
    title: text(110),
    category: z.enum(categories),
    description: z.string().trim().max(2000),
    functions: z.array(slot).min(1).max(20),
    everyone: z.boolean(),
    individuals: z.array(id).max(2000),
    branches: z.array(id).max(2000),
  })
  .strict();
const scope = { id, version: z.number().int().positive() };
const card = { draft: fields, image: z.string().max(2800000).optional() };
const changes = z.discriminatedUnion("op", [
  z.object({ op: z.literal("read") }),
  z.object({ op: z.literal("alerts") }),
  z.object({ op: z.literal("mark") }),
  z.object({ op: z.literal("dismiss"), id }),
  z.object({ op: z.literal("webKey") }),
  z.object({ op: z.literal("register"), device: deviceSchema }),
  z.object({ op: z.literal("unregister"), device: deviceSchema }),
  z.object({
    op: z.literal("preferences"),
    preferences: z
      .object({ regular: z.boolean(), urgent: z.boolean() })
      .strict(),
  }),
  z.object({ op: z.literal("create"), nonce: id, ...card }).strict(),
  z.object({ op: z.literal("edit"), ...scope, ...card }).strict(),
  z.object({ op: z.literal("cancel"), ...scope }).strict(),
  z.object({ op: z.literal("image"), ...scope }).strict(),
  z
    .object({ op: z.literal("respond"), ...scope, response: z.enum(responses) })
    .strict(),
  z
    .object({
      op: z.literal("remind"),
      ...scope,
      minutes: z.union([z.literal(0), z.literal(60), z.literal(1440)]),
    })
    .strict(),
]);
async function photo(value: string) {
  try {
    const match = /^data:image\/(jpeg|png);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(
      value,
    );
    if (!match) throw Error();
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > 2 * 1024 * 1024) throw Error();
    const source = sharp(bytes, { limitInputPixels: 25000000 });
    if ((await source.metadata()).format !== match[1]) throw Error();
    return new Uint8Array(
      await source
        .rotate()
        .resize({
          width: 1800,
          height: 2000,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 86 })
        .toBuffer(),
    );
  } catch {
    throw new InputError("Choose a valid JPEG or PNG up to 2 MB.");
  }
}
const day = 86400000;
const select = {
  id: true,
  organizer: true,
  official: true,
  title: true,
  category: true,
  description: true,
  functions: true,
  version: true,
  hasImage: true,
  cancelled: true,
  branches: true,
  individuals: true,
  everyone: true,
} as const;
export async function events(
  tx: Tx,
  tenant: string,
  actor: Actor,
  input: unknown,
): Promise<CalendarData & { dispatch?: string }> {
  const a = changes.parse(input),
    { id: me, admin } = actor;
  if (!["read", "alerts", "image"].includes(a.op))
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({
    where: { id: tenant },
    select: { disabled: true, policy: true },
  });
  ensure(!family.disabled.includes("Events"), "Events are disabled.");
  const now = new Date(),
    time = now.getTime();
  const person = { tenant, member: me };
  const result: CalendarData & { dispatch?: string } = {
    nonce: randomUUID(),
    people: [],
    events: [],
    preferences: { regular: true, urgent: true },
    alerts: [],
  };
  if (!admin) {
    const account = await tx.memberAccount.findFirst({
      where: {
        tenant,
        personId: me,
        active: true,
        person: { archived: false, deceased: false },
      },
      select: { personId: true },
    });
    ensure(account, "Member unavailable.");
    if (a.op === "webKey") {
      result.webKey = (await keys(tx)).publicKey;
      return result;
    }
    if (a.op === "register" || a.op === "unregister") {
      const device = a.device,
        deviceId = hash("expo" in device ? device.expo : device.endpoint);
      if (a.op === "unregister")
        await tx.eventDevice.deleteMany({ where: { ...person, id: deviceId } });
      else {
        const data = {
          ...person,
          session: actor.session!,
          subscription: device,
        };
        await tx.eventDevice.upsert({
          where: { id: deviceId },
          create: { ...data, id: deviceId },
          update: data,
        });
      }
      return result;
    }
    if (a.op === "preferences") {
      await tx.eventPreference.upsert({
        where: { tenant_member: person },
        create: { ...person, ...a.preferences },
        update: a.preferences,
      });
      const muted = [
        ...(!a.preferences.regular ? [{ urgent: false }] : []),
        ...(!a.preferences.urgent ? [{ urgent: true }] : []),
      ];
      if (muted.length) {
        const scope = { ...person, OR: muted };
        await tx.eventNotice.updateMany({
          where: { ...scope, due: { lte: now } },
          data: { pushed: true, read: true },
        });
        await tx.eventNotice.deleteMany({
          where: { ...scope, due: { gt: now } },
        });
        await tx.eventGuest.updateMany({
          where: {
            ...person,
            reminder: { gt: 0 },
            invitation: {
              OR: muted.map(({ urgent }) => ({
                category: urgent ? "Janazah" : { not: "Janazah" },
              })),
            },
          },
          data: { reminder: 0 },
        });
      }
    }
    const settings = await tx.eventPreference.findUnique({
      where: { tenant_member: person },
    });
    if (settings)
      result.preferences = {
        regular: settings.regular,
        urgent: settings.urgent,
      };
    const where = {
      ...person,
      due: { lte: now, gt: new Date(time - 30 * day) },
    };
    if (a.op === "mark")
      await tx.eventNotice.updateMany({ where, data: { read: true } });
    if (a.op === "dismiss")
      await tx.eventNotice.deleteMany({ where: { ...where, id: a.id } });
    const notices = await tx.eventNotice.findMany({
      where: { ...where, ...(a.op === "alerts" ? { read: false } : {}) },
      include: {
        guest: { select: { invitation: { select: { title: true } } } },
      },
      orderBy: { due: "desc" },
    });
    result.alerts = notices
      .filter((n) =>
        n.urgent ? result.preferences.urgent : result.preferences.regular,
      )
      .map((n) => ({
        id: n.id,
        eventId: n.eventId,
        kind: n.kind,
        urgent: n.urgent,
        due: n.due.toISOString(),
        title: n.guest.invitation.title,
        read: n.read,
      }));
    if (a.op === "alerts") return result;
  } else
    ensure(
      ["read", "image", "create", "edit", "cancel"].includes(a.op),
      "Only an invited member can do that.",
    );
  if (a.op === "image") {
    const row = await tx.familyEvent.findFirst({
      where: {
        tenant,
        id: a.id,
        version: a.version,
        ...(!admin
          ? {
              OR: [
                { official: false, organizer: me },
                { guests: { some: { member: me } } },
              ],
            }
          : {}),
      },
      select: { image: true },
    });
    ensure(row?.image, "Invitation unavailable.");
    result.image =
      "data:image/jpeg;base64," + Buffer.from(row.image).toString("base64");
    return result;
  }
  const raw = await tx.person.findMany({
    where: { tenant, archived: false },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      gender: true,
      born: true,
      died: true,
      deceased: true,
      founder: true,
      visible: true,
      extra: true,
      archived: true,
      account: { select: { active: true } },
    },
  });
  const ids = new Set(raw.map((p) => p.id));
  const links = (await tx.connection.findMany({ where: { tenant } })).filter(
    (l) => ids.has(l.source) && ids.has(l.target),
  );
  const labels = new Map<string, string>();
  if (admin)
    for (const p of raw)
      labels.set(
        p.id,
        actor.registry || p.gender === "Male" || p.visible
          ? p.name
          : "Private member",
      );
  else
    for (const p of memberView(raw, links, me, family.policy).people)
      labels.set(p.id, p.name);
  const name = (key: string) => labels.get(key) || "Family member";
  const active = new Set(
    raw
      .filter((p) => p.account?.active && !p.deceased && (admin || p.id !== me))
      .map((p) => p.id),
  );
  const parents = new Set(
    links.filter((l) => l.kind !== "Marriage").map((l) => l.source),
  );
  result.people = raw
    .map((p): PersonOption => {
      const root = p.founder || parents.has(p.id);
      return {
        id: p.id,
        name: name(p.id),
        branch: root,
        eligible: active.has(p.id),
        members: root
          ? [...branch(links, p.id)].filter((k) => active.has(k))
          : [],
      };
    })
    .filter((p) => p.eligible || p.branch);
  const owner = (r: { official: boolean; organizer: string }) =>
    r.official ? admin : !admin && me === r.organizer;
  const audit = async (subject: string, fields: string[]) =>
    tx.audit.create({
      data: {
        tenant,
        actorId: me,
        actor: admin ? actor.name : "Event organizer",
        event: "Events · " + a.op,
        subject,
        fields,
      },
    });
  const selected =
    "version" in a
      ? await tx.familyEvent.findFirst({ where: { tenant, id: a.id }, select })
      : null;
  if ("version" in a) {
    ensure(
      selected &&
        (admin ||
          owner(selected) ||
          (await tx.eventGuest.findFirst({
            where: { ...person, eventId: a.id },
            select: { member: true },
          }))),
      "Invitation unavailable.",
    );
    ensure(
      selected.version === a.version,
      "Records changed. Refresh and try again.",
    );
    ensure(
      status(
        { ...selected, functions: selected.functions as FunctionSlot[] },
        time,
      ) === "Upcoming",
      "This invitation is no longer active.",
    );
  }
  async function schedule(
    eventId: string,
    functions: FunctionSlot[],
    urgent: boolean,
    guests: { member: string; reminder: number }[],
    kind?: string,
  ) {
    const prefs = await tx.eventPreference.findMany({
      where: { tenant, member: { in: guests.map((g) => g.member) } },
    });
    const muted = new Set(
      prefs
        .filter((p) => (urgent ? !p.urgent : !p.regular))
        .map((p) => p.member),
    );
    const rows: Prisma.EventNoticeCreateManyInput[] = [];
    for (const g of guests) {
      if (muted.has(g.member)) {
        if (g.reminder)
          await tx.eventGuest.updateMany({
            where: { tenant, eventId, member: g.member },
            data: { reminder: 0 },
          });
        continue;
      }
      const base = { tenant, eventId, member: g.member, urgent };
      if (kind)
        rows.push({
          ...base,
          kind,
          due: now,
          until: new Date(
            Math.max(
              time + 60000,
              Math.min(time + day, start(functions[functions.length - 1])),
            ),
          ),
        });
      if (kind !== "Cancelled")
        for (const at of reminderTimes({ functions }, g.reminder, time)) {
          const f = functions.find(
            (f) => start(f) === at + g.reminder * 60000,
          )!;
          rows.push({
            ...base,
            kind: "Reminder · " + f.name,
            due: new Date(at),
            until: new Date(start(f)),
          });
        }
    }
    if (rows.length) {
      await tx.eventNotice.createMany({ data: rows });
      result.dispatch = eventId;
    }
  }
  if (a.op === "create" || a.op === "edit") {
    ensure(
      !selected || owner(selected),
      "Only the organizer can edit this event.",
    );
    const eventId = a.op === "create" ? a.nonce : a.id;
    const d = a.draft;
    d.functions.sort((x, y) => start(x) - start(y));
    const previous = (selected?.functions || []) as FunctionSlot[];
    ensure(
      d.functions.some((f) => start(f) > time) &&
        d.functions.every(
          (f) =>
            start(f) > time ||
            previous.some(
              (p) =>
                JSON.stringify([p.name, p.day, p.time, p.venue, p.map]) ===
                JSON.stringify([f.name, f.day, f.time, f.venue, f.map]),
            ),
        ),
      "Use a future date and time in Pakistan.",
    );
    ensure(
      d.everyone
        ? d.individuals.length + d.branches.length === 0
        : d.individuals.length + d.branches.length > 0,
      "Choose guests.",
    );
    ensure(
      d.individuals.every((k) => active.has(k)) &&
        d.branches.every((k) =>
          result.people.some((p) => p.branch && p.id === k),
        ),
      "Check the selected guests.",
    );
    const invitees = recipients(d, result.people);
    ensure(invitees.length, "Select at least one active guest.");
    const data = {
      ...d,
      branches: [...new Set(d.branches)],
      individuals: [...new Set(d.individuals)],
      ...(a.image === undefined
        ? {}
        : {
            image: a.image ? await photo(a.image) : null,
            hasImage: !!a.image,
          }),
    };
    const ref = { tenant, eventId };
    if (selected)
      await tx.familyEvent.update({
        where: { id: eventId, tenant, version: selected.version },
        data: { ...data, version: { increment: 1 } },
      });
    else
      await tx.familyEvent.create({
        data: { ...data, id: eventId, tenant, organizer: me, official: admin },
      });
    const old = await tx.eventGuest.findMany({ where: ref });
    const keep = new Set(old.map((g) => g.member));
    await tx.eventGuest.deleteMany({
      where: { ...ref, member: { notIn: invitees } },
    });
    const added = invitees
      .filter((member) => !keep.has(member))
      .map((member) => ({ ...ref, member }));
    if (added.length) await tx.eventGuest.createMany({ data: added });
    await tx.eventNotice.deleteMany({ where: { ...ref, due: { gt: now } } });
    await tx.eventNotice.updateMany({
      where: { ...ref, pushed: false },
      data: { pushed: true },
    });
    const current = old.filter((g) => invitees.includes(g.member));
    await schedule(
      eventId,
      d.functions,
      d.category === "Janazah",
      current,
      "Updated",
    );
    await schedule(
      eventId,
      d.functions,
      d.category === "Janazah",
      added.map((g) => ({ ...g, reminder: 0 })),
      "Invited",
    );
    await audit(eventId, [
      admin ? "Official" : "Personal",
      d.category,
      String(invitees.length) + " guests",
    ]);
  } else if (a.op === "cancel" && selected) {
    ensure(owner(selected), "Only the organizer can cancel this invitation.");
    await tx.familyEvent.update({
      where: { id: a.id, tenant, version: a.version },
      data: { cancelled: true, version: { increment: 1 } },
    });
    const ref = { tenant, eventId: a.id };
    await tx.eventNotice.deleteMany({ where: { ...ref, due: { gt: now } } });
    await tx.eventNotice.updateMany({
      where: { ...ref, pushed: false },
      data: { pushed: true },
    });
    const guests = await tx.eventGuest.findMany({ where: ref });
    await schedule(
      a.id,
      selected.functions as FunctionSlot[],
      selected.category === "Janazah",
      guests,
      "Cancelled",
    );
    await audit(a.id, ["Cancelled"]);
  } else if ((a.op === "respond" || a.op === "remind") && selected) {
    const ref = { ...person, eventId: a.id };
    const r = await tx.eventGuest.updateMany({
      where: ref,
      data:
        a.op === "respond" ? { response: a.response } : { reminder: a.minutes },
    });
    ensure(r.count === 1, "Only invited members may respond.");
    if (a.op === "remind") {
      const urgent = selected.category === "Janazah";
      ensure(
        !a.minutes ||
          (urgent ? result.preferences.urgent : result.preferences.regular),
        "Enable these alerts first.",
      );
      const functions = selected.functions as FunctionSlot[];
      ensure(
        !a.minutes || reminderTimes({ functions }, a.minutes, time).length,
        "The reminder time has passed.",
      );
      await tx.eventNotice.deleteMany({ where: { ...ref, due: { gt: now } } });
      await schedule(a.id, functions, urgent, [
        { member: me, reminder: a.minutes },
      ]);
    }
  }
  const events = await tx.familyEvent.findMany({
    where: {
      tenant,
      ...(!admin
        ? {
            OR: [
              { official: false, organizer: me },
              { guests: { some: { member: me } } },
            ],
          }
        : {}),
    },
    select: {
      ...select,
      guests: { select: { member: true, response: true, reminder: true } },
    },
    orderBy: { created: "desc" },
  });
  result.events = events.map((e) => {
    const {
      guests,
      organizer,
      functions,
      individuals,
      branches,
      everyone,
      ...details
    } = e;
    const mine = owner(e),
      manage = admin || mine,
      guest = !admin ? guests.find((g) => g.member === me) : undefined;
    return {
      ...details,
      mine,
      organizer: e.official ? "Administration" : name(organizer),
      category: e.category as Invitation["category"],
      functions: functions as FunctionSlot[],
      individuals: manage ? individuals : [],
      branches: manage ? branches : [],
      everyone: manage && everyone,
      ...(guest
        ? { response: guest.response as RSVP | null, reminder: guest.reminder }
        : {}),
      ...(manage
        ? {
            guests: guests
              .map((g) => ({
                id: g.member,
                name: name(g.member),
                response: g.response as RSVP | null,
              }))
              .sort((x, y) => x.name.localeCompare(y.name)),
          }
        : {}),
    };
  });
  return result;
}
