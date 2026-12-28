import { notify } from "./notice-push";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { id, ensure } from "./registry";
import { rupees as amount, positiveAmount as positive } from "./money";
import { memberView, branch } from "../../../family-graph";
import {
  purposes,
  acceptsAudience,
  isPublished,
  refundShares,
  pakistanDay,
  type Campaign,
  type Contribution,
  type Refund,
  type Fundraising,
} from "../../../fundraising";
type Tx = Prisma.TransactionClient;
type Actor = { id: string; admin: boolean; name: string; registry?: boolean };
const text = (n: number) => z.string().trim().min(1).max(n);
const fields = z
  .object({
    title: text(120),
    purpose: z.enum(purposes),
    description: text(2400),
    recipient: z.enum(["Organizer", "Administration"]),
    instructions: z.string().trim().max(480),
    target: z.union([z.literal("").transform(() => null), positive]),
    deadline: z.union([z.literal(""), z.iso.date()]),
    everyone: z.boolean(),
    individuals: z.array(id).max(2000),
    branches: z.array(id).max(2000),
  })
  .strict();
const scope = { id, version: z.number().int().nonnegative() };
const gift = { amount: positive, anonymous: z.boolean() };
const finish = { ...scope, cancel: z.boolean(), unused: amount };
const changes = z.discriminatedUnion("op", [
  z.object({ op: z.literal("read") }),
  z.object({ op: z.literal("create"), nonce: id, draft: fields }).strict(),
  z.object({ op: z.literal("edit"), ...scope, draft: fields }).strict(),
  z.object({ op: z.literal("review"), ...scope, approve: z.boolean() }),
  z.object({ op: z.literal("contribute"), ...scope, ...gift }).strict(),
  z
    .object({
      op: z.literal("manual"),
      ...scope,
      ...gift,
      member: id.optional(),
      external: text(120).optional(),
    })
    .strict(),
  z.object({
    op: z.literal("decide"),
    ...scope,
    gift: id,
    accept: z.boolean(),
  }),
  z.object({ op: z.literal("comment"), ...scope, body: text(1200) }),
  z.object({ op: z.literal("preview"), ...finish }),
  z.object({ op: z.literal("close"), ...finish }),
  z.object({
    op: z.literal("refund"),
    ...scope,
    refund: id,
    reference: text(160),
  }),
]);
const include = {
  gifts: { orderBy: [{ created: "asc" as const }, { id: "asc" as const }] },
  comments: { orderBy: { created: "asc" as const } },
  refunds: true,
};
type Row = Prisma.CampaignGetPayload<{ include: typeof include }>;
type Receipt = Row["gifts"][number];
type Share = Pick<Row["refunds"][number], "giftId" | "contributed" | "amount"> &
  Partial<Row["refunds"][number]>;
