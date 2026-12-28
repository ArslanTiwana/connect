import { test } from "node:test";
import assert from "node:assert/strict";
import { memberView, approvedRelatives } from "../../family-graph.ts";
import {
  detailsFor,
  validRecipients,
  memberModules,
} from "../../member-profile.ts";
const people = ["A", "B", "C", "D"].map((id, i) => ({
  id,
  name: "Person " + id,
  gender: i === 1 ? "Female" : "Male",
  visible: false,
  extra: i === 1 ? ["C"] : [],
  archived: false,
  born: "",
  died: "",
  deceased: false,
  founder: false,
}));
const links = [
  {
    source: "A",
    target: "B",
    kind: "Biological",
    state: "",
    start: "",
    end: "",
  },
];
const details = {
  bio: "Biography",
  occupation: "Teacher",
  education: "College",
  phone: "123",
  address: "Street",
  email: "mail@example.test",
  contact: {
    phone: { mode: "Close relatives", selected: [] },
    address: { mode: "Selected members", selected: ["C"] },
    email: { mode: "Everyone", selected: [] },
  },
};
function view(id, policy = ["Father"]) {
  const person = memberView(people, links, id, policy).people[1];
  return detailsFor(
    person,
    details,
    id,
    approvedRelatives(people, links, id, policy).has("B"),
  );
}
test("restricted identities never send even public contacts or identifying text", () => {
  const result = view("D");
  assert.equal(result.name, "Daughter of Person A");
  for (const field of [
    "address",
    "phone",
    "bio",
    "education",
    "occupation",
    "email",
  ])
    assert.equal(result[field], "");
  assert.equal(view("A", []).restricted, true);
});
test("name exception never implies a close-relative contact grant", () => {
  assert.equal(view("C").address, "Street");
  assert.equal(view("C").phone, "");
  assert.equal(view("C").email, details.email);
  assert.equal(view("A").phone, "123");
  assert.equal(view("A").address, "");
  assert.equal(view("B").address, "Street");
});
test("selected visibility grants are checked against the family and owner", () => {
  const active = new Set(["A", "B", "C", "D"]);
  const prefs = { visible: false, contact: details.contact, extra: ["C"] };
  const valid = (p) => validRecipients(p, "B", active, prefs);
  assert.ok(valid(prefs));
  for (const extra of [["B"], ["C", "C"], ["foreign"]])
    assert.equal(valid({ ...prefs, extra }), false);
  assert.equal(
    valid({
      ...prefs,
      contact: {
        ...details.contact,
        phone: { mode: "Selected members", selected: ["foreign"] },
      },
    }),
    false,
  );
});

test("family module switches map to the corresponding member entry points", () => {
  const catalog = {
    elections: "Elections",
    welfare: "Welfare",
    fundraising: "Fundraising",
    events: "Events",
    feed: "Newsfeed",
    network: "Professional network",
    requests: "Member requests",
    notifications: "Notifications",
  };
  for (const [key, right] of Object.entries(catalog)) {
    const modules = memberModules([right], false);
    assert.deepEqual(
      Object.keys(modules).filter((k) => !modules[k]),
      [key],
    );
  }
  assert.ok(Object.values(memberModules([], false)).every(Boolean));
  assert.ok(
    Object.values(memberModules(Object.values(catalog), false)).every(
      (v) => !v,
    ),
  );
});
test("policy uses the viewer’s relationship to the profile owner", () => {
  const allowed = (viewer, policy) =>
    approvedRelatives(people, links, viewer, [policy]);
  assert.equal(allowed("A", "Father").has("B"), true);
  assert.equal(allowed("B", "Father").has("A"), false);
  assert.equal(allowed("B", "Daughter").has("A"), true);
  assert.equal(allowed("B", "Son").has("A"), false);
});
test("sibling access needs an active shared biological parent", () => {
  const edges = [...links, { ...links[0], target: "D" }];
  const check = (rows, policy) =>
    approvedRelatives(rows, edges, "D", policy).has("B");
  assert.equal(check(people, ["Brother"]), true);
  assert.equal(check(people, ["Sister"]), false);
  assert.equal(check(people.slice(1), ["Brother"]), false);
  for (const kind of ["Step", "Adoptive"]) {
    edges[1].kind = kind;
    assert.equal(check(people, ["Brother"]), false);
  }
});
test("spouse visibility ends when a marriage becomes historical", () => {
  for (const state of ["Married", "Divorced", "Widowed"]) {
    const edges = [{ ...links[0], source: "D", kind: "Marriage", state }];
    for (const viewer of ["B", "D"]) {
      const other = viewer === "B" ? "D" : "B";
      assert.equal(
        approvedRelatives(people, edges, viewer, ["Spouse"]).has(other),
        state === "Married",
      );
    }
  }
});
test("contacts set to hidden stay private even when a name is visible to everyone", () => {
  const publicRows = people.map((p) => ({ ...p, visible: true }));
  const b = memberView(publicRows, links, "A", ["Father"]).people[1];
  const raw = {
    ...details,
    contact: { ...details.contact, phone: { mode: "Hidden", selected: ["A"] } },
  };
  assert.equal(detailsFor(b, raw, "A", true).phone, "");
  assert.equal(detailsFor(b, raw, "B", true).phone, details.phone);
  assert.equal(detailsFor(b, raw, "D", false).email, details.email);
});
