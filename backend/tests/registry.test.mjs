import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  person,
  descendants,
  validateGraph,
} from "../src/lib/registry.ts";
const rows = ["father", "mother", "child", "next"].map((id, i) => ({
  ...blank(),
  id,
  name: id,
  gender: i === 1 ? "Female" : "Male",
}));
const parent = (source, target, kind = "Biological") => ({
  source,
  target,
  kind,
  start: "",
  end: "",
  state: "",
});
const links = [
  parent("father", "child"),
  parent("mother", "child"),
  parent("child", "next", "Adoptive"),
];
test("two parents and descendants on both sides", () => {
  validateGraph(rows, links);
  assert.deepEqual(
    [...descendants("mother", links)],
    ["mother", "child", "next"],
  );
});
test("unknown parents, historical marriage and remarriage", () => {
  validateGraph(rows, []);
  const marriage = parent("father", "mother", "Marriage");
  validateGraph(rows, [
    { ...marriage, state: "Divorced", start: "1990", end: "1995" },
    { ...marriage, state: "Married", start: "2000" },
  ]);
});
test("reject loops, duplicate parents and invalid dates", () => {
  for (const link of [
    parent("child", "child"),
    parent("next", "father"),
    parent("father", "child"),
    parent("next", "child"),
    parent("missing", "child"),
  ])
    assert.throws(() => validateGraph(rows, [...links, link]));
  assert.throws(() => person.parse({ ...rows[0], born: "2025-02-29" }));
  assert.throws(() =>
    validateGraph([{ ...rows[0], born: "2000", died: "1991" }], []),
  );
});
test("defaults restrict disclosure", () => {
  const p = blank();
  assert.equal(p.visible, false);
  assert.ok(Object.values(p.contact).every((c) => c.mode === "Hidden"));
});
