// Shared, privacy-limited view. Dates are ISO strings. Admin scheduling uses Pakistan time.
export type Schedule = {
  nominate: string;
  review: string;
  open: string;
  close: string;
};
export type Candidate = {
  id: string;
  name: string;
  intro: string;
  manifesto: string;
  photo?: string;
  status: "Pending" | "Approved" | "Rejected";
  votes?: number;
};
export type Election = {
  id: string;
  reason: string;
  stage:
    | "Draft"
    | "Scheduled"
    | "Nominations"
    | "Review"
    | "Voting"
    | "Closed"
    | "Unopposed"
    | "Pending"
    | "Certified"
    | "Cancelled";
  schedule: Schedule | null;
  roll: number;
  turnout: number;
  candidates: Candidate[];
  eligible?: boolean;
  voted?: boolean;
  canNominate?: boolean;
  mine?: Candidate;
  voters?: string[];
  winner?: string;
  certified?: string;
  decision?: string;
  rollApproved: boolean;
  repeat?: boolean;
};
export type Office = {
  id: string;
  name: string;
  start: string;
  end: string;
  election: string;
  threshold: number;
  support: number;
  supported?: boolean;
  canSupport?: boolean;
};
export type Governance = {
  office: Office | null;
  current: Election | null;
  history: Election[];
  temporary: boolean;
  available?: { id: string; name: string; gender: string }[];
  president?: boolean;
  threshold: number;
  canExport?: boolean;
  concerns?: Concern[];
};
export type Change =
  | { op: "read" }
  | {
      op: "create";
      reason:
        | "Scheduled"
        | "Resignation"
        | "Death"
        | "Incapacity"
        | "Approved early election";
    }
  | { op: "schedule"; id: string; schedule: Schedule }
  | { op: "roll"; id: string; voters: string[]; approve: boolean }
  | { op: "verify"; id: string; candidate: string; approve: boolean }
  | { op: "certify"; id: string; winner: string; decision: string }
  | { op: "threshold"; threshold: number }
  | { op: "restart"; id: string; schedule: Schedule }
  | {
      op: "nominate";
      id: string;
      intro: string;
      manifesto: string;
      photo?: string;
    }
  | { op: "vote"; id: string; candidate: string }
  | { op: "support"; id: string }
  | { op: "concern"; message: string; anonymous: boolean };
export type Concern = {
  id: string;
  message: string;
  author: string;
  created: string;
};

export type WindowRecord = {
  nominate: Date | null;
  review: Date | null;
  opens: Date | null;
  closes: Date | null;
  sealed: boolean;
  certified: Date | null;
  cancelled: boolean;
  candidates: { status: string; votes: number }[];
};
export function stage(e: WindowRecord, now: Date): Election["stage"] {
  if (e.cancelled) return "Cancelled";
  if (e.certified) return "Certified";
  if (!e.sealed || !e.nominate || !e.review || !e.opens || !e.closes)
    return "Draft";
  if (now < e.nominate) return "Scheduled";
  if (now < e.review) return "Nominations";
  const qualified = e.candidates.filter((c) => c.status === "Approved");
  if (e.candidates.some((c) => c.status === "Pending")) return "Review";
  if (!qualified.length) return "Pending";
  if (qualified.length === 1) return "Unopposed";
  if (now < e.opens) return "Review";
  if (now < e.closes) return "Voting";
  return qualified.some((c) => c.votes > 0) ? "Closed" : "Pending";
}
export function leaders(rows: Pick<Candidate, "id" | "status" | "votes">[]) {
  const approved = rows.filter((c) => c.status === "Approved");
  const high = Math.max(...approved.map((c) => c.votes || 0));
  return approved.filter((c) => (c.votes || 0) === high);
}
export function termEnd(start: Date) {
  const end = new Date(start);
  end.setUTCFullYear(end.getUTCFullYear() + 2);
  if (end.getUTCMonth() !== start.getUTCMonth()) end.setUTCDate(0);
  return end;
}
export function sheet(e: Election) {
  return [
    ["Presidential election", e.certified || ""],
    ["Eligible", String(e.roll)],
    ["Turnout", String(e.turnout)],
    ["Candidate", "Votes", "Outcome"],
    ...e.candidates.map((c) => [
      c.name,
      String(c.votes ?? 0),
      c.id === e.winner
        ? e.candidates.length === 1
          ? "Unopposed"
          : "Elected"
        : "",
    ]),
  ];
}
