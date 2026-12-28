"use client";
import { useState } from "react";
import { Plus, Minus, Focus, MoveHorizontal } from "lucide-react";
import type { Member } from "@/lib/registry";
import { Title, Avatar, Modal, type Controls } from "./ui";
export function Tree({ data, go, focus }: Controls & { focus?: string }) {
  const people = data.people.filter((p) => !p.archived),
    all = new Map(people.map((p) => [p.id, p]));
  const root =
    all.get(focus || "") || people.find((p) => p.founder) || people[0];
  const [current, C] = useState(root?.id),
    [open, O] = useState([root?.id]),
    [drag, D] = useState(false),
    [shift, S] = useState<Record<string, number>>({}),
    [quick, Q] = useState<Member>(),
    [zoom, Z] = useState(1);
  function center(id: string) {
    C(id);
    O([id]);
    S({});
    Q(undefined);
  }
  if (!root)
    return (
      <>
        <Title title="Registry tree" />
        <button className="primary" onClick={() => go("new")}>
          Add founding member
        </button>
      </>
    );
  const rows = new Map<string, number>([[current, 0]]);
  const links = data.links.filter(
    (l) => all.has(l.source) && all.has(l.target),
  );
  for (const [id, rank] of rows)
    if (open.includes(id))
      for (const l of links) {
        const other =
          id === l.source ? l.target : id === l.target ? l.source : null;
        if (other && !rows.has(other))
          rows.set(
            other,
            rank + (l.kind === "Marriage" ? 0 : id === l.source ? 1 : -1),
          );
      }
  const ranks = [...rows.values()],
    min = Math.min(...ranks),
    max = Math.max(...ranks);
  const width = Math.max(
      640,
      ...ranks.map((r) => ranks.filter((v) => r === v).length * 224 + 40),
    ),
    height = (max - min + 1) * 166 + 50;
  const positions = new Map(
    [...rows].map(([id, rank]) => {
      const same = [...rows].filter((e) => e[1] === rank).map((e) => e[0]);
      return [
        id,
        {
          x: Math.max(
            102,
            Math.min(
              width - 102,
              width / 2 +
                (same.indexOf(id) - (same.length - 1) / 2) * 224 +
                (shift[id] || 0),
            ),
          ),
          y: 90 + (rank - min) * 166,
        },
      ];
    }),
  );
  return (
    <>
      <Title title="Registry tree">
        <button onClick={() => go("new")}>
          <Plus />
          Add member
        </button>
      </Title>
      <div className="table">
        <div className="filters">
          <select
            aria-label="Center tree"
            value={current}
            onChange={(e) => center(e.target.value)}
          >
            {[...people]
              .sort((a, b) => Number(b.founder) - Number(a.founder))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.founder ? " / Founder" : ""}
                </option>
              ))}
          </select>
          <button
            className="icon"
            aria-label="Zoom out"
            onClick={() => Z(Math.max(0.4, zoom - 0.15))}
          >
            <Minus />
          </button>
          <button
            className="icon"
            aria-label="Zoom in"
            onClick={() => Z(Math.min(1.8, zoom + 0.15))}
          >
            <Plus />
          </button>
          <button aria-pressed={drag} onClick={() => D(!drag)}>
            <MoveHorizontal />
            Arrange {drag ? "on" : "off"}
          </button>
          <button
            onClick={() => {
              S({});
              Z(1);
              O([current]);
            }}
          >
            Reset
          </button>
        </div>
        <div className="treeScroll">
          <div style={{ width: width * zoom, height: height * zoom }}>
            <div
              className="tree"
              style={{ width, height, transform: "scale(" + zoom + ")" }}
            >
              <svg width={width} height={height}>
                {links.map((l, i) => {
                  const a = positions.get(l.source),
                    b = positions.get(l.target);
                  if (!a || !b) return null;
                  const mid = (a.y + b.y) / 2;
                  return (
                    <path
                      key={i}
                      fill="none"
                      stroke={
                        l.kind === "Marriage" ? "var(--coral)" : "var(--muted)"
                      }
                      strokeDasharray={
                        l.kind === "Biological" || l.state === "Married"
                          ? ""
                          : "5 4"
                      }
                      strokeWidth="2"
                      d={
                        "M" +
                        a.x +
                        " " +
                        a.y +
                        " C" +
                        a.x +
                        " " +
                        mid +
                        " " +
                        b.x +
                        " " +
                        mid +
                        " " +
                        b.x +
                        " " +
                        b.y
                      }
                    >
                      <title>{l.state || l.kind}</title>
                    </path>
                  );
                })}
              </svg>
              {[...positions].map(([id, pos]) => {
                const p = all.get(id)!;
                return (
                  <div
                    key={id}
                    className={"node " + (id === current ? "selected" : "")}
                    style={{ left: pos.x, top: pos.y }}
                  >
                    <button className="link" onClick={() => Q(p)}>
                      <Avatar p={p} />
                      <span>{p.name}</span>
                    </button>
                    <div className="row">
                      {drag && (
                        <button
                          className="icon handle"
                          aria-label="Move card"
                          onPointerDown={(e) =>
                            e.currentTarget.setPointerCapture(e.pointerId)
                          }
                          onPointerMove={(e) => {
                            if (e.currentTarget.hasPointerCapture(e.pointerId))
                              S((prev) => ({
                                ...prev,
                                [id]: (prev[id] || 0) + e.movementX / zoom,
                              }));
                          }}
                        >
                          <MoveHorizontal />
                        </button>
                      )}
                      <button
                        className="icon"
                        aria-label={"Center " + p.name}
                        onClick={() => center(id)}
                      >
                        <Focus />
                      </button>
                      {links.some(
                        (l) => l.source === id || l.target === id,
                      ) && (
                        <button
                          className="icon"
                          aria-label={
                            (open.includes(id) ? "Collapse " : "Expand ") +
                            p.name
                          }
                          onClick={() =>
                            O(
                              open.includes(id)
                                ? open.filter((v) => v !== id)
                                : [...open, id],
                            )
                          }
                        >
                          {open.includes(id) ? <Minus /> : <Plus />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {quick && (
        <Modal title={quick.name} close={() => Q(undefined)}>
          <p>
            {quick.born || "Birth date unknown"}
            {quick.deceased ? " – " + (quick.died || "Deceased") : ""}
          </p>
          <p>{quick.bio}</p>
          <div className="row">
            <button onClick={() => center(quick.id)}>Center tree</button>
            <button
              className="primary"
              onClick={() => go("member/" + quick.id)}
            >
              View record
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
