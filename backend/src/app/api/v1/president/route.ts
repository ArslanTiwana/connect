import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { governance } from "@/lib/governance";
import { cookieOpts, limit, matches } from "@/lib/security";
import { identify, issue, duration } from "@/lib/member-access";
import { username, ensure } from "@/lib/registry";
import { z } from "zod";
const key = "tc_president";
const action = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("login"),
    username,
    password: z.string().min(1).max(128),
  }),
  z.object({ op: z.literal("logout") }),
  z.object({ op: z.literal("read") }),
]);
export async function POST(req: NextRequest) {
  try {
    ensure(
      req.headers.get("origin") ===
        (process.env.VERCEL ? "https://" : new URL(req.url).protocol + "//") +
          req.headers.get("host") &&
        req.headers.get("content-type") === "application/json" &&
        Number(req.headers.get("content-length")) < 2048,
      "Invalid request",
    );
    const a = action.parse(await req.json());
    if (a.op === "login") await limit(req, "president", 15);
    const data = await getDb().$transaction(
      async (tx) => {
        const who = await identify(
          tx,
          req.cookies.get(key)?.value || "",
          a.op === "logout",
          true,
        );
        if (a.op === "logout") return { session: "", payload: { ok: true } };
        ensure(a.op === "login" || who, "Sign in");
        const record = await tx.memberAccount.findFirst({
          where: {
            ...(a.op === "login"
              ? { username: a.username }
              : { personId: who!.uid }),
            person: { family: { slug: "tiwana" } },
          },
          include: {
            person: {
              select: {
                tenant: true,
                archived: true,
                name: true,
                family: { select: { disabled: true } },
              },
            },
          },
        });
        if (a.op === "login")
          ensure(await matches(a.password, record?.password), "Invalid");
        ensure(
          record?.active &&
            !record.person.archived &&
            record.tenant === record.person.tenant &&
            !record.person.family.disabled.some((r) =>
              ["Member accounts", "Registry", "Elections"].includes(r),
            ),
          "Inactive",
        );
        const payload = await governance(
          tx,
          record.tenant,
          { role: "president", id: record.personId, name: record.person.name },
          { op: "read" },
        );
        return {
          payload,
          session:
            a.op === "login"
              ? await issue(tx, record.personId, true)
              : undefined,
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
    const res = NextResponse.json(data.payload, {
      headers: { "Cache-Control": "private, no-store" },
    });
    if (data.session !== undefined)
      res.cookies.set(key, data.session, {
        ...cookieOpts,
        path: "/api/v1/president",
        maxAge: data.session ? duration : 0,
      });
    return res;
  } catch {
    return NextResponse.json(
      {
        error:
          "A current presidential term and active credentials are required.",
      },
      { status: 401 },
    );
  }
}
