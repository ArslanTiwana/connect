import { changeRelationships } from "@/lib/relationships";
import { sender } from "@/lib/notifications";
import { requests } from "@/lib/requests";
import { network } from "@/lib/network";
import { directoryRows } from "../../../../../../network";
import { newsfeed } from "@/lib/newsfeed";
import { announceAfter } from "@/lib/announcement-push";
import { events as eventDesk } from "@/lib/events";
import { notifyAfter } from "@/lib/event-push";
import { attendance } from "../../../../../../events";
import { fundraising } from "@/lib/fundraising";
import { welfare, welfareError } from "@/lib/welfare";
import { statement } from "../../../../../../welfare";
import { governance } from "@/lib/governance";
import { sheet } from "../../../../../../governance";
import { revokeMember } from "@/lib/member-access";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Secret } from "otpauth";
import { getDb } from "@/lib/db";
import {
  allowed,
  code,
  cookie,
  cookieOpts,
  encode,
  hash,
  limit,
  matches,
  random,
  session,
  type Session,
} from "@/lib/security";
import {
  ensure,
  InputError,
  username,
  password,
  rights,
  relations,
  name,
  person,
  id,
  link,
  validateGraph,
} from "@/lib/registry";
import type { Prisma } from "@/generated/prisma/client";
import { exportSheet } from "@/lib/export";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const deny = () => json({ error: "Please sign in again." }, 401);
const adminFields = {
  id: true,
  name: true,
  username: true,
  owner: true,
  rights: true,
  active: true,
};
const fileFields = { id: true, name: true, photo: true, type: true };
const self = (s: Session) => ({
  id: s.admin.id,
  name: s.admin.name,
  username: s.admin.username,
  rights: s.admin.rights,
  owner: s.admin.owner,
  active: true,
  mfa: !!s.admin.otp,
});
const expires = (minutes: number) => new Date(Date.now() + 60000 * minutes);
const account = z.object({ username, password });
function error(e: unknown) {
  if (e instanceof InputError) return json({ error: e.message }, 400);
  if (e instanceof z.ZodError)
    return json(
      { error: e.issues[0].path.join(" ") + " — " + e.issues[0].message },
      400,
    );
  const k = (e as { code?: string })?.code;
  if (k === "P2002")
    return json({ error: "This username is already in use." }, 409);
  if (k === "P2034" || k === "P2025")
    return json({ error: "This record has changed. Refresh and retry." }, 409);
  return json(
    { error: "Unable to complete this request. Please try again." },
    503,
  );
}
function activityFilter(s: Session, q = ""): Prisma.AuditWhereInput {
  const hidden: Prisma.AuditWhereInput[] = [
    "Welfare",
    "Fundraising",
    "Events",
    "Newsfeed",
    "Professional network",
    "Member requests",
    "Notifications",
    "Elections",
  ]
    .filter(
      (right) =>
        !allowed(s, right) ||
        (right === "Elections" && !allowed(s, "Registry")),
    )
    .map((right) => ({ event: { startsWith: right + " · " } }));
  if (!allowed(s, "Elections") || !allowed(s, "Registry"))
    hidden.push(
      { event: { startsWith: "Election · " } },
      { event: "Exported aggregate election results" },
    );
  if (!s.admin.owner) hidden.push({ event: "Manual backup" });
  return {
    tenant: s.admin.tenant,
    NOT: hidden,
    ...(!allowed(s, "Activity log") ? { actorId: s.adminId } : {}),
    ...(q
      ? {
          OR: [
            { actor: { contains: q, mode: "insensitive" } },
            { event: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}
export async function GET(req: NextRequest) {
  try {
    const db = getDb(),
      s = await session(req);
    if (!s) {
      const setup = !(await db.administrator.count({
        where: { family: { slug: "tiwana" }, owner: true },
      }));
      const setupId = req.cookies.get("tc_pair")?.value;
      return json({
        setup,
        reference: setup && setupId ? hash(setupId) : null,
      });
    }
    const { tenant, owner, family } = s.admin,
      registry = allowed(s, "Registry"),
      accounts = allowed(s, "Member accounts");
    const params = req.nextUrl.searchParams;
    if (params.has("activity")) {
      ensure(
        !family.disabled.includes("Activity log"),
        "Activity log is disabled.",
      );
      const q = z.string().trim().max(120).parse(params.get("activity"));
      const page = z.coerce
        .number()
        .int()
        .min(0)
        .max(1000000)
        .parse(params.get("page") || 0);
      const records = await db.audit.findMany({
        where: activityFilter(s, q),
        orderBy: [{ at: "desc" }, { id: "desc" }],
        skip: page * 20,
        take: 21,
        omit: { tenant: true, actorId: true },
      });
      return json({ rows: records.slice(0, 20), more: records.length > 20 });
    }
    const file = params.get("file");
    if (file) {
      ensure(registry, "Registry permission required.");
      const item = await db.attachment.findFirst({
        where: {
          tenant,
          id: id.parse(file),
          ...(!allowed(s, "Documents") ? { photo: true } : {}),
        },
      });
      ensure(item, "File unavailable.");
      return new Response(new Uint8Array(item.data), {
        headers: {
          "Content-Type": item.type,
          "Content-Disposition":
            'inline; filename="record.' + item.type.split("/")[1] + '"',
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
        },
      });
    }
    const [people, links, admins, events] = await db.$transaction([
      db.person.findMany({
        where: { tenant, ...(!registry ? { id: { in: [] } } : {}) },
        omit: { tenant: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        include: {
          account: accounts
            ? { select: { username: true, active: true } }
            : false,
          files: {
            where: allowed(s, "Documents") ? {} : { photo: true },
            select: fileFields,
          },
        },
      }),
      db.connection.findMany({
        where: { tenant, ...(!registry ? { id: { in: [] } } : {}) },
        omit: { tenant: true, id: true },
      }),
      db.administrator.findMany({
        where: { tenant, ...(!owner ? { id: s.adminId } : {}) },
        select: adminFields,
        orderBy: { name: "asc" },
      }),
      db.audit.findMany({
        where: activityFilter(s),
        orderBy: [{ at: "desc" }, { id: "desc" }],
        take: family.disabled.includes("Activity log") ? 0 : 300,
        omit: { tenant: true, actorId: true },
      }),
    ]);
    return json({
      me: self(s),
      family: {
        name: family.name,
        logo: family.logo,
        policy: owner ? family.policy : [],
        disabled: family.disabled,
      },
      people,
      links,
      admins,
      events,
    });
  } catch (e) {
    return error(e);
  }
}
type Body = Record<string, unknown>;
async function auth(req: NextRequest, b: Body) {
  const db = getDb(),
    f = await db.biradari.findUniqueOrThrow({ where: { slug: "tiwana" } }),
    tenant = f.id;
  await limit(req, "admin", 24);
  if (b.op === "pair") {
    ensure(
      !(await db.administrator.count({ where: { tenant, owner: true } })),
      "Setup has already been completed.",
    );
    const nonce = random(),
      res = json({ reference: hash(nonce) });
    res.cookies.set("tc_pair", nonce, { ...cookieOpts, maxAge: 86400 });
    return res;
  }
  const login = username.parse(b.username),
    pass = z.string().min(1).max(128).parse(b.password);
  let admin = await db.administrator.findUnique({
    where: { tenant_username: { tenant, username: login } },
  });
  if (b.op === "setup") {
    const nonce = req.cookies.get("tc_pair")?.value;
    ensure(
      nonce &&
        f.setupHash === hash(nonce) &&
        f.setupUntil &&
        f.setupUntil > new Date(),
      "This browser has not been approved yet. Check the setup reference.",
    );
    const digest = await encode(password.parse(pass));
    admin = await db.$transaction(async (tx) => {
      await tx.biradari.update({
        where: {
          id: tenant,
          setupHash: hash(nonce),
          setupUntil: { gt: new Date() },
        },
        data: { setupHash: null, setupUntil: null },
      });
      ensure(
        !(await tx.administrator.count({ where: { tenant, owner: true } })),
        "Setup complete.",
      );
      return tx.administrator.create({
        data: {
          tenant,
          name: name.parse(b.name),
          username: login,
          password: digest,
          owner: true,
          rights: [...rights],
        },
      });
    });
  } else {
    const valid = await matches(pass, admin?.password);
    ensure(
      valid && admin?.active,
      "Check your username and password or contact the super admin.",
    );
    if (admin.otp && !b.code) return json({ challenge: true });
  }
  const token = random(),
    digest = hash(token);
  await db.$transaction(async (tx) => {
    const step = admin.otp
      ? code(admin.otp, z.string().parse(b.code), admin.lastStep)
      : null;
    await tx.administrator.update({
      where: {
        id: admin.id,
        active: true,
        password: admin.password,
        otp: admin.otp,
        lastStep: admin.lastStep,
      },
      data: { lastStep: step },
    });
    await tx.adminSession.deleteMany({
      where: { expires: { lt: new Date() } },
    });
    await tx.adminSession.create({
      data: { digest, adminId: admin.id, expires: expires(480) },
    });
    await tx.audit.create({
      data: {
        tenant,
        actor: admin.username,
        actorId: admin.id,
        event: b.op === "setup" ? "Super admin activated" : "Signed in",
        subject: admin.username,
        fields: [],
      },
    });
  });
  const res = json({ ok: true });
  res.cookies.set(cookie, token, { ...cookieOpts, maxAge: 28800 });
  res.cookies.delete("tc_pair");
  return res;
}
async function change(tx: Prisma.TransactionClient, s: Session, b: Body) {
  const { tenant, owner, username: actor } = s.admin,
    actorId = s.adminId;
  const check = (r: string) =>
    ensure(allowed(s, r), "This action requires " + r + " permission.");
  const log = async (event: string, subject: string, fields: string[] = []) => {
    await tx.audit.create({
      data: { tenant, actor, actorId, event, subject, fields },
    });
  };
  const op = b.op;
  if (b.format !== undefined)
    ensure(
      b.format === "pdf" || b.format === "xlsx" || b.format === "preview",
      "Unsupported format.",
    );
  const output =
    b.format === "xlsx"
      ? "Excel"
      : b.format === "preview"
        ? "Preview"
        : "Print / PDF";
  if (op === "reportOptions") {
    check("Exports");
    const events = allowed(s, "Events")
      ? await tx.familyEvent.findMany({
          where: { tenant },
          select: { id: true, title: true, cancelled: true, created: true },
          orderBy: { created: "desc" },
        })
      : [];
    const elections =
      allowed(s, "Registry") && allowed(s, "Elections")
        ? await tx.election.findMany({
            where: { tenant, certified: { not: null } },
            select: { id: true, certified: true },
            orderBy: { certified: "desc" },
          })
        : [];
    return { events, elections };
  }
  if (op === "notifications") {
    check("Notifications");
    return {
      notifications: await sender(
        tx,
        tenant,
        { id: actorId, name: actor, registry: allowed(s, "Registry") },
        b.change,
      ),
    };
  }
  if (op === "requests") {
    check("Member requests");
    return {
      requests: await requests(
        tx,
        tenant,
        {
          role: "admin",
          id: actorId,
          name: actor,
          owner,
          registry: allowed(s, "Registry"),
          accounts: allowed(s, "Member accounts"),
        },
        b.change,
      ),
    };
  }
  if (op === "network") {
    check("Professional network");
    if (b.format) {
      check("Exports");
    }
    const value = await network(
      tx,
      tenant,
      {
        admin: true,
        id: actorId,
        name: actor,
        registry: allowed(s, "Registry"),
        exporting: !!b.format,
      },
      b.format ? { op: "read" } : b.change,
    );
    if (b.format) {
      await log("Professional network · export", output, [
        String(value.profiles.length) + " entries",
      ]);
      return { rows: directoryRows(value) };
    }
    return { network: value };
  }
  if (op === "feed") {
    check("Newsfeed");
    return {
      feed: await newsfeed(
        tx,
        tenant,
        {
          id: actorId,
          name: actor,
          role: "admin",
          registry: allowed(s, "Registry"),
          events: allowed(s, "Events"),
        },
        b.change,
      ),
    };
  }
  if (op === "events") {
    check("Events");
    if (b.format) check("Exports");
    const calendar = await eventDesk(
      tx,
      tenant,
      {
        admin: true,
        name: actor,
        id: actorId,
        registry: !b.format && allowed(s, "Registry"),
      },
      b.format ? { op: "read" } : b.change,
    );
    if (b.format) {
      const e = calendar.events.find((e) => e.id === b.id);
      ensure(e, "Event unavailable.");
      await log("Events · attendance", e.id, [output]);
      return { rows: attendance(e) };
    }
    return { calendar };
  }
  if (op === "fundraising") {
    check("Fundraising");
    return {
      fundraising: await fundraising(
        tx,
        tenant,
        {
          id: actorId,
          admin: true,
          name: actor,
          registry: allowed(s, "Registry"),
        },
        b.change,
      ),
    };
  }
  if (op === "welfare") {
    check("Welfare");
    if (b.format) check("Exports");
    const w = await welfare(
      tx,
      tenant,
      {
        id: actorId,
        name: actor,
        role: "admin",
        owner,
        export: allowed(s, "Exports"),
        registry: allowed(s, "Registry"),
      },
      b.format ? { op: "read" } : b.change,
      b.version,
    ).catch((e) => {
      throw new InputError(welfareError(e));
    });
    if (b.format) {
      await log("Welfare · statement", "Fund transactions", [output]);
      return { rows: statement(w) };
    }
    return { welfare: w };
  }
  if (op === "governance") {
    check("Registry");
    check("Elections");
    const info = await governance(
      tx,
      tenant,
      {
        role: "admin",
        id: actorId,
        name: actor,
        export: allowed(s, "Exports"),
      },
      b.result ? { op: "read" } : b.change,
    );
    if (b.result) {
      check("Exports");
      const found = info.history.find((r) => r.id === b.result);
      ensure(found, "Choose a certified election.");
      await log("Elections · aggregate results", found.id, [output]);
      return { rows: sheet(found) };
    }
    return { governance: info };
  }
  if (
    op === "security" ||
    op === "enroll" ||
    op === "verify" ||
    op === "disableOtp"
  ) {
    if (op !== "verify")
      ensure(
        await matches(z.string().max(128).parse(b.current), s.admin.password),
        "Check your current password.",
      );
    if (op === "enroll") {
      ensure(!s.admin.otp, "Two-factor authentication is already enabled.");
      const secret = new Secret({ size: 20 }).base32;
      await tx.adminSession.update({
        where: { digest: s.digest },
        data: { pendingOtp: secret },
      });
      return { secret };
    }
    if (op === "verify") {
      ensure(s.pendingOtp && !s.admin.otp, "Start setup again.");
      const lastStep = code(s.pendingOtp, z.string().parse(b.code), null);
      await tx.administrator.update({
        where: { id: actorId, otp: null },
        data: { otp: s.pendingOtp, lastStep },
      });
      await tx.adminSession.update({
        where: { digest: s.digest },
        data: { pendingOtp: null },
      });
    } else if (op === "disableOtp") {
      ensure(s.admin.otp, "Two-factor authentication is already off.");
      code(s.admin.otp, z.string().parse(b.code), s.admin.lastStep);
      await tx.administrator.update({
        where: { id: actorId },
        data: { otp: null, lastStep: null },
      });
    } else
      await tx.administrator.update({
        where: { id: actorId },
        data: { password: await encode(password.parse(b.password)) },
      });
    await tx.adminSession.deleteMany({
      where: { adminId: actorId, digest: { not: s.digest } },
    });
    await log(
      op === "security"
        ? "Changed password"
        : op === "verify"
          ? "Enabled two-factor authentication"
          : "Disabled two-factor authentication",
      actor,
    );
    return {};
  }
  if (op === "removeAdmin") {
    ensure(owner, "Only the super admin can remove administrators.");
    const target = id.parse(b.id);
    const admin = await tx.administrator.findFirst({
      where: { tenant, id: target, owner: false, active: true },
      select: { username: true, rights: true },
    });
    ensure(admin, "This administrator cannot be removed.");
    await tx.administrator.update({
      where: { tenant, id: target, owner: false },
      data: { active: false, rights: [] },
    });
    await tx.adminSession.deleteMany({ where: { adminId: target } });
    await log("Removed administrator access", admin.username, [
      "Disabled",
      ...admin.rights,
    ]);
    return {};
  }
  if (op === "admin") {
    ensure(owner, "Only the super admin can manage administrators.");
    const a = z
      .object({
        id: id.optional(),
        name,
        username,
        active: z.boolean(),
        rights: z.array(z.enum(rights)),
        password: z.string().max(128),
      })
      .parse(b);
    ensure(
      !a.rights.some((r) =>
        ["Member accounts", "Documents", "Elections"].includes(r),
      ) || a.rights.includes("Registry"),
      "Registry permission is required for accounts, elections and documents.",
    );
    const data = {
      tenant,
      name: a.name,
      username: a.username,
      rights: a.rights,
      active: a.active,
    };
    if (a.id) {
      await tx.administrator.update({
        where: { id: a.id, tenant, owner: false },
        data: {
          ...data,
          ...(a.password
            ? { password: await encode(password.parse(a.password)) }
            : {}),
        },
      });
      await tx.adminSession.deleteMany({ where: { adminId: a.id } });
    } else
      await tx.administrator.create({
        data: { ...data, password: await encode(password.parse(a.password)) },
      });
    await log(
      a.id ? "Updated administrator" : "Created administrator",
      a.username,
      [a.active ? "Active" : "Disabled", ...a.rights],
    );
    return {};
  }
  if (op === "settings") {
    ensure(owner, "Only the super admin can change settings.");
    const data = z
      .object({
        name,
        policy: z.array(z.enum(relations)),
        disabled: z.array(z.enum(rights)),
        logo: z
          .string()
          .max(200000)
          .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/)
          .nullable(),
      })
      .parse(b);
    await tx.biradari.update({ where: { id: tenant }, data });
    const before = s.admin.family;
    await log("Updated family settings", data.name, [
      ...(data.logo !== before.logo || data.name !== before.name
        ? ["Branding"]
        : []),
      ...(before.policy.join() !== data.policy.join()
        ? [
            "Identity policy · " +
              (data.policy.join(", ") || "No default relatives"),
          ]
        : []),
      ...data.disabled
        .filter((k) => !before.disabled.includes(k))
        .map((k) => "Disabled · " + k),
      ...before.disabled
        .filter((k) => !data.disabled.includes(k as (typeof rights)[number]))
        .map((k) => "Enabled · " + k),
    ]);
    return {};
  }
  check("Registry");
  if (op === "export") {
    check("Exports");
    const ids = z.array(id).max(5000).parse(b.ids);
    const rows = await tx.person.findMany({
      where: { tenant, id: { in: ids } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        gender: true,
        visible: true,
        deceased: true,
        born: true,
        died: true,
        founder: true,
        archived: true,
      },
    });
    const safe = rows.map((p, i) =>
      p.gender === "Female" && !p.visible
        ? [String(i + 1), "Restricted member", "", "", "", "", ""]
        : [
            String(i + 1),
            p.name,
            p.gender,
            p.born,
            p.died,
            p.deceased ? "Deceased" : "Living",
            p.archived ? "Archived" : p.founder ? "Founder" : "Member",
          ],
    );
    await log("Exported registry", String(safe.length) + " records", [output]);
    return {
      rows: [
        ["No.", "Member", "Gender", "Birth", "Death", "Status", "Record"],
        ...safe,
      ],
    };
  }
  if (op === "relationships") {
    const { id, action, fields } = await changeRelationships(tx, tenant, b);
    await log(action, id, fields);
    return { id };
  }
  if (op === "save") {
    const p = person.parse(b.profile),
      personId = b.id ? id.parse(b.id) : crypto.randomUUID();
    if (!p.deceased) p.died = "";
    if (p.gender === "Male") {
      p.visible = false;
      p.extra = [];
    }
    const rows = await tx.person.findMany({
      where: { tenant },
      select: {
        id: true,
        gender: true,
        born: true,
        died: true,
        archived: true,
        updated: true,
      },
    });
    const old = rows.find((r) => r.id === personId);
    if (b.anchor) {
      const anchor = z
        .object({ id, updated: z.iso.datetime() })
        .parse(b.anchor);
      ensure(
        rows.some(
          (r) =>
            r.id === anchor.id &&
            !r.archived &&
            r.updated.toISOString() === anchor.updated,
        ),
        "This record changed. Refresh before adding a relative.",
      );
    }
    if (b.id)
      ensure(
        old && !old.archived && old.updated.toISOString() === b.updated,
        "This record changed. Reload before saving.",
      );
    const incoming = z
      .array(link)
      .max(1000)
      .parse(b.links)
      .map((l) => ({
        ...l,
        source: l.source === "self" ? personId : l.source,
        target: l.target === "self" ? personId : l.target,
      }));
    const original = await tx.connection.findMany({ where: { tenant } });
    const involved = (l: { source: string; target: string }) =>
      l.source === personId || l.target === personId;
    const frozen = original.filter(
      (l) =>
        involved(l) &&
        rows.find((r) => r.id === (l.source === personId ? l.target : l.source))
          ?.archived,
    );
    const active = new Set(rows.filter((r) => !r.archived).map((r) => r.id));
    for (const l of incoming)
      ensure(
        involved(l) && active.has(l.source === personId ? l.target : l.source),
        "Choose an active relative.",
      );
    for (const v of [
      ...p.extra,
      ...Object.values(p.contact).flatMap((c) => c.selected),
    ])
      ensure(
        rows.some((r) => r.id === v) && v !== personId,
        "Check selected relatives.",
      );
    const graph = [
      ...original.filter((l) => !involved(l)),
      ...frozen,
      ...incoming,
    ];
    validateGraph(
      [...rows.filter((r) => r.id !== personId), { ...p, id: personId }],
      graph.map((l) => link.parse(l)),
    );
    const accountData = b.account ? account.parse(b.account) : null;
    if (accountData) check("Member accounts");
    if (old)
      await tx.person.update({ where: { id: personId, tenant }, data: p });
    else await tx.person.create({ data: { id: personId, tenant, ...p } });
    const changed = original.filter((l) => involved(l) && !frozen.includes(l));
    await tx.connection.deleteMany({
      where: { tenant, id: { in: changed.map((l) => l.id) } },
    });
    if (incoming.length)
      await tx.connection.createMany({
        data: incoming.map((l) => ({ ...l, tenant })),
      });
    const related = [...changed, ...incoming]
      .flatMap((l) => [l.source, l.target])
      .filter((x) => x !== personId);
    if (related.length)
      await tx.person.updateMany({
        where: { tenant, id: { in: related } },
        data: { updated: new Date() },
      });
    if (accountData)
      await tx.memberAccount.create({
        data: {
          tenant,
          personId,
          username: accountData.username,
          password: await encode(accountData.password),
        },
      });
    await log(old ? "Edited member" : "Added member", personId, [
      String(incoming.length) + " links",
      ...(accountData ? ["Account created"] : []),
    ]);
    return { id: personId };
  }
  const personId = id.parse(b.id);
  const p = await tx.person.findFirstOrThrow({
    where: { tenant, id: personId },
  });
  if (op === "archive" || op === "restore") {
    await revokeMember(tx, personId);
    await tx.person.update({
      where: { tenant, id: personId },
      data: { archived: op === "archive" },
    });
    await log(
      op === "archive" ? "Archived member" : "Restored member",
      personId,
    );
  } else if (op === "delete") {
    ensure(
      owner && p.archived && b.confirm === p.name,
      "Only the super admin may delete a confirmed archived record.",
    );
    const refs = await tx.person.findMany({ where: { tenant } });
    for (const r of refs) {
      const c = person.shape.contact.parse(r.contact);
      if (
        r.extra.includes(personId) ||
        Object.values(c).some((x) => x.selected.includes(personId))
      ) {
        for (const value of Object.values(c))
          value.selected = value.selected.filter((x) => x !== personId);
        await tx.person.update({
          where: { id: r.id, tenant },
          data: { extra: r.extra.filter((x) => x !== personId), contact: c },
        });
      }
    }
    await revokeMember(tx, personId);
    await tx.person.delete({ where: { tenant, id: personId, archived: true } });
    await log("Permanently deleted member", personId);
  } else if (op === "account") {
    check("Member accounts");
    ensure(!p.archived, "Restore this record first.");
    const u = username.parse(b.username),
      active = z.boolean().parse(b.active);
    const existing = await tx.memberAccount.findUnique({ where: { personId } });
    if (b.expected) {
      const expected = z
        .object({ username, active: z.boolean() })
        .parse(b.expected);
      ensure(
        existing &&
          existing.username === expected.username &&
          existing.active === expected.active,
        "This account changed. Refresh before editing access.",
      );
    }
    if (b.createOnly)
      ensure(
        !existing,
        "This member already has an account. Refresh to manage access.",
      );
    if (existing && (!active || b.password || existing.username !== u))
      await revokeMember(tx, personId);
    if (!existing)
      await tx.memberAccount.create({
        data: {
          tenant,
          personId,
          username: u,
          active,
          password: await encode(password.parse(b.password)),
        },
      });
    else
      await tx.memberAccount.update({
        where: { tenant, personId },
        data: {
          username: u,
          active,
          ...(b.password
            ? { password: await encode(password.parse(b.password)) }
            : {}),
        },
      });
    await log(
      !existing ? "Created member account" : "Updated member account",
      personId,
      [
        active ? "Active" : "Suspended",
        ...(existing && existing.username !== u ? ["Username changed"] : []),
        ...(b.password ? [existing ? "Password reset" : "Password set"] : []),
      ],
    );
  } else if (op === "file") {
    ensure(!p.archived, "Restore this record first.");
    const photo = z.boolean().parse(b.photo);
    if (!photo) check("Documents");
    const data = Buffer.from(z.string().max(3000000).parse(b.data), "base64");
    const type = data
      .subarray(0, 8)
      .toString("hex")
      .startsWith("89504e470d0a1a0a")
      ? "image/png"
      : data[0] === 255 && data[1] === 216 && data[2] === 255
        ? "image/jpeg"
        : data.subarray(0, 5).toString() === "%PDF-"
          ? "application/pdf"
          : "";
    ensure(
      data.length <= 2097152 && type && (!photo || type !== "application/pdf"),
      "Choose a valid JPEG, PNG or permitted PDF up to 2 MB.",
    );
    if (photo)
      await tx.attachment.deleteMany({
        where: { tenant, personId, photo: true },
      });
    await tx.attachment.create({
      data: { tenant, personId, name: name.parse(b.name), data, photo, type },
    });
    await log(photo ? "Updated photograph" : "Attached document", personId);
  } else if (op === "removeFile") {
    const file = await tx.attachment.findFirstOrThrow({
      where: { tenant, personId, id: id.parse(b.file) },
    });
    if (!file.photo) check("Documents");
    await tx.attachment.delete({ where: { id: file.id, tenant } });
    await log("Removed attachment", personId);
  } else throw new InputError("Unknown action.");
  return {};
}
export async function POST(req: NextRequest) {
  try {
    ensure(
      req.headers.get("origin") ===
        (process.env.VERCEL ? "https://" : new URL(req.url).protocol + "//") +
          req.headers.get("host"),
      "Invalid request origin.",
    );
    ensure(
      req.headers.get("content-type") === "application/json" &&
        Number(req.headers.get("content-length")) < 3600000,
      "Invalid request format or size.",
    );
    const b: Body = await req.json();
    if (["login", "setup", "pair"].includes(String(b.op)))
      return await auth(req, b);
    const s = await session(req);
    if (!s) return deny();
    const db = getDb();
    if (b.op === "logout") {
      await db.adminSession.deleteMany({ where: { digest: s.digest } });
      const res = json({ ok: true });
      res.cookies.delete(cookie);
      return res;
    }
    if (["security", "enroll", "verify", "disableOtp"].includes(String(b.op)))
      await limit(req, "security", 15);
    const result = await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${s.admin.tenant}::uuid FOR UPDATE`;
        const live = await tx.adminSession.findUnique({
          where: { digest: s.digest },
          include: { admin: { include: { family: true } } },
        });
        ensure(
          live && live.admin.active && live.expires > new Date(),
          "Sign in again.",
        );
        return change(tx, live, b);
      },
      { timeout: 12000, isolationLevel: "Serializable" },
    );
    if ("feed" in result) announceAfter(result.feed?.dispatch);
    if ("calendar" in result) notifyAfter(result.calendar?.dispatch);
    if ("rows" in result && result.rows && b.format === "xlsx")
      return new Response(
        new Uint8Array(
          exportSheet(
            result.rows,
            b.op === "network"
              ? "Professional directory"
              : b.op === "events"
                ? "Event attendance"
                : b.op === "welfare"
                  ? "Welfare statement"
                  : b.result
                    ? "Election results"
                    : "Family registry",
          ),
        ),
        {
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition":
              b.op === "network"
                ? 'attachment; filename="professional-directory.xlsx"'
                : b.op === "events"
                  ? 'attachment; filename="event-attendance.xlsx"'
                  : b.op === "welfare"
                    ? 'attachment; filename="welfare-statement.xlsx"'
                    : b.result
                      ? 'attachment; filename="election-results.xlsx"'
                      : 'attachment; filename="family-registry.xlsx"',
            "Cache-Control": "private, no-store",
          },
        },
      );
    return json(result);
  } catch (e) {
    return error(e);
  }
}
