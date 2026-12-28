import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma, type FeedPost } from "@/generated/prisma/client";
import { id, ensure } from "./registry";
import { directory, photo, registerDevice } from "./family-content";
import { deviceSchema } from "./event-push";
import { recipients } from "../../../events";
import {
  identities,
  reactions,
  validPoll,
  validStory,
  totalImages,
  memberLabel,
  audienceStory,
  results,
  feedOrder,
  type Story,
  type Feed,
  type Post,
  type Reaction,
} from "../../../feed";

type Tx = Prisma.TransactionClient;
type Actor = {
  id: string;
  name: string;
  role: "admin" | "member" | "president";
  registry?: boolean;
  events?: boolean;
  session?: string;
};
const line = (max: number) => z.string().trim().min(1).max(max);
const poll = z
  .object({ question: line(220), options: z.array(line(100)).min(2).max(8) })
  .strict()
  .refine(validPoll);
const content = z
  .object({
    category: z.union([id, z.literal("")]),
    message: z.string().trim().max(3000),
    poll: poll.nullable(),
    invitation: z.union([id, z.literal("")]),
    comments: z.boolean(),
    identity: z.enum(identities),
    images: z
      .array(z.union([id, z.string().max(2800000).startsWith("data:image/")]))
      .max(4),
    everyone: z.boolean(),
    branches: z.array(id).max(2000),
    individuals: z.array(id).max(2000),
  })
  .strict()
  .refine(validStory)
  .refine(
    (s) => totalImages(s) <= 2800000,
    "Choose up to 2 MB of images in total.",
  );
const version = z.number().int().positive();
const ref = { id, version },
  reply = { ...ref, comment: id, revision: version },
  body = line(1200);
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("webKey") }).strict(),
  z.object({ op: z.enum(["read", "mark", "inbox"]) }).strict(),
  z
    .object({ op: z.enum(["register", "unregister"]), device: deviceSchema })
    .strict(),
  z.object({ op: z.literal("alerts"), enabled: z.boolean() }).strict(),
  z.object({ op: z.literal("dismiss"), id }).strict(),
  z.object({ op: z.literal("image"), id, image: id }).strict(),
  z
    .object({
      op: z.literal("category"),
      id: id.optional(),
      name: line(60),
      active: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal("create"),
      id,
      story: content,
      pin: z.boolean().optional(),
    })
    .strict(),
  z.object({ op: z.literal("edit"), ...ref, story: content }).strict(),
  z
    .object({
      op: z.enum(["delete", "seen", "close", "approve", "reject"]),
      ...ref,
    })
    .strict(),
  z.object({ op: z.literal("pin"), ...ref, pin: z.boolean() }).strict(),
  z
    .object({
      op: z.literal("react"),
      ...ref,
      reaction: z.enum(reactions).nullable(),
    })
    .strict(),
  z
    .object({
      op: z.literal("vote"),
      ...ref,
      choice: z.number().int().nonnegative(),
    })
    .strict(),
  z.object({ op: z.literal("comment"), ...ref, body }).strict(),
  z.object({ op: z.literal("editComment"), ...reply, body }).strict(),
  z.object({ op: z.literal("deleteComment"), ...reply }).strict(),
  z.object({ op: z.literal("report"), ...ref, target: id }).strict(),
  z.object({ op: z.literal("dismissReport"), ...ref, report: id }).strict(),
]);
const stored = (s: Prisma.JsonValue) => s as unknown as Story | null;
const denied = "This post is unavailable.",
  stale = "Records changed. Refresh and try again.";
