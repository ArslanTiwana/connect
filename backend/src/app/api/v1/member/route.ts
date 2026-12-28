import { notifications } from "@/lib/notifications";
import { requests } from "@/lib/requests";
import { network, workPreview } from "@/lib/network";
import { newsfeed } from "@/lib/newsfeed";
import { events } from "@/lib/events";
import { notifyAfter } from "@/lib/event-push";
import { hash } from "@/lib/security";
import { fundraising } from "@/lib/fundraising";
import { welfare } from "@/lib/welfare";
import { governance } from "@/lib/governance";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { limit, matches, encode } from "@/lib/security";
import { issue, identify, revokeMember, duration } from "@/lib/member-access";
import { person, username, password, id, InputError } from "@/lib/registry";
import { approvedRelatives, memberView } from "../../../../../../family-graph";
import {
  detailsFor,
  validRecipients,
  memberModules,
} from "../../../../../../member-profile";

const origin = "https://tiwanaconnect-mobile.vercel.app";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Cache-Control": "private, no-store",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Member-View",
};
const cookie = "tc_member";
// The binding can detect a shared browser changing accounts. It cannot authenticate a request.
const viewKey = (token: string) => hash("member-view/" + token);
const respond = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers });
export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}
const details = person
  .pick({
    bio: true,
    education: true,
    occupation: true,
    phone: true,
    email: true,
    address: true,
  })
  .strict();
const preferences = person
  .pick({ visible: true, extra: true, contact: true })
  .strict();
