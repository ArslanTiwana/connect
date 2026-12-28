"use client";
import { Plus } from "lucide-react";
import { Title, can, fileUrl, type Controls } from "./ui";
import { Explorer } from "../../../../family-tree";
import "../../../../family-tree.css";
export function Tree({
  data,
  go,
  focus,
  relatives,
}: Controls & { focus?: string }) {
  const people = data.people
    .filter((p) => !p.archived)
    .map((p) => {
      const photo = p.files.find((f) => f.photo);
      return {
        ...p,
        privatePrint: p.gender === "Female" && !p.visible,
        photo: photo ? fileUrl(photo.id) : undefined,
      };
    });
  const active = new Set(people.map((p) => p.id));
  const links = data.links.filter(
    (e) => active.has(e.source) && active.has(e.target),
  );
  const root =
    people.find((p) => p.id === focus) ||
    people.find((p) => p.founder) ||
    people[0];
  return (
    <>
      <Title title="Shajra-e-Nasab">
        <button className="primary" onClick={() => go("new")}>
          <Plus />
          {root ? "Add member" : "Add founding member"}
        </button>
      </Title>
      {root && (
        <Explorer
          key={focus || "registry-tree"}
          onRelative={relatives}
          family={{ people, links, me: root.id }}
          account={data.me.id}
          onRecord={(id) => go("member/" + id)}
          canPrint={can(data, "Exports")}
        />
      )}
    </>
  );
}
