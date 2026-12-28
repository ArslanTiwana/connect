import { test } from "node:test";
import assert from "node:assert/strict";
import {
  arrange,
  branch,
  visibleNodes,
  lineage,
  routes,
  relationship,
  memberView,
  direction,
} from "../../family-graph.ts";
const person = (id, gender = "Male") => ({
  id,
  name: "Name" + id,
  gender,
  archived: false,
  extra: [],
  visible: false,
  born: "1961",
  died: "",
  deceased: false,
  founder: false,
  bio: "PRIVATE",
  photo: "PRIVATE",
  phone: "PRIVATE",
});
const edge = (source, target, kind = "Biological", state = "") => ({
  source,
  target,
  kind,
  state,
  start: "",
  end: "",
});
const people = [
  person("A"),
  person("B", "Female"),
  person("C"),
  person("D", "Female"),
  person("E"),
  person("F", "Female"),
  person("G"),
];
const links = [
  edge("A", "B", "Marriage", "Married"),
  edge("A", "C"),
  edge("A", "D"),
  edge("B", "C"),
  edge("B", "D"),
  edge("C", "E"),
  edge("D", "F"),
];
const f = { people, links, me: "C" };
test("privacy projection masks the actual name, hidden references, media, dates and unrelated private fields", () => {
  const view = memberView(people, links, "G", []);
  assert.doesNotMatch(JSON.stringify(view), /Name[BDF]|PRIVATE|extra|visible/);
  assert.equal(view.people[1].name, "Wife of NameA");
  assert.equal(view.people[3].name, "Daughter of NameA");
  assert.equal(view.people[5].name, "Family member");
  assert.equal(view.people[5].born, "");
  const allowed = memberView(people, links, "C", ["Son", "Brother"]);
  assert.equal(allowed.people[1].name, "NameB");
  assert.equal(allowed.people[3].name, "NameD");
  assert.equal(allowed.people[3].privatePrint, true);
  assert.equal(allowed.people[5].name, "Daughter of NameD");
});
test("only active spouse, selected exceptions, self or opted-in identities are revealed", () => {
  const rows = structuredClone(people);
  rows[3].extra = ["A"];
  rows[5].visible = true;
  const view = memberView(rows, links, "A", ["Spouse"]);
  assert.equal(view.people[1].name, "NameB");
  assert.equal(view.people[3].name, "NameD");
  assert.equal(view.people[5].privatePrint, false);
  const former = memberView(
    rows,
    [{ ...links[0], state: "Divorced" }, ...links.slice(1)],
    "A",
    ["Spouse"],
  );
  assert.equal(former.people[1].restricted, true);
  assert.equal(memberView(rows, links, "B", []).people[1].name, "NameB");
  rows[0].archived = true;
  assert.throws(() => memberView(rows, links, "A", []));
  assert.ok(
    memberView(rows, links, "B", []).links.every((e) => e.source !== "A"),
  );
});
test("only immediate family expands, unrelated roots stay separate, paternal mode follows fathers", () => {
  assert.deepEqual(visibleNodes(links, "E", ["E"]), new Set(["E", "C"]));
  assert.deepEqual(
    visibleNodes(links, "E", ["E", "C"]),
    new Set(["E", "C", "A", "B"]),
  );
  assert.deepEqual(visibleNodes(links, "E", ["C"]), new Set(["E"]));
  assert.deepEqual(
    branch(lineage(f, true), "A"),
    new Set(["A", "C", "D", "E"]),
  );
  assert.deepEqual(
    branch(lineage(f, false), "A"),
    new Set(["A", "C", "D", "E", "F"]),
  );
});
test("parent ranks survive reordering, multiple roots and unequal paths", () => {
  const ids = new Set(people.map((p) => p.id));
  for (const extra of [
    [],
    [edge("A", "E", "Step")],
    [edge("G", "B", "Adoptive")],
  ]) {
    const data = arrange(ids, [...links, ...extra], ["B", "A"]);
    const point = (id) => data.positions.get(id);
    for (const e of data.edges)
      if (e.kind !== "Marriage")
        assert.ok(point(e.source).y < point(e.target).y);
    assert.equal(point("B").y, point("A").y);
    assert.ok(point("B").x < point("A").x);
    assert.equal(
      new Set([...data.positions.values()].map((p) => p.x + "," + p.y)).size,
      ids.size,
    );
  }
});
test("directions, cousins, two independent ancestor paths and disconnected people", () => {
  const paths = routes(f, "E", "F");
  assert.equal(paths.length, 2);
  assert.equal(relationship(paths[0], people[5]), "First cousin");
  assert.deepEqual(paths.map((r) => r.nodes[2]).sort(), ["A", "B"]);
  assert.equal(relationship(routes(f, "C", "D")[0], people[3]), "Sister");
  assert.equal(relationship(routes(f, "E", "B")[0], people[1]), "Grandmother");
  assert.equal(relationship(routes(f, "A", "A")[0], people[0]), "Same person");
  assert.equal(routes(f, "E", "G").length, 0);
  assert.equal(
    direction(edge("A", "B", "Marriage", "Divorced"), people[1]),
    "Former spouse",
  );
  assert.match(direction(edge("D", "E", "Adoptive"), people[4]), /Adoptive/);
});
