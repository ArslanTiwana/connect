import { test } from "node:test";
import assert from "node:assert/strict";
import { memberView, approvedRelatives } from "../../family-graph.ts";
import { detailsFor, validRecipients } from "../../member-profile.ts";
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
