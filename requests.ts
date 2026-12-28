export const kinds = [
  "Add",
  "Correct",
  "Event",
  "Deactivate",
  "Complaint",
] as const;
export type Kind = (typeof kinds)[number];
export const lifeEvents = ["Birth", "Marriage", "Death"] as const;
export const titles: Record<Kind, string> = {
  Add: "Add a relative",
  Correct: "Correct a record",
  Event: "Report a life event",
  Deactivate: "Deactivate my account",
  Complaint: "Private complaint",
};
export const registryKinds: Kind[] = ["Add", "Correct", "Event"];
export const isRegistry = (kind: Kind) => registryKinds.includes(kind);
export const labels: Record<Kind, [string, string]> = {
  Add: ["Relationship", "Name"],
  Correct: ["Field", "Correction"],
  Event: ["Event", "Details"],
  Deactivate: ["", "Note"],
  Complaint: ["", "Message"],
};
export type Draft = {
  kind: Kind;
  target: string;
  topic: string;
  details: string;
  anonymous: boolean;
  recipient: "Administration" | "President";
  term: string;
};
export const empty = (kind: Kind): Draft => ({
  kind,
  target: "",
  topic: "",
  details: "",
  anonymous: false,
  recipient: "Administration",
  term: "",
});
export type Ticket = Draft & {
  id: string;
  version: number;
  created: string;
  author: string;
  relative: string;
};
export type Inbox = { items: Ticket[]; term: string; identity?: string };
export type Ref = { id: string; version: number };
export const ticketKey = ({ id, version }: Ref) => ({ id, version });
export type Command =
  | { op: "read" }
  | { op: "create"; draft: Draft }
  | ({ op: "edit"; draft: Draft } & Ref)
  | ({ op: "withdraw" | "approve" | "reject" } & Ref)
  | { op: "identify"; id: string; version: number };
export function editable({
  kind,
  topic,
  target,
  details,
  anonymous,
  recipient,
  term,
}: Draft): Draft {
  return { kind, topic, target, details, anonymous, recipient, term };
}
export function validDraft(d: Draft, term: string) {
  if (
    d.details.length > 2500 ||
    d.topic.length > 120 ||
    (d.kind !== "Deactivate" && !d.details.trim())
  )
    return false;
  if (d.kind === "Complaint") {
    return (
      !d.topic &&
      !d.target &&
      (d.recipient === "President" ? !!term && d.term === term : !d.term)
    );
  }
  if (d.recipient !== "Administration" || d.term || d.anonymous) return false;
  if (d.kind === "Deactivate") return !d.topic && !d.target;
  if (!isRegistry(d.kind) || !d.target || !d.topic.trim()) return false;
  return d.kind !== "Event" || lifeEvents.some((x) => x === d.topic);
}
export type Reviewer =
  | {
      role: "admin";
      id: string;
      name: string;
      owner: boolean;
      registry: boolean;
      accounts: boolean;
    }
  | { role: "president"; id: string; name: string };
export type Actor = Reviewer | { role: "member"; id: string };
export function allowedRequest(
  actor: Actor,
  r: { kind: string; sender: string; president: string | null },
) {
  if (actor.role === "member") return actor.id === r.sender;
  if (actor.role === "president")
    return r.kind === "Complaint" && actor.id === r.president;
  if (r.president !== null) return false;
  if (r.kind === "Deactivate") return actor.accounts && actor.registry;
  return r.kind === "Complaint" || actor.registry;
}
export function authorName(anonymous: boolean, name?: string) {
  return anonymous ? "Anonymous" : name || "Family member";
}
