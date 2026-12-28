import { notify } from "./notice-push";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { id, ensure } from "./registry";
import {
  stage,
  leaders,
  termEnd,
  type Election,
  type Governance,
  type Candidate,
} from "../../../governance";
import { requests } from "./requests";
import { empty } from "../../../requests";
type Tx = Prisma.TransactionClient;
type Actor = {
  role: "admin" | "member" | "president";
  id: string;
  name: string;
  export?: boolean;
};
const windowSchema = z.object({
  nominate: z.iso.datetime(),
  review: z.iso.datetime(),
  open: z.iso.datetime(),
  close: z.iso.datetime(),
});
const change = z.discriminatedUnion("op", [
  z.object({ op: z.literal("read") }),
  z.object({
    op: z.literal("create"),
    reason: z.enum([
      "Scheduled",
      "Resignation",
      "Death",
      "Incapacity",
      "Approved early election",
    ]),
  }),
  z.object({ op: z.literal("schedule"), id, schedule: windowSchema }),
  z.object({ op: z.literal("restart"), id, schedule: windowSchema }),
  z.object({
    op: z.literal("roll"),
    id,
    voters: z.array(id).max(10000),
    approve: z.boolean(),
  }),
  z.object({
    op: z.literal("verify"),
    id,
    candidate: id,
    approve: z.boolean(),
  }),
  z.object({
    op: z.literal("threshold"),
    threshold: z.number().int().min(1).max(100000),
  }),
  z.object({
    op: z.literal("certify"),
    id,
    winner: id,
    decision: z.string().trim().max(500),
  }),
  z.object({
    op: z.literal("nominate"),
    id,
    intro: z.string().trim().max(500),
    manifesto: z.string().trim().max(3000),
    photo: z
      .string()
      .max(185000)
      .regex(
        /^data:image\/(jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/,
      )
      .optional(),
  }),
  z.object({ op: z.literal("vote"), id, candidate: id }),
  z.object({ op: z.literal("support"), id }),
  z.object({
    op: z.literal("concern"),
    message: z.string().trim().min(1).max(2500),
    anonymous: z.boolean(),
  }),
]);
const include = {
  candidates: { orderBy: { candidate: "asc" } },
  electors: true,
  _count: { select: { endorsements: true } },
} as const;
type Race = Prisma.ElectionGetPayload<{ include: typeof include }>;
const approved = (r: Race) =>
  r.candidates.filter((c) => c.status === "Approved");
export async function governance(
  tx: Tx,
  tenant: string,
  actor: Actor,
  body: unknown,
): Promise<Governance> {
  const a = change.parse(body),
    admin = actor.role === "admin",
    member = actor.role === "member";
  const me = actor.id;
  // All changes, including the final endorsement, serialize per family. Read the
  // clock and eligibility after acquiring the lock, never from the client.
  if (a.op !== "read")
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({ where: { id: tenant } });
  ensure(!family.disabled.includes("Elections"), "Elections are disabled.");
  const now = new Date();
  const rows = await tx.election.findMany({
    where: { tenant, cancelled: false },
    orderBy: { created: "desc" },
    include,
  });
  const current = rows.find((r) => !r.certified);
  const office = rows.find((r) => r.certified && r.until && r.until > now);
  const people = await tx.person.findMany({
    where: { tenant, archived: false },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      gender: true,
      account: { select: { active: true } },
      deceased: true,
    },
  });
  const active = people.filter((x) => x.account?.active && !x.deceased);
  const self = active.find((p) => p.id === me);
  ensure(admin || !!self, "Member access is unavailable.");
  const highest = office?.winner;
  if (actor.role === "president")
    ensure(highest === me && a.op === "read", "No current presidential term.");
  const begin = async (reason: string) => {
    ensure(
      !current || reason !== "Scheduled",
      "An election is already in progress.",
    );
    if (reason !== "Scheduled") {
      ensure(office, "No serving president.");
      await tx.election.update({
        where: { id: office.id },
        data: { until: now },
      });
    }
    // A vacancy during a scheduled contest must not destroy confirmed votes.
    if (current)
      await tx.election.update({
        where: { id: current.id, tenant },
        data: { reason },
      });
    else await tx.election.create({ data: { tenant, reason } });
  };
  if (a.op !== "read") {
    if (
      a.op === "support" ||
      a.op === "vote" ||
      a.op === "nominate" ||
      a.op === "concern"
    )
      ensure(member, "Members only.");
    else ensure(admin, "Election administration required.");
    if (a.op === "create") await begin(a.reason);
    else if (a.op === "threshold") {
      ensure(
        !office || office._count.endorsements < a.threshold,
        "The proposed threshold has already been reached.",
      );
      await tx.biradari.update({
        where: { id: tenant },
        data: { threshold: a.threshold },
      });
    } else if (a.op === "concern") {
      ensure(highest, "There is no current president.");
      // Earlier clients still send concerns through the elections API.
      ensure(office, "There is no current president.");
      await requests(
        tx,
        tenant,
        { role: "member", id: me },
        {
          op: "create",
          draft: {
            ...empty("Complaint"),
            recipient: "President",
            term: office.id,
            anonymous: a.anonymous,
            details: a.message,
          },
        },
      );
    } else if (a.op === "support") {
      ensure(
        office && office.id === a.id && family.threshold > 0,
        "This motion is unavailable.",
      );
      ensure(
        !(await tx.endorsement.findUnique({
          where: {
            electionId_personId: { electionId: office.id, personId: me },
          },
        })),
        "Already supported.",
      );
      await tx.endorsement.create({
        data: { electionId: office.id, personId: me },
      });
      if (office._count.endorsements + 1 >= family.threshold)
        await begin("No confidence");
    } else {
      const r = current;
      ensure(r && r.id === a.id, "Refresh to see the current election.");
      const state = stage(r, now);
      const where = { id: r.id, tenant };
      const voter = r.electors.find((e) => e.personId === me);
      if (a.op === "roll") {
        ensure(
          !r.sealed && state === "Draft",
          "This voter list is already approved.",
        );
        ensure(!a.approve || a.voters.length > 0, "Select eligible voters.");
        ensure(
          new Set(a.voters).size === a.voters.length &&
            a.voters.every((v) => active.some((p) => p.id === v)),
          "Select active members only.",
        );
        await tx.elector.deleteMany({ where: { electionId: r.id } });
        if (a.voters.length)
          await tx.elector.createMany({
            data: a.voters.map((personId) => ({ personId, electionId: r.id })),
          });
        await tx.election.update({ where, data: { sealed: a.approve } });
      } else if (a.op === "schedule" || a.op === "restart") {
        const repeat = a.op === "restart" && approved(r).length > 1;
        ensure(
          a.op === "restart"
            ? state === "Pending"
            : !r.nominate ||
                (!r.sealed && state === "Draft") ||
                state === "Scheduled",
          "This schedule is locked.",
        );
        const t = a.schedule;
        const nominate = repeat ? r.nominate! : new Date(t.nominate),
          review = repeat ? r.review! : new Date(t.review),
          opens = new Date(t.open),
          closes = new Date(t.close);
        ensure(
          nominate < review &&
            review <= opens &&
            opens < closes &&
            opens > now &&
            (repeat || review > now),
          "Check the nomination and voting windows.",
        );
        if (a.op === "restart" && !repeat)
          await tx.nomination.deleteMany({ where: { electionId: r.id } });
        await tx.election.update({
          where,
          data: { nominate, review, opens, closes },
        });
      } else if (a.op === "nominate") {
        ensure(
          state === "Nominations" && self?.gender === "Male",
          "Self-nomination is unavailable.",
        );
        await tx.nomination.create({
          data: {
            electionId: r.id,
            candidate: me,
            name: self.name,
            intro: a.intro,
            manifesto: a.manifesto,
            photo: a.photo,
          },
        });
      } else if (a.op === "verify") {
        ensure(
          state === "Nominations" || state === "Review",
          "Eligibility review is closed.",
        );
        ensure(
          !a.approve ||
            active.some((p) => p.id === a.candidate && p.gender === "Male"),
          "Candidate must be an active male member.",
        );
        const updated = await tx.nomination.updateMany({
          where: {
            electionId: r.id,
            candidate: a.candidate,
            status: "Pending",
          },
          data: { status: a.approve ? "Approved" : "Rejected" },
        });
        ensure(updated.count === 1, "Nomination already reviewed.");
      } else if (a.op === "vote") {
        ensure(
          state === "Voting" && voter && !voter.voted,
          "Voting unavailable or ballot already confirmed.",
        );
        ensure(
          approved(r).some((c) => c.candidate === a.candidate),
          "Select an approved candidate.",
        );
        const changed = await tx.elector.updateMany({
          where: { electionId: r.id, personId: me, voted: false },
          data: { voted: true },
        });
        ensure(changed.count === 1, "Already voted.");
        // No individual ballot row, timestamp, audit, link or returned selection.
        await tx.nomination.update({
          where: {
            electionId_candidate: { electionId: r.id, candidate: a.candidate },
          },
          data: { votes: { increment: 1 } },
        });
      } else if (a.op === "certify") {
        ensure(
          state === "Closed" || state === "Unopposed",
          "This result cannot be certified.",
        );
        ensure(!office, "The sitting term has not ended.");
        const top = leaders(
          approved(r).map((c) => ({
            id: c.candidate,
            status: "Approved",
            votes: c.votes,
          })),
        );
        ensure(
          top.some((c) => c.id === a.winner),
          "Choose a leading candidate.",
        );
        ensure(
          top.length === 1 || a.decision.length > 0,
          "Record the elders’ decision.",
        );
        ensure(
          active.some((p) => p.id === a.winner && p.gender === "Male"),
          "The elected candidate must be active.",
        );
        ensure(
          approved(r).reduce((sum, c) => sum + c.votes, 0) ===
            r.electors.filter((e) => e.voted).length,
          "Turnout does not match totals.",
        );
        await tx.election.update({
          where,
          data: {
            certified: now,
            winner: a.winner,
            decision: top.length > 1 ? a.decision : "",
            until: termEnd(now),
          },
        });
      }
    }
    if (
      current &&
      ["roll", "schedule", "restart", "nominate", "verify", "certify"].includes(
        a.op,
      )
    ) {
      const election = await tx.election.findUniqueOrThrow({
        where: { tenant, id: current.id },
        include,
      });
      const resource = election.id;
      const future = {
        tenant,
        category: "elections",
        resource,
        due: { gt: now },
      };
      if (a.op === "certify") {
        await tx.notification.deleteMany({ where: future });
        await notify(
          tx,
          tenant,
          "elections",
          "results",
          active.map((p) => p.id),
          { resource },
        );
      } else if (
        election.sealed &&
        election.nominate &&
        election.review &&
        election.opens &&
        election.closes
      ) {
        const { nominate, review, opens, closes } = election;
        const repeat = a.op === "restart" && approved(election).length > 1;
        if (a.op === "schedule" || a.op === "roll" || a.op === "restart") {
          await tx.notification.deleteMany({ where: future });
          if (!repeat && review > now)
            await notify(
              tx,
              tenant,
              "elections",
              "nominations",
              active.map((p) => p.id),
              { resource, due: nominate > now ? nominate : now, until: review },
            );
        }
        if (a.op === "nominate")
          await tx.notification.deleteMany({
            where: { ...future, kind: "voting" },
          });
        if (
          closes > now &&
          approved(election).length > 1 &&
          !election.candidates.some((c) => c.status === "Pending") &&
          (a.op === "verify" || repeat)
        ) {
          await notify(
            tx,
            tenant,
            "elections",
            "voting",
            election.electors.map((p) => p.personId),
            { resource, due: opens > now ? opens : now, until: closes },
          );
        }
      }
    }
    if (admin)
      await tx.audit.create({
        data: {
          tenant,
          actor: actor.name,
          actorId: me,
          event: "Election · " + a.op,
          subject: "id" in a ? a.id : "Governance",
          fields:
            a.op === "verify"
              ? [a.candidate, a.approve ? "Approved" : "Rejected"]
              : a.op === "threshold"
                ? [String(a.threshold)]
                : a.op === "create"
                  ? [a.reason]
                  : a.op === "roll"
                    ? [
                        String(a.voters.length),
                        a.approve ? "Approved" : "Draft",
                      ]
                    : a.op === "certify"
                      ? [a.winner]
                      : [],
        },
      });
    return governance(tx, tenant, actor, { op: "read" });
  }

  function view(r: Race): Election {
    const state = stage(r, now),
      published = state === "Certified";
    const tally =
      published || (admin && (state === "Closed" || state === "Unopposed"));
    const one = (c: Race["candidates"][number]): Candidate => ({
      id: c.candidate,
      name: c.name,
      status: c.status as Candidate["status"],
      intro: published ? "" : c.intro,
      manifesto: published ? "" : c.manifesto,
      ...(!published && c.photo ? { photo: c.photo } : {}),
      ...(tally ? { votes: c.votes } : {}),
    });
    const mine = r.candidates.find((c) => c.candidate === me);
    const elector = r.electors.find((e) => e.personId === me);
    return {
      id: r.id,
      reason: r.reason,
      stage: state,
      roll: r.electors.length,
      turnout: r.electors.filter((e) => e.voted).length,
      schedule: r.nominate
        ? {
            nominate: r.nominate.toISOString(),
            review: r.review!.toISOString(),
            open: r.opens!.toISOString(),
            close: r.closes!.toISOString(),
          }
        : null,
      rollApproved: r.sealed,
      candidates: r.candidates
        .filter((c) => (admin && !published) || c.status === "Approved")
        .map(one),
      ...(admin && !published
        ? { voters: r.electors.map((e) => e.personId) }
        : {}),
      ...(published
        ? {
            winner: r.winner!,
            certified: r.certified!.toISOString(),
            ...(admin ? { decision: r.decision } : {}),
          }
        : {}),
      ...(member && !published
        ? {
            eligible: !!elector,
            voted: !!elector?.voted,
            canNominate:
              state === "Nominations" && self?.gender === "Male" && !mine,
            mine: mine ? one(mine) : undefined,
          }
        : {}),
    };
  }
  const endorsed =
    member && office
      ? !!(await tx.endorsement.findUnique({
          where: {
            electionId_personId: { electionId: office.id, personId: me },
          },
        }))
      : false;
  const result: Governance = {
    threshold: family.threshold,
    current: current ? view(current) : null,
    history: rows.filter((r) => r.certified).map(view),
    temporary: !office && !!rows.length,
    office: office
      ? {
          id: office.winner!,
          name: office.candidates.find((c) => c.candidate === office.winner)!
            .name,
          election: office.id,
          start: office.certified!.toISOString(),
          end: office.until!.toISOString(),
          support: office._count.endorsements,
          threshold: family.threshold,
          ...(member
            ? {
                supported: endorsed,
                canSupport: !endorsed && family.threshold > 0,
              }
            : {}),
        }
      : null,
  };
  if (admin) {
    result.available = active.map(({ id, name, gender }) => ({
      id,
      name,
      gender,
    }));
    result.canExport = actor.export;
  }
  if (actor.role === "president") result.president = true;
  return result;
}
