import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recipients,
  historyWindow,
  categoryModule,
} from "../../notifications.ts";
const people = [
  {
    id: "ancestor",
    eligible: false,
    branch: true,
    members: ["first", "second", "former"],
  },
  { id: "first", eligible: true, branch: true, members: ["second", "first"] },
  { id: "second", eligible: true, branch: false, members: [] },
  { id: "third", eligible: true, branch: false, members: [] },
];
test("Branch alerts include eligible descendants only once", () => {
  assert.deepEqual(recipients(people, "branches", ["first", "ancestor"]), [
    "first",
    "second",
  ]);
  assert.deepEqual(
    recipients(people, "individuals", ["third", "first", "first"]),
    ["first", "third"],
  );
  assert.deepEqual(recipients(people, "all", []), ["first", "second", "third"]);
});
test("A stale or invalid selection fails closed", () => {
  for (const [mode, ids] of [
    ["all", ["first"]],
    ["individuals", ["ancestor"]],
    ["branches", ["second"]],
    ["branches", ["first", "unknown"]],
    ["individuals", []],
  ])
    assert.deepEqual(recipients(people, mode, ids), []);
});
test("Only due notices younger than 30 days belong to the inbox", () => {
  const now = new Date("2026-12-29T00:30:00+05:00");
  const range = historyWindow(now);
  assert.equal(range.lte.toISOString(), "2026-12-28T19:30:00.000Z");
  assert.equal(range.gt.toISOString(), "2026-11-28T19:30:00.000Z");
});
test("Module switches gate every category including request updates", () => {
  assert.deepEqual(categoryModule, {
    requests: "Member requests",
    welfare: "Welfare",
    regular: "Events",
    urgent: "Events",
    elections: "Elections",
    announcements: "Newsfeed",
    custom: "Notifications",
    campaigns: "Fundraising",
  });
});
