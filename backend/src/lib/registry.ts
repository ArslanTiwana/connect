import { z } from "zod";
export const rights = [
  "Registry",
  "Member accounts",
  "Documents",
  "Exports",
  "Activity log",
  "Elections",
  "Welfare",
  "Fundraising",
  "Events",
  "Newsfeed",
  "Professional network",
  "Member requests",
  "Notifications",
] as const;
export const relations = [
  "Father",
  "Mother",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Spouse",
] as const;
export const kinds = ["Biological", "Adoptive", "Step", "Marriage"] as const;
export const states = ["Married", "Divorced", "Widowed"] as const;
export const access = [
  "Hidden",
  "Close relatives",
  "Selected members",
  "Everyone",
] as const;
export const id = z.uuid();
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9][a-z0-9_.-]{2,49}$/,
    "Use 3–50 letters, numbers, dots, underscores or hyphens.",
  );
export const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128);
export const name = z.string().trim().min(1, "Enter a name.").max(120);
const date = z
  .union([z.literal(""), z.iso.date(), z.string().regex(/^[1-9][0-9]{3}$/)])
  .refine(
    (d) => !d || d <= new Date().toISOString().slice(0, 10),
    "Use a past or present date.",
  );
const contact = z.object({
  mode: z.enum(access),
  selected: z.array(id).max(500),
});
export const person = z.object({
  name,
  gender: z.enum(["Male", "Female"]),
  born: date,
  deceased: z.boolean(),
  died: date,
  bio: z.string().max(4000),
  phone: z.string().max(50),
  email: z.union([z.email(), z.literal("")]),
  address: z.string().max(300),
  occupation: z.string().max(150),
  education: z.string().max(200),
  visible: z.boolean(),
  founder: z.boolean(),
  extra: z.array(id).max(500),
  contact: z.object({ phone: contact, email: contact, address: contact }),
});
export type Profile = z.infer<typeof person>;
export const link = z.object({
  source: z.union([id, z.literal("self")]),
  target: z.union([id, z.literal("self")]),
  kind: z.enum(kinds),
  state: z.union([z.literal(""), z.enum(states)]),
  start: date,
  end: date,
});
export type Edge = z.infer<typeof link>;
export type Member = Profile & {
  id: string;
  archived: boolean;
  updated: string;
  account: { username: string; active: boolean } | null;
  files: { id: string; name: string; photo: boolean; type: string }[];
};
export type Admin = {
  id: string;
  name: string;
  username: string;
  rights: string[];
  active: boolean;
  owner: boolean;
};
export type Workspace = {
  me: Admin & { mfa: boolean };
  admins: Admin[];
  family: {
    name: string;
    policy: string[];
    disabled: string[];
    logo: string | null;
  };
  people: Member[];
  links: Edge[];
  events: {
    actor: string;
    event: string;
    at: string;
    subject: string;
    fields: string[];
  }[];
};
export function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw new InputError(message);
}
export class InputError extends Error {}
export function descendants(root: string, links: Edge[]) {
  const ids = new Set([root]);
  for (const v of ids)
    for (const l of links)
      if (l.source === v && l.kind !== "Marriage") ids.add(l.target);
  return ids;
}
function after(a: string, b: string) {
  return (
    a &&
    b &&
    a.slice(0, Math.min(a.length, b.length)) >
      b.slice(0, Math.min(a.length, b.length))
  );
}
export function validateGraph(
  rows: Record<"id" | "gender" | "born" | "died", string>[],
  links: Edge[],
) {
  const all = new Map(rows.map((r) => [r.id, r])),
    seen = new Set<string>(),
    parents = new Set<string>();
  for (const r of rows)
    ensure(!after(r.born, r.died), "Death cannot precede birth.");
  for (const l of links) {
    const a = all.get(l.source),
      b = all.get(l.target);
    ensure(a && b && a !== b, "Select two different members.");
    const marriage = l.kind === "Marriage";
    const key = [
      ...[a.id, b.id].sort(),
      marriage
        ? "marriage" +
          (l.state === "Married" ? "current" : l.start + l.end + l.state)
        : "parent",
    ].join(":");
    ensure(!seen.has(key), "Remove the duplicate relationship.");
    seen.add(key);
    if (marriage) {
      ensure(
        l.state && !(l.state === "Married" && l.end),
        "Check marriage status and end date.",
      );
      ensure(
        !after(l.start, l.end) &&
          ![a, b].some((p) => after(p.born, l.start) || after(l.start, p.died)),
        "Check the marriage dates.",
      );
      ensure(
        !descendants(a.id, links).has(b.id) &&
          !descendants(b.id, links).has(a.id),
        "An ancestor cannot be a spouse.",
      );
    } else {
      ensure(!l.state && !l.start && !l.end, "Use dates only for marriages.");
      if (l.kind === "Biological") {
        const k = b.id + a.gender;
        ensure(
          !parents.has(k),
          "Only one biological father and mother are allowed.",
        );
        parents.add(k);
        ensure(
          !after(a.born, b.born),
          "A biological parent cannot be born after the child.",
        );
      }
      ensure(
        !descendants(b.id, links).has(a.id),
        "This link creates an ancestry cycle.",
      );
    }
  }
}
export function blank(): Profile {
  const c = () => ({ mode: "Hidden" as const, selected: [] as string[] });
  return {
    name: "",
    gender: "Male",
    born: "",
    deceased: false,
    died: "",
    bio: "",
    phone: "",
    email: "",
    address: "",
    occupation: "",
    education: "",
    visible: false,
    founder: false,
    extra: [],
    contact: { phone: c(), email: c(), address: c() },
  };
}
export function displayDate(value: string) {
  return !value
    ? "Unknown"
    : value.length === 4
      ? "c. " + value
      : new Date(value + "T00:00Z").toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        });
}
