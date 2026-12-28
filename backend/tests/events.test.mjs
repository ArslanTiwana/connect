import test from "node:test";
import assert from "node:assert/strict";
import {
  status,
  validSlot,
  validMap,
  slotTime,
  recipients,
  attendance,
  reminderTimes,
  start,
  nextSlot,
} from "../../events.ts";
const slot = {
  name: "Mehndi",
  day: "2027-01-10",
  time: "19:00",
  venue: "Family home",
  map: "",
};
const functions = [
  slot,
  { ...slot, name: "Barat", day: "2027-01-11" },
  { ...slot, name: "Walima", day: "2027-01-12" },
];
test("Functions use Pakistan time regardless of browser location", () => {
  assert.equal(new Date(start(slot)).toISOString(), "2027-01-10T14:00:00.000Z");
  assert.equal(slotTime(slot), "7:00 pm");
  assert.equal(slotTime({ ...slot, time: "00:05" }), "12:05 am");
  assert.equal(validSlot({ ...slot, day: "2027-02-29" }), false);
  assert.equal(validSlot({ ...slot, time: "24:00" }), false);
  assert.equal(validSlot(slot), true);
});
test("Only supported HTTPS directions can be opened", () => {
  for (const u of [
    "",
    "https://maps.app.goo.gl/Gft",
    "https://www.google.com/maps/dir/venue",
    "https://maps.apple.com/?q=home",
  ])
    assert.ok(validMap(u));
  for (const u of [
    "http://maps.google.com",
    "https://maps.google.com.example.org",
    "javascript:alert(1)",
    "https://google.com/login",
    "https://x:foo@maps.apple.com",
  ])
    assert.equal(validMap(u), false);
});
test("Multiple functions keep the invitation open through the last start", () => {
  const e = { functions, cancelled: false };
  const now = start(slot) + 1;
  assert.equal(nextSlot(e, now).name, "Barat");
  assert.equal(status(e, now), "Upcoming");
  assert.equal(status({ ...e, cancelled: true }, now), "Cancelled");
  assert.equal(status(e, start(functions[2])), "Past");
});
test("Reminder times do not repeat and never fire retroactively", () => {
  const d = { functions: [...functions, slot] };
  assert.deepEqual(reminderTimes(d, 0, 0), []);
  assert.equal(reminderTimes(d, 60, 0).length, 3);
  assert.deepEqual(reminderTimes(d, 1440, start(slot)), [start(functions[1])]);
});
test("Selected branches and individuals overlap only once, inactive accounts are excluded", () => {
  const people = [
    { id: "a", eligible: false, branch: true, members: ["b", "c", "a"] },
    ...["b", "c", "d"].map((id) => ({ id, eligible: true })),
  ];
  const d = { branches: ["a"], individuals: ["a", "c"], everyone: false };
  assert.deepEqual(recipients(d, people), ["b", "c"]);
  assert.deepEqual(recipients({ ...d, everyone: true }, people), [
    "b",
    "c",
    "d",
  ]);
});
test("Attendance contains approved labels and responses only", () => {
  const rows = attendance({
    title: "Dinner",
    official: true,
    organizer: "Administration",
    guests: [{ id: "secret", name: "Private member", response: null }],
  });
  assert.deepEqual(rows[1], [
    "Dinner",
    "Administration",
    "Official",
    "Private member",
    "No response",
  ]);
});
