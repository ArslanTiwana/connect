import test from "node:test";
import assert from "node:assert/strict";
import {
  decimal,
  paisa,
  needsApproval,
  canPay,
  paymentState,
  statement,
  pkr,
} from "../../welfare.ts";
test("PKR uses exact paisa including the last cent", () => {
  assert.equal(decimal(paisa("0.10") + paisa("0.20")), "0.30");
  assert.equal(decimal(paisa("999999999999.99")), "999999999999.99");
  assert.equal(pkr("15832.40"), "PKR 15,832.40");
  for (const v of [
    "-1",
    "1.001",
    "1e4",
    "3,000",
    "1.",
    "",
    "NaN",
    "1000000000000",
  ])
    assert.throws(() => paisa(v));
});
test("One limit applies to a whole case, with no implicit approval when unset", () => {
  assert.equal(needsApproval(100n, 100n), false);
  assert.equal(needsApproval(101n, 100n), true);
  assert.equal(needsApproval(1n, null), true);
  assert.equal(
    paymentState("Approved", 200n, 10n, 100n, false),
    "Awaiting president",
  );
  assert.equal(
    paymentState("Approved", 200n, 10n, 100n, true),
    "Partially paid",
  );
  assert.equal(paymentState("Approved", 200n, 200n, 100n, true), "Paid");
  for (const s of [
    "Paid",
    "Awaiting president",
    "Pending",
    "Rejected",
    "Declined",
  ])
    assert.equal(canPay(s), false);
});
test("Statement includes only verified entries without names or confidential details", () => {
  const result = statement({
    funds: [
      {
        id: "a",
        name: "Zakat",
        credit: "55.00",
        debit: "10.00",
        balance: "45.00",
      },
    ],
    donations: [
      { status: "Pending", fundId: "a", amount: "800.00" },
      {
        status: "Verified",
        fundId: "a",
        amount: "55.00",
        donor: "private",
        verified: "2026-01-01",
        method: "Cash",
        id: "gift",
      },
    ],
    cases: [
      {
        fundId: "a",
        recipient: "private",
        reason: "confidential",
        payments: [
          {
            amount: "10.00",
            reference: "private",
            id: "payment",
            created: "2026-01-02",
            method: "Cash",
          },
        ],
      },
    ],
  });
  assert.equal(result.length, 6);
  assert.doesNotMatch(JSON.stringify(result), /private|confidential|800.00/);
});
