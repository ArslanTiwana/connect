import { notify } from "./notice-push";
import { rupees as money, positiveAmount as positive } from "./money";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { id, ensure, InputError } from "./registry";
import { memberView } from "../../../family-graph";
import {
  channels,
  paymentState,
  canPay,
  type Welfare,
  type Method,
  type Gift,
} from "../../../welfare";
type Tx = Prisma.TransactionClient;
type Actor = {
  id: string;
  role: "admin" | "president" | "member";
  name: string;
  owner?: boolean;
  registry?: boolean;
  export?: boolean;
};
const transfer = {
  amount: positive,
  method: z.enum(channels),
  reference: z.string().trim().min(1).max(120),
};
const label = z.string().trim().min(1).max(100);
const decision = { id, approve: z.boolean() };
const schema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("read") }),
  z.object({
    op: z.literal("fund"),
    name: label,
    description: z.string().trim().max(360),
    id: id.optional(),
  }),
  z.object({
    op: z.literal("settings"),
    limit: money,
    methods: z.record(z.enum(channels), z.string().trim().max(350)),
  }),
  z
    .object({
      op: z.literal("donate"),
      fundId: id,
      member: id.optional(),
      external: label.optional(),
      anonymous: z.boolean(),
      ...transfer,
    })
    .strict(),
  z
    .object({
      op: z.literal("request"),
      fundId: id,
      member: id.optional(),
      amount: positive,
      reason: z.string().trim().min(1).max(2500),
      document: z
        .object({
          name: z
            .string()
            .max(160)
            .regex(/^[^/\\\x00-\x1f]+\.(pdf|jpe?g|png)$/i),
          data: z
            .string()
            .max(2796204)
            .regex(/^[a-zA-Z0-9+/]+={0,2}$/),
        })
        .optional(),
    })
    .strict(),
  z.object({ op: z.literal("verify"), ...decision }),
  z.object({ op: z.literal("review"), ...decision }),
  z.object({ op: z.literal("decide"), ...decision }),
  z.object({ op: z.literal("pay"), id, ...transfer }),
  z.object({
    op: z.literal("correct"),
    id,
    kind: z.enum(["donation", "payment"]),
    note: z.string().trim().min(1).max(300),
    ...transfer,
  }),
  z.object({ op: z.literal("document"), id }),
]);
function attachment(d: { name: string; data: string }) {
  const bytes = Buffer.from(d.data, "base64");
  const prefix = /\.pdf$/i.test(d.name)
    ? "255044462d"
    : /\.png$/i.test(d.name)
      ? "89504e470d0a1a0a"
      : "ffd8ff";
  ensure(
    bytes.length <= 2097152 &&
      bytes.subarray(0, 8).toString("hex").startsWith(prefix),
    "Use a JPEG, PNG or PDF up to 2 MB.",
  );
  return new Uint8Array(bytes);
}
type LedgerItem = { amount: bigint; method: string; reference: string };
const snapshot = (r: LedgerItem) =>
  [String(r.amount), r.method, r.reference].join(" · ");
