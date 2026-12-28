"use client";
import { useState, useEffect } from "react";
import { Plus, Pencil, ShieldCheck } from "lucide-react";
import { rights, relations, type Admin } from "@/lib/registry";
import {
  Title,
  Modal,
  Username,
  Password,
  Code,
  Checks,
  form,
  readFile,
  can,
  type Controls,
} from "./ui";
export function Manage({ data, run, busy }: Controls) {
  const [remove, confirmRemoval] = useState<Admin>();
  const [edit, E] = useState<Partial<Admin> | null>(null),
    [perms, S] = useState<string[]>([]);
  function start(a: Partial<Admin>) {
    E(a);
    S(a.rights || []);
  }
  return (
    <>
      <Title title="Administrators">
        <button className="primary" onClick={() => start({})}>
          <Plus />
          New administrator
        </button>
      </Title>
      <div className="table scroll">
        <table>
          <thead>
            <tr>
              <th>Administrator</th>
              <th>Permissions</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {data.admins.map((a) => (
              <tr key={a.id}>
                <td>
                  <strong>{a.name}</strong>
                  <p>@{a.username}</p>
                </td>
                <td>
                  {a.owner
                    ? "Super admin"
                    : a.rights.join(", ") || "Personal settings only"}
                </td>
                <td>{a.active ? "Active" : "Disabled"}</td>
                <td>
                  {!a.owner && (
                    <div className="row">
                      <button onClick={() => start(a)}>
                        <Pencil />
                        Edit
                      </button>
                      {a.active && (
                        <button onClick={() => confirmRemoval(a)}>
                          Remove
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {remove && (
        <Modal
          title="Remove administrator?"
          close={() => confirmRemoval(undefined)}
        >
          <div className="stack">
            <strong>
              {remove.name} · @{remove.username}
            </strong>
            <p>
              All permissions will be removed and active admin sessions will end
              immediately. The disabled account and activity history will
              remain.
            </p>
            <div className="row">
              <button disabled={busy} onClick={() => confirmRemoval(undefined)}>
                Cancel
              </button>
              <button
                disabled={busy}
                className="primary"
                onClick={async () => {
                  if (await run({ op: "removeAdmin", id: remove.id }))
                    confirmRemoval(undefined);
                }}
              >
                Remove access
              </button>
            </div>
          </div>
        </Modal>
      )}
      {edit && (
        <Modal
          title={edit.id ? "Edit administrator" : "New administrator"}
          close={() => E(null)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const b = form(e.currentTarget);
              if (
                edit.active &&
                !b.active &&
                !confirm("Disable this administrator and end their sessions?")
              )
                return;
              if (
                await run({
                  op: "admin",
                  id: edit.id,
                  ...b,
                  rights: perms,
                  active: !!b.active,
                })
              )
                E(null);
            }}
          >
            <label>
              Full name
              <input name="name" required defaultValue={edit.name} />
            </label>
            <Username value={edit.username} />
            <Password
              optional={!!edit.id}
              label={edit.id ? "New password (optional)" : "Initial password"}
            />
            <h3>Module permissions</h3>
            <p>
              Registry access includes private names, photographs and contact
              details. Grant it only to trusted record keepers.
            </p>
            <Checks
              options={rights.filter(
                (k) =>
                  ![
                    "Member accounts",
                    "Documents",
                    "Exports",
                    "Activity log",
                  ].includes(k),
              )}
              values={perms}
              set={S}
            />
            <h3>Other permissions</h3>
            <Checks
              options={[
                "Member accounts",
                "Documents",
                "Exports",
                "Activity log",
              ]}
              values={perms}
              set={S}
            />
            <small>
              Registry is required for member accounts, documents and elections.
              Exports also require access to the report’s module.
            </small>
            {data.family.disabled.some((k) => perms.includes(k)) && (
              <small>
                Paused for the family ·{" "}
                {data.family.disabled
                  .filter((k) => perms.includes(k))
                  .join(", ")}
              </small>
            )}
            <label className="check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={edit.active ?? true}
              />
              Allow sign-in
            </label>
            <button className="primary" disabled={busy}>
              Save administrator
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function SettingsForm({
  data,
  run,
  busy,
  fail,
  section,
  go,
}: Controls & { section?: string }) {
  const f = data.family,
    [policy, P] = useState(f.policy),
    [disabled, D] = useState(f.disabled),
    [logo, L] = useState(f.logo),
    [pending, review] = useState<Record<string, unknown>>();
  const added = disabled.filter((k) => !f.disabled.includes(k));
  const focus = ["modules", "policy", "branding"].includes(section || "")
    ? section
    : "";
  return (
    <>
      <Title title="Family settings">
        <button onClick={() => go("super")}>Super admin</button>
      </Title>
      <form
        className="stack panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const action = {
            op: "settings",
            name: f.name,
            ...form(e.currentTarget),
            policy,
            disabled,
            logo,
          };
          if (added.length) review(action);
          else await run(action);
        }}
      >
        {(!focus || focus === "branding") && (
          <>
            <h2>Branding</h2>
            <label>
              Family name
              <input
                required
                name="name"
                defaultValue={f.name}
                maxLength={120}
              />
            </label>
            <label>
              Logo (JPEG or PNG, up to 140 KB)
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file)
                    try {
                      L(await readFile(file, 140000));
                    } catch (err) {
                      fail((err as Error).message);
                    }
                }}
              />
            </label>
            {logo && (
              <div className="row">
                <span
                  className="mark"
                  style={{ backgroundImage: "url(" + logo + ")" }}
                />
                <button type="button" onClick={() => L(null)}>
                  Remove logo
                </button>
              </div>
            )}
          </>
        )}
        {(!focus || focus === "policy") && (
          <>
            <h2>Default identity policy</h2>
            <p>
              Choose who can see a woman’s name and photo by default. These
              relationships also apply to contacts shared with close relatives.
              Only biological relatives and current spouses qualify
              automatically. Members can add individual exceptions for their
              identity without sharing contact details.
            </p>
            <Checks options={relations} values={policy} set={P} />
          </>
        )}
        {(!focus || focus === "modules") && (
          <>
            <h2>Module availability</h2>
            <p>
              Switch a module off to pause access for the family. Your records
              and staff assignments will be kept.
            </p>
            <div className="module-grid">
              {rights.map((k) => {
                const paused = disabled.includes(k);
                const blocked =
                  disabled.includes("Registry") &&
                  ["Member accounts", "Documents", "Elections"].includes(k);
                return (
                  <label className="access-toggle" key={k}>
                    <span>
                      {k}
                      <small>
                        {blocked
                          ? "Registry is paused"
                          : paused
                            ? "Paused"
                            : "Enabled"}
                      </small>
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={k}
                      checked={!paused}
                      onChange={() =>
                        D(
                          paused
                            ? disabled.filter((x) => x !== k)
                            : [...disabled, k],
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
          </>
        )}
        <div className="row">
          <button disabled={busy} className="primary">
            Save settings
          </button>
        </div>
      </form>
      {pending && (
        <Modal
          title="Disable selected modules?"
          close={() => review(undefined)}
        >
          <div className="stack">
            <strong>{added.join(", ")}</strong>
            <p>
              {added.some((k) => k === "Registry" || k === "Member accounts")
                ? "Member sign-in will be blocked. Access to dependent tools will also pause."
                : "The selected features will be unavailable until you enable them again."}
            </p>
            <div className="row">
              <button disabled={busy} onClick={() => review(undefined)}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={async () => {
                  if (await run(pending)) review(undefined);
                }}
              >
                Disable modules
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Events({ data }: Controls) {
  const [q, Q] = useState(""),
    [page, P] = useState(0),
    [seq, reload] = useState(0);
  type RecordRow = (typeof data.events)[number];
  const [result, R] = useState<{ rows: RecordRow[]; more: boolean }>(),
    [detail, open] = useState<RecordRow>(),
    [error, E] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const res = await fetch(
            "/api/v1/admin?activity=" + encodeURIComponent(q) + "&page=" + page,
            { cache: "no-store", signal: controller.signal },
          );
          if (res.status === 401) {
            location.reload();
            return;
          }
          if (!res.ok) throw Error();
          const response = await res.json();
          if (!controller.signal.aborted) R(response);
        } catch {
          if (!controller.signal.aborted)
            E("Unable to load activity. Refresh and try again.");
        }
      },
      q ? 220 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, page, seq]);
  function change(n: number) {
    R(undefined);
    P(n);
    E("");
    open(undefined);
    reload((i) => i + 1);
  }
  const date = (at: string) =>
    new Date(at).toLocaleString("en-GB", {
      timeZone: "Asia/Karachi",
      dateStyle: "medium",
      timeStyle: "medium",
    });
  return (
    <div className="stack">
      <div className="bar">
        <p>
          {can(data, "Activity log")
            ? "Administrative actions within your permissions"
            : "Your administrative actions"}
        </p>
        <button onClick={() => change(0)}>Refresh</button>
      </div>
      <input
        type="search"
        aria-label="Search activity"
        placeholder="Search by action, administrator or record"
        value={q}
        maxLength={120}
        onChange={(e) => {
          Q(e.target.value);
          change(0);
        }}
      />
      {error ? (
        <p role="alert">{error}</p>
      ) : !result ? (
        <p role="status">Loading activity…</p>
      ) : (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Administrator</th>
                  <th>Time (PKT)</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <strong>{r.event}</strong>
                    </td>
                    <td>{r.actor}</td>
                    <td>{date(r.at)}</td>
                    <td>
                      <button onClick={() => open(r)}>View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!result.rows.length && <p>No matching activity.</p>}
          <div className="bar">
            <small>Page {page + 1}</small>
            <div className="row">
              <button disabled={!page} onClick={() => change(page - 1)}>
                Previous
              </button>
              <button disabled={!result.more} onClick={() => change(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </>
      )}
      {detail && (
        <Modal title="Change details" close={() => open(undefined)}>
          <div className="stack">
            <strong>{detail.event}</strong>
            <p>
              {detail.actor} · {date(detail.at)} PKT
            </p>
            {detail.subject && (
              <div>
                <small>Record</small>
                <p>{detail.subject}</p>
              </div>
            )}
            {!!detail.fields.length && (
              <div className="notice">
                {detail.fields.map((field, i) => (
                  <p key={i}>{field}</p>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
export function Security({ data, run, busy }: Controls) {
  const [secret, S] = useState(""),
    mfa = data.me.mfa;
  return (
    <>
      <Title title="My security" />
      <div className="stack narrow">
        <form
          className="stack panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (await run({ op: "security", ...form(f) })) f.reset();
          }}
        >
          <h2>Change password</h2>
          <Password label="Current password" current field="current" />
          <Password label="New password" />
          <button className="primary" disabled={busy}>
            Update password
          </button>
        </form>
        <form
          className="stack panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const res = await run({
              op: mfa ? "disableOtp" : secret ? "verify" : "enroll",
              ...form(f),
            });
            if (res) {
              S(res.secret || "");
              f.reset();
            }
          }}
        >
          <h2>
            <ShieldCheck /> Two-factor authentication
          </h2>
          <p>
            {mfa
              ? "An authenticator code is required at sign-in."
              : "Use an authenticator app for added protection."}
          </p>
          {!secret ? (
            <Password current field="current" label="Current password" />
          ) : (
            <>
              <p>
                Enter this setup key in your authenticator app using a
                time-based code, then enter its six digits below.
              </p>
              <code>{secret}</code>
            </>
          )}
          {(mfa || secret) && <Code />}
          <button disabled={busy}>
            {mfa
              ? "Disable two-factor authentication"
              : secret
                ? "Verify and enable"
                : "Set up authenticator"}
          </button>
        </form>
      </div>
    </>
  );
}