const editVersion = z.iso.datetime();
const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("notifications"), change: z.unknown() }).strict(),
  z.object({ op: z.literal("requests"), change: z.unknown() }).strict(),
  z.object({ op: z.literal("network"), change: z.unknown() }),
  z.object({ op: z.literal("feed"), change: z.unknown() }),
  z.object({ op: z.literal("events"), change: z.unknown() }),
  z.object({ op: z.literal("fundraising"), change: z.unknown() }),
  z.object({
    op: z.literal("welfare"),
    change: z.unknown(),
    version: z.number().int().optional(),
  }),
  z.object({
    op: z.literal("login"),
    username,
    password: z.string().min(1).max(128),
  }),
  z.object({ op: z.literal("home") }),
  z.object({ op: z.literal("access") }).strict(),
  z.object({ op: z.literal("governance"), change: z.unknown() }),
  z.object({ op: z.literal("logout") }),
  z.object({ op: z.literal("edit"), updated: editVersion, details }),
  z.object({ op: z.literal("privacy"), updated: editVersion, preferences }),
  z.object({
    op: z.literal("password"),
    current: z.string().min(1).max(128),
    password,
  }),
  z.object({ op: z.literal("profile"), id }),
  z.object({ op: z.literal("preview"), viewer: id }),
]);
class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export async function POST(req: NextRequest) {
  const cookieMode = req.headers.get("origin") === origin;
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ")
    ? auth.slice(7)
    : cookieMode
      ? req.cookies.get(cookie)?.value || ""
      : "";
  try {
    if (
      req.headers.get("content-type") !== "application/json" ||
      Number(req.headers.get("content-length")) > 3000000
    )
      throw new Problem("invalid");
    const body = await req.json();
    if (
      body?.op !== "welfare" &&
      body?.op !== "events" &&
      body?.op !== "feed" &&
      body?.op !== "network" &&
      Number(req.headers.get("content-length")) > 250000
    )
      throw new Problem("invalid");
    const a = action.parse({ op: "login", ...body });
    const binding = req.headers.get("x-member-view");
    if (cookieMode && a.op !== "login" && binding && binding !== viewKey(token))
      throw new Problem("expired", 401);
    // A new browser has no member session to restore, even while the database wakes up.
    if (a.op === "home" && !token) throw new Problem("expired", 401);
    const db = getDb();
    if (a.op === "login" || a.op === "password") await limit(req, "member", 20);
    const result = await db.$transaction(
      async (tx) => {
        const login = a.op === "login";
        const activeSession = login
          ? null
          : await identify(tx, token, a.op === "logout");
        if (a.op === "logout") return { data: { ok: true }, session: "" };
        const personId = activeSession?.uid;
        if (!login && !personId) throw new Problem("expired", 401);
        const access = await tx.memberAccount.findFirst({
          where: {
            ...(login ? { username: a.username } : { personId: personId! }),
            person: { family: { slug: "tiwana" } },
          },
          include: {
            person: {
              include: {
                family: {
                  select: {
                    id: true,
                    name: true,
                    logo: true,
                    policy: true,
                    disabled: true,
                  },
                },
              },
            },
          },
        });
        if (login && !(await matches(a.password, access?.password)))
          throw new Problem("credentials", 401);
        if (
          !access ||
          access.person.archived ||
          access.tenant !== access.person.tenant
        )
          throw new Problem(login ? "credentials" : "expired", 401);
        if (!access.active)
          throw new Problem(login ? "suspended" : "expired", 401);
        let p = access.person;
        const { tenant } = access,
          { family } = p;
        if (
          family.disabled.some((k) =>
            ["Registry", "Member accounts"].includes(k),
          )
        )
          throw new Problem("restricted", 403);
        const me = p.id;
        const modules = memberModules(family.disabled, p.deceased);
        if (a.op === "access") return { data: { modules } };
        const moduleKey = a.op === "governance" ? "elections" : a.op;
        if (
          Object.hasOwn(modules, moduleKey) &&
          !modules[moduleKey as keyof typeof modules]
        )
          throw new Problem("disabled", 403);
        if (a.op === "notifications") {
          try {
            return {
              data: {
                notifications: await notifications(
                  tx,
                  tenant,
                  me,
                  hash(token),
                  a.change,
                ),
              },
            };
          } catch (e) {
            if (e instanceof InputError) throw new Problem("unavailable", 403);
            throw e;
          }
        }
        if (a.op === "requests") {
          try {
            return {
              data: {
                requests: await requests(
                  tx,
                  tenant,
                  { role: "member", id: me },
                  a.change,
                ),
              },
            };
          } catch (err) {
            if (err instanceof InputError)
              throw err.message.startsWith("Records")
                ? new Problem("conflict", 409)
                : new Problem("unavailable", 403);
            throw err;
          }
        }
        if (a.op === "network") {
          try {
            return {
              data: {
                network: await network(
                  tx,
                  tenant,
                  { admin: false, id: me, name: p.name },
                  a.change,
                ),
              },
            };
          } catch (err) {
            if (err instanceof InputError)
              throw err.message.startsWith("Records")
                ? new Problem("conflict", 409)
                : new Problem("unavailable", 403);
            throw err;
          }
        }
        if (a.op === "feed") {
          try {
            return {
              data: {
                feed: await newsfeed(
                  tx,
                  tenant,
                  {
                    role: "member",
                    id: me,
                    name: p.name,
                    session: hash(token),
                  },
                  a.change,
                ),
              },
            };
          } catch (err) {
            if (err instanceof InputError)
              throw err.message.startsWith("Records")
                ? new Problem("conflict", 409)
                : new Problem("unavailable", 403);
            throw err;
          }
        }
        if (a.op === "events") {
          try {
            return {
              data: {
                calendar: await events(
                  tx,
                  tenant,
                  { id: me, admin: false, name: p.name, session: hash(token) },
                  a.change,
                ),
              },
            };
          } catch (e) {
            if (e instanceof InputError)
              throw e.message.startsWith("Records")
                ? new Problem("conflict", 409)
                : new Problem("unavailable", 403);
            throw e;
          }
        }
        if (a.op === "fundraising") {
          try {
            return {
              data: {
                fundraising: await fundraising(
                  tx,
                  tenant,
                  { id: me, admin: false, name: p.name },
                  a.change,
                ),
              },
            };
          } catch (e) {
            if (e instanceof InputError) {
              if (e.message.startsWith("Records"))
                throw new Problem("conflict", 409);
              throw new Problem("unavailable", 403);
            }
            throw e;
          }
        }
        if (a.op === "welfare") {
          try {
            return {
              data: {
                welfare: await welfare(
                  tx,
                  tenant,
                  { role: "member", id: me, name: p.name },
                  a.change,
                  a.version,
                ),
              },
            };
          } catch (e) {
            if (e instanceof InputError)
              throw new Problem(
                e.message.startsWith("Records") ? "conflict" : "unavailable",
                e.message.startsWith("Records") ? 409 : 403,
              );
            throw e;
          }
        }
        if (a.op === "governance") {
          try {
            return {
              data: {
                governance: await governance(
                  tx,
                  tenant,
                  { role: "member", id: me, name: p.name },
                  a.change,
                ),
              },
            };
          } catch (e) {
            if (e instanceof InputError) throw new Problem("unavailable", 403);
            throw e;
          }
        }
        let session: string | undefined;
        if (login) session = await issue(tx, me);
        if (a.op === "password") {
          if (!(await matches(a.current, access.password)))
            throw new Problem("current");
          if (a.password === a.current) throw new Problem("invalid");
          await tx.memberAccount.update({
            where: { tenant, personId: me },
            data: { password: await encode(a.password) },
          });
          await revokeMember(tx, me);
          session = await issue(tx, me);
        }
        const [rows, links] = await Promise.all([
          tx.person.findMany({
            where: { tenant, archived: false },
            select: {
              id: true,
              name: true,
              gender: true,
              founder: true,
              born: true,
              died: true,
              deceased: true,
              archived: true,
              visible: true,
              extra: true,
            },
          }),
          tx.connection.findMany({
            where: { tenant },
            select: {
              source: true,
              target: true,
              kind: true,
              state: true,
              start: true,
              end: true,
            },
          }),
        ]);
        const active = new Set(rows.map((r) => r.id));
        if (a.op === "edit" || a.op === "privacy") {
          if (p.updated.toISOString() !== a.updated)
            throw new Problem("conflict", 409);
          if (a.op === "privacy") {
            const prior = {
              extra: p.extra,
              visible: p.visible,
              contact: person.shape.contact.parse(p.contact),
            };
            if (
              !validRecipients(a.preferences, me, active, prior) ||
              (p.gender !== "Female" &&
                (p.visible !== a.preferences.visible ||
                  p.extra.join() !== a.preferences.extra.join()))
            )
              throw new Problem("invalid");
          }
          const data = a.op === "edit" ? a.details : a.preferences;
          const updated = await tx.person.update({
            where: { id: me, tenant, updated: p.updated },
            data,
          });
          p = { ...updated, family };
          const row = rows.find((r) => r.id === me)!;
          row.visible = p.visible;
          row.extra = p.extra;
        }
        const tree = memberView(rows, links, me, family.policy);
        if (a.op === "profile" || a.op === "preview") {
          const target = a.op === "profile" ? a.id : me;
          const viewer = a.op === "preview" ? a.viewer : me;
          if (!active.has(target) || !active.has(viewer))
            throw new Problem("unavailable", 404);
          // A preview can return the caller's own profile only. Prevent a simulated
          // viewer's wider permissions from revealing another person's name in an alias.
          const visibleToMe = new Set(
            tree.people.filter((x) => !x.restricted).map((x) => x.id),
          );
          const projection =
            a.op === "preview"
              ? memberView(
                  rows.map((r) =>
                    visibleToMe.has(r.id) ? r : { ...r, name: "" },
                  ),
                  links,
                  viewer,
                  family.policy,
                )
              : tree;
          const shown = projection.people.find((x) => x.id === target)!;
          if (shown.restricted && / of $/.test(shown.name))
            shown.name = "Family member";
          const raw = await tx.person.findFirstOrThrow({
            where: { id: target, tenant, archived: false },
            select: {
              bio: true,
              education: true,
              occupation: true,
              phone: true,
              email: true,
              address: true,
              contact: true,
            },
          });
          const profile = detailsFor(
            shown,
            { ...raw, contact: person.shape.contact.parse(raw.contact) },
            viewer,
            approvedRelatives(rows, links, viewer, family.policy).has(target),
          );
          if (!shown.restricted) {
            const photo = await tx.attachment.findFirst({
              where: { tenant, personId: target, photo: true },
              select: { data: true, type: true },
            });
            if (photo && ["image/jpeg", "image/png"].includes(photo.type))
              profile.photo =
                "data:" +
                photo.type +
                ";base64," +
                Buffer.from(photo.data).toString("base64");
          }
          if (
            !shown.restricted &&
            !family.disabled.includes("Professional network")
          ) {
            profile.professional = await workPreview(
              tx,
              tenant,
              target,
              viewer,
              approvedRelatives(rows, links, viewer, family.policy).has(target),
            );
          }
          return { data: { profile } };
        }
        tree.people.sort(
          (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
        );
        const {
          name,
          occupation,
          education,
          bio,
          phone,
          email,
          address,
          extra,
          visible,
        } = p;
        const owner = {
          username: access.username,
          bio,
          phone,
          email,
          address,
          education,
          occupation,
          extra,
          visible,
          contact: person.shape.contact.parse(p.contact),
          updated: p.updated.toISOString(),
        };
        return {
          data: {
            name,
            occupation,
            education,
            bio,
            tree,
            owner,
            policy: family.policy,
            modules,
            notificationsEnabled: modules.notifications,
            requestsEnabled: modules.requests,
            networkEnabled: modules.network,
            expires: session
              ? Date.now() + duration * 1000
              : activeSession!.expires,
            family: family.name,
            logo: family.logo,
          },
          session,
        };
      },
      {
        isolationLevel:
          a.op === "governance" ? "ReadCommitted" : "Serializable",
        maxWait: 6000,
        timeout: 12000,
      },
    );
    if ("calendar" in result.data) notifyAfter(result.data.calendar?.dispatch);
    const res = respond({
      ...result.data,
      ...(cookieMode && "tree" in result.data
        ? { view: viewKey(result.session || token) }
        : {}),
      ...(!cookieMode && result.session ? { token: result.session } : {}),
    });
    if (cookieMode && result.session !== undefined)
      res.cookies.set(cookie, result.session, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/api/v1/member",
        maxAge: result.session ? duration : 0,
      });
    return res;
  } catch (e) {
    if (e instanceof Problem) return respond({ error: e.message }, e.status);
    if (e instanceof InputError) return respond({ error: "limit" }, 429);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return respond({ error: "invalid" }, 400);
    if (
      e &&
      typeof e === "object" &&
      "code" in e &&
      ["P2025", "P2034", "P2002"].includes(String(e.code))
    )
      return respond({ error: "conflict" }, 409);
    return respond({ error: "offline" }, 503);
  }
}
