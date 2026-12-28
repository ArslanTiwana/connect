export type Person = {
  id: string;
  name: string;
  gender: string;
  born: string;
  deceased: boolean;
  died: string;
  founder: boolean;
  restricted?: boolean;
  privatePrint?: boolean;
  photo?: string;
  bio?: string;
};
export type Link = {
  source: string;
  target: string;
  kind: string;
  state: string;
  start: string;
  end: string;
};
export type Family = { people: Person[]; links: Link[]; me: string };
type Raw = Person & { visible: boolean; extra: string[]; archived: boolean };
export function other(e: Link, id: string) {
  return e.source === id ? e.target : e.target === id ? e.source : "";
}

export function approvedRelatives(
  active: Person[],
  links: Link[],
  me: string,
  policy: string[],
) {
  // A shared parent outside this active tree must not create a sibling grant.
  const ids = new Set(active.map((p) => p.id));
  const current = links.filter((e) => ids.has(e.source) && ids.has(e.target));
  const viewer = active.find((p) => p.id === me);
  if (!viewer) throw Error("Inactive member");
  const isMale = viewer.gender === "Male",
    allowed = new Set([me]);
  const parents = new Set(
    current
      .filter((e) => e.kind === "Biological" && e.target === me)
      .map((e) => e.source),
  );
  for (const e of current) {
    if (
      e.kind === "Marriage" &&
      e.state === "Married" &&
      policy.includes("Spouse") &&
      other(e, me)
    )
      allowed.add(other(e, me));
    if (e.kind !== "Biological") continue;
    if (e.source === me && policy.includes(isMale ? "Father" : "Mother"))
      allowed.add(e.target);
    if (e.target === me && policy.includes(isMale ? "Son" : "Daughter"))
      allowed.add(e.source);
    if (parents.has(e.source) && policy.includes(isMale ? "Brother" : "Sister"))
      allowed.add(e.target);
  }
  return allowed;
}

// Whitelist fields, including the fields in nested links. Only currently married
// partners and biological ties grant policy-based access. Exceptions are explicit.
export function memberView(
  rows: Raw[],
  connections: Link[],
  me: string,
  policy: string[],
): Family {
  const active = rows.filter((p) => !p.archived),
    ids = new Set(active.map((p) => p.id));
  const links = connections
    .filter((e) => ids.has(e.source) && ids.has(e.target))
    .map(({ source, target, kind, state, start, end }) => ({
      source,
      target,
      kind,
      state,
      start,
      end,
    }));
  const allowed = approvedRelatives(active, links, me, policy);
  const names = new Map(
    active
      .filter(
        (p) =>
          p.gender === "Male" ||
          p.visible ||
          p.extra.includes(me) ||
          allowed.has(p.id),
      )
      .map((p) => [p.id, p.name]),
  );
  const people = active.map(
    ({ id, gender, born, deceased, died, founder, visible }) => {
      const name = names.get(id);
      if (name)
        return {
          id,
          name,
          gender,
          born,
          deceased,
          died,
          founder,
          privatePrint: gender === "Female" && !visible,
        };
      const related = links.filter(
        (e) => other(e, id) && names.has(other(e, id)),
      );
      const parent = related.find(
        (e) => e.kind === "Biological" && e.target === id,
      );
      const partner = related.find(
        (e) => e.kind === "Marriage" && e.state === "Married",
      );
      const child = related.find(
        (e) => e.kind === "Biological" && e.source === id,
      );
      const alias = parent
        ? "Daughter of " + names.get(parent.source)
        : partner
          ? "Wife of " + names.get(other(partner, id))
          : child
            ? "Mother of " + names.get(child.target)
            : "Family member";
      return {
        id,
        name: alias,
        gender,
        born: "",
        deceased,
        died: "",
        founder,
        restricted: true,
      };
    },
  );
  return {
    people,
    links: links.map((e) =>
      names.has(e.source) && names.has(e.target)
        ? e
        : { ...e, start: "", end: "" },
    ),
    me,
  };
}

export function lineage(f: Family, paternal: boolean) {
  if (!paternal) return f.links;
  const fathers = new Set(
    f.people.filter((p) => p.gender === "Male").map((p) => p.id),
  );
  return f.links.filter(
    (e) => e.kind === "Biological" && fathers.has(e.source),
  );
}
export function branch(links: Link[], id: string) {
  const ids = new Set([id]);
  for (const node of ids)
    for (const e of links)
      if (e.source === node && e.kind !== "Marriage") ids.add(e.target);
  return ids;
}
export function visibleNodes(links: Link[], root: string, open: string[]) {
  const ids = new Set([root]),
    expanded = new Set(open);
  for (const node of ids)
    if (expanded.has(node))
      for (const e of links) {
        const next = other(e, node);
        if (next) ids.add(next);
      }
  return ids;
}
export type Point = { x: number; y: number };
export const cardWidth = 196,
  cardHeight = 114;
