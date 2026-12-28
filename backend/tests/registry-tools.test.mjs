import { test } from "node:test";
import assert from "node:assert/strict";
import {
  connections,
  makeLinks,
  relation,
  otherId,
  newPassword,
  suggestedUsername,
} from "../src/lib/registry-tools.ts";
import {
  username,
  password,
  link,
  validateGraph,
  blank,
} from "../src/lib/registry.ts";

const ids = Array.from({ length: 5 }, () => crypto.randomUUID());
const [father, mother, child, sibling] = ids;
const people = ids.map((id, i) => ({
  ...blank(),
  id,
  gender: i === 1 ? "Female" : "Male",
  archived: i === 4,
}));
const options = {
  kind: "Biological",
  state: "Married",
  start: "",
  end: "",
  parents: [],
};
test("Quick links keep the direction of parents and allow an explicit second parent", () => {
  const pair = makeLinks(father, child, "Child", {
    ...options,
    parents: [mother],
  });
  assert.deepEqual(
    pair.map((l) => [l.source, l.target]),
    [
      [father, child],
      [mother, child],
    ],
  );
  assert.ok(pair.every((e) => link.safeParse(e).success));
  assert.equal(relation(pair[1], child), "Parent");
  assert.equal(otherId(pair[1], child), mother);
  assert.deepEqual(makeLinks(child, mother, "Parent", options), [pair[1]]);
  assert.deepEqual(
    makeLinks(child, sibling, "Sibling", {
      ...options,
      parents: [mother, mother],
    }),
    makeLinks(mother, sibling, "Child", options),
  );
  assert.doesNotThrow(() => validateGraph(people, pair));
  assert.throws(() =>
    validateGraph(people, [
      ...pair,
      ...makeLinks(child, father, "Child", options),
    ]),
  );
});
test("Marriage dates are kept for history and never copied onto parent links", () => {
  const o = { ...options, state: "Divorced", start: "1998", end: "2001" };
  const [e] = makeLinks(mother, father, "Spouse", o);
  assert.equal(relation(e, father), "Spouse");
  assert.equal(e.end, o.end);
  assert.equal(
    makeLinks(mother, father, "Spouse", { ...o, state: "Married" })[0].end,
    "",
  );
  assert.equal(makeLinks(mother, child, "Child", o)[0].start, "");
});
test("Overview counts connected members once and omits archived relatives", () => {
  const c = connections(people, [
    ...makeLinks(father, child, "Child", options),
    ...makeLinks(mother, child, "Child", { ...options, kind: "Adoptive" }),
    ...makeLinks(ids[4], sibling, "Spouse", options),
  ]);
  assert.equal(c.linked.size, 3);
  assert.equal(c.parents.get(child), 1);
  assert.equal(c.linked.has(sibling), false);
});
test("Generated credentials fit sign-in rules and reserve existing account names", () => {
  const used = ["ali.khan", "ALI.KHAN2"].map((username) => ({
    account: { username },
  }));
  assert.equal(suggestedUsername("  Ali Khan ", used), "ali.khan3");
  for (const name of ["", "علی", "A", "A".repeat(110), "A. R. Khan"]) {
    assert.ok(username.safeParse(suggestedUsername(name, used)).success);
  }
  const values = Array.from({ length: 32 }, () => newPassword());
  assert.equal(new Set(values).size, values.length);
  assert.ok(
    values.every((v) => password.safeParse(v).success && v.length === 20),
  );
});
