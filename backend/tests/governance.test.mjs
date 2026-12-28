import test from "node:test";
import assert from "node:assert/strict";
import { stage, termEnd, leaders, sheet } from "../../governance.ts";
const approved = { id: "one", status: "Approved", votes: 0 };
const other = { ...approved, id: "two" };
const state = (n, candidates, patch = {}) =>
  stage(
    {
      nominate: new Date(1),
      review: new Date(2),
      opens: new Date(3),
      closes: new Date(4),
      sealed: true,
      certified: null,
      cancelled: false,
      candidates,
      ...patch,
    },
    new Date(n),
  );
test("Voter approval, deadlines and pending verification", () => {
  assert.equal(state(5, [], { sealed: false }), "Draft");
  assert.equal(state(0, []), "Scheduled");
  assert.equal(state(1, []), "Nominations");
  assert.equal(state(2, [approved, other]), "Review");
  assert.equal(state(3, [approved, { status: "Pending" }]), "Review");
  assert.equal(state(3, [approved, other]), "Voting");
});
test("No approved candidates or no turnout require rescheduling, one candidate is unopposed", () => {
  assert.equal(state(2, [{ status: "Rejected" }]), "Pending");
  assert.equal(state(2, [approved]), "Unopposed");
  assert.equal(state(4, [approved, other]), "Pending");
  assert.equal(state(4, [approved, { ...other, votes: 1 }]), "Closed");
});
test("Elders choose from tied leaders only and export includes aggregate results only", () => {
  const candidates = [
    { ...approved, votes: 3, name: "A" },
    { ...other, votes: 3, name: "B" },
    { ...other, id: "three", votes: 1, name: "C" },
  ];
  assert.deepEqual(
    leaders(candidates).map((c) => c.id),
    ["one", "two"],
  );
  assert.deepEqual(
    sheet({
      candidates,
      roll: 10,
      turnout: 7,
      winner: "two",
      voters: ["private"],
    }).slice(4),
    [
      ["A", "3", ""],
      ["B", "3", "Elected"],
      ["C", "1", ""],
    ],
  );
});
test("Two year terms end on the last valid day", () => {
  assert.equal(
    termEnd(new Date("2024-02-29T06:00Z")).toISOString(),
    "2026-02-28T06:00:00.000Z",
  );
});