// Merge couples into one generation unless it would invert an ancestry edge.
// Then assign ranks by topological order, even when a branch has multiple roots.
export function arrange(ids: Set<string>, links: Link[], order: string[]) {
  const edges = links.filter((e) => ids.has(e.source) && ids.has(e.target));
  const ancestry = edges.filter((e) => e.kind !== "Marriage");
  const group = new Map(Array.from(ids, (id) => [id, id]));
  const key = (id: string) => group.get(id)!;
  function reaches(a: string, b: string) {
    const seen = new Set([a]);
    for (const n of seen)
      for (const e of ancestry)
        if (key(e.source) === n) seen.add(key(e.target));
    return seen.has(b);
  }
  for (const e of edges.filter((e) => e.kind === "Marriage")) {
    const a = key(e.source),
      b = key(e.target);
    if (a !== b && !reaches(a, b) && !reaches(b, a))
      for (const id of ids) if (key(id) === b) group.set(id, a);
  }
  const groups = [...new Set(group.values())],
    degree = new Map(groups.map((k) => [k, 0])),
    rank = new Map(groups.map((k) => [k, 0]));
  for (const e of ancestry)
    degree.set(key(e.target), degree.get(key(e.target))! + 1);
  const queue = groups.filter((k) => !degree.get(k));
  for (const k of queue)
    for (const e of ancestry)
      if (key(e.source) === k) {
        const child = key(e.target);
        rank.set(child, Math.max(rank.get(child)!, rank.get(k)! + 1));
        degree.set(child, degree.get(child)! - 1);
        if (!degree.get(child)) queue.push(child);
      }
  // Lift short branches towards their children so parents align.
  for (const k of queue.reverse()) {
    const children = ancestry
      .filter((e) => key(e.source) === k)
      .map((e) => rank.get(key(e.target))!);
    if (children.length) rank.set(k, Math.min(...children) - 1);
  }
  const positions = new Map<string, Point>(),
    rows: string[][] = [];
  for (const id of ids) (rows[rank.get(key(id))!] ??= []).push(id);
  const width = Math.max(...rows.map((row) => row.length)) * 234 + 26,
    height = rows.length * 184 + 10;
  rows.forEach((row, i) => {
    const score = (id: string) => {
      const parents = ancestry
        .filter((e) => key(e.target) === key(id))
        .map((e) => positions.get(e.source)?.x || 0);
      return parents.length
        ? parents.reduce((a, b) => a + b) / parents.length
        : width / 2;
    };
    row.sort(
      (a, b) =>
        score(a) - score(b) || groups.indexOf(key(a)) - groups.indexOf(key(b)),
    );
    const chosen = order.filter((v) => row.includes(v));
    let j = 0;
    row.forEach((id, index) => {
      if (chosen.includes(id)) row[index] = chosen[j++];
    });
    row.forEach((id, index) =>
      positions.set(id, {
        x: width / 2 + (index - (row.length - 1) / 2) * 234,
        y: 97 + i * 184,
      }),
    );
  });
  return { positions, width, height, rows, edges };
}
export function curve(e: Link, a: Point, b: Point) {
  if (e.kind === "Marriage") {
    const sign = b.x > a.x ? 1 : -1;
    if (a.y === b.y && Math.abs(a.x - b.x) <= 235)
      return "M " + (a.x + sign * 98) + " " + a.y + " H " + (b.x - sign * 98);
    return (
      "M " +
      a.x +
      " " +
      (a.y - 57) +
      " C " +
      a.x +
      " " +
      (a.y - 93) +
      " " +
      b.x +
      " " +
      (b.y - 93) +
      " " +
      b.x +
      " " +
      (b.y - 57)
    );
  }
  const y = a.y + 57,
    z = b.y - 57,
    m = (y + z) / 2;
  return (
    "M " +
    a.x +
    " " +
    y +
    " C " +
    a.x +
    " " +
    m +
    " " +
    b.x +
    " " +
    m +
    " " +
    b.x +
    " " +
    z
  );
}

