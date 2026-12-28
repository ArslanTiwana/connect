import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allowedRequest,
  authorName,
  editable,
  empty,
  validDraft,
  ticketKey,
} from "../../requests.ts";
const admin = {
  role: "admin",
  id: "staff",
  registry: true,
  accounts: true,
  owner: true,
};
const staff = { ...admin, owner: false, registry: false, accounts: false };
const record = { sender: "member", president: null, kind: "Correct" };
const complaint = { ...record, kind: "Complaint" };
test("A member can manage only their own pending requests", () => {
  assert.equal(allowedRequest({ role: "member", id: "member" }, record), true);
  assert.equal(allowedRequest({ role: "member", id: "other" }, record), false);
});
test("The shared queue respects registry and account permissions", () => {
  assert.equal(allowedRequest(staff, record), false);
  assert.ok(allowedRequest(staff, complaint));
  assert.ok(allowedRequest(admin, record));
  assert.equal(
    allowedRequest(
      { ...admin, accounts: false },
      { ...record, kind: "Deactivate" },
    ),
    false,
  );
  assert.ok(allowedRequest(admin, { ...record, kind: "Deactivate" }));
});
test("President and administration complaints stay separate, even for the owner", () => {
  const toPresident = { ...complaint, president: "serving" };
  const current = { role: "president", id: "serving" };
  assert.ok(allowedRequest(current, toPresident));
  assert.equal(allowedRequest(admin, toPresident), false);
  assert.equal(allowedRequest(current, complaint), false);
  assert.equal(
    allowedRequest({ ...current, id: "successor" }, toPresident),
    false,
  );
  assert.equal(allowedRequest(current, record), false);
});
test("Anonymous reviewer labels never contain names", () => {
  assert.equal(authorName(true, "Name"), "Anonymous");
  assert.equal(authorName(false), "Family member");
  assert.equal(authorName(false, "Name"), "Name");
});
test("A vacancy or term change prevents sending to a different president", () => {
  const d = {
    ...empty("Complaint"),
    details: "message",
    recipient: "President",
    term: "first",
  };
  assert.ok(validDraft(d, "first"));
  assert.equal(validDraft(d, ""), false);
  assert.equal(validDraft(d, "second"), false);
  assert.equal(validDraft({ ...d, term: "" }, ""), false);
  assert.ok(
    validDraft(
      { ...empty("Complaint"), details: "message", anonymous: true },
      "",
    ),
  );
});
test("Registry requests require a member, field or relationship and meaningful details", () => {
  for (const k of ["Add", "Correct", "Event"]) {
    const d = {
      ...empty(k),
      target: "person",
      topic: "Marriage",
      details: "Submitted",
    };
    assert.ok(validDraft(d, ""));
    assert.equal(validDraft({ ...d, anonymous: true }, ""), false);
    assert.equal(validDraft({ ...d, details: "   " }, ""), false);
    assert.equal(validDraft({ ...d, target: "" }, ""), false);
  }
  assert.equal(
    validDraft(
      { ...empty("Event"), topic: "Other", target: "id", details: "example" },
      "",
    ),
    false,
  );
});
test("Deactivation cannot target another person and accepts a blank note", () => {
  const d = empty("Deactivate");
  assert.ok(validDraft(d, ""));
  assert.equal(validDraft({ ...d, target: "other" }, ""), false);
  assert.equal(validDraft({ ...d, anonymous: true }, ""), false);
  assert.equal(
    validDraft({ ...d, recipient: "President", term: "now" }, "now"),
    false,
  );
});
test("Decisions send only an opaque reference and version, edits exclude staff fields", () => {
  const d = { ...empty("Complaint"), details: "confidential" };
  const x = {
    ...d,
    id: "random",
    version: 2,
    author: "Someone",
    created: "today",
  };
  assert.deepEqual(ticketKey(x), { id: "random", version: 2 });
  assert.deepEqual(editable(x), d);
});
