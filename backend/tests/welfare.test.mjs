import test from "node:test";
import assert from "node:assert/strict";
import {
  wholeRupees,
  positiveRupees,
  needsApproval,
  canPay,
  paymentState,
  statement,
  pkr,
} from "../../welfare.ts";
test("Whole rupee validation and formatting preserve every digit", () => {
  assert.equal(wholeRupees.test("0"), true);
  assert.equal(positiveRupees.test("0"), false);
  assert.equal(positiveRupees.test("1"), true);
  assert.equal(positiveRupees.test("999999999999"), true);
  assert.equal(pkr("0"), "PKR 0");
  assert.equal(pkr("15832"), "PKR 15,832");
  assert.equal(pkr("1234567890123456789"), "PKR 1,234,567,890,123,456,789");
});
test("Reject fractional, formatted, signed and oversized amounts instead of rounding", () => {
  for (const v of [
    "-1",
    "+1",
    "01",
    "0.01",
    "1.00",
    "15832.40",
    "1.001",
    "1e4",
    "3,000",
    "1.",
    "",
    "NaN",
    "1000000000000",
  ]) {
    assert.equal(wholeRupees.test(v), false, v);
    assert.equal(positiveRupees.test(v), false, v);
  }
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
        credit: "55",
        debit: "10",
        balance: "45",
      },
    ],
    donations: [
      { status: "Pending", fundId: "a", amount: "800" },
      {
        status: "Verified",
        fundId: "a",
        amount: "55",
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
            amount: "10",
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
  assert.deepEqual(result[1], ["Zakat", "55", "10", "45"]);
  assert.equal(result[4][4], "55");
  assert.equal(result[5][5], "10");
  assert.doesNotMatch(JSON.stringify(result), /private|confidential|800/);
});
