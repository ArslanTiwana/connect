import type { Edge, Member } from "./registry";
export type Relation = "Parent" | "Spouse" | "Child" | "Sibling";
export type ActionTarget = {
  id: string;
  mode: "add" | "manage";
  reveal?: (member: string, via?: string[]) => void;
};
export const roles: Relation[] = ["Parent", "Spouse", "Child", "Sibling"];
export const otherId = (e: Edge, id: string) =>
  e.source === id ? e.target : e.target === id ? e.source : "";
export function relation(e: Edge, id: string): Relation {
  return e.kind === "Marriage"
    ? "Spouse"
    : e.source === id
      ? "Child"
      : "Parent";
}
export function connections(people: Member[], links: Edge[]) {
  const ids = new Set(people.filter((p) => !p.archived).map((p) => p.id));
  const active = links.filter((e) => ids.has(e.source) && ids.has(e.target));
  const linked = new Set(active.flatMap((e) => [e.source, e.target]));
  const parents = new Map<string, number>();
  for (const e of active)
    if (e.kind === "Biological")
      parents.set(e.target, (parents.get(e.target) || 0) + 1);
  return { active, linked, parents };
}
export function makeLinks(
  base: string,
  relative: string,
  role: Relation,
  options: {
    kind: Edge["kind"];
    state: Edge["state"];
    start: string;
    end: string;
    parents: string[];
  },
): Edge[] {
  const { kind, state, start, end, parents } = options;
  if (role === "Spouse")
    return [
      {
        source: base,
        target: relative,
        kind: "Marriage",
        state,
        start,
        end: state === "Married" ? "" : end,
      },
    ];
  const parent = (source: string, target: string): Edge => ({
    source,
    target,
    kind: kind === "Marriage" ? "Biological" : kind,
    state: "",
    start: "",
    end: "",
  });
  if (role === "Parent") return [parent(relative, base)];
  return [...(role === "Child" ? [base] : []), ...new Set(parents)].map((id) =>
    parent(id, relative),
  );
}
export function suggestedUsername(name: string, people: Member[]) {
  const stem = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.|\.$/g, "")
    .slice(0, 40)
    .replace(/\.$/, "");
  const base = stem.length >= 3 ? stem : stem ? "member." + stem : "member";
  const used = new Set(people.map((p) => p.account?.username.toLowerCase()));
  let value = base;
  for (let i = 2; used.has(value); i++) value = base + i;
  return value;
}
export function newPassword() {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789_-!@#$%";
  return Array.from(
    crypto.getRandomValues(new Uint8Array(20)),
    (n) => alphabet[n % alphabet.length],
  ).join("");
}
