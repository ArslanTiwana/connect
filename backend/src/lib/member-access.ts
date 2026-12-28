import type { Prisma } from "@/generated/prisma/client";
import { hash, random } from "./security";
import { id } from "./registry";
// Existing login_windows storage has a primary key and an expiry. Rate-limit
// keys are hex only. Session keys have a separate prefix and never hold a raw token.
const prefix = (personId: string) => "member/" + personId + "/";
const key = (token: string) => prefix(token.split(".")[0]) + hash(token);
export const duration = 8 * 60 * 60;
export async function revokeMember(
  tx: Prisma.TransactionClient,
  personId: string,
) {
  await tx.throttle.deleteMany({
    where: { key: { startsWith: prefix(personId) } },
  });
}
export async function issue(tx: Prisma.TransactionClient, personId: string) {
  const token = personId + "." + random();
  await tx.throttle.create({
    data: {
      key: key(token),
      count: 1,
      expires: new Date(Date.now() + duration * 1000),
    },
  });
  return token;
}
export async function identify(
  tx: Prisma.TransactionClient,
  token: string,
  logout: boolean,
) {
  const [uid, nonce, extra] = token.split(".");
  if (
    extra !== undefined ||
    !id.safeParse(uid).success ||
    !/^[a-f0-9]{64}$/.test(nonce)
  )
    return null;
  const where = { key: key(token) };
  if (logout) {
    await tx.throttle.deleteMany({ where });
    return null;
  }
  const entry = await tx.throttle.findUnique({ where });
  return entry && entry.expires > new Date()
    ? { uid, expires: entry.expires.getTime() }
    : null;
}
