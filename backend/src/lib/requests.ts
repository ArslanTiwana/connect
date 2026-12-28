import { notify } from "./notice-push";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { ensure, id } from "./registry";
import { revokeMember } from "./member-access";
import { memberView } from "../../../family-graph";
import {
  allowedRequest,
  authorName,
  kinds,
  validDraft,
  isRegistry,
  type Inbox,
  type Actor,
  type Kind,
} from "../../../requests";

type Tx = Prisma.TransactionClient;
const draft = z
  .object({
    kind: z.enum(kinds),
    target: z.union([id, z.literal("")]),
    topic: z.string().trim().max(120),
    details: z.string().trim().max(2500),
    recipient: z.enum(["President", "Administration"]),
    anonymous: z.boolean(),
    term: z.union([id, z.literal("")]),
  })
  .strict();
const ref = { id, version: z.number().int().positive() };
const change = z.discriminatedUnion("op", [
  z.object({ op: z.literal("read") }).strict(),
  z.object({ op: z.literal("create"), draft }).strict(),
  z.object({ op: z.literal("edit"), ...ref, draft }).strict(),
  z
    .object({
      op: z.enum(["approve", "reject", "withdraw", "identify"]),
      ...ref,
    })
    .strict(),
]);
const unavailable = "This request is unavailable. Refresh the queue.";
const stale = "Records changed. Refresh and review the latest submission.";
export async function requests(
  tx: Tx,
  tenant: string,
  actor: Actor,
  input: unknown,
): Promise<Inbox> {
  const a = change.parse(input);
  if (a.op !== "read")
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({
    where: { id: tenant },
    select: { disabled: true, policy: true },
  });
  ensure(
    !family.disabled.includes("Member requests"),
    "Member requests are disabled.",
  );
  const people = await tx.person.findMany({
    where: { tenant, archived: false },
    select: {
      id: true,
      name: true,
      gender: true,
      extra: true,
      visible: true,
      archived: true,
      deceased: true,
      born: true,
      died: true,
      founder: true,
      account: { select: { active: true } },
    },
  });
  const byId = new Map(people.map((p) => [p.id, p]));
  function active(key: string) {
    const p = byId.get(key);
    return !!p?.account?.active && !p.deceased;
  }
  const office = family.disabled.includes("Elections")
    ? null
    : await tx.election.findFirst({
        where: {
          tenant,
          cancelled: false,
          certified: { not: null },
          until: { gt: new Date() },
        },
        orderBy: { created: "desc" },
        select: { id: true, winner: true },
      });
  const president =
    office?.winner && active(office.winner) ? office.winner : null;
  const term = president && office ? office.id : "";
  const me = actor.id;
  if (actor.role !== "admin") ensure(active(me), unavailable);
  if (actor.role === "president")
    ensure(president === me, "No current presidential term.");
  const result: Inbox = {
    items: [],
    term: actor.role === "member" ? term : "",
  };
  // Do not link audit events to the sender, reference, content or outcome.
  const audit = async (event: string) => {
    if (actor.role !== "member")
      await tx.audit.create({
        data: {
          tenant,
          actor: actor.name,
          actorId: me,
          event: "Member requests · " + event,
          subject: "Private queue",
          fields: [],
        },
      });
  };
  const old =
    "id" in a
      ? await tx.memberRequest.findFirst({ where: { id: a.id, tenant } })
      : null;
  if (a.op === "identify") {
    ensure(
      actor.role === "admin" &&
        actor.owner &&
        actor.registry &&
        old?.anonymous &&
        old.kind === "Complaint" &&
        old.version === a.version,
      unavailable,
    );
    const sender = byId.get(old.sender);
    ensure(sender, unavailable);
    await audit("Identity viewed");
    return { ...result, identity: sender.name };
  }
  if ("id" in a) {
    ensure(old && allowedRequest(actor, old), unavailable);
    ensure(old.version === a.version, stale);
  }
  if (a.op === "create" || a.op === "edit") {
    ensure(actor.role === "member", unavailable);
    const d = a.draft;
    ensure(!old || d.kind === old.kind, unavailable);
    if (d.recipient === "President")
      ensure(president && term === d.term, stale);
    ensure(validDraft(d, term), "Check the required fields.");
    if (isRegistry(d.kind)) ensure(byId.has(d.target), unavailable);
    const values = {
      kind: d.kind,
      topic: d.topic,
      details: d.details,
      target: d.target || null,
      anonymous: d.anonymous,
      president: d.recipient === "President" ? president : null,
    };
    if (a.op === "create") {
      if (d.kind === "Deactivate")
        ensure(
          !(await tx.memberRequest.findFirst({
            where: { tenant, sender: me, kind: d.kind },
          })),
          stale,
        );
      await tx.memberRequest.create({
        data: { tenant, sender: me, ...values },
      });
    } else {
      const saved = await tx.memberRequest.updateMany({
        where: { id: a.id, version: a.version, tenant, sender: me },
        data: { ...values, version: { increment: 1 } },
      });
      ensure(saved.count === 1, stale);
    }
  }
  if (a.op === "approve" || a.op === "reject" || a.op === "withdraw") {
    ensure(
      old &&
        (a.op === "withdraw"
          ? actor.role === "member"
          : actor.role !== "member"),
      unavailable,
    );
    if (a.op === "approve" && old.kind === "Deactivate") {
      ensure(
        actor.role === "admin" && actor.registry && actor.accounts,
        unavailable,
      );
      await revokeMember(tx, old.sender);
      await tx.memberAccount.update({
        where: { tenant, personId: old.sender },
        data: { active: false },
      });
    }
    if (a.op === "approve" && old.target)
      ensure(
        byId.has(old.target),
        "Restore the member record before approving.",
      );
    const deleted = await tx.memberRequest.deleteMany({
      where: { tenant, id: a.id, version: a.version },
    });
    ensure(deleted.count === 1, stale);
    if (a.op !== "withdraw")
      await notify(tx, tenant, "requests", "processed", [old.sender]);
    await audit("Queue reviewed");
  }
  const rows = await tx.memberRequest.findMany({
    where: {
      tenant,
      ...(actor.role === "member"
        ? { sender: me }
        : actor.role === "president"
          ? { president: me }
          : { president: null }),
    },
    orderBy: [
      { created: actor.role === "member" ? "desc" : "asc" },
      { id: "asc" },
    ],
  });
  const names = new Map<string, string>();
  if (actor.role === "admin") {
    for (const p of people)
      if (actor.registry || p.visible || p.gender === "Male")
        names.set(p.id, p.name);
  } else {
    const links = await tx.connection.findMany({ where: { tenant } });
    for (const p of memberView(people, links, me, family.policy).people)
      names.set(p.id, p.name);
  }
  for (const row of rows) {
    if (!allowedRequest(actor, row)) continue;
    const kind = row.kind as Kind;
    result.items.push({
      kind,
      id: row.id,
      version: row.version,
      created: row.created.toISOString(),
      topic: row.topic,
      details: row.details,
      target: row.target || "",
      relative: row.target ? names.get(row.target) || "Unavailable member" : "",
      recipient: row.president ? "President" : "Administration",
      term:
        actor.role === "member" && row.president && row.president === president
          ? term
          : "",
      anonymous: row.anonymous,
      author:
        actor.role === "member"
          ? ""
          : authorName(row.anonymous, names.get(row.sender)),
    });
  }
  return result;
}
