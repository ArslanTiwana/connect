import type { Prisma } from "@/generated/prisma/client";
export async function eventPreferences(
  tx: Prisma.TransactionClient,
  person: { tenant: string; member: string },
  preferences: { regular: boolean; urgent: boolean },
  now: Date,
) {
  await tx.eventPreference.upsert({
    where: { tenant_member: person },
    create: { ...person, ...preferences },
    update: preferences,
  });
  const muted = [
    ...(!preferences.regular ? [{ urgent: false }] : []),
    ...(!preferences.urgent ? [{ urgent: true }] : []),
  ];
  if (muted.length) {
    const scope = { ...person, OR: muted };
    await tx.eventNotice.updateMany({
      where: { ...scope, due: { lte: now } },
      data: { pushed: true, read: true },
    });
    await tx.eventNotice.deleteMany({
      where: { ...scope, due: { gt: now } },
    });
    await tx.eventGuest.updateMany({
      where: {
        ...person,
        reminder: { gt: 0 },
        invitation: {
          OR: muted.map(({ urgent }) => ({
            category: urgent ? "Janazah" : { not: "Janazah" },
          })),
        },
      },
      data: { reminder: 0 },
    });
  }
}
