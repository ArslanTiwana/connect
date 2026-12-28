"use client";
import { AccountFields, AccessToggle } from "./member-access";
import { connections } from "@/lib/registry-tools";
import { useState } from "react";
import {
  Plus,
  Search,
  Download,
  Network,
  Pencil,
  Archive,
  Users,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Link2,
  FileText,
  Trash2,
  KeyRound,
  Printer,
} from "lucide-react";
import {
  blank,
  displayDate,
  descendants,
  access,
  kinds,
  states,
  type Profile,
  type Member,
  type Edge,
} from "@/lib/registry";
import {
  Title,
  DateField,
  Username,
  Avatar,
  Modal,
  form,
  can,
  fileUrl,
  readFile,
  type Controls,
} from "./ui";
export { Tree } from "./tree";
function Status({ p }: { p: Member }) {
  return (
    <span className={"pill " + (!p.archived && !p.deceased ? "success" : "")}>
      {p.archived ? "Archived" : p.deceased ? "Deceased" : "Living"}
    </span>
  );
}
function Account({
  p,
  data,
  close,
  run,
  busy,
}: Controls & { p: Member; close: () => void }) {
  const [reset, setReset] = useState(false);
  const [active, allow] = useState(p.account?.active ?? true);
  const [review, setReview] = useState<string[]>([]);
  const [username, edit] = useState(p.account?.username ?? "");
  const changed =
    !p.account ||
    reset ||
    active !== p.account.active ||
    username.trim().toLowerCase() !== p.account.username;
  return (
    <Modal
      title={p.account ? "Manage account" : "Create account"}
      close={close}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const b = form(e.currentTarget);
          if (p.account && !review.length) {
            const changes: string[] = [];
            const u = String(b.username).trim().toLowerCase();
            if (u !== p.account.username)
              changes.push("Change username to " + u);
            if (reset) changes.push("Reset password");
            if (active !== p.account.active)
              changes.push(active ? "Reactivate account" : "Suspend access");
            if (changes.length) setReview(changes);
            return;
          }
          if (
            await run({
              op: "account",
              expected: p.account,
              id: p.id,
              ...b,
              active,
              createOnly: !p.account,
            })
          )
            close();
        }}
      >
        <div className="bar">
          <strong>{p.name}</strong>
          <Status p={p} />
        </div>
        {p.deceased && (
          <p className="notice">
            This member is recorded as deceased. Administration decides whether
            access stays active.
          </p>
        )}
        <div hidden={!!review.length}>
          <div className="stack">
            {p.account ? (
              <>
                <Username value={p.account.username} onEdit={edit} />
                <label className="access-toggle">
                  <span>Reset password</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={reset}
                    onChange={(e) => setReset(e.target.checked)}
                  />
                </label>
                {reset && (
                  <AccountFields reset name={p.name} people={data.people} />
                )}
              </>
            ) : (
              <AccountFields name={p.name} people={data.people} />
            )}
            <label className="access-toggle">
              <span>Allow sign-in</span>
              <input
                role="switch"
                type="checkbox"
                checked={active}
                onChange={(e) => allow(e.target.checked)}
              />
            </label>
            {!active && (
              <small>
                The family record will stay in the registry. This member cannot
                sign in until access is restored.
              </small>
            )}
          </div>
        </div>
        {review.length > 0 && (
          <>
            <h2>
              {review.length === 1 ? review[0] + "?" : "Confirm access changes"}
            </h2>
            {review.length > 1 && (
              <ul>
                {review.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            <p>
              {!active || p.account?.active
                ? "This will sign the member out on all devices."
                : "The member will be able to sign in again."}{" "}
              Their family record and relationships will stay unchanged.
            </p>
          </>
        )}
        <div className="bar">
          {review.length > 0 && (
            <button type="button" disabled={busy} onClick={() => setReview([])}>
              Back
            </button>
          )}
          <button disabled={busy || !changed} className="primary">
            {review.length
              ? "Confirm changes"
              : p.account
                ? "Review changes"
                : "Create account"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function Directory(c: Controls & { tab: string; filter?: string }) {
  const { data, go, run, tab, busy } = c,
    accounts = tab === "accounts",
    archive = tab === "archives";
  const [q, Q] = useState(""),
    [status, S] = useState(
      c.filter === "unlinked"
        ? "No connections"
        : c.filter === "single"
          ? "One biological parent"
          : c.filter === "unregistered"
            ? "No account"
            : "",
    ),
    [branch, B] = useState(""),
    [page, P] = useState(0),
    [edit, E] = useState<Member>(),
    [sheet, H] = useState<string[][]>(),
    [exporting, X] = useState(false);
  const coverage = connections(data.people, data.links);
  const group = branch ? descendants(branch, data.links) : null;
  const people = data.people.filter(
    (p) =>
      p.archived === archive &&
      (!group || group.has(p.id)) &&
      [p.name, p.account?.username, p.id]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (!status ||
        (status === "No connections" && !coverage.linked.has(p.id)) ||
        (status === "One biological parent" &&
          coverage.parents.get(p.id) === 1) ||
        status ===
          (accounts
            ? !p.account
              ? "No account"
              : p.account.active
                ? "Active"
                : "Suspended"
            : p.deceased
              ? "Deceased"
              : "Living")),
  );
  const pages = Math.max(1, Math.ceil(people.length / 12)),
    current = Math.min(page, pages - 1);
  const visible = people.slice(current * 12, current * 12 + 12);
  return (
    <>
      <Title
        title={
          accounts
            ? "Member accounts"
            : archive
              ? "Archived records"
              : "Family registry"
        }
      >
        {!accounts && can(data, "Exports") && (
          <button disabled={!people.length} onClick={() => X(true)}>
            <Download />
            Export
          </button>
        )}
        {!archive && !accounts && (
          <button className="primary" onClick={() => go("new")}>
            <Plus />
            Add member
          </button>
        )}
      </Title>
      {!accounts && (
        <div className="row tabs">
          <button aria-current={!archive} onClick={() => go("registry")}>
            Members
          </button>
          <button aria-current={archive} onClick={() => go("archives")}>
            <Archive />
            Archived
          </button>
          <button onClick={() => go("tree")}>
            <Network />
            Tree view
          </button>
        </div>
      )}
      <div className="table">
        <div className="filters">
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label="Search members"
              placeholder={
                accounts
                  ? "Search by name or username"
                  : "Search by name or member ID"
              }
              value={q}
              onChange={(e) => {
                Q(e.target.value);
                P(0);
              }}
            />
          </label>
          <select
            aria-label="Branch"
            value={branch}
            onChange={(e) => {
              B(e.target.value);
              P(0);
            }}
          >
            <option value="">All branches</option>
            {data.people
              .filter((p) => p.founder && !p.archived)
              .map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => {
              S(e.target.value);
              P(0);
            }}
          >
            <option value="">All statuses</option>
            {(accounts
              ? ["No account", "Active", "Suspended"]
              : [
                  "Living",
                  "Deceased",
                  ...(archive
                    ? []
                    : ["No connections", "One biological parent"]),
                ]
            ).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {!visible.length ? (
          <div className="empty">
            <Users size={32} />
            <h2>
              {q || branch || status
                ? "No matches"
                : archive
                  ? "No archived records"
                  : "No members yet"}
            </h2>
            <p>
              {q || branch || status
                ? "Try another name or filter."
                : archive
                  ? "Archived records will appear here."
                  : "Start with a founding ancestor or any family member."}
            </p>
          </div>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>{accounts ? "Username" : "Born"}</th>
                  <th>{accounts ? "Access" : "Status"}</th>
                  {!accounts && <th>Parents</th>}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button
                        className="link"
                        onClick={() => go("member/" + p.id)}
                      >
                        <Avatar p={p} />
                        <span>
                          {p.name}
                          <small>
                            {p.gender}
                            {p.founder ? " / Founder" : ""}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      {accounts
                        ? p.account?.username || "—"
                        : displayDate(p.born)}
                    </td>
                    <td>
                      {accounts ? (
                        !p.account ? (
                          "No account"
                        ) : p.account.active ? (
                          "Active"
                        ) : (
                          "Suspended"
                        )
                      ) : (
                        <Status p={p} />
                      )}
                    </td>
                    {!accounts && (
                      <td>
                        {data.links
                          .filter(
                            (l) => l.target === p.id && l.kind !== "Marriage",
                          )
                          .map(
                            (l) =>
                              data.people.find((v) => v.id === l.source)?.name,
                          )
                          .join(", ") || "—"}
                      </td>
                    )}
                    <td>
                      {accounts ? (
                        <button onClick={() => E(p)}>
                          {p.account ? "Manage" : "Create account"}
                        </button>
                      ) : archive ? (
                        <button onClick={() => go("member/" + p.id)}>
                          View
                        </button>
                      ) : (
                        <div className="row relative-actions">
                          <button
                            className="add-relative"
                            onClick={() => c.relatives(p.id, "add")}
                          >
                            <UserPlus />
                            Add relative
                          </button>
                          <button
                            className="icon"
                            title="Manage connections"
                            aria-label={"Manage connections for " + p.name}
                            onClick={() => c.relatives(p.id, "manage")}
                          >
                            <Link2 />
                          </button>
                          <button
                            className="icon"
                            title="Edit member"
                            aria-label={"Edit " + p.name}
                            onClick={() => go("edit/" + p.id)}
                          >
                            <Pencil />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="bar pager">
          <small>
            {people.length} {people.length === 1 ? "record" : "records"}
          </small>
          <div className="row">
            <button
              aria-label="Previous page"
              disabled={!current}
              className="icon"
              onClick={() => P(current - 1)}
            >
              <ChevronLeft />
            </button>
            {current + 1} / {pages}
            <button
              aria-label="Next page"
              disabled={current + 1 >= pages}
              className="icon"
              onClick={() => P(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      {edit && <Account {...c} p={edit} close={() => E(undefined)} />}
      {exporting && (
        <Modal title="Export family records" close={() => X(false)}>
          <p>
            Export {people.length} filtered records. Restricted names and
            details are masked. Contact information and documents are excluded.
          </p>
          <div className="row">
            {["xlsx", "pdf"].map((format) => (
              <button
                disabled={busy}
                key={format}
                onClick={async () => {
                  const r = await run({
                    op: "export",
                    format,
                    ids: people.map((p) => p.id),
                  });
                  if (r) {
                    X(false);
                    H(r.rows);
                  }
                }}
              >
                {format === "xlsx" ? "Excel workbook" : "PDF / print preview"}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {sheet && (
        <section className="printout">
          <div className="bar">
            <h2>Family registry</h2>
            <button onClick={() => window.print()}>
              <Printer />
              Print / Save PDF
            </button>
            <button onClick={() => H(undefined)}>Close</button>
          </div>
          <table>
            <tbody>
              {sheet.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
function SelectPeople({
  people,
  values,
  set,
}: {
  people: Member[];
  values: string[];
  set: (v: string[]) => void;
}) {
  return (
    <div className="stack tight">
      <select
        value=""
        aria-label="Add viewer"
        onChange={(e) => {
          if (e.target.value) set([...values, e.target.value]);
        }}
      >
        <option value="">Add viewer</option>
        {people
          .filter((p) => !values.includes(p.id))
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
      </select>
      <div className="row">
        {values.map((id) => (
          <button
            type="button"
            key={id}
            onClick={() => set(values.filter((x) => x !== id))}
          >
            {people.find((p) => p.id === id)?.name || "Archived"} ×
          </button>
        ))}
      </div>
    </div>
  );
}
export function Editor({
  data,
  member: m,
  go,
  run,
  busy,
}: Controls & { member?: Member }) {
  const [p, S] = useState<Profile>(m || blank()),
    [create, C] = useState(false),
    [term, Q] = useState("");
  const people = data.people.filter((v) => !v.archived && v.id !== m?.id);
  const self = m?.id || "self";
  const [edges, L] = useState<Edge[]>(
    data.links.filter(
      (l) =>
        [l.source, l.target].includes(self) &&
        people.some((v) => v.id === l.source || v.id === l.target),
    ),
  );
  function change(v: Partial<Profile>) {
    S({ ...p, ...v });
  }
  function patch(i: number, v: Partial<Edge>) {
    L(edges.map((l, j) => (j === i ? { ...l, ...v } : l)));
  }
  function add(kind: "Parent" | "Child" | "Spouse") {
    L([
      ...edges,
      {
        source: kind === "Parent" ? "" : self,
        target: kind === "Parent" ? self : "",
        kind: kind === "Spouse" ? "Marriage" : "Biological",
        state: kind === "Spouse" ? "Married" : "",
        start: "",
        end: "",
      },
    ]);
  }
  const fields = (
    keys: ("phone" | "email" | "address" | "occupation" | "education")[],
  ) =>
    keys.map((k) => (
      <label key={k}>
        {k[0].toUpperCase() + k.slice(1)}
        <input
          type={k === "email" ? "email" : "text"}
          value={p[k]}
          onChange={(e) => change({ [k]: e.target.value })}
        />
      </label>
    ));
  return (
    <>
      <Title title={m ? "Edit member" : "New family member"} />
      <form
        className="stack editor"
        onSubmit={async (e) => {
          e.preventDefault();
          const b = form(e.currentTarget);
          await run(
            {
              op: "save",
              profile: p,
              links: edges,
              id: m?.id,
              updated: m?.updated,
              ...(create ? { account: b } : {}),
            },
            "saved",
          );
        }}
      >
        <section className="panel stack">
          <h2>Personal details</h2>
          <div className="fields">
            <label>
              Full name
              <input
                required
                maxLength={120}
                value={p.name}
                onChange={(e) => change({ name: e.target.value })}
              />
            </label>
            <label>
              Gender
              <select
                value={p.gender}
                onChange={(e) =>
                  change({ gender: e.target.value as Profile["gender"] })
                }
              >
                <option>Male</option>
                <option>Female</option>
              </select>
            </label>
            <DateField
              label="Date of birth"
              value={p.born}
              set={(born) => change({ born })}
            />
            <label>
              Life status
              <select
                value={p.deceased ? "Deceased" : "Living"}
                onChange={(e) =>
                  change({ deceased: e.target.value === "Deceased" })
                }
              >
                <option>Living</option>
                <option>Deceased</option>
              </select>
            </label>
            {p.deceased && (
              <DateField
                label="Date of death"
                value={p.died}
                set={(died) => change({ died })}
              />
            )}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={p.founder}
              onChange={(e) => change({ founder: e.target.checked })}
            />
            Founding ancestor of a branch
          </label>
          <label>
            Biography
            <textarea
              rows={3}
              maxLength={4000}
              value={p.bio}
              onChange={(e) => change({ bio: e.target.value })}
            />
          </label>
          <div className="fields">
            {fields(["phone", "email", "address", "occupation", "education"])}
          </div>
        </section>
        <section className="panel stack">
          <h2>Relationships</h2>
          <p>
            Link existing people. Leave unknown relatives unlinked. Parents and
            children appear on both records.
          </p>
          {!!edges.length && (
            <input
              type="search"
              aria-label="Filter relatives"
              placeholder="Filter names in the lists below"
              value={term}
              onChange={(e) => Q(e.target.value)}
            />
          )}
          {edges.map((l, i) => {
            const marriage = l.kind === "Marriage",
              parent = l.target === self,
              other = parent ? l.source : l.target;
            return (
              <div className="relation" key={i + "-" + other + "-" + parent}>
                <div className="fields">
                  <label>
                    {marriage ? "Spouse" : parent ? "Parent" : "Child"}
                    <select
                      required
                      value={other}
                      onChange={(e) =>
                        patch(
                          i,
                          parent
                            ? { source: e.target.value }
                            : { target: e.target.value },
                        )
                      }
                    >
                      <option value="">Choose member</option>
                      {people
                        .filter(
                          (x) =>
                            x.id === other ||
                            x.name.toLowerCase().includes(term.toLowerCase()),
                        )
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name} / {x.gender} / {x.born || x.id.slice(0, 6)}
                          </option>
                        ))}
                    </select>
                  </label>
                  {marriage ? (
                    <label>
                      Marriage status
                      <select
                        value={l.state}
                        onChange={(e) =>
                          patch(i, {
                            state: e.target.value as Edge["state"],
                            end: "",
                          })
                        }
                      >
                        {states.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label>
                      Relationship type
                      <select
                        value={l.kind}
                        onChange={(e) =>
                          patch(i, { kind: e.target.value as Edge["kind"] })
                        }
                      >
                        {kinds.slice(0, 3).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {marriage && (
                    <DateField
                      label="Marriage date"
                      value={l.start}
                      set={(start) => patch(i, { start })}
                    />
                  )}
                  {marriage && l.state !== "Married" && (
                    <DateField
                      label="End date"
                      value={l.end}
                      set={(end) => patch(i, { end })}
                    />
                  )}
                </div>
                <button
                  type="button"
                  className="link danger"
                  onClick={() => L(edges.filter((_, j) => i !== j))}
                >
                  Remove link
                </button>
              </div>
            );
          })}
          <div className="row">
            {(["Parent", "Spouse", "Child"] as const).map((k) => (
              <button
                key={k}
                type="button"
                disabled={!people.length}
                onClick={() => add(k)}
              >
                <Plus />
                {k}
              </button>
            ))}
          </div>
        </section>
        <section className="panel stack">
          <h2>Privacy</h2>
          {p.gender === "Female" && (
            <>
              <label className="check">
                <input
                  type="checkbox"
                  checked={p.visible}
                  onChange={(e) => change({ visible: e.target.checked })}
                />
                Show name and photograph to the whole biradari
              </label>
              {!p.visible && (
                <>
                  <p>
                    Family policy applies. Allow additional relatives below.
                  </p>
                  <SelectPeople
                    people={people}
                    values={p.extra}
                    set={(extra) => change({ extra })}
                  />
                </>
              )}
            </>
          )}
          <div className="fields">
            {(["phone", "email", "address"] as const).map((k) => {
              const v = p.contact[k];
              return (
                <div className="stack tight" key={k}>
                  <label>
                    Who can see the {k}?
                    <select
                      value={v.mode}
                      onChange={(e) =>
                        change({
                          contact: {
                            ...p.contact,
                            [k]: { mode: e.target.value, selected: [] },
                          },
                        })
                      }
                    >
                      {access.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  {v.mode === "Selected members" && (
                    <SelectPeople
                      people={people}
                      values={v.selected}
                      set={(selected) =>
                        change({
                          contact: { ...p.contact, [k]: { ...v, selected } },
                        })
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
        {can(data, "Member accounts") && !m?.account && (
          <section className="panel stack">
            <h2>Member access</h2>
            <AccessToggle
              enabled={create}
              set={C}
              name={p.name}
              people={data.people}
            />
          </section>
        )}
        <div className="save row">
          <button
            type="button"
            onClick={() => go(m ? "member/" + m.id : "registry")}
          >
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : m ? "Save changes" : "Save member"}
          </button>
        </div>
      </form>
    </>
  );
}

export function Details(c: Controls & { member: Member }) {
  const { member: p, go, busy, run, data, fail } = c,
    [manage, M] = useState(false),
    [life, L] = useState(false);
  const related = data.links.filter((l) => [l.source, l.target].includes(p.id));
  const docs = can(data, "Documents");
  async function upload(f: File, photo: boolean) {
    try {
      const data = (await readFile(f)).split(",")[1];
      await run({ op: "file", photo, id: p.id, data, name: f.name });
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <>
      <Title title={p.name}>
        {!p.archived && (
          <>
            <button onClick={() => c.relatives(p.id, "add")}>
              <UserPlus />
              Add relative
            </button>
            <button onClick={() => go("tree/" + p.id)}>
              <Network />
              Tree view
            </button>
            <button className="primary" onClick={() => go("edit/" + p.id)}>
              <Pencil />
              Edit member
            </button>
          </>
        )}
      </Title>
      <div className="stack">
        <section className="panel stack">
          <div className="row">
            <Avatar p={p} />
            <Status p={p} />
            {p.gender}
            {p.founder && <span className="pill">Founder</span>}
          </div>
          {p.bio && <p>{p.bio}</p>}
          <div className="fields">
            {Object.entries({
              "Member ID": p.id,
              Birth: displayDate(p.born),
              ...(p.deceased ? { Death: displayDate(p.died) } : {}),
              Occupation: p.occupation,
              Education: p.education,
              Phone: p.phone,
              Email: p.email,
              Address: p.address,
              "Name and photograph":
                p.gender === "Female" && !p.visible
                  ? "Family policy applies"
                  : "Biradari",
            }).map(
              ([k, v]) =>
                v && (
                  <div key={k}>
                    <small>{k}</small>
                    {v}
                  </div>
                ),
            )}
          </div>
        </section>
        <section className="panel stack">
          <div className="bar">
            <h2>Relationships & life events</h2>
            {!p.archived && (
              <div className="row">
                <button onClick={() => L(true)}>Life events</button>
                <button onClick={() => c.relatives(p.id, "manage")}>
                  <Link2 />
                  Manage connections
                </button>
              </div>
            )}
          </div>
          <p>Birth — {displayDate(p.born)}</p>
          {related.map((l, i) => {
            const out = l.source === p.id,
              r = data.people.find(
                (v) => v.id === (out ? l.target : l.source),
              )!;
            return (
              <div className="bar" key={i}>
                <button className="link" onClick={() => go("member/" + r.id)}>
                  <Avatar p={r} />
                  {r.name}
                  {r.archived ? " (archived)" : ""}
                </button>
                <span>
                  {l.kind === "Marriage"
                    ? l.state +
                      " / " +
                      displayDate(l.start) +
                      (l.end ? " – " + displayDate(l.end) : "")
                    : l.kind +
                      " " +
                      (out
                        ? "child"
                        : r.gender === "Female"
                          ? "mother"
                          : "father")}
                </span>
              </div>
            );
          })}
          {p.deceased && <p>Death — {displayDate(p.died)}</p>}
        </section>
        {can(data, "Member accounts") && (
          <section className="panel bar">
            <div>
              <h2>Member account</h2>
              <p>
                {p.account
                  ? p.account.username +
                    " / " +
                    (p.archived
                      ? "Archived"
                      : p.account.active
                        ? "Active"
                        : "Suspended")
                  : "No account"}
              </p>
            </div>
            {!p.archived && (
              <button onClick={() => M(true)}>
                <KeyRound />
                {p.account ? "Manage access" : "Create account"}
              </button>
            )}
          </section>
        )}
        <section className="panel stack">
          <h2>{docs ? "Photograph & restricted documents" : "Photograph"}</h2>
          {p.files.map((f) => (
            <div key={f.id} className="bar">
              <a
                className="link"
                href={fileUrl(f.id)}
                target="_blank"
                rel="noreferrer"
              >
                <FileText />
                {f.photo ? "Profile photo" : f.name}
              </a>
              {!p.archived && (
                <button
                  disabled={busy}
                  className="icon danger"
                  aria-label="Remove attachment"
                  onClick={() => {
                    if (confirm("Permanently remove this attachment?"))
                      run({ op: "removeFile", id: p.id, file: f.id });
                  }}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          ))}
          {!p.archived && (
            <>
              <p>
                JPEG or PNG up to 2 MB
                {docs ? ". Documents also accept PDF." : "."}
              </p>
              <div className="row">
                {(docs ? [true, false] : [true]).map((photo) => (
                  <label className="upload" key={String(photo)}>
                    {photo ? "Set profile photo" : "Attach document"}
                    <input
                      type="file"
                      disabled={busy}
                      accept={
                        photo
                          ? "image/jpeg,image/png"
                          : "image/jpeg,image/png,application/pdf"
                      }
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) upload(file, photo);
                        e.target.value = "";
                      }}
                    />
                  </label>
                ))}
              </div>
            </>
          )}
        </section>
        <div className="row">
          <button
            onClick={() => {
              if (
                confirm(
                  p.archived
                    ? "Restore this member and their previous account status?"
                    : "Archive this member? Access will be blocked and links preserved.",
                )
              )
                run(
                  { op: p.archived ? "restore" : "archive", id: p.id },
                  p.archived ? "registry" : "archives",
                );
            }}
            disabled={busy}
          >
            <Archive />
            {p.archived ? "Restore member" : "Archive member"}
          </button>
          {p.archived && data.me.owner && (
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                const value = prompt(
                  "Permanently delete this member, files, account and all links? Type the full name to confirm.",
                );
                if (value)
                  run({ op: "delete", id: p.id, confirm: value }, "archives");
              }}
            >
              Permanently delete
            </button>
          )}
        </div>
      </div>
      {life && (
        <Modal title="Life events" close={() => L(false)}>
          <div className="stack">
            <strong>{p.name}</strong>
            <button onClick={() => go("edit/" + p.id)}>
              Birth · {displayDate(p.born) || "Record date"}
            </button>
            <button
              onClick={() => {
                L(false);
                c.relatives(p.id, "manage");
              }}
            >
              Marriage or divorce
            </button>
            <button onClick={() => go("edit/" + p.id)}>
              {p.deceased ? "Death · " + displayDate(p.died) : "Record death"}
            </button>
            <small>
              Recording a death leaves account access unchanged. Use Member
              accounts to review sign-in separately.
            </small>
          </div>
        </Modal>
      )}
      {manage && <Account {...c} p={p} close={() => M(false)} />}
    </>
  );
}
