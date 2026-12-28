import test from "node:test";
import assert from "node:assert/strict";
import {
  blankStory,
  validStory,
  validPoll,
  results,
  memberLabel,
  audienceStory,
  feedOrder,
  totalImages,
  summary,
} from "../../feed.ts";

const poll = { question: "Select a day", options: ["Friday", "Saturday"] };
test("A post needs text, a picture or a valid poll", () => {
  const s = blankStory();
  assert.equal(validStory(s), false);
  for (const patch of [{ message: "News" }, { images: ["asset"] }, { poll }])
    assert.ok(validStory({ ...s, ...patch }));
  assert.equal(validStory({ ...s, message: "  " }), false);
  assert.equal(summary({ ...s, poll }), "Select a day");
});
test("Poll choices are distinct after trimming and folding case", () => {
  for (const options of [
    ["A"],
    ["A", "a "],
    [" ", "B"],
    Array.from({ length: 9 }, (_, i) => String(i)),
  ])
    assert.equal(validPoll({ ...poll, options }), false);
  assert.ok(validPoll(poll));
  assert.equal(validPoll({ ...poll, question: " " }), false);
});
test("Only per-option totals are returned, including zeroes", () => {
  const choices = new Map([
    ["first", 0],
    ["second", 1],
  ]);
  assert.deepEqual(results(poll, [...choices.values()]), [1, 1]);
  choices.set("first", 1);
  assert.deepEqual(results(poll, [...choices.values()]), [0, 2]);
});
test("Name consent applies to exactly one story and never changes profile visibility", () => {
  const normal = blankStory(),
    display = (identity) =>
      memberLabel({ ...normal, identity }, "Daughter of A", "Member B");
  assert.equal(display("Profile"), "Daughter of A");
  assert.equal(display("Anonymous"), "Anonymous");
  assert.equal(display("Reveal"), "Member B");
  assert.equal(normal.identity, "Profile");
});
test("Members outside management see neither audience membership nor private invitation IDs", () => {
  const item = {
    ...blankStory(),
    message: "Update",
    identity: "Anonymous",
    everyone: false,
    branches: ["first"],
    individuals: ["second"],
    invitation: "wedding",
  };
  assert.ok(validStory(item));
  assert.equal(validStory({ ...item, everyone: true }), false);
  const view = audienceStory(item, false);
  assert.deepEqual(view.branches, []);
  assert.deepEqual(view.individuals, []);
  assert.equal(view.invitation, "");
  assert.equal(view.identity, "Profile");
  assert.equal(audienceStory(item, true).invitation, "wedding");
});
test("Pinned announcements first, most recent within each group", () => {
  const list = [false, true].flatMap((pinned) =>
    ["2026-10", "2026-12"].map((created) => ({ created, pinned })),
  );
  assert.deepEqual(
    list.sort(feedOrder).map((x) => [x.pinned, x.created]),
    [
      [true, "2026-12"],
      [true, "2026-10"],
      [false, "2026-12"],
      [false, "2026-10"],
    ],
  );
});
test("Total upload limit counts only newly submitted data", () => {
  const image = "data:image/jpeg;base64,1234";
  assert.equal(
    totalImages({ ...blankStory(), images: ["stored", image, image] }),
    image.length * 2,
  );
});
