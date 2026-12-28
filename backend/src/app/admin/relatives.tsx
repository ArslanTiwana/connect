"use client";
import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Link2,
  Pencil,
  Search,
  Unlink,
  UserPlus,
} from "lucide-react";
import { blank, kinds, states, type Edge, type Member } from "@/lib/registry";
import {
  connections,
  makeLinks,
  otherId,
  relation,
  roles,
  type ActionTarget,
  type Relation,
} from "@/lib/registry-tools";
import { Avatar, can, DateField, Modal, type Controls } from "./ui";
import { AccessToggle } from "./member-access";
import { direction } from "../../../../family-graph";

type Props = Controls & { target: ActionTarget; close: () => void };
type View = {
  member: string;
  screen: "manage" | "add" | "edit" | "remove";
  edge?: Edge;
};
function PersonRow({ person, caption }: { person: Member; caption: string }) {
  return (
    <span className="row relation-person">
      <Avatar p={person} />
      <span>
        <strong>{person.name}</strong>
        <small>{caption}</small>
      </span>
    </span>
  );
}
export function Relatives(props: Props) {
  const { target, data, close, busy, fail } = props;
  const [trail, set] = useState<View[]>([
    { member: target.id, screen: target.mode },
  ]);
  const { member, screen, edge } = trail[trail.length - 1];
  const people = data.people.filter((p) => !p.archived),
    byId = new Map(people.map((p) => [p.id, p]));
  const anchor = byId.get(member);
  if (!anchor) return null;
  const links = connections(people, data.links).active.filter((l) =>
    otherId(l, member),
  );
  function visit(next: View) {
    fail("");
    set([...trail, next]);
  }
  function back() {
    if (busy) return;
    fail("");
    if (trail.length === 1) close();
    else set(trail.slice(0, -1));
  }
  const title = {
    manage: "Manage connections",
    add: "Add relative",
    edit: "Edit connection",
    remove: "Remove connection?",
  }[screen];
  const add = (id: string) => visit({ member: id, screen: "add" });
  const other = edge && byId.get(otherId(edge, member));
  return (
    <Modal
      key={trail.length + "-" + screen}
      title={title}
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="stack family-dialog">
        <div className="bar relation-anchor">
          <PersonRow
            person={anchor}
            caption={
              screen === "add"
                ? "Adding a relative of this member"
                : anchor.gender +
                  " · " +
                  links.length +
                  (links.length === 1 ? " connection" : " connections")
            }
          />
          {trail.length > 1 && (
            <button className="link" disabled={busy} onClick={back}>
              <ArrowLeft />
              Back
            </button>
          )}
        </div>
        {screen === "manage" ? (
          <>
            <div className="bar">
              <button className="primary" onClick={() => add(member)}>
                <UserPlus />
                Add relative
              </button>
              <button
                onClick={() => {
                  close();
                  props.go("edit/" + member);
                }}
              >
                <Pencil />
                Edit profile
              </button>
            </div>
            {!links.length && (
              <p>
                No connections yet. Add a relative or link an existing family
                member.
              </p>
            )}
            {links.map((l, i) => {
              const p = byId.get(otherId(l, member))!;
              const description = [
                direction(l, p),
                l.kind === "Marriage" ? l.state : l.kind,
                l.start,
                l.end,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <div className="connection-row" key={i}>
                  <button
                    className="link visit-relative"
                    aria-label={"Manage connections for " + p.name}
                    onClick={() => visit({ member: p.id, screen: "manage" })}
                  >
                    <PersonRow person={p} caption={description} />
                    <ChevronRight />
                  </button>
                  <div className="row">
                    <button
                      onClick={() => visit({ member, screen: "edit", edge: l })}
                    >
                      <Pencil />
                      Edit connection
                    </button>
                    <button
                      onClick={() => add(p.id)}
                      aria-label={"Add relative to " + p.name}
                    >
                      <UserPlus />
                      Add relative
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        ) : screen === "remove" && edge && other ? (
          <>
            <p>
              This removes the {relation(edge, member).toLowerCase()} connection
              between <strong>{anchor.name}</strong> and{" "}
              <strong>{other.name}</strong>. Both records will stay in the
              registry.
            </p>
            <div className="bar">
              <button disabled={busy} onClick={back}>
                Cancel
              </button>
              <button
                disabled={busy}
                className="danger"
                onClick={async () => {
                  if (
                    await props.run({
                      op: "relationships",
                      id: member,
                      updated: anchor.updated,
                      previous: edge,
                      links: [],
                    })
                  ) {
                    target.reveal?.(member);
                    set(trail.slice(0, -2));
                  }
                }}
              >
                <Unlink />
                Remove connection
              </button>
            </div>
          </>
        ) : (
          <LinkForm
            {...props}
            anchor={anchor}
            links={links}
            previous={edge}
            back={back}
            remove={() => visit({ member, edge, screen: "remove" })}
          />
        )}
      </div>
    </Modal>
  );
}

function LinkForm({
  target,
  anchor,
  links,
  previous,
  data,
  run,
  busy,
  fail,
  remove,
  back,
}: Props & {
  anchor: Member;
  links: Edge[];
  previous?: Edge;
  remove: () => void;
  back: () => void;
}) {
  const [role, choose] = useState<Relation>(
    previous ? relation(previous, anchor.id) : "Child",
  );
  const [existing, link] = useState(!!previous),
    [name, rename] = useState(""),
    [gender, genderSet] = useState<Member["gender"]>("Male"),
    [access, account] = useState(false);
  const [kind, setKind] = useState<Edge["kind"]>(
    previous?.kind === "Marriage"
      ? "Biological"
      : previous?.kind || "Biological",
  );
  const [state, setState] = useState<Edge["state"]>(
      previous?.state || "Married",
    ),
    [start, date] = useState(previous?.start || ""),
    [end, until] = useState(previous?.end || "");
  const [parents, pick] = useState<string[]>([]),
    [query, search] = useState(""),
    [id, select] = useState(previous ? otherId(previous, anchor.id) : "");
  const people = data.people.filter((p) => !p.archived && p.id !== anchor.id);
  const selected = people.find((p) => p.id === id);
  const candidates = people.filter((p) =>
    [p.name, p.id, p.account?.username]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const biological = links.filter(
    (e) => e.kind === "Biological" && e.target === anchor.id,
  );
  const parentChoices = people.filter(
    (p) =>
      p.id !== id &&
      links.some(
        (l) =>
          otherId(l, anchor.id) === p.id &&
          (role === "Sibling"
            ? l.kind === "Biological" && l.target === anchor.id
            : l.kind === "Marriage"),
      ),
  );
  const sibling = role === "Sibling";
  const valid =
    (!existing ? !!name.trim() : !!selected) &&
    (!sibling || parents.length > 0);
  function pickRole(r: Relation) {
    if (r === role) return;
    choose(r);
    fail("");
    pick([]);
    setKind("Biological");
    if (!existing && r === "Parent" && biological.length === 1)
      genderSet(
        people.find((p) => p.id === biological[0].source)?.gender === "Male"
          ? "Female"
          : "Male",
      );
  }
  async function save(form: HTMLFormElement) {
    if (!valid || busy) return;
    const edges = makeLinks(anchor.id, existing ? id : "self", role, {
      state,
      start,
      end,
      parents,
      kind,
    });
    const subject = previous ? anchor : selected;
    if (existing && subject) {
      const ok = await run({
        op: "relationships",
        id: subject.id,
        updated: subject.updated,
        previous,
        links: edges,
      });
      if (ok) {
        target.reveal?.(anchor.id, sibling ? parents : []);
        back();
      }
    } else if (!existing) {
      const fields = new FormData(form);
      const ok = await run({
        op: "save",
        anchor: { id: anchor.id, updated: anchor.updated },
        profile: { ...blank(), name: name.trim(), gender },
        links: edges,
        ...(access && can(data, "Member accounts")
          ? {
              account: {
                username: fields.get("username"),
                password: fields.get("password"),
              },
            }
          : {}),
      });
      if (ok) {
        target.reveal?.(anchor.id, sibling ? parents : []);
        back();
      }
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void save(e.currentTarget);
      }}
    >
      {!previous && (
        <div className="relation-tabs" role="group" aria-label="Member source">
          {([false, true] as const).map((v) => (
            <button
              type="button"
              key={String(v)}
              aria-pressed={existing === v}
              onClick={() => {
                if (v === existing) return;
                link(v);
                account(false);
                fail("");
                pick([]);
                select("");
                search("");
              }}
            >
              {v ? <Link2 /> : <UserPlus />}
              {v ? "Connect existing" : "Create new"}
            </button>
          ))}
        </div>
      )}
      <div className="stack tight">
        <strong>Relationship to {anchor.name}</strong>
        <div className="relation-roles" role="group" aria-label="Relationship">
          {roles
            .filter((r) => !previous || r !== "Sibling")
            .map((r) => (
              <button
                type="button"
                key={r}
                aria-pressed={role === r}
                onClick={() => pickRole(r)}
              >
                {r}
              </button>
            ))}
        </div>
      </div>
      {existing ? (
        <div className="stack tight">
          {selected ? (
            <div className="bar">
              <PersonRow
                person={selected}
                caption={
                  selected.gender +
                  " · " +
                  (selected.born || selected.id.slice(0, 8))
                }
              />
              <button
                type="button"
                onClick={() => {
                  pick([]);
                  select("");
                  search("");
                }}
              >
                Change member
              </button>
            </div>
          ) : (
            <>
              <label className="search">
                <Search />
                <input
                  type="search"
                  placeholder="Search by name or member ID"
                  aria-label="Search relatives"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="relation-picker">
                {candidates.map((p) => (
                  <button
                    className="link"
                    type="button"
                    key={p.id}
                    onClick={() => {
                      select(p.id);
                      fail("");
                      pick([]);
                    }}
                  >
                    <PersonRow
                      person={p}
                      caption={[p.gender, p.born, p.id.slice(0, 8)]
                        .filter(Boolean)
                        .join(" · ")}
                    />
                    <ChevronRight />
                  </button>
                ))}
                {!candidates.length && (
                  <small>
                    No matching members. Try another name or create a new
                    record.
                  </small>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="relative-inputs">
          <label>
            Full name
            <input
              required
              maxLength={120}
              autoComplete="off"
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <label>
            Gender
            <select
              value={gender}
              onChange={(e) => genderSet(e.target.value as Member["gender"])}
            >
              <option>Male</option>
              <option>Female</option>
            </select>
          </label>
        </div>
      )}
      {sibling ? (
        <div className="stack tight">
          <strong>Shared biological parents</strong>
          {parentChoices.length ? (
            parentChoices.map((p) => (
              <label key={p.id} className="check">
                <input
                  type="checkbox"
                  checked={parents.includes(p.id)}
                  onChange={(e) =>
                    pick(
                      e.target.checked
                        ? [...parents, p.id]
                        : parents.filter((k) => k !== p.id),
                    )
                  }
                />
                {p.name}
              </label>
            ))
          ) : (
            <p>
              Add a biological parent to {anchor.name} first. Siblings are
              connected through a shared parent.
            </p>
          )}
        </div>
      ) : role === "Spouse" ? (
        <details open={!!previous || state !== "Married"}>
          <summary>Marriage details · {state}</summary>
          <div className="stack tight">
            <label>
              Marriage status
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value as Edge["state"]);
                  until("");
                }}
              >
                {states.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <DateField label="Marriage date" value={start} set={date} />
            {state !== "Married" && (
              <DateField label="End date" value={end} set={until} />
            )}
          </div>
        </details>
      ) : (
        <div className="stack tight">
          {!previous && role === "Child" && parentChoices.length > 0 && (
            <label>
              Other parent (optional)
              <select
                value={parents[0] || ""}
                onChange={(e) => pick(e.target.value ? [e.target.value] : [])}
              >
                <option value="">Only link to {anchor.name}</option>
                {parentChoices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <details open={!!previous}>
            <summary>Relationship type · {kind}</summary>
            <label>
              Parent link type
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Edge["kind"])}
              >
                {kinds.slice(0, 3).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </details>
        </div>
      )}
      {!existing && can(data, "Member accounts") && (
        <AccessToggle
          enabled={access}
          set={account}
          name={name}
          people={data.people}
        />
      )}
      <div className="bar relative-footer">
        {previous ? (
          <button
            className="link danger"
            type="button"
            disabled={busy}
            onClick={remove}
          >
            <Unlink />
            Remove link
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={back}>
            Cancel
          </button>
        )}
        <button className="primary" disabled={busy || !valid}>
          {busy
            ? "Saving…"
            : previous
              ? "Save connection"
              : existing
                ? "Connect member"
                : "Save relative"}
        </button>
      </div>
    </form>
  );
}
