import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { ensure, id, person } from "./registry";
import { photo } from "./family-content";
import { approvedRelatives } from "../../../family-graph";
import {
  activeProfile,
  blankDetails,
  canShowIdentity,
  categories,
  hasContact,
  publication,
  shared,
  types,
  validPhone,
  validSite,
  type Ad,
  type Channels,
  type Details,
  type Network,
  type Profile,
  type Visibility,
  type Listing,
} from "../../../network";

type Tx = Prisma.TransactionClient;
type Actor = {
  id: string;
  name: string;
  admin: boolean;
  registry?: boolean;
  exporting?: boolean;
};
const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => text(max).min(1);
const web = text(500).refine(validSite, "Use an HTTPS link.");
const phone = text(24).refine(validPhone, "Check the phone number.");
const contact = z
  .object({
    phone,
    whatsapp: phone,
    email: z.union([z.email().max(254), z.literal("")]),
  })
  .strict();
const role = z
  .object({
    role: required(150),
    category: id,
    employer: text(150),
    experience: text(240),
    link: web,
  })
  .strict();
const business = z
  .object({
    name: required(120),
    category: id,
    location: text(240),
    description: text(1800),
    contact,
    website: web,
    images: z
      .array(z.union([id, z.string().startsWith("data:image/").max(2800000)]))
      .max(4),
  })
  .strict();
const details = z
  .object({
    roles: z.array(role).max(12),
    business: business.nullable(),
    skills: text(600),
    education: text(600),
    contact,
  })
  .strict();
const ad = z
  .object({
    kind: z.enum(types),
    title: required(120),
    description: required(2000),
    location: text(180),
    category: id,
    contact,
  })
  .strict()
  .refine((s) => hasContact(s.contact), "Provide a contact method.");
const version = z.number().int().min(0);
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("read"), target: id.optional() }).strict(),
  z
    .object({
      op: z.literal("image"),
      member: id,
      image: z.union([z.literal("portrait"), id]),
    })
    .strict(),
  z
    .object({
      op: z.literal("save"),
      member: id,
      version,
      details,
      broader: z.boolean(),
      visibility: z.enum(publication),
      consent: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal("category"),
      version,
      id: id.optional(),
      name: required(60),
      kind: z.enum(categories),
      active: z.boolean(),
    })
    .strict(),
  z.object({ op: z.enum(["create", "edit"]), id, version, ad }).strict(),
  z
    .object({
      op: z.enum(["close", "delete", "approve", "reject"]),
      id,
      version,
    })
    .strict(),
]);
const stale = "Records changed. Refresh and try again.",
  denied = "This professional record is unavailable.";
