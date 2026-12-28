// Whole PKR only. Integer strings preserve exact totals across JSON and BigInt.
export const channels = [
  "Bank transfer",
  "JazzCash",
  "Easypaisa",
  "Cash",
] as const;
export type Method = (typeof channels)[number];
export type Transfer = { amount: string; method: Method; reference: string };
export type FundSummary = {
  id: string;
  name: string;
  description: string;
  credit: string;
  debit: string;
  balance: string;
  contributors: string[];
};
export type Gift = Transfer & {
  id: string;
  fundId: string;
  donor: string;
  anonymous: boolean;
  status: "Pending" | "Verified" | "Rejected";
  created: string;
  verified?: string;
};
export type Payment = Transfer & { id: string; created: string };
export type CaseStatus =
  | "Pending"
  | "Awaiting president"
  | "Approved"
  | "Partially paid"
  | "Paid"
  | "Rejected"
  | "Declined";
export type Aid = {
  id: string;
  fundId: string;
  recipient: string;
  amount: string;
  paid: string;
  remaining: string;
  reason: string;
  status: CaseStatus;
  direct: boolean;
  created: string;
  filename?: string;
  payments: Payment[];
  decision?: string;
};
export type Welfare = {
  version: number;
  funds: FundSummary[];
  donations: Gift[];
  cases: Aid[];
  methods: Partial<Record<Method, string>>;
  limit?: string;
  canExport?: boolean;
  canConfigure?: boolean;
  people?: { id: string; name: string }[];
  document?: { name: string; data: string };
};
export type WelfareAction =
  | { op: "read" }
  | { op: "fund"; id?: string; name: string; description: string }
  | { op: "settings"; limit: string; methods: Record<Method, string> }
  | ({
      op: "donate";
      fundId: string;
      member?: string;
      external?: string;
      anonymous: boolean;
    } & Transfer)
  | { op: "verify" | "review" | "decide"; id: string; approve: boolean }
  | {
      op: "request";
      fundId: string;
      amount: string;
      reason: string;
      member?: string;
      document?: { name: string; data: string };
    }
  | ({ op: "pay"; id: string } & Transfer)
  | ({
      op: "correct";
      kind: "payment" | "donation";
      id: string;
      note: string;
    } & Transfer)
  | { op: "document"; id: string };
// Inputs allow up to 12 digits. Aggregated totals can be larger.
export const positiveRupees = /^[1-9][0-9]{0,11}$/;
export const wholeRupees = /^(?:0|[1-9][0-9]{0,11})$/;
export function pkr(raw: string) {
  return "PKR " + raw.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
export function needsApproval(amount: bigint, limit: bigint | null) {
  return limit === null || amount > limit;
}
export function paymentState(
  status: string,
  amount: bigint,
  paid: bigint,
  limit: bigint | null,
  approved: boolean,
): CaseStatus {
  if (status === "Rejected" || status === "Declined" || status === "Pending")
    return status;
  if (paid === amount) return "Paid";
  if (!approved && needsApproval(amount, limit)) return "Awaiting president";
  return paid > 0n ? "Partially paid" : "Approved";
}
export function canPay(status: CaseStatus) {
  return status === "Approved" || status === "Partially paid";
}
export function statement(w: Welfare) {
  const transactions: string[][] = [];
  for (const f of w.funds) {
    for (const d of w.donations)
      if (d.fundId === f.id && d.status === "Verified")
        transactions.push([
          d.verified!,
          f.name,
          "Contribution",
          d.method,
          d.amount,
          "",
          d.id,
        ]);
    for (const a of w.cases)
      if (a.fundId === f.id)
        for (const p of a.payments)
          transactions.push([
            p.created,
            f.name,
            "Disbursement",
            p.method,
            "",
            p.amount,
            p.id,
          ]);
  }
  return [
    ["Fund", "Received (PKR)", "Distributed (PKR)", "Balance (PKR)"],
    ...w.funds.map((f) => [f.name, f.credit, f.debit, f.balance]),
    [],
    [
      "Date (UTC)",
      "Fund",
      "Entry",
      "Method",
      "In (PKR)",
      "Out (PKR)",
      "Entry ID",
    ],
    ...transactions.sort((a, b) => a[0].localeCompare(b[0])),
  ];
}
