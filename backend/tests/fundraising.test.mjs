import test from "node:test";
import assert from "node:assert/strict";
import {
  refundShares,
  acceptsAudience,
  isPublished,
  pakistanDay,
} from "../../fundraising.ts";
function gift(id, member, amount, status = "Accepted") {
  return { id, member, amount, status };
}
test("Only accepted gifts count and multiple receipts for a single member give one share", () => {
  const gifts = [
    gift("a", "A", 100n),
    gift("b", "A", 200n),
    gift("c", null, 200n),
    gift("d", "B", 900n, "Pending"),
    gift("e", "B", 900n, "Declined"),
  ];
  assert.deepEqual(refundShares(gifts, 101n), [
    { giftId: "a", contributed: 300n, amount: 61n },
    { giftId: "c", contributed: 200n, amount: 40n },
  ]);
  assert.throws(() => refundShares(gifts, 501n), RangeError);
  assert.throws(() => refundShares(gifts, -1n), RangeError);
  assert.deepEqual(refundShares([], 0n), []);
});
test("External donors remain separate and leftover rupees with equal remainders go in receipt order", () => {
  const gifts = ["c", "a", "b"].map((id) => gift(id, null, 50n));
  assert.deepEqual(
    refundShares(gifts, 2n).map((x) => x.giftId),
    ["c", "a"],
  );
  assert.deepEqual(
    refundShares(gifts, 150n).map((x) => x.amount),
    [50n, 50n, 50n],
  );
});
test("Refund shares conserve funds down to the last rupee including large amounts", () => {
  for (const scale of [1n, 78901234567890123n]) {
    const gifts = [1n, 9n, 37n, 17n, 70n].map((n, i) =>
      gift(String(i), null, n * scale),
    );
    for (let i = 0n; i <= 134n; i++) {
      const rows = refundShares(gifts, i * scale);
      assert.equal(
        rows.reduce((s, r) => s + r.amount, 0n),
        i * scale,
      );
      assert.ok(rows.every((r) => r.amount > 0n && r.amount <= r.contributed));
    }
  }
});
test("A restricted campaign accepts selected individuals or descendants of selected roots", () => {
  const a = { everyone: false, individuals: ["a"], branches: ["b"] },
    get = (id) => new Set([id, "c"]);
  for (const id of ["a", "b", "c"])
    assert.equal(acceptsAudience(a, id, get), true);
  assert.equal(acceptsAudience(a, "d", get), false);
  assert.equal(acceptsAudience({ ...a, everyone: true }, "d", get), true);
});
test("Campaign calendar dates follow midnight in Pakistan", () => {
  assert.equal(pakistanDay(new Date("2026-01-01T18:59:59Z")), "2026-01-01");
  assert.equal(pakistanDay(new Date("2026-01-01T19:00:00Z")), "2026-01-02");
});

test("Only previously approved campaigns can be published to an audience", () => {
  for (const status of ["Open", "Closed", "Cancelled"]) {
    assert.equal(isPublished({ status, reviewer: "reviewer" }), true);
    assert.equal(isPublished({ status, reviewer: null }), false);
  }
  for (const status of ["Pending", "Rejected"]) {
    assert.equal(isPublished({ status, reviewer: "reviewer" }), false);
  }
});

test("A refund of PKR 101 across three equal contributions returns 34, 34, 33", () => {
  const rows = refundShares(
    ["a", "b", "c"].map((id) => gift(id, id, 100n)),
    101n,
  );
  assert.deepEqual(
    rows.map((r) => r.amount),
    [34n, 34n, 33n],
  );
});
