import sharp from "sharp";
import type { Prisma } from "@/generated/prisma/client";
import { InputError } from "./registry";
import { hash } from "./security";
import { branch, memberView } from "../../../family-graph";
import type { PersonOption, Device } from "../../../events";
import { keys } from "./event-push";
type Tx = Prisma.TransactionClient;
export async function photo(value: string) {
  try {
    const match = /^data:image\/(jpeg|png);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(
      value,
    );
    if (!match) throw Error();
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > 2 * 1024 * 1024) throw Error();
    const source = sharp(bytes, { limitInputPixels: 25000000 });
    if ((await source.metadata()).format !== match[1]) throw Error();
    return new Uint8Array(
      await source
        .rotate()
        .resize({
          width: 1800,
          height: 2000,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 86 })
        .toBuffer(),
    );
  } catch {
    throw new InputError("Choose a valid JPEG or PNG up to 2 MB.");
  }
}

export async function directory(
  tx: Tx,
  tenant: string,
  actor: { id: string; admin: boolean; registry?: boolean },
  policy: string[],
  excludeOrganizer = false,
) {
  const { admin, id: me } = actor;
  const raw = await tx.person.findMany({
    where: { tenant, archived: false },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      gender: true,
      born: true,
      died: true,
      deceased: true,
      founder: true,
      visible: true,
      extra: true,
      archived: true,
      account: { select: { active: true } },
    },
  });
  const ids = new Set(raw.map((p) => p.id));
  const links = (await tx.connection.findMany({ where: { tenant } })).filter(
    (l) => ids.has(l.source) && ids.has(l.target),
  );
  const labels = new Map<string, string>();
  if (admin)
    for (const p of raw)
      labels.set(
        p.id,
        actor.registry || p.gender === "Male" || p.visible
          ? p.name
          : "Private member",
      );
  else
    for (const p of memberView(raw, links, me, policy).people)
      labels.set(p.id, p.name);
  const name = (key: string) => labels.get(key) || "Family member";
  const active = new Set(
    raw
      .filter(
        (p) =>
          p.account?.active &&
          !p.deceased &&
          (admin || !excludeOrganizer || p.id !== me),
      )
      .map((p) => p.id),
  );
  const parents = new Set(
    links.filter((l) => l.kind !== "Marriage").map((l) => l.source),
  );
  const people = raw
    .map((p): PersonOption => {
      const root = p.founder || parents.has(p.id);
      return {
        id: p.id,
        name: name(p.id),
        branch: root,
        eligible: active.has(p.id),
        members: root
          ? [...branch(links, p.id)].filter((k) => active.has(k))
          : [],
      };
    })
    .filter((p) => p.eligible || p.branch);

  return { people, active, name, raw };
}
export async function registerDevice(
  tx: Tx,
  person: { tenant: string; member: string },
  session: string,
  a: { op: "register" | "unregister"; device: Device } | { op: "webKey" },
) {
  if (a.op === "webKey") {
    return (await keys(tx)).publicKey;
  }
  if (a.op === "register" || a.op === "unregister") {
    const device = a.device,
      deviceId = hash("expo" in device ? device.expo : device.endpoint);
    if (a.op === "unregister")
      await tx.eventDevice.deleteMany({ where: { ...person, id: deviceId } });
    else {
      const data = {
        ...person,
        session,
        subscription: device,
      };
      await tx.eventDevice.upsert({
        where: { id: deviceId },
        create: { ...data, id: deviceId },
        update: data,
      });
    }
    return;
  }
}
