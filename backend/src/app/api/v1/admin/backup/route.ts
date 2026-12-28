import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { Client } from "pg";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { session, matches, limit } from "@/lib/security";
import { InputError } from "@/lib/registry";
import { seal, snapshot } from "@/lib/backup";

export const runtime = "nodejs";
export const maxDuration = 120;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers });
const input = z
  .object({
    current: z.string().min(1).max(128),
    phrase: z
      .string()
      .max(256)
      .refine((s) => s.trim().length >= 16),
  })
  .strict();
export async function POST(req: NextRequest) {
  if (
    req.headers.get("origin") !==
      (process.env.VERCEL ? "https:" : new URL(req.url).protocol) +
        "//" +
        req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 4096
  )
    return fail("Invalid backup request.", 400);
  try {
    const s = await session(req);
    if (!s?.admin.owner)
      return fail("Only the super admin can create backups.", 403);
    await limit(req, "backup", 8);
    const parsed = input.safeParse(await req.json());
    if (!parsed.success || parsed.data.current === parsed.data.phrase)
      return fail(
        "Use a separate recovery passphrase of at least 16 characters.",
        400,
      );
    if (!(await matches(parsed.data.current, s.admin.password)))
      return fail("Check your current password.", 403);
    const actor = s.admin,
      digest = s.digest;
    async function* file(phrase: string) {
      const db = new Client({
        connectionString: process.env.DATABASE_URL,
        connectionTimeoutMillis: 6000,
      });
      try {
        await db.connect();
        await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
        const live = await db.query(
          `SELECT a.id FROM public.administrators a JOIN public.admin_sessions s ON a.id=s."adminId"
        WHERE s.digest=$1 AND s.expires>now() AND a.tenant=$2 AND a.id=$3 AND a.owner AND a.active`,
          [digest, actor.tenant, actor.id],
        );
        if (live.rowCount !== 1) throw Error();
        await db.query(
          `INSERT INTO public.admin_activity (id,tenant,actor,"actorId",event,subject,fields)
        VALUES ($1,$2,$3,$4,'Manual backup','Family recovery file',ARRAY['Encrypted archive'])`,
          [randomUUID(), actor.tenant, actor.username, actor.id],
        );
        // Hold back the final authentication tag until the audit entry commits.
        let last: Buffer | undefined;
        for await (const part of seal(snapshot(db, actor.tenant), phrase)) {
          if (req.signal.aborted) throw Error();
          if (last) yield last;
          last = part;
        }
        await db.query("COMMIT");
        if (last) yield last;
      } catch {
        throw Error("Backup could not be completed.");
      } finally {
        await db.end().catch(() => {});
      }
    }
    const stream = Readable.toWeb(
      Readable.from(file(parsed.data.phrase), { objectMode: false }),
    );
    return new Response(stream as ReadableStream<Uint8Array>, {
      headers: {
        ...headers,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="family-backup.tcb"',
      },
    });
  } catch (e) {
    if (e instanceof InputError)
      return fail("Too many attempts. Try again later.", 429);
    return fail("Unable to prepare this backup. Please try again.", 503);
  }
}