export async function welfare(
  tx: Tx,
  tenant: string,
  actor: Actor,
  input: unknown,
  version?: unknown,
): Promise<Welfare> {
  const a = schema.parse(input);
  const admin = actor.role === "admin",
    president = actor.role === "president",
    member = actor.role === "member",
    me = actor.id;
  const write = a.op !== "read" && a.op !== "document";
  if (write)
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({ where: { id: tenant } });
  ensure(!family.disabled.includes("Welfare"), "Welfare is disabled.");
  const now = new Date();
  if (president)
    ensure(
      await tx.election.findFirst({
        where: {
          tenant,
          certified: { not: null },
          cancelled: false,
          winner: me,
          until: { gt: now },
        },
      }),
      "No current term.",
    );
  const people = await tx.person.findMany({
    where: { tenant, archived: false },
    orderBy: { name: "asc" },
  });
  const person = (key: string) =>
    people.find((p) => p.id === key && !p.deceased);
  if (!admin) ensure(person(me), "Member account unavailable.");
  const funds = await tx.fund.findMany({
    where: { tenant },
    orderBy: { name: "asc" },
  });
  const priority = (name: string) =>
    ["Zakat", "Sadaqah", "General welfare"].indexOf(name);
  funds.sort(
    (a, b) =>
      (priority(a.name) < 0 ? 3 : priority(a.name)) -
      (priority(b.name) < 0 ? 3 : priority(b.name)),
  );
  const fund = (key: string) => {
    const f = funds.find((r) => r.id === key);
    ensure(f, "Select an existing fund.");
    return f;
  };
  const changeBalance = async (key: string, delta: bigint) => {
    const result = await tx.fund.updateMany({
      where: {
        tenant,
        id: key,
        ...(delta < 0n ? { balance: { gte: -delta } } : {}),
      },
      data: { balance: { increment: delta } },
    });
    ensure(
      result.count === 1,
      "Insufficient funds. This change would make the balance negative.",
    );
  };
  const log = async (subject: string, fields: string[]) => {
    if (member) return;
    await tx.audit.create({
      data: {
        tenant,
        actor: president ? "President" : actor.name,
        actorId: me,
        event: "Welfare · " + a.op,
        subject,
        fields,
      },
    });
  };
  if (write) {
    if (a.op === "decide") ensure(president, "President only.");
    else if (a.op === "donate" || a.op === "request")
      ensure(member || admin, "Member or administration only.");
    else ensure(admin, "Welfare administration required.");
    // Update the tenant revision in the same transaction. Reject stale forms and repeated submits.
    ensure(
      version === family.welfareVersion,
      "Records have changed. Refresh and review the latest values.",
    );
    await tx.biradari.update({
      where: { id: tenant, welfareVersion: family.welfareVersion },
      data: { welfareVersion: { increment: 1 } },
    });
    if (a.op === "settings") {
      ensure(actor.owner, "Super admin only.");
      await tx.biradari.update({
        where: { id: tenant },
        data: { approvalLimit: a.limit, methods: a.methods },
      });
      await log("Payment settings", [
        family.approvalLimit === null ? "Unset" : String(family.approvalLimit),
        String(a.limit),
        JSON.stringify(family.methods),
        JSON.stringify(a.methods),
      ]);
    } else if (a.op === "fund") {
      const previous = a.id ? fund(a.id) : null;
      ensure(
        !funds.some(
          (f) => f.id !== a.id && f.name.toLowerCase() === a.name.toLowerCase(),
        ),
        "This fund already exists.",
      );
      const data = { name: a.name, description: a.description };
      const saved = previous
        ? await tx.fund.update({ where: { id: previous.id, tenant }, data })
        : await tx.fund.create({ data: { ...data, tenant } });
      await log(saved.id, [previous?.name || "New", saved.name]);
    } else if (a.op === "donate") {
      fund(a.fundId);
      ensure(
        member ? !a.member && !a.external : !!a.member !== !!a.external,
        "Choose one donor.",
      );
      const donor = member ? me : a.member;
      if (donor)
        ensure(
          people.some((p) => p.id === donor),
          "Select a family member.",
        );
      const item = await tx.donation.create({
        data: {
          tenant,
          fundId: a.fundId,
          member: donor,
          external: a.external,
          amount: a.amount,
          method: a.method,
          reference: a.reference,
          anonymous: a.anonymous,
          status: admin ? "Verified" : "Pending",
          verified: admin ? now : null,
        },
      });
      if (admin) {
        await changeBalance(item.fundId, item.amount);
        await notify(tx, tenant, "welfare", "donation", [item.member]);
        await log(item.id, [snapshot(item)]);
      }
    } else if (a.op === "verify") {
      const d = await tx.donation.findFirst({
        where: { tenant, id: a.id, status: "Pending" },
      });
      ensure(d, "This contribution has already been reviewed.");
      if (a.approve) await changeBalance(d.fundId, d.amount);
      await tx.donation.update({
        where: { tenant, id: d.id },
        data: {
          status: a.approve ? "Verified" : "Rejected",
          verified: a.approve ? now : null,
        },
      });
      await notify(tx, tenant, "welfare", "donation", [d.member]);
      await log(d.id, [a.approve ? "Verified" : "Rejected", snapshot(d)]);
    } else if (a.op === "request") {
      fund(a.fundId);
      ensure(member ? !a.member : !!a.member, "Choose an eligible recipient.");
      const recipient = member ? me : a.member!;
      ensure(person(recipient), "Select a living family member.");
      const saved = await tx.assistance.create({
        data: {
          tenant,
          fundId: a.fundId,
          member: recipient,
          amount: a.amount,
          direct: admin,
          status: admin ? "Approved" : "Pending",
          reason: a.reason,
          filename: a.document?.name,
          attachment: a.document ? attachment(a.document) : undefined,
        },
        select: { id: true },
      });
      if (admin) await notify(tx, tenant, "welfare", "assistance", [recipient]);
      await log(saved.id, ["Direct assistance", String(a.amount)]);
    } else if (a.op === "correct" && a.kind === "donation") {
      const d = await tx.donation.findFirst({
        where: { tenant, id: a.id, status: "Verified" },
      });
      ensure(d, "Select a verified contribution.");
      await changeBalance(d.fundId, a.amount - d.amount);
      await tx.donation.update({
        where: { tenant, id: d.id },
        data: { amount: a.amount, reference: a.reference, method: a.method },
      });
      await notify(tx, tenant, "welfare", "donation", [d.member]);
      await log(d.id, [
        "Before " + snapshot(d),
        "After " + snapshot(a),
        a.note,
      ]);
    } else if (
      a.op === "pay" ||
      a.op === "review" ||
      a.op === "decide" ||
      a.op === "correct"
    ) {
      const previous =
        a.op === "correct"
          ? await tx.payment.findFirst({ where: { tenant, id: a.id } })
          : null;
      if (a.op === "correct") ensure(previous, "Payment not found.");
      const c = await tx.assistance.findFirst({
        where: { tenant, id: previous?.caseId || a.id },
        include: { payments: true },
        omit: { attachment: true },
      });
      ensure(c, "Case unavailable.");
      const paid = c.payments.reduce((v, p) => v + p.amount, 0n);
      const status = paymentState(
        c.status,
        c.amount,
        paid,
        family.approvalLimit,
        !!c.approvedBy,
      );
      await notify(tx, tenant, "welfare", "assistance", [c.member]);
      if (a.op === "review" || a.op === "decide") {
        const isPresident = a.op === "decide";
        ensure(
          status === (isPresident ? "Awaiting president" : "Pending"),
          "This case cannot be reviewed now.",
        );
        const next = a.approve
          ? "Approved"
          : isPresident
            ? "Declined"
            : "Rejected";
        await tx.assistance.update({
          where: { tenant, id: c.id },
          data: {
            status: next,
            decided: now,
            ...(isPresident && a.approve ? { approvedBy: me } : {}),
          },
        });
        await log(c.id, [status, next, String(c.amount)]);
      } else {
        const delta = a.amount - (previous?.amount ?? 0n);
        ensure(
          previous ? delta <= 0n || canPay(status) : canPay(status),
          "Approval required before paying.",
        );
        ensure(
          paid + delta <= c.amount,
          "Amount exceeds the remaining approved assistance.",
        );
        if (delta > 0n)
          ensure(
            person(c.member),
            "Recipient is no longer active in the registry.",
          );
        await changeBalance(c.fundId, -delta);
        const data = {
          amount: a.amount,
          method: a.method,
          reference: a.reference,
        };
        const saved = previous
          ? await tx.payment.update({
              where: { tenant, id: previous.id },
              data,
            })
          : await tx.payment.create({
              data: { tenant, caseId: c.id, ...data },
            });
        await log(
          saved.id,
          a.op === "correct"
            ? [
                "Before " + snapshot(previous!),
                "After " + snapshot(saved),
                a.note,
              ]
            : [c.id, snapshot(saved)],
        );
      }
    }
    return welfare(tx, tenant, actor, { op: "read" });
  }
  if (a.op === "document") {
    ensure(admin || president, "Confidential document.");
    const doc = await tx.assistance.findFirst({
      where: { id: a.id, tenant },
      select: { filename: true, attachment: true },
    });
    ensure(doc?.attachment && doc.filename, "Document unavailable.");
    await log(a.id, ["Downloaded supporting document"]);
    return {
      version: family.welfareVersion,
      funds: [],
      donations: [],
      methods: {},
      cases: [],
      document: {
        name: doc.filename,
        data: Buffer.from(doc.attachment).toString("base64"),
      },
    };
  }
  const names = new Map<string, string>();
  if (admin)
    for (const p of people)
      names.set(
        p.id,
        actor.registry || p.gender === "Male" || p.visible
          ? p.name
          : "Private member",
      );
  else {
    const links = await tx.connection.findMany({ where: { tenant } });
    for (const p of memberView(people, links, me, family.policy).people)
      names.set(p.id, p.name);
  }
  const gifts = await tx.donation.findMany({
    where: { tenant },
    orderBy: { created: "desc" },
  });
  const cases = await tx.assistance.findMany({
    where: { tenant, ...(member ? { member: me } : {}) },
    omit: { attachment: true },
    include: { payments: { orderBy: { created: "desc" } } },
    orderBy: { created: "desc" },
  });
  const transferView = (p: LedgerItem & { id: string; created: Date }) => ({
    id: p.id,
    amount: String(p.amount),
    method: p.method as Method,
    reference: p.reference,
    created: p.created.toISOString(),
  });
  const donor = (g: (typeof gifts)[number]) =>
    g.member ? names.get(g.member) || "Family member" : g.external;
  return {
    version: family.welfareVersion,
    methods: family.methods as Welfare["methods"],
    ...(!member && family.approvalLimit !== null
      ? { limit: String(family.approvalLimit) }
      : {}),
    ...(admin
      ? {
          canConfigure: actor.owner,
          canExport: actor.export,
          people: people
            .filter((p) => !p.deceased)
            .map((p) => ({
              id: p.id,
              name: names.get(p.id) || "Family member",
            })),
        }
      : {}),
    funds: funds.map((f) => {
      const entries = gifts.filter(
        (g) => g.fundId === f.id && g.status === "Verified",
      );
      const credit = entries.reduce((v, d) => v + d.amount, 0n);
      return {
        id: f.id,
        name: f.name,
        description: f.description,
        credit: String(credit),
        balance: String(f.balance),
        debit: String(credit - f.balance),
        contributors: [
          ...new Set(
            entries.map((g) =>
              g.anonymous ? "Anonymous contributor" : donor(g),
            ),
          ),
        ].sort(),
      };
    }),
    donations: gifts
      .filter((g) => admin || (member && g.member === me))
      .map((g) => ({
        ...transferView(g),
        fundId: g.fundId,
        donor: donor(g),
        anonymous: g.anonymous,
        status: g.status as Gift["status"],
        verified: g.verified?.toISOString(),
      })),
    cases: cases.map((c) => {
      const paid = c.payments.reduce((n, p) => n + p.amount, 0n);
      return {
        id: c.id,
        fundId: c.fundId,
        recipient: names.get(c.member) || "Family member",
        direct: c.direct,
        created: c.created.toISOString(),
        reason: c.reason,
        filename: c.filename || undefined,
        amount: String(c.amount),
        paid: String(paid),
        remaining: String(c.amount - paid),
        payments: c.payments.map(transferView),
        status: paymentState(
          c.status,
          c.amount,
          paid,
          family.approvalLimit,
          !!c.approvedBy,
        ),
        decision: c.decided?.toISOString(),
      };
    }),
  };
}
export function welfareError(e: unknown) {
  if (e instanceof InputError) return e.message;
  if (e instanceof z.ZodError)
    return "Check the amount, reference and required details.";
  const code = (e as { code?: string })?.code;
  return code === "P2002"
    ? "This transfer reference or fund name is already recorded."
    : code === "P2034" || code === "P2025"
      ? "Records changed. Refresh and try again."
      : "Unable to process this request.";
}