export async function fundraising(
  tx: Tx,
  tenant: string,
  actor: Actor,
  input: unknown,
): Promise<Fundraising> {
  const a = changes.parse(input),
    { admin, id: me } = actor;
  if (a.op !== "read" && a.op !== "preview")
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({
    where: { id: tenant },
    select: { policy: true, disabled: true },
  });
  ensure(!family.disabled.includes("Fundraising"), "Fundraising is disabled.");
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
  const active = new Set(
    raw.filter((p) => p.account?.active && !p.deceased).map((p) => p.id),
  );
  ensure(admin || active.has(me), "Member unavailable.");
  const ids = new Set(raw.map((p) => p.id));
  const links = (await tx.connection.findMany({ where: { tenant } })).filter(
    (e) => ids.has(e.source) && ids.has(e.target),
  );
  const parents = new Set(
    links.filter((e) => e.kind !== "Marriage").map((e) => e.source),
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
  const people = raw.map((p) => ({
    id: p.id,
    name: name(p.id),
    branch: p.founder || parents.has(p.id),
    eligible: admin ? !p.deceased && !p.account : !p.deceased && p.id !== me,
  }));
  const roots = new Set(people.filter((p) => p.branch).map((p) => p.id));
  const cache = new Map<string, Set<string>>();
  function descendants(key: string) {
    if (!cache.has(key))
      cache.set(key, ids.has(key) ? branch(links, key) : new Set());
    return cache.get(key)!;
  }
  const own = (r: Row) => !admin && me === r.organizer;
  function visible(r: Row) {
    return (
      admin || own(r) || (isPublished(r) && acceptsAudience(r, me, descendants))
    );
  }
  const money = (r: Row) =>
    r.gifts.reduce((n, g) => (g.status === "Accepted" ? n + g.amount : n), 0n);
  const now = new Date();
  function validate(d: z.output<typeof fields>, r?: Row) {
    const eligible = new Set(people.filter((p) => p.eligible).map((p) => p.id));
    ensure(
      d.everyone
        ? d.individuals.length + d.branches.length === 0
        : d.individuals.length + d.branches.length > 0,
      "Choose an audience.",
    );
    ensure(
      d.individuals.every((k) => eligible.has(k)) &&
        d.branches.every((k) => roots.has(k)),
      "Check the selected audience.",
    );
    ensure(
      !d.deadline ||
        d.deadline === r?.deadline ||
        d.deadline >= pakistanDay(now),
      "Choose today or a later date.",
    );
    return {
      ...d,
      individuals: [...new Set(d.individuals)],
      branches: [...new Set(d.branches)],
    };
  }
  const donor = (g: Receipt) => (g.member ? name(g.member) : g.external);
  function share(r: Row, v: Share): Refund {
    const g = r.gifts.find((g) => g.id === v.giftId)!;
    return {
      id: v.id || v.giftId,
      donor: donor(g),
      mine: !admin && g.member === me,
      contributed: String(v.contributed),
      amount: String(v.amount),
      paid: v.paid?.toISOString(),
      ...(admin || own(r) ? { reference: v.reference } : {}),
    };
  }
  const log = async (subject: string, fields: string[]) => {
    await tx.audit.create({
      data: {
        tenant,
        actor: admin ? actor.name : "Campaign organizer",
        actorId: me,
        event: "Fundraising · " + a.op,
        subject,
        fields,
      },
    });
  };
  let preview: Refund[] | undefined;
  if (a.op === "create") {
    ensure(!admin, "Only members can create a campaign.");
    await tx.campaign.create({
      data: { ...validate(a.draft), id: a.nonce, tenant, organizer: me },
    });
  } else if (a.op !== "read") {
    const r = await tx.campaign.findFirst({
      where: { tenant, id: a.id },
      include,
    });
    ensure(r && visible(r), "Campaign unavailable.");
    ensure(
      a.version === r.version,
      "Records changed. Refresh before continuing.",
    );
    const owner = own(r),
      open = r.status === "Open",
      where = { tenant, id: r.id, version: r.version };
    const common = { tenant, campaignId: r.id };
    const alert = (kind: string, ids: (string | undefined | null)[]) =>
      notify(tx, tenant, "campaigns", kind, ids, { resource: r.id });
    const update: Prisma.CampaignUpdateInput = { version: { increment: 1 } };
    if (a.op === "review") {
      ensure(
        admin && r.status === "Pending",
        "Only pending campaigns can be reviewed.",
      );
      update.status = a.approve ? "Open" : "Rejected";
      update.reviewer = me;
      await alert("review", [r.organizer]);
      await log(r.id, [a.approve ? "Approved" : "Rejected"]);
    } else if (a.op === "edit") {
      ensure(
        owner && (open || r.status === "Rejected" || r.status === "Pending"),
        "Only the organizer can edit this campaign.",
      );
      Object.assign(
        update,
        validate(a.draft, r),
        open ? {} : { status: "Pending", reviewer: null },
      );
      await log(r.id, [
        open ? "Edited" : "Submitted for review",
        r.recipient,
        a.draft.recipient,
      ]);
    } else if (a.op === "contribute" || a.op === "manual") {
      ensure(
        open && admin === (a.op === "manual"),
        "Contributions are unavailable.",
      );
      let member: string | undefined = me,
        external: string | undefined;
      if (a.op === "manual") {
        ensure(!!a.member !== !!a.external, "Choose one donor.");
        if (a.member)
          ensure(
            people.some((p) => p.id === a.member && p.eligible),
            "Choose a member without an account.",
          );
        member = a.member;
        external = a.external;
      }
      const receipt = await tx.campaignGift.create({
        data: {
          ...common,
          member,
          external,
          amount: a.amount,
          anonymous: a.anonymous,
          manual: admin,
        },
      });
      await alert("pending", [r.organizer]);
      if (admin)
        await log(r.id, [receipt.id, String(a.amount), "Pending acceptance"]);
    } else if (a.op === "decide") {
      ensure(owner && open, "Only the organizer may review contributions.");
      const changed = await tx.campaignGift.updateMany({
        where: { ...common, id: a.gift, status: "Pending" },
        data: { status: a.accept ? "Accepted" : "Declined", decided: now },
      });
      ensure(
        changed.count === 1,
        "Contribution unavailable or already reviewed.",
      );
      await alert("decision", [r.gifts.find((g) => g.id === a.gift)?.member]);
      await log(r.id, [a.gift, a.accept ? "Accepted" : "Declined"]);
    } else if (a.op === "comment") {
      ensure(!admin && open, "Comments are closed.");
      await tx.campaignComment.create({
        data: { ...common, author: me, body: a.body },
      });
    } else if (a.op === "refund") {
      ensure(
        (admin || owner) && ["Closed", "Cancelled"].includes(r.status),
        "Refund unavailable.",
      );
      const due = r.refunds.find((v) => v.id === a.refund && !v.paid);
      ensure(due, "This refund is unavailable or already recorded.");
      const recorded = await tx.campaignRefund.updateMany({
        where: { ...common, id: due.id, paid: null },
        data: { paid: now, recordedBy: me, reference: a.reference },
      });
      ensure(recorded.count === 1, "Refund already recorded.");
      await alert("refund", [r.gifts.find((g) => g.id === due.giftId)?.member]);
      await log(r.id, [due.id, String(due.amount), "External refund recorded"]);
    } else {
      ensure(
        owner &&
          (open || (a.cancel && ["Pending", "Rejected"].includes(r.status))),
        "Only the organizer can end a campaign.",
      );
      ensure(
        !r.gifts.some((g) => g.status === "Pending"),
        "Resolve every pending contribution first.",
      );
      ensure(
        a.unused <= money(r),
        "Unused amount exceeds accepted contributions.",
      );
      const shares = refundShares(r.gifts, a.unused);
      if (a.op === "preview") preview = shares.map((v) => share(r, v));
      else {
        // A withdrawn submission has never been published, even after a rejection.
        if (!open) update.reviewer = null;
        update.status = a.cancel ? "Cancelled" : "Closed";
        update.closed = now;
        await alert(
          "closed",
          r.gifts.filter((g) => g.status === "Accepted").map((g) => g.member),
        );
        update.unused = a.unused;
        if (shares.length)
          await tx.campaignRefund.createMany({
            data: shares.map((v) => ({ ...common, ...v })),
          });
        await log(r.id, [
          a.cancel ? "Cancelled" : "Closed",
          String(a.unused),
          String(shares.length),
        ]);
      }
    }
    if (a.op !== "preview") await tx.campaign.update({ where, data: update });
  }
  const result: Fundraising = {
    nonce: randomUUID(),
    people,
    history: [],
    campaigns: [],
    preview,
  };
  const rows = await tx.campaign.findMany({
    where: { tenant },
    include,
    orderBy: { created: "desc" },
  });
  for (const r of rows) {
    const manage = admin || own(r);
    const gifts = r.gifts
      .filter((g) => manage || g.member === me || g.status === "Accepted")
      .map((g): Contribution => ({
        id: g.id,
        mine: !admin && g.member === me,
        manual: g.manual,
        amount: String(g.amount),
        anonymous: g.anonymous,
        donor:
          g.anonymous && !manage && g.member !== me ? "Anonymous" : donor(g),
        created: g.created.toISOString(),
        status: g.status as Contribution["status"],
      }));
    const refunds = r.refunds
      .filter(
        (v) =>
          manage || r.gifts.some((g) => g.id === v.giftId && g.member === me),
      )
      .map((v) => share(r, v));
    const show = visible(r);
    if (!admin && gifts.some((g) => g.mine))
      result.history.push({
        id: r.id,
        title: show ? r.title : "",
        gifts: gifts.filter((g) => g.mine),
        refunds: refunds.filter((v) => v.mine),
      });
    if (!show) continue;
    result.campaigns.push({
      id: r.id,
      version: r.version,
      mine: own(r),
      organizer: name(r.organizer),
      title: r.title,
      description: r.description,
      purpose: r.purpose as Campaign["purpose"],
      instructions: r.instructions,
      recipient: r.recipient as Campaign["recipient"],
      status: r.status as Campaign["status"],
      everyone: r.everyone,
      individuals: manage ? r.individuals : [],
      branches: manage ? r.branches : [],
      created: r.created.toISOString(),
      deadline: r.deadline,
      target: r.target ? String(r.target) : "",
      raised: String(money(r)),
      unused: manage ? String(r.unused) : "0",
      closed: r.closed?.toISOString(),
      gifts,
      refunds,
      comments: r.comments.map((c) => ({
        id: c.id,
        author: name(c.author),
        body: c.body,
        created: c.created.toISOString(),
      })),
    });
  }
  return result;
}
