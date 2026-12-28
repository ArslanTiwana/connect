import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { TOTP, Secret } from "otpauth";
import { getDb } from "./db";
import { InputError, ensure } from "./registry";
import type { NextRequest } from "next/server";
export const random = () => randomBytes(32).toString("hex");
export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
const derive = (p: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      p,
      salt,
      64,
      { N: 65536, r: 8, p: 2, maxmem: 96 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
export async function encode(p: string) {
  const salt = random();
  return salt + "." + (await derive(p, salt)).toString("hex");
}
export async function matches(p: string, digest?: string) {
  const [salt, h] = (digest || random() + "." + random() + random()).split(".");
  const valid = timingSafeEqual(Buffer.from(h, "hex"), await derive(p, salt));
  return !!digest && valid;
}
export function code(secret: string, token: string, previous: bigint | null) {
  const now = Date.now();
  const delta = new TOTP({ secret: Secret.fromBase32(secret) }).validate({
    token,
    window: 1,
    timestamp: now,
  });
  if (delta === null) throw new InputError("Enter a valid authenticator code.");
  const step = BigInt(Math.floor(now / 30000) + delta);
  ensure(
    previous === null || step > previous,
    "Wait for a new authenticator code.",
  );
  return step;
}
export const cookie = "tc_session";
export const cookieOpts = {
  httpOnly: true,
  secure: process.env.VERCEL === "1",
  sameSite: "strict" as const,
  path: "/",
};
export async function limit(req: NextRequest, scope: string, limit: number) {
  const db = getDb(),
    slot = Math.floor(Date.now() / 600000);
  const addr =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "local";
  const key = hash(scope + ":" + addr + ":" + slot);
  const row = await db.throttle.upsert({
    where: { key },
    create: { key, expires: new Date((slot + 1) * 600000) },
    update: { count: { increment: 1 } },
  });
  if (row.count > limit)
    throw new InputError("Too many attempts. Try again in 10 minutes.");
  if (row.count === 1)
    await db.throttle.deleteMany({ where: { expires: { lt: new Date() } } });
}
export async function session(req: NextRequest) {
  const digest = hash(req.cookies.get(cookie)?.value || "");
  const s = await getDb().adminSession.findUnique({
    where: { digest },
    include: { admin: { include: { family: true } } },
  });
  if (
    !s ||
    !s.admin.active ||
    s.expires <= new Date() ||
    s.admin.family.slug !== "tiwana"
  )
    return null;
  return s;
}
export type Session = NonNullable<Awaited<ReturnType<typeof session>>>;
export function allowed(s: Session, right: string) {
  return (
    !s.admin.family.disabled.includes(right) &&
    (s.admin.owner || s.admin.rights.includes(right))
  );
}
