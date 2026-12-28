import assert from "node:assert/strict";
import test from "node:test";
import {
  activeProfile,
  blankBusiness,
  blankDetails,
  blankRole,
  canShowIdentity,
  channels,
  digits,
  directoryRows,
  emptyChannels,
  matchesProfile,
  shared,
  submission,
  validPhone,
  validSite,
} from "../../network.ts";

const offered = {
  phone: "0300 1234567",
  whatsapp: "+92 (300) 1234567",
  email: "me@example.org",
};
const member = {
  phone: "00923001234567",
  email: "Me@Example.org",
  contact: {
    phone: { mode: "Close relatives", selected: [] },
    email: { mode: "Selected members", selected: ["chosen"] },
  },
};
test("Pakistan phone formats resolve to one contact and WhatsApp destination", () => {
  assert.deepEqual(
    channels(offered).map((x) => x[2]),
    [
      "tel:+923001234567",
      "https://wa.me/923001234567",
      "mailto:me@example.org",
    ],
  );
  for (const phone of [
    offered.phone,
    offered.whatsapp,
    member.phone,
    "3001234567",
  ]) {
    assert.ok(validPhone(phone));
    assert.equal(digits(phone), "923001234567");
  }
  for (const bad of ["1234", "+1#1234567", "  -  -   "])
    assert.equal(validPhone(bad), false);
});
test("matching personal contacts keep their restrictions for each viewer and exports", () => {
  assert.deepEqual(shared(offered, member, "", true), emptyChannels());
  assert.deepEqual(shared(offered, member, "other", false), emptyChannels());
  assert.deepEqual(shared(offered, member, "chosen", false), {
    ...emptyChannels(),
    email: offered.email,
  });
  assert.deepEqual(shared(offered, member, "parent", true), {
    ...offered,
    email: "",
  });
  const work = { ...emptyChannels(), email: "office@example.org" };
  assert.deepEqual(shared(work, member, "other", false), work);
});
test("identity needs close or selected access until network consent", () => {
  const p = { gender: "Female", visible: false, extra: ["sister"] };
  assert.equal(canShowIdentity(p, false, "", true), false);
  assert.equal(canShowIdentity(p, false, "guest", false), false);
  assert.ok(canShowIdentity(p, false, "sister", false));
  assert.ok(canShowIdentity(p, false, "parent", true));
  assert.ok(canShowIdentity(p, true, "guest", false));
  assert.equal(p.visible, false);
});
test("work links permit HTTPS websites and reject credentials or executable schemes", () => {
  assert.ok(validSite("https://example.org/profile"));
  for (const s of [
    "javascript:alert(0)",
    "http://example.org",
    "https://guest@example.org",
    "https://localhost",
    "https://127.0.0.1",
    "https://a.org/a b",
  ])
    assert.equal(validSite(s), false);
});
const categories = [
  { id: "a", name: "Education" },
  { id: "b", name: "Trade" },
];
const details = {
  ...blankDetails(),
  roles: [
    { ...blankRole(), role: "Teacher", category: "a" },
    { ...blankRole(), role: "Tutor", category: "a" },
  ],
  skills: "Maths, science",
  business: {
    ...blankBusiness(),
    category: "b",
    name: "Books",
    location: "Lahore",
    images: ["photo"],
  },
};
const profile = {
  member: "id",
  name: "Test",
  visibility: "Directory",
  details,
  version: 1,
  broader: false,
};
test("search combines a skill with a role, employer or business category", () => {
  assert.ok(matchesProfile(profile, categories, "tutor lahore", "math", "b"));
  assert.ok(matchesProfile(profile, categories, "books EDUCATION", "", "a"));
  assert.equal(matchesProfile(profile, categories, "trade", "law", ""), false);
  assert.equal(matchesProfile(profile, categories, "teacher", "", "c"), false);
});
test("export includes directory rows only and omits images and internal identifiers", () => {
  const profiles = [
    profile,
    ...["Private", "Profile"].map((visibility) => ({
      ...profile,
      visibility,
      name: "excluded",
    })),
  ];
  const rows = directoryRows({ profiles, categories });
  assert.equal(rows.length, 2);
  assert.equal(rows[1][0], "Test");
  assert.match(rows[1][1], /Teacher.*Tutor/);
  assert.equal(rows[1][6], "Trade");
  assert.doesNotMatch(JSON.stringify(rows), /excluded|photo|"id"/);
});
test("empty profiles stay private and admins can list members without a consent field", () => {
  assert.equal(activeProfile(blankDetails()), false);
  assert.ok(activeProfile(details));
  const save = submission({ ...profile, offline: true });
  assert.equal(save.visibility, "Directory");
  assert.equal(Object.hasOwn(save, "consent"), false);
  assert.equal(save.broader, false);
});