const include = {
  professional: true,
  account: { select: { active: true } },
  files: { where: { photo: true }, take: 1, select: { id: true } },
} as const;
type Row = Prisma.PersonGetPayload<{ include: typeof include }>;
function userCanSee(p: Row, me: string, close: boolean) {
  const record = p.professional;
  return (
    !!record &&
    record.visibility !== "Private" &&
    !p.archived &&
    !p.deceased &&
    (p.account ? p.account.active : !!record.consentAt) &&
    canShowIdentity(p, record.broader, me, close)
  );
}
function channelView(p: Row, contact: Channels, me: string, close: boolean) {
  return shared(
    contact,
    {
      phone: p.phone,
      email: p.email,
      contact: person.shape.contact.parse(p.contact),
    },
    me,
    close,
  );
}
function hideAddress(p: Row, location: string, me: string, close: boolean) {
  const access = person.shape.contact.parse(p.contact).address;
  return (
    !!location &&
    !!p.address &&
    p.address.trim().toLowerCase() === location.trim().toLowerCase() &&
    !(
      access.mode === "Everyone" ||
      (me &&
        ((access.mode === "Close relatives" && close) ||
          (access.mode === "Selected members" && access.selected.includes(me))))
    )
  );
}
function project(p: Row, me: string, close: boolean, edit: boolean): Profile {
  const r = p.professional;
  const d = (r?.details as unknown as Details) || blankDetails(),
    b = d.business;
  return {
    member: p.id,
    name: p.name,
    version: r?.version || 0,
    visibility: (r?.visibility || "Private") as Visibility,
    broader: edit && !!r?.broader,
    offline: !p.account,
    editable: edit,
    restricted: edit && p.gender === "Female" && !p.visible,
    ...(edit && r?.consentAt ? { consentAt: r.consentAt.toISOString() } : {}),
    portrait: !!p.files.length,
    details: edit
      ? d
      : {
          ...d,
          contact: channelView(p, d.contact, me, close),
          business: b
            ? {
                ...b,
                location: hideAddress(p, b.location, me, close)
                  ? ""
                  : b.location,
                contact: channelView(p, b.contact, me, close),
              }
            : null,
        },
  };
}
// Only the caller's own record may be projected as another viewer for profile preview.
export async function workPreview(
  tx: Tx,
  tenant: string,
  target: string,
  viewer: string,
  close: boolean,
) {
  const p = await tx.person.findFirst({
    where: { tenant, id: target },
    include,
  });
  if (!p || !userCanSee(p, viewer, close)) return;
  const entry = project(p, viewer, close, false);
  return {
    name: entry.name,
    visibility: entry.visibility,
    details: entry.details,
  };
}
export async function network(
  tx: Tx,
  tenant: string,
  actor: Actor,
  input: unknown,
): Promise<Network> {
  const a = command.parse(input),
    { admin, exporting } = actor,
    me = admin ? "" : actor.id;
  if (!["read", "image"].includes(a.op))
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({
    where: { id: tenant },
    select: { policy: true, disabled: true },
  });
  ensure(
    !family.disabled.includes("Professional network"),
    "Professional network is disabled.",
  );
  const result: Network = {
    profiles: [],
    categories: [],
    listings: [],
    nonce: randomUUID(),
  };
  const audit = async (subject: string, fields: string[]) => {
    await tx.audit.create({
      data: {
        tenant,
        actor: admin ? actor.name : "Member",
        actorId: actor.id,
        event: "Professional network · " + a.op,
        subject,
        fields,
      },
    });
  };
  if (a.op === "category") {
    ensure(admin, denied);
    const rows = await tx.workCategory.findMany({
      where: { tenant, kind: a.kind },
    });
    const old = rows.find((x) => x.id === a.id);
    ensure(a.id ? old?.version === a.version : a.version === 0, stale);
    ensure(
      !rows.some(
        (x) => x.id !== a.id && x.name.toLowerCase() === a.name.toLowerCase(),
      ),
      "This category already exists.",
    );
    ensure(
      a.active || rows.some((x) => x.id !== a.id && x.active),
      "Keep at least one active category of this type.",
    );
    const fields = { name: a.name, active: a.active };
    const entry = a.id
      ? await tx.workCategory.update({
          where: { tenant, id: a.id, version: a.version },
          data: { ...fields, version: { increment: 1 } },
        })
      : await tx.workCategory.create({
          data: { tenant, kind: a.kind, ...fields },
        });
    await audit(entry.id, [
      entry.kind,
      entry.name,
      entry.active ? "Active" : "Inactive",
    ]);
  }
  result.categories = (await tx.workCategory.findMany({
    where: { tenant },
    select: { id: true, kind: true, name: true, active: true, version: true },
    orderBy: { name: "asc" },
  })) as Network["categories"];
  const category = (key: string, kind: string, previous = false) =>
    ensure(
      result.categories.some(
        (c) => c.kind === kind && c.id === key && (c.active || previous),
      ),
      "Choose an active category.",
    );
  const rows = await tx.person.findMany({
    where: { tenant, archived: false },
    include,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const people = new Map(rows.map((p) => [p.id, p]));
  if (!admin)
    ensure(
      people.get(me)?.account?.active && !people.get(me)?.deceased,
      denied,
    );
  const links = admin
    ? []
    : await tx.connection.findMany({ where: { tenant } });
  const close = admin
    ? new Set<string>()
    : approvedRelatives(
        rows,
        links.filter((l) => people.has(l.source) && people.has(l.target)),
        me,
        family.policy,
      );
  const editable = (p: Row) =>
    !p.deceased &&
    !exporting &&
    (admin ? !!actor.registry && !p.account : me === p.id);
  const visible = (p: Row) => userCanSee(p, me, close.has(p.id));
  if (a.op === "image") {
    const p = people.get(a.member);
    ensure(p && (visible(p) || editable(p)), denied);
    if (a.image === "portrait") {
      const f = await tx.attachment.findFirst({
        where: { tenant, personId: p.id, photo: true },
        select: { type: true, data: true },
      });
      ensure(f && ["image/jpeg", "image/png"].includes(f.type), denied);
      result.image =
        "data:" + f.type + ";base64," + Buffer.from(f.data).toString("base64");
    } else {
      const f = await tx.workImage.findFirst({
        where: { id: a.image, member: p.id, tenant },
        select: { data: true },
      });
      ensure(f, denied);
      result.image =
        "data:image/jpeg;base64," + Buffer.from(f.data).toString("base64");
    }
    return result;
  }
  if (a.op === "save") {
    const p = people.get(a.member);
    ensure(p && editable(p), denied);
    const old = p.professional,
      prior = old?.details as unknown as Details | undefined;
    ensure((old?.version || 0) === a.version, stale);
    ensure(
      a.visibility === "Private" || activeProfile(a.details),
      "Enter professional details before sharing.",
    );
    if (admin) {
      ensure(!a.broader, "Only a member may expand identity visibility.");
      ensure(
        a.visibility === "Private" || a.consent,
        "Record permission before sharing this profile.",
      );
    }
    ensure(!a.broader || p.gender === "Female", denied);
    for (const r of a.details.roles)
      category(
        r.category,
        "Profession",
        prior?.roles.some((x) => x.category === r.category),
      );
    const business = a.details.business;
    if (business)
      category(
        business.category,
        "Business",
        prior?.business?.category === business.category,
      );
    const images = business?.images || [],
      keep = prior?.business?.images || [];
    ensure(
      images.reduce((n, x) => n + (x.startsWith("data:") ? x.length : 0), 0) <=
        2800000,
      "Choose up to 2 MB of images.",
    );
    const added: { id: string; data: Uint8Array<ArrayBuffer> }[] = [],
      ids: string[] = [];
    for (const value of images) {
      if (value.startsWith("data:")) {
        const id = randomUUID();
        added.push({ id, data: await photo(value) });
        ids.push(id);
      } else {
        ensure(keep.includes(value) && !ids.includes(value), denied);
        ids.push(value);
      }
    }
    if (business) business.images = ids;
    const recorded = admin && a.visibility !== "Private";
    const data = {
      visibility: a.visibility,
      broader: a.visibility !== "Private" && a.broader,
      details: a.details,
      consentAt: recorded ? new Date() : null,
      consentBy: recorded ? actor.id : null,
    };
    const key = { tenant, member: p.id };
    p.professional = old
      ? await tx.professionalProfile.update({
          where: { ...key, version: a.version },
          data: { ...data, version: { increment: 1 } },
        })
      : await tx.professionalProfile.create({ data: { ...data, ...key } });
    await tx.workImage.deleteMany({ where: { ...key, id: { notIn: ids } } });
    if (added.length)
      await tx.workImage.createMany({
        data: added.map((image) => ({ ...image, ...key })),
      });
    await audit(p.id, [
      data.visibility,
      recorded
        ? "Offline consent recorded"
        : admin
          ? "Private draft"
          : "Self-managed",
      business ? "Business included" : "No business",
      data.broader ? "Network identity shared" : "Standard identity policy",
    ]);
  }

  if (a.op === "create" || a.op === "edit") {
    ensure(!admin, denied);
    const old =
      a.op === "edit"
        ? await tx.networkListing.findFirst({
            where: { tenant, id: a.id, member: me },
          })
        : null;
    if (a.op === "edit")
      ensure(old && old.version === a.version && old.state !== "Closed", stale);
    else ensure(!a.version, stale);
    const { kind, ...details } = a.ad;
    category(
      details.category,
      "Profession",
      (old?.details as { category?: string } | undefined)?.category ===
        details.category,
    );
    const data = { kind, details, state: "Published" };
    if (old)
      await tx.networkListing.update({
        where: { tenant, id: a.id, member: me, version: a.version },
        data: { ...data, version: { increment: 1 } },
      });
    else
      await tx.networkListing.create({
        data: { ...data, id: a.id, tenant, member: me },
      });
    await audit(a.id, [kind, data.state]);
  }
  if (
    a.op === "delete" ||
    a.op === "close" ||
    a.op === "approve" ||
    a.op === "reject"
  ) {
    const old = await tx.networkListing.findFirst({
      where: { tenant, id: a.id },
    });
    ensure(old && (admin || old.member === me), denied);
    if (admin && !actor.registry) {
      const owner = people.get(old.member);
      ensure(
        owner?.account?.active &&
          !owner.deceased &&
          canShowIdentity(owner, !!owner.professional?.broader, "", false),
        denied,
      );
    }
    ensure(old.version === a.version, stale);
    const where = { tenant, id: a.id, version: a.version };
    if (a.op === "delete") await tx.networkListing.delete({ where });
    else {
      if (a.op === "close")
        ensure(me === old.member && old.state === "Published", denied);
      else ensure(admin && old.state === "Pending", denied);
      const state =
        a.op === "close"
          ? "Closed"
          : a.op === "approve"
            ? "Published"
            : "Rejected";
      await tx.networkListing.update({
        where,
        data: { state, version: { increment: 1 } },
      });
    }
    await audit(a.id, [old.kind]);
  }
  for (const p of rows) {
    if (p.deceased) continue;
    const edit = editable(p);
    if (
      edit ||
      (visible(p) &&
        (p.professional?.visibility === "Directory" ||
          (!admin && a.op === "read" && a.target === p.id)))
    ) {
      result.profiles.push(project(p, me, close.has(p.id), edit));
    }
  }
  if (exporting) return result;
  const listings = await tx.networkListing.findMany({
    where: {
      tenant,
      ...(admin ? {} : { OR: [{ state: "Published" }, { member: me }] }),
    },
    orderBy: { created: "desc" },
  });
  for (const x of listings) {
    const p = people.get(x.member);
    if (!p?.account?.active || p.deceased) continue;
    const mine = me === x.member;
    const show =
      mine ||
      canShowIdentity(p, !!p.professional?.broader, me, close.has(p.id));
    if (!show && !(admin && actor.registry)) continue;
    const d = x.details as Omit<Ad, "kind">;
    result.listings.push({
      ...d,
      location:
        !mine && hideAddress(p, d.location, me, close.has(p.id))
          ? ""
          : d.location,
      contact: mine
        ? d.contact
        : channelView(p, d.contact, me, close.has(p.id)),
      kind: x.kind as Ad["kind"],
      id: x.id,
      name: p.name,
      mine,
      created: x.created.toISOString(),
      state: x.state as Listing["state"],
      version: x.version,
    });
  }
  return result;
}
