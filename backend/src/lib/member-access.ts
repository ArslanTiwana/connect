import type { Prisma } from "@/generated/prisma/client";
import { hash, random } from "./security";
import { id } from "./registry";
const key = (token: string) =>
  "member/" + token.split(".")[0] + "/" + hash(token);
export const duration = 8 * 60 * 60;
export async function revokeMember(
  tx: Prisma.TransactionClient,
  personId: string,
) {
  await tx.eventDevice.deleteMany({ where: { member: personId } });
  await tx.memberSession.deleteMany({ where: { personId } });
}
export async function issue(
  tx: Prisma.TransactionClient,
  personId: string,
  portal = false,
) {
  const token = personId + "." + random();
  await tx.memberSession.deleteMany({
    where: { expires: { lte: new Date() } },
  });
  await tx.memberSession.create({
    data: {
      digest: key(token),
      personId,
      portal,
      expires: new Date(Date.now() + duration * 1000),
    },
  });
  return token;
}
export async function identify(
  tx: Prisma.TransactionClient,
  token: string,
  logout: boolean,
  portal = false,
) {
  const [uid, nonce, extra] = token.split(".");
  if (
    extra !== undefined ||
    !id.safeParse(uid).success ||
    !/^[a-f0-9]{64}$/.test(nonce)
  )
    return null;
  const where = { digest: key(token), portal, personId: uid };
  if (logout) {
    if (!portal)
      await tx.eventDevice.deleteMany({
        where: { member: uid, session: hash(token) },
      });
    await tx.memberSession.deleteMany({ where });
    return null;
  }
  const entry = await tx.memberSession.findFirst({ where });
  return entry && entry.expires > new Date()
    ? { uid, expires: entry.expires.getTime() }
    : null;
}