export type Route = { nodes: string[]; steps: Link[] };
// Shortest simple route, plus alternatives found by blocking one hop at a time.
// Prefer a common ancestor over inferring kinship through a shared child.
export function routes(f: Family, from: string, to: string) {
  const adjacency = new Map(f.people.map((p) => [p.id, [] as Link[]]));
  for (const e of f.links) {
    adjacency.get(e.source)?.push(e);
    adjacency.get(e.target)?.push(e);
  }
  if (!adjacency.has(from) || !adjacency.has(to)) return [];
  function find(skip?: Link) {
    const queue: Route[] = [{ nodes: [from], steps: [] }],
      seen = new Set([from]);
    for (const path of queue) {
      const last = path.nodes.at(-1)!;
      if (last === to) return path;
      const neighbors = adjacency.get(last)!;
      const priority = (e: Link) =>
        (e.kind === "Biological" ? 0 : e.kind === "Marriage" ? 2 : 4) +
        (e.target === last ? 0 : 1);
      for (const e of neighbors.sort((a, b) => priority(a) - priority(b))) {
        const next = other(e, last);
        if (!next || seen.has(next) || e === skip) continue;
        seen.add(next);
        queue.push({ nodes: [...path.nodes, next], steps: [...path.steps, e] });
      }
    }
  }
  const first = find();
  if (!first) return [];
  const result = [first],
    keys = new Set([first.nodes.join("/")]);
  for (const e of first.steps) {
    const r = find(e);
    if (r && !keys.has(r.nodes.join("/"))) {
      keys.add(r.nodes.join("/"));
      result.push(r);
    }
  }
  return result.sort((a, b) => a.steps.length - b.steps.length);
}
export function direction(e: Link, to: Person, ur = false) {
  const m = to.gender === "Male";
  if (e.kind === "Marriage")
    return e.state === "Divorced"
      ? ur
        ? "Sabiq shareek-e-hayat"
        : "Former spouse"
      : e.state === "Widowed"
        ? ur
          ? "Shadi (bewagi)"
          : "Marriage (widowed)"
        : ur
          ? m
            ? "Shohar"
            : "Biwi"
          : m
            ? "Husband"
            : "Wife";
  const up = e.source === to.id,
    word = ur
      ? up
        ? m
          ? "Walid"
          : "Walida"
        : m
          ? "Beta"
          : "Beti"
      : up
        ? m
          ? "Father"
          : "Mother"
        : m
          ? "Son"
          : "Daughter";
  return e.kind === "Biological"
    ? word
    : (e.kind === "Step"
        ? ur
          ? "Sautela / sauteli"
          : "Step"
        : ur
          ? "Goad liya hua"
          : "Adoptive") +
        " · " +
        word;
}
export function relationship(r: Route, last: Person, ur = false) {
  const n = r.steps.length,
    m = last.gender === "Male";
  if (!n) return ur ? "Aik hi shakhs" : "Same person";
  if (n === 1) return direction(r.steps[0], last, ur);
  const generic = ur ? "Khandani rabta" : "Family connection";
  if (r.steps.some((e) => e.kind !== "Biological")) return generic;
  const s = r.steps
    .map((e, i) => (e.target === r.nodes[i] ? "U" : "D"))
    .join("");
  if (s === "UD") return ur ? (m ? "Bhai" : "Behen") : m ? "Brother" : "Sister";
  if (s === "DU") return ur ? "Bachay ke walidain" : "Co-parent";
  if (s === "UU")
    return ur
      ? m
        ? "Dada / Nana"
        : "Dadi / Nani"
      : m
        ? "Grandfather"
        : "Grandmother";
  if (s === "DD")
    return ur
      ? m
        ? "Pota / Nawasa"
        : "Poti / Nawasi"
      : m
        ? "Grandson"
        : "Granddaughter";
  if (s === "UUD")
    return ur
      ? m
        ? "Chacha, taya ya mamu"
        : "Phuppo ya khala"
      : m
        ? "Uncle"
        : "Aunt";
  if (s === "UDD")
    return ur
      ? m
        ? "Bhatija / Bhanja"
        : "Bhatiji / Bhanji"
      : m
        ? "Nephew"
        : "Niece";
  if (s === "UUDD") return ur ? "Pehlay cousin" : "First cousin";
  if (s === "UUUDDD") return ur ? "Doosray cousin" : "Second cousin";
  if (/^U+$/.test(s)) return ur ? "Aba-o-ajdad" : "Ancestor";
  if (/^D+$/.test(s)) return ur ? "Aulaad" : "Descendant";
  return generic;
}
