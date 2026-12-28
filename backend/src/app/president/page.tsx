"use client";
import { useState, useEffect } from "react";
import { FeedDesk } from "../admin/feed";
import { WelfareDesk } from "../admin/welfare";
import { Brand, Password, Username } from "../admin/ui";
import type { Governance } from "../../../../governance";
import { RefreshCw, LogOut } from "lucide-react";
async function request(payload: Record<string, string>) {
  const res = await fetch("/api/v1/president", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw Error();
  return res.json() as Promise<Governance>;
}
export default function President() {
  const [data, set] = useState<
      Governance & { feedEnabled?: boolean; welfareEnabled?: boolean }
    >(),
    [busy, B] = useState(true),
    [error, E] = useState("");
  useEffect(() => {
    let live = true;
    request({ op: "read" })
      .then((x) => {
        if (live) set(x);
      })
      .catch(() => {})
      .finally(() => {
        if (live) B(false);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!data) return;
    const timer = setInterval(() => {
      request({ op: "read" })
        .then((x) => set((old) => (old ? x : old)))
        .catch(() => set(undefined));
    }, 60000);
    return () => clearInterval(timer);
  }, [data]);
  async function run(payload: Record<string, string>) {
    E("");
    B(true);
    try {
      const result = await request(payload);
      set(payload.op === "logout" ? undefined : result);
    } catch {
      if (payload.op !== "logout") set(undefined);
      E(
        payload.op === "logout"
          ? "Sign-out failed. Please try again."
          : "Sign in with the current president’s active member account.",
      );
    } finally {
      B(false);
    }
  }
  const office = data?.office;
  return office ? (
    <main className="gov-portal stack">
      <div className="bar">
        <Brand />
        <div className="row">
          <button disabled={busy} onClick={() => run({ op: "read" })}>
            <RefreshCw />
            Refresh
          </button>
          <button disabled={busy} onClick={() => run({ op: "logout" })}>
            <LogOut />
            Sign out
          </button>
        </div>
      </div>
      <h1>President dashboard</h1>
      {error && <p role="alert">{error}</p>}
      <section className="panel stack tight">
        <small>Current term</small>
        <h2>{office.name}</h2>
        <p>
          {new Date(office.start).toLocaleDateString("en-GB")} –{" "}
          {new Date(office.end).toLocaleDateString("en-GB")}
        </p>
      </section>
      {data.feedEnabled && <FeedDesk president />}
      {data.welfareEnabled && <WelfareDesk president />}
      <section className="panel stack">
        <h2>Private concerns</h2>
        {data.concerns?.length ? (
          data.concerns.map((c) => (
            <article key={c.id} className="stack tight">
              <div className="bar">
                <strong>{c.author}</strong>
                <small>{new Date(c.created).toLocaleDateString("en-GB")}</small>
              </div>
              <p>{c.message}</p>
              <hr />
            </article>
          ))
        ) : (
          <p>No private concerns received.</p>
        )}
      </section>
      {data.current && (
        <section className="panel">
          <h2>Presidential election</h2>
          <p>{data.current.stage}</p>
          <p>
            Turnout {data.current.turnout} of {data.current.roll}
          </p>
        </section>
      )}
    </main>
  ) : (
    <main className="login">
      <div className="loginBox">
        <Brand />
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run({
              op: "login",
              username: String(f.get("username")),
              password: String(f.get("password")),
            });
            e.currentTarget.reset();
          }}
        >
          <h1>President sign-in</h1>
          <p>Use your member credentials during your elected term.</p>
          <Username />
          <Password current />
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
}
