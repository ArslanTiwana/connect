import { z } from "zod";
import { id, link, ensure, validateGraph } from "./registry";
import type { Prisma } from "@/generated/prisma/client";

const change = z
  .object({
    op: z.literal("relationships"),
    id,
    updated: z.iso.datetime(),
    previous: link.optional(),
    links: z.array(link).max(1000),
  })
  .strict();

// Called inside the same tenant lock and serializable transaction as full record edits.
// Only replace the specific relationship reviewed by this administrator.
export async function changeRelationships(
  tx: Prisma.TransactionClient,
  tenant: string,
  input: unknown,
) {
  const a = change.parse(input);
  const rows = await tx.person.findMany({
    where: { tenant },
    select: {
      id: true,
      updated: true,
      gender: true,
      archived: true,
      born: true,
      died: true,
    },
  });
  const active = new Map(rows.filter((p) => !p.archived).map((p) => [p.id, p]));
  const stale = "This record changed. Refresh before editing its connections.";
  ensure(active.get(a.id)?.updated.toISOString() === a.updated, stale);
  const old = a.previous;
  ensure(old || a.links.length, "Choose a connection.");
  const touched = new Set([a.id]);
  for (const e of [...a.links, ...(old ? [old] : [])]) {
    ensure(
      (e.source === a.id || e.target === a.id) &&
        active.has(e.source) &&
        active.has(e.target),
      "Choose an active relative.",
    );
    touched.add(e.source);
    touched.add(e.target);
  }
  const all = await tx.connection.findMany({ where: { tenant } });
  const before =
    old &&
    all.find(
      (e) =>
        e.source === old.source &&
        e.target === old.target &&
        e.kind === old.kind &&
        e.state === old.state &&
        e.start === old.start &&
        e.end === old.end,
    );
  ensure(!old || before, stale);
  validateGraph(rows, [
    ...all.filter((e) => e !== before).map((e) => link.parse(e)),
    ...a.links,
  ]);
  if (before) await tx.connection.delete({ where: { id: before.id, tenant } });
  if (a.links.length)
    await tx.connection.createMany({
      data: a.links.map((e) => ({ ...e, tenant })),
    });
  await tx.person.updateMany({
    where: { tenant, id: { in: [...touched] } },
    data: { updated: new Date() },
  });
  return {
    id: a.id,
    action: old
      ? a.links.length
        ? "Updated connection"
        : "Removed connection"
      : "Connected members",
    fields: [
      ...(old ? ["Previous " + JSON.stringify(old)] : []),
      ...a.links.map((e) => "Current " + JSON.stringify(e)),
    ],
  };
}
