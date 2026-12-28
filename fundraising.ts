export const purposes = [
  "Welfare",
  "Events",
  "Gatherings",
  "Emergencies",
  "Other",
] as const;
export type Purpose = (typeof purposes)[number];
export type Recipient = "Organizer" | "Administration";
export type Draft = {
  title: string;
  purpose: Purpose;
  description: string;
  recipient: Recipient;
  instructions: string;
  target: string;
  deadline: string;
  everyone: boolean;
  individuals: string[];
  branches: string[];
};
export type Status = "Pending" | "Rejected" | "Open" | "Closed" | "Cancelled";
export type Contribution = {
  id: string;
  donor: string;
  mine: boolean;
  anonymous: boolean;
  amount: string;
  manual: boolean;
  created: string;
  status: "Pending" | "Accepted" | "Declined";
};
export type Refund = {
  id: string;
  donor: string;
  contributed: string;
  amount: string;
  paid?: string;
  reference?: string;
  mine: boolean;
};
export type Campaign = Draft & {
  id: string;
  version: number;
  organizer: string;
  mine: boolean;
  status: Status;
  raised: string;
  created: string;
  closed?: string;
  unused: string;
  gifts: Contribution[];
  refunds: Refund[];
  comments: { id: string; author: string; body: string; created: string }[];
};
export type Fundraising = {
  nonce: string;
  people: { id: string; name: string; branch: boolean; eligible: boolean }[];
  campaigns: Campaign[];
  preview?: Refund[];
  history: {
    id: string;
    title: string;
    gifts: Contribution[];
    refunds: Refund[];
  }[];
};
type Scope = { id: string; version: number };
export type Command =
  | { op: "read" }
  | { op: "create"; nonce: string; draft: Draft }
  | (Scope &
      (
        | { op: "edit"; draft: Draft }
        | { op: "review"; approve: boolean }
        | { op: "contribute"; amount: string; anonymous: boolean }
        | {
            op: "manual";
            amount: string;
            anonymous: boolean;
            member?: string;
            external?: string;
          }
        | { op: "decide"; gift: string; accept: boolean }
        | { op: "comment"; body: string }
        | { op: "preview" | "close"; cancel: boolean; unused: string }
        | { op: "refund"; refund: string; reference: string }
      ));
export function blankCampaign(): Draft {
  return {
    title: "",
    purpose: "Welfare",
    description: "",
    target: "",
    deadline: "",
    instructions: "",
    recipient: "Organizer",
    everyone: true,
    individuals: [],
    branches: [],
  };
}
export function pakistanDay(d: Date) {
  return new Date(d.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function acceptsAudience(
  d: Pick<Draft, "everyone" | "individuals" | "branches">,
  viewer: string,
  branch: (id: string) => Set<string>,
) {
  return (
    d.everyone ||
    d.individuals.includes(viewer) ||
    d.branches.some((root) => branch(root).has(viewer))
  );
}
// A rejected campaign has a reviewer. Withdrawing it clears that field so
// a cancellation can never publish a previously private submission.
export function isPublished(c: { reviewer: string | null; status: string }) {
  return !!c.reviewer && ["Open", "Closed", "Cancelled"].includes(c.status);
}
export function pendingCount(c: Campaign) {
  return c.gifts.filter((g) => g.status === "Pending").length;
}
export function dueCount(c: Campaign) {
  return c.refunds.filter((r) => !r.paid).length;
}
// One share per registered donor. External receipts have no stable person ID.
// Assign residual paisa to the largest remainders, ties by earliest accepted receipt.
export function refundShares(
  gifts: {
    id: string;
    member: string | null;
    amount: bigint;
    status: string;
  }[],
  unused: bigint,
) {
  const totals = new Map<string, { giftId: string; contributed: bigint }>();
  let raised = 0n;
  for (const gift of gifts) {
    if (gift.status !== "Accepted") continue;
    const key = gift.member ? "member/" + gift.member : "external/" + gift.id;
    const donor = totals.get(key) ?? { giftId: gift.id, contributed: 0n };
    donor.contributed += gift.amount;
    totals.set(key, donor);
    raised += gift.amount;
  }
  if (unused < 0n || unused > raised)
    throw new RangeError("Unused amount exceeds accepted contributions.");
  if (unused === 0n) return [];
  const rows = Array.from(totals.values(), (d) => ({
    ...d,
    amount: (d.contributed * unused) / raised,
    rest: (d.contributed * unused) % raised,
  }));
  const left = unused - rows.reduce((s, r) => s + r.amount, 0n);
  const order = [...rows].sort((a, b) =>
    a.rest === b.rest ? 0 : a.rest > b.rest ? -1 : 1,
  );
  for (let i = 0; i < Number(left); i++) order[i].amount++;
  return rows
    .filter((r) => r.amount > 0n)
    .map(({ giftId, contributed, amount }) => ({
      giftId,
      contributed,
      amount,
    }));
}
