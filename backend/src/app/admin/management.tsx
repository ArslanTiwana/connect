"use client";
import { useState } from "react";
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
      <div className="table">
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
                    <button onClick={() => start(a)}>
                      <Pencil />
                      Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
            <Checks options={rights} values={perms} set={S} />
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
export function SettingsForm({ data, run, busy, fail }: Controls) {
  const f = data.family,
    [policy, P] = useState(f.policy),
    [disabled, D] = useState(f.disabled),
    [logo, L] = useState(f.logo);
  return (
    <>
      <Title title="Family settings" />
      <form
        className="stack panel"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            disabled.length &&
            !confirm(
              "Disable the selected modules for this family? Disabling Registry or Member accounts also blocks member sign-in.",
            )
          )
            return;
          await run({
            op: "settings",
            ...form(e.currentTarget),
            policy,
            disabled,
            logo,
          });
        }}
      >
        <h2>Branding</h2>
        <label>
          Family name
          <input required name="name" defaultValue={f.name} maxLength={120} />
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
        <hr />
        <h2>Default identity policy</h2>
        <p>
          Choose who can see a woman’s name and photo by default. These
          relationships also apply to contacts shared with close relatives. Only
          biological relatives and current spouses qualify automatically.
          Members can add individual exceptions for their identity without
          sharing contact details.
        </p>
        <Checks options={relations} values={policy} set={P} />
        <hr />
        <h2>Disable modules</h2>
        <p>
          Checked modules will be unavailable. Disabling Registry or Member
          accounts blocks member sign-in. Registry also controls access to its
          dependent tools.
        </p>
        <Checks options={rights} values={disabled} set={D} />
        <div className="row">
          <button disabled={busy} className="primary">
            Save settings
          </button>
        </div>
      </form>
    </>
  );
}
export function Events({ data }: Controls) {
  const [q, Q] = useState(""),
    [detail, E] = useState<number | null>(null);
  const rows = data.events
    .filter((r) =>
      (r.event + " " + r.actor + " " + r.subject)
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .slice(0, 300);
  return (
    <>
      <p>
        {can(data, "Activity log")
          ? "Latest 300 administrative actions"
          : "Your recent actions"}
      </p>
      <input
        type="search"
        placeholder="Search activity"
        aria-label="Search activity"
        value={q}
        onChange={(e) => {
          Q(e.target.value);
          E(null);
        }}
      />
      {rows.map((r, i) => (
        <div className="event" key={i}>
          <button className="bar" onClick={() => E(detail === i ? null : i)}>
            <span>
              <strong>{r.event}</strong>
              <small>@{r.actor}</small>
            </span>
            <small>{new Date(r.at).toLocaleString("en-GB")}</small>
          </button>
          {detail === i && (
            <div className="notice">
              <p>{r.subject}</p>
              {r.fields.join(" / ")}
            </div>
          )}
        </div>
      ))}
      {!rows.length && <p>No matching activity.</p>}
    </>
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