const month = 30 * 86400000;
export async function newsfeed(
  tx: Tx,
  tenant: string,
  actor: Actor,
  input: unknown,
): Promise<Feed> {
  const a = command.parse(input),
    { role, id: me } = actor,
    admin = role === "admin",
    member = role === "member",
    president = role === "president";
  const result: Feed = {
    nonce: randomUUID(),
    people: [],
    categories: [],
    events: [],
    posts: [],
    alerts: true,
    inbox: [],
  };
  const person = { tenant, member: me };
  if (!["read", "image", "inbox"].includes(a.op))
    await tx.$queryRaw`SELECT id FROM biradaris WHERE id=${tenant}::uuid FOR UPDATE`;
  const family = await tx.biradari.findUniqueOrThrow({
    where: { id: tenant },
    select: { policy: true, disabled: true },
  });
  ensure(!family.disabled.includes("Newsfeed"), "Newsfeed is disabled.");
  let showInbox = !family.disabled.includes("Notifications");
  if (!admin) {
    const acc = await tx.memberAccount.findFirst({
      where: {
        tenant,
        personId: me,
        active: true,
        person: { archived: false, deceased: false },
      },
      select: { announcementAlerts: true, notifyInbox: true },
    });
    ensure(acc, "Account unavailable.");
    result.alerts = acc.announcementAlerts;
    showInbox = showInbox && acc.notifyInbox;
  }
  if (a.op === "register" || a.op === "unregister" || a.op === "webKey") {
    ensure(member && actor.session, denied);
    result.webKey = await registerDevice(tx, person, actor.session, a);
    return result;
  }
  const mine = (p: FeedPost) => p.author === me && p.role === role;
  const manage = (p: FeedPost) => admin || mine(p);
  const visible = (p: FeedPost) =>
    !!p.live &&
    (admin || mine(p) || (member && (p.everyone || p.audience.includes(me))));
  const selectPost = async (key: string) => {
    const row = await tx.feedPost.findFirst({ where: { tenant, id: key } });
    ensure(row && (manage(row) || visible(row)), denied);
    return row;
  };
  const audit = async (subject: string, fields: string[] = []) => {
    await tx.audit.create({
      data: {
        tenant,
        actorId: me,
        actor: admin ? actor.name : president ? "President" : "Member",
        event: "Newsfeed · " + a.op,
        subject,
        fields,
      },
    });
  };
  if (a.op === "image") {
    const row = await selectPost(a.id);
    ensure(
      (visible(row) && stored(row.live)?.images.includes(a.image)) ||
        (manage(row) && stored(row.draft)?.images.includes(a.image)),
      denied,
    );
    const image = await tx.feedImage.findFirst({
      where: { tenant, postId: row.id, id: a.image },
      select: { data: true },
    });
    ensure(image, denied);
    result.image =
      "data:image/jpeg;base64," + Buffer.from(image.data).toString("base64");
    return result;
  }
  if (a.op === "alerts" || a.op === "dismiss" || a.op === "mark") {
    ensure(member, denied);
    if (a.op === "alerts") {
      await tx.memberAccount.update({
        where: { tenant_personId: { tenant, personId: me } },
        data: { announcementAlerts: a.enabled },
      });
      result.alerts = a.enabled;
      if (!a.enabled)
        await tx.feedNotice.updateMany({
          where: person,
          data: { pushed: true, read: true },
        });
    } else if (a.op === "dismiss")
      await tx.feedNotice.deleteMany({ where: { ...person, postId: a.id } });
    else
      await tx.feedNotice.updateMany({ where: person, data: { read: true } });
  }
  const inbox = async () => {
    if (member && result.alerts && showInbox) {
      const current = await tx.feedNotice.findMany({
        where: {
          ...person,
          inApp: true,
          created: { gt: new Date(Date.now() - month) },
          post: { OR: [{ everyone: true }, { audience: { has: me } }] },
        },
        select: { postId: true, read: true, created: true },
        orderBy: { created: "desc" },
      });
      result.inbox = current.map((n) => ({
        id: n.postId,
        read: n.read,
        created: n.created.toISOString(),
      }));
    }
  };
  if (a.op === "inbox") {
    await inbox();
    return result;
  }
  if (a.op === "category") {
    ensure(admin, "Newsfeed permission required.");
    const data = { name: a.name, active: a.active };
    const existing = await tx.feedCategory.findMany({ where: { tenant } });
    ensure(
      !existing.some(
        (c) =>
          c.id !== a.id && c.name.toLowerCase() === data.name.toLowerCase(),
      ),
      "This category already exists.",
    );
    ensure(
      data.active || existing.some((c) => c.id !== a.id && c.active),
      "Keep at least one category active.",
    );
    if (a.id)
      ensure(
        existing.some((c) => c.id === a.id),
        "Unknown category.",
      );
    const c = a.id
      ? await tx.feedCategory.update({ where: { id: a.id, tenant }, data })
      : await tx.feedCategory.create({ data: { ...data, tenant } });
    await audit(c.id, [data.name, data.active ? "Active" : "Inactive"]);
  }
  result.categories = await tx.feedCategory.findMany({
    where: { tenant },
    select: { id: true, name: true, active: true },
    orderBy: { name: "asc" },
  });
  const { people, raw, name, active } = await directory(
    tx,
    tenant,
    { ...actor, admin },
    family.policy,
  );
  result.people = people;
  const actual = new Map(raw.map((p) => [p.id, p.name]));
  const canLink =
    !family.disabled.includes("Events") && (!admin || actor.events);
  const events = canLink
    ? await tx.familyEvent.findMany({
        where: {
          tenant,
          cancelled: false,
          ...(!admin
            ? {
                OR: [
                  { official: false, organizer: me },
                  { guests: { some: { member: me } } },
                ],
              }
            : {}),
        },
        select: { id: true, title: true },
        orderBy: { created: "desc" },
      })
    : [];
  if (!member) result.events = events;
  const eventIds = new Set(events.map((e) => e.id));
  function check(s: Story, official: boolean) {
    ensure(
      !s.category ||
        result.categories.some((c) => c.id === s.category && c.active),
      "Select an active category.",
    );
    ensure(official || s.category, "Choose a category.");
    ensure(
      !official || s.identity === "Profile",
      "Official posts must be identified.",
    );
    ensure(
      !s.invitation || (official && eventIds.has(s.invitation)),
      "Invitation unavailable.",
    );
    ensure(
      s.individuals.every((k) => active.has(k)) &&
        s.branches.every((k) => people.some((p) => p.branch && p.id === k)),
      "Check the audience.",
    );
    const ids = recipients(s, people);
    ensure(s.everyone || ids.length, "Select active recipients.");
    return ids;
  }
  const pollCheck = async (p: FeedPost, s: Story) => {
    const old = stored(p.live)?.poll;
    if (
      old &&
      JSON.stringify([old.question, old.options]) !==
        JSON.stringify(s.poll ? [s.poll.question, s.poll.options] : null)
    )
      ensure(
        !p.closed &&
          !(await tx.feedVote.count({ where: { tenant, postId: p.id } })),
        "A poll with responses cannot be changed.",
      );
  };
  const announce = async (postId: string, ids: string[]) => {
    if (!ids.length || family.disabled.includes("Notifications")) return;
    const accounts = await tx.memberAccount.findMany({
      where: { tenant, personId: { in: ids }, announcementAlerts: true },
      select: { personId: true, notifyInbox: true, notifyPush: true },
    });
    if (!accounts.length) return;
    const batch = await tx.feedNotice.createMany({
      data: accounts.map(({ personId, notifyInbox, notifyPush }) => ({
        inApp: notifyInbox,
        pushed: !notifyPush,
        tenant,
        member: personId,
        postId,
      })),
      skipDuplicates: true,
    });
    if (batch.count) result.dispatch = postId;
  };
  const attach = async (key: string, s: Story, keep: string[]) => {
    const assets = await Promise.all(
      s.images.map(async (value) => {
        if (!value.startsWith("data:")) {
          ensure(keep.includes(value), "Image unavailable.");
          return { id: value };
        }
        return { id: randomUUID(), data: await photo(value) };
      }),
    );
    ensure(
      new Set(assets.map((x) => x.id)).size === assets.length,
      "Duplicate image.",
    );
    const story: Story = { ...s, images: assets.map((x) => x.id) };
    const save = async (live?: Story | null) => {
      for (const asset of assets)
        if (asset.data)
          await tx.feedImage.create({
            data: { tenant, postId: key, id: asset.id, data: asset.data },
          });
      await tx.feedImage.deleteMany({
        where: {
          tenant,
          postId: key,
          id: { notIn: [...story.images, ...(live?.images || [])] },
        },
      });
    };
    return { story, save };
  };
  if (a.op === "create") {
    const ids = check(a.story, !member);
    ensure(!member || !a.pin, denied);
    const { story, save } = await attach(a.id, a.story, []);
    await tx.feedPost.create({
      data: {
        id: a.id,
        tenant,
        role,
        author: me,
        ...(member
          ? { draft: story, audience: [] }
          : {
              live: story,
              review: "Published",
              pinned: !!a.pin,
              published: new Date(),
              everyone: story.everyone,
              audience: story.everyone ? [] : ids,
            }),
      },
    });
    await save();
    await audit(a.id, [
      member ? "Submitted" : "Announcement",
      a.pin ? "Pinned" : "Unpinned",
    ]);
    if (!member) await announce(a.id, ids);
  }

  if ("version" in a) {
    const p = await selectPost(a.id),
      live = stored(p.live),
      draft = stored(p.draft),
      key = { tenant, postId: p.id },
      tuple = { ...key, member: me },
      where = { id: p.id, tenant, version: a.version };
    if (a.op !== "seen") ensure(p.version === a.version, stale);
    const bump = { increment: 1 };
    if (a.op === "delete") {
      ensure(manage(p), denied);
      await tx.feedPost.delete({ where });
      await audit(p.id);
    } else if (a.op === "edit") {
      ensure(mine(p), denied);
      const ids = check(a.story, !member);
      await pollCheck(p, a.story);
      const { story, save } = await attach(p.id, a.story, [
        ...(draft?.images || []),
        ...(live?.images || []),
      ]);
      await tx.feedPost.update({
        where,
        data: {
          version: bump,
          ...(!live
            ? { review: "Pending", draft: story }
            : {
                live: story,
                everyone: story.everyone,
                audience: story.everyone ? [] : ids,
              }),
        },
      });
      await save();
      if (!member) {
        await tx.feedNotice.deleteMany({
          where: { ...key, member: { notIn: ids } },
        });
        if (!p.everyone)
          await announce(
            p.id,
            ids.filter((i) => !p.audience.includes(i)),
          );
      }
      await audit(p.id);
    } else if (a.op === "approve" || a.op === "reject") {
      ensure(
        admin && p.role === "member" && draft && p.review === "Pending",
        denied,
      );
      if (a.op === "approve") {
        const ids = check(draft, false);
        await pollCheck(p, draft);
        await tx.feedPost.update({
          where,
          data: {
            version: bump,
            live: draft,
            draft: Prisma.DbNull,
            review: "Published",
            published: p.published || new Date(),
            everyone: draft.everyone,
            audience: draft.everyone ? [] : ids,
          },
        });
        await tx.feedImage.deleteMany({
          where: { ...key, id: { notIn: draft.images } },
        });
      } else
        await tx.feedPost.update({
          where,
          data: { version: bump, review: "Rejected" },
        });
      await audit(p.id);
    } else {
      ensure(live && visible(p), denied);
      if (a.op === "pin" || a.op === "close") {
        ensure(
          manage(p) &&
            (a.op === "pin"
              ? p.role !== "member"
              : mine(p) && !!live.poll && !p.closed),
          denied,
        );
        await tx.feedPost.update({
          where,
          data: {
            version: bump,
            ...(a.op === "pin" ? { pinned: a.pin } : { closed: true }),
          },
        });
        await audit(
          p.id,
          a.op === "pin" ? [a.pin ? "Pinned" : "Unpinned"] : [],
        );
      } else if (a.op === "dismissReport") {
        ensure(admin, denied);
        ensure(
          (await tx.feedReport.deleteMany({ where: { ...key, id: a.report } }))
            .count,
          stale,
        );
        await audit(p.id, [a.report]);
      } else if (a.op === "deleteComment" || a.op === "editComment") {
        const filter = {
          ...key,
          id: a.comment,
          version: a.revision,
          ...(a.op === "deleteComment" && admin ? {} : { member: me }),
        };
        ensure(member || (admin && a.op === "deleteComment"), denied);
        if (a.op === "deleteComment") {
          ensure(
            (await tx.feedComment.deleteMany({ where: filter })).count,
            denied,
          );
          await tx.feedReport.deleteMany({
            where: { ...key, target: a.comment },
          });
          await audit(p.id, [a.comment]);
        } else {
          ensure(
            (
              await tx.feedComment.updateMany({
                where: filter,
                data: { body: a.body, version: bump },
              })
            ).count,
            denied,
          );
        }
      } else {
        ensure(member, denied);
        if (a.op === "seen") {
          await tx.feedNotice.updateMany({
            where: tuple,
            data: { read: true },
          });
        } else if (a.op === "report") {
          ensure(
            a.target === p.id
              ? !mine(p)
              : await tx.feedComment.findFirst({
                  where: { ...key, id: a.target, NOT: { member: me } },
                }),
            denied,
          );
          await tx.feedReport.createMany({
            data: [{ ...tuple, target: a.target }],
            skipDuplicates: true,
          });
        } else if (a.op === "comment") {
          ensure(live.comments, "Comments are off.");
          await tx.feedComment.create({ data: { ...tuple, body: a.body } });
        } else if (a.op === "react") {
          if (!a.reaction) await tx.feedReaction.deleteMany({ where: tuple });
          else
            await tx.feedReaction.upsert({
              where: { tenant_postId_member: tuple },
              create: { ...tuple, reaction: a.reaction },
              update: { reaction: a.reaction },
            });
        } else if (a.op === "vote") {
          ensure(
            live.poll && !p.closed && a.choice < live.poll.options.length,
            "This poll is unavailable.",
          );
          await tx.feedVote.upsert({
            where: { tenant_postId_member: tuple },
            create: { ...tuple, choice: a.choice },
            update: { choice: a.choice },
          });
        }
      }
    }
  }
  await inbox();
  const unseen = new Set(result.inbox.filter((n) => !n.read).map((n) => n.id));
  const rows = await tx.feedPost.findMany({
    where: {
      tenant,
      ...(admin
        ? {}
        : president
          ? { role, author: me }
          : {
              OR: [
                { role, author: me },
                {
                  published: { not: null },
                  OR: [{ everyone: true }, { audience: { has: me } }],
                },
              ],
            }),
    },
    include: {
      comments: { orderBy: { created: "asc" } },
      votes: true,
      reactions: true,
      reports: admin,
    },
    orderBy: { created: "desc" },
  });
  result.posts = rows
    .map((p): Post => {
      const original = stored(p.live),
        draft = manage(p) ? stored(p.draft) : null,
        story = original || draft!;
      const author =
        p.role === "admin"
          ? "Administration"
          : p.role === "president"
            ? "President"
            : memberLabel(
                story,
                name(p.author),
                actual.get(p.author) || "Family member",
              );
      const live =
        original &&
        (manage(p)
          ? original
          : audienceStory(original, eventIds.has(original.invitation)));
      const counts = Object.fromEntries(
        reactions.map((r) => [
          r,
          p.reactions.filter((x) => x.reaction === r).length,
        ]),
      ) as Record<Reaction, number>;
      return {
        id: p.id,
        author,
        official: p.role !== "member",
        mine: mine(p),
        version: p.version,
        created: (p.published || p.created).toISOString(),
        pinned: p.pinned,
        closed: p.closed,
        ...(admin && p.role === "member"
          ? { authorRecord: name(p.author) }
          : {}),
        ...(manage(p)
          ? { review: p.review as Post["review"], ...(draft ? { draft } : {}) }
          : {}),
        ...(live ? { live } : {}),
        unread: unseen.has(p.id),
        replies: p.comments.map((c) => ({
          id: c.id,
          author:
            c.member === p.author && p.role === "member"
              ? author
              : name(c.member),
          mine: member && c.member === me,
          body: c.body,
          version: c.version,
          created: c.created.toISOString(),
        })),
        reactions: counts,
        reacted: member
          ? (p.reactions.find((r) => r.member === me)?.reaction as
              Reaction | undefined)
          : undefined,
        votes: live?.poll
          ? results(
              live.poll,
              p.votes.map((v) => v.choice),
            )
          : [],
        choice: member
          ? p.votes.find((v) => v.member === me)?.choice
          : undefined,
        reports: admin
          ? p.reports.map((r) => ({
              id: r.id,
              target: r.target,
              created: r.created.toISOString(),
            }))
          : [],
      };
    })
    .sort(feedOrder);
  return result;
}
