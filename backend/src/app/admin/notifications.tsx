"use client";
import { useState, useEffect } from "react";
import {
  Send,
  RefreshCw,
  Search,
  Bell,
  Users,
  Network,
  UserRound,
} from "lucide-react";
import { Title, api, Modal } from "./ui";
import {
  recipients,
  type Sender,
  type AudienceMode,
} from "../../../../notifications";

const modes = [
  ["all", "Entire biradari", Users],
  ["branches", "Branches", Network],
  ["individuals", "Individuals", UserRound],
] as const;
async function action(change: Record<string, unknown>): Promise<Sender> {
  return (await api({ op: "notifications", change })).notifications;
}
export default function NotificationDesk() {
  const [data, set] = useState<Sender>(),
    [mode, choose] = useState<AudienceMode>("all"),
    [ids, select] = useState<string[]>([]),
    [query, search] = useState(""),
    [title, setTitle] = useState(""),
    [message, write] = useState(""),
    [review, show] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [status, report] = useState(""),
    [version, reload] = useState(0);
  useEffect(() => {
    let live = true;
    action({ op: "read" })
      .then((r) => {
        if (live) set(r);
      })
      .catch((e: Error) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [version]);
  function reset(next: AudienceMode) {
    choose(next);
    select([]);
    search("");
    report("");
    fail("");
  }
  const people = data?.people || [],
    audience = recipients(people, mode, ids),
    count = audience.length,
    branch = mode === "branches",
    list = people.filter(
      (p) =>
        (branch ? p.branch && p.members.length : p.eligible) &&
        p.name.toLowerCase().includes(query.trim().toLowerCase()),
    );
  const canSend = !!(count && title.trim() && message.trim() && data && !busy);
  const summary = count + " active " + (count === 1 ? "account" : "accounts");
  async function submit() {
    if (!data || !canSend) return;
    wait(true);
    fail("");
    try {
      const result = await action({
        op: "send",
        nonce: data.nonce,
        mode,
        ids,
        expected: audience,
        title,
        message,
      });
      set(result);
      reset("all");
      setTitle("");
      write("");
      report(
        "Notification submitted for " +
          summary +
          ". Delivery follows each member’s preferences.",
      );
    } catch (e) {
      fail(
        (e as Error).message ||
          "Could not confirm delivery. Check the activity log before retrying.",
      );
    } finally {
      wait(false);
      show(false);
    }
  }
  return (
    <section className="wf campaign-desk event-desk stack">
      <Title title="Notifications">
        <button
          disabled={busy}
          onClick={() => {
            set(undefined);
            reset(mode);
            reload((v) => v + 1);
          }}
        >
          <RefreshCw />
          Refresh
        </button>
        <button
          className="primary"
          disabled={!canSend}
          onClick={() => show(true)}
        >
          <Send />
          Review notification
        </button>
      </Title>
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {!data ? (
        !error && <p>Loading audience…</p>
      ) : (
        <>
          <section className="panel stack">
            <div className="bar">
              <h2>New notification</h2>
              <span className="wf-state">Administration</span>
            </div>
            <label>
              Title
              <input
                maxLength={100}
                value={title}
                placeholder="What should the family know?"
                onChange={(e) => {
                  setTitle(e.target.value);
                  report("");
                }}
              />
            </label>
            <label>
              Message
              <textarea
                rows={4}
                maxLength={800}
                value={message}
                placeholder="Write a short update for the selected members"
                onChange={(e) => {
                  write(e.target.value);
                  report("");
                }}
              />
            </label>
            <div className="bar">
              <small>Keep private details out of family messages.</small>
              <small>{message.length} / 800</small>
            </div>
          </section>
          <div className="bar">
            <h2>Audience</h2>
            <strong aria-live="polite">{summary}</strong>
          </div>
          <div className="tabs row">
            {modes.map(([k, name, Icon]) => (
              <button
                key={k}
                aria-current={mode === k}
                onClick={() => reset(k)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
          {mode === "all" ? (
            <section className="panel stack tight">
              <strong>All active family members</strong>
              <p>
                Members who muted administration messages will be skipped. Push
                previews hide the title and message.
              </p>
            </section>
          ) : (
            <section className="table">
              <div className="filters bar">
                <h2>{branch ? "Choose branches" : "Choose members"}</h2>
                <div className="search">
                  <Search />
                  <input
                    type="search"
                    aria-label="Search audience"
                    placeholder={branch ? "Search branches" : "Search members"}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </div>
              </div>
              {list.length ? (
                <div className="wf-grid">
                  <table>
                    <thead>
                      <tr>
                        <th>{branch ? "Ancestor" : "Member"}</th>
                        <th>{branch ? "Active accounts" : "Account"}</th>
                        <th>Include</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((p) => (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.name}</strong>
                          </td>
                          <td
                            data-field={branch ? "Active accounts" : "Account"}
                          >
                            {branch ? p.members.length : "Active"}
                          </td>
                          <td data-field="Include">
                            <label className="check">
                              <input
                                type="checkbox"
                                aria-label={"Include " + p.name}
                                checked={ids.includes(p.id)}
                                onChange={(e) =>
                                  select(
                                    e.target.checked
                                      ? [...ids, p.id]
                                      : ids.filter((id) => id !== p.id),
                                  )
                                }
                              />
                              {ids.includes(p.id) ? "Selected" : "Select"}
                            </label>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="wf-empty">No matches found.</p>
              )}
            </section>
          )}
          <div className="bar">
            <small>
              {branch
                ? "Each branch includes its ancestor and descendants. Overlapping members count once."
                : "Only active accounts are included."}
            </small>
            {mode !== "all" && (
              <button disabled={!ids.length} onClick={() => reset(mode)}>
                Clear selection
              </button>
            )}
          </div>
        </>
      )}
      {review && (
        <Modal
          title="Review notification"
          close={() => {
            if (!busy) show(false);
          }}
        >
          <div className="stack">
            <div className="panel stack tight">
              <div className="row">
                <Bell />
                <strong>{title.trim()}</strong>
              </div>
              <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {message.trim()}
              </p>
            </div>
            <strong>
              {modes.find((m) => m[0] === mode)?.[1]} · {summary}
            </strong>
            {mode !== "all" && (
              <p>
                {people
                  .filter((p) => ids.includes(p.id))
                  .map((p) => p.name)
                  .join(", ")}
              </p>
            )}
            <p>
              Delivery follows each member’s preferences. You cannot recall a
              notification once sent.
            </p>
            <div className="row">
              <button disabled={busy} onClick={() => show(false)}>
                Back to edit
              </button>
              <button className="primary" disabled={!canSend} onClick={submit}>
                <Send />
                {busy ? "Sending…" : "Send notification"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
