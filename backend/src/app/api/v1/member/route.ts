import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { limit, matches } from "@/lib/security";
import { username, InputError } from "@/lib/registry";
const headers = {
  "Access-Control-Allow-Origin": "https://tiwanaconnect-mobile.vercel.app",
  "Cache-Control": "no-store",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}
export async function POST(req: NextRequest) {
  const fail = (status: number) =>
    Response.json({ error: "Access unavailable" }, { status, headers });
  try {
    if (
      req.headers.get("content-type") !== "application/json" ||
      Number(req.headers.get("content-length")) > 2048
    )
      return fail(400);
    await limit(req, "member", 20);
    const value = z
      .object({ username, password: z.string().min(1).max(128) })
      .parse(await req.json());
    const db = getDb();
    const account = await db.memberAccount.findFirst({
      where: {
        username: value.username,
        person: { family: { slug: "tiwana" } },
      },
      include: {
        person: {
          select: {
            name: true,
            archived: true,
            occupation: true,
            education: true,
            bio: true,
            family: { select: { disabled: true } },
          },
        },
      },
    });
    if (
      !(await matches(value.password, account?.password)) ||
      !account?.active ||
      account.person.archived ||
      account.person.family.disabled.some((v) =>
        ["Registry", "Member accounts"].includes(v),
      )
    )
      return fail(401);
    const { name, occupation, education, bio } = account.person;
    return Response.json({ name, occupation, education, bio }, { headers });
  } catch (e) {
    return fail(
      e instanceof InputError ? 429 : e instanceof z.ZodError ? 400 : 503,
    );
  }
}
