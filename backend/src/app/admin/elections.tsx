"use client";
import { useEffect, useState } from "react";
import {
  Vote,
  Plus,
  RefreshCw,
  CalendarDays,
  Download,
  Printer,
} from "lucide-react";
import { Title, Modal, api, type Controls } from "./ui";
import {
  leaders,
  type Governance,
  type Change,
  type Schedule,
  type Election,
  type Candidate,
} from "../../../../governance";
type Reason = Extract<Change, { op: "create" }>["reason"];
const when = (value?: string) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Karachi",
      })
    : "Not set";
const local = (value?: string) =>
  value
    ? new Date(new Date(value).getTime() + 18000000).toISOString().slice(0, 16)
    : "";
const keys = ["nominate", "review", "open", "close"] as const;
const titles = [
  "Nominations open",
  "Nominations close",
  "Voting opens",
  "Voting closes",
];
function Calendar({ e }: { e: Election }) {
  return (
    <div className="gov-dates">
      {keys.map((key, i) => (
        <div key={key}>
          <small>{titles[i]} (PKT)</small>
          <strong>{when(e.schedule?.[key])}</strong>
        </div>
      ))}
    </div>
  );
}
function Table({ e }: { e: Election }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Candidate</th>
            <th>Votes</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {e.candidates.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{c.votes}</td>
              <td>
                {e.winner === c.id
                  ? e.candidates.length === 1
                    ? "Unopposed"
                    : "Elected"
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Elections({ fail }: Controls) {
  const [data, set] = useState<Governance>(),
    [tab, T] = useState("Election"),
    [modal, M] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const [choice, C] = useState<Candidate>(),
    [roll, R] = useState<string[]>([]),
    [query, Q] = useState(""),
    [winner, W] = useState(""),
    [pendingExport, PExport] = useState<{ e: Election; format: string }>(),
    [printed, P] = useState<Election>();
  function receive(v: Governance) {
    set(v);
    R(v.current?.voters || []);
    M("");
    Q("");
    E("");
  }
  useEffect(() => {
    let live = true;
    api({ op: "governance", change: { op: "read" } })
      .then((v) => {
        if (live) receive(v.governance);
      })
      .catch(() => {
        if (live) E("Unable to open elections. Check your access and retry.");
      });
    return () => {
      live = false;
    };
  }, []);
  async function run(change: Change, after?: string) {
    if (busy) return;
    B(true);
    E("");
    try {
      const r = await api({ op: "governance", change });
      receive(r.governance);
      if (after) T(after);
    } catch (err) {
      E((err as Error).message);
    } finally {
      B(false);
    }
  }
  async function download(e: Election, format: string) {
    try {
      await api({
        op: "governance",
        change: { op: "read" },
        result: e.id,
        format,
      });
      if (format === "pdf") P(e);
    } catch (err) {
      fail((err as Error).message);
    }
  }
  const refresh = (
    <button disabled={busy} onClick={() => run({ op: "read" })}>
      <RefreshCw />
      Refresh
    </button>
  );
  if (!data)
    return (
      <>
        <Title title="Presidential elections">{refresh}</Title>
        <p>{error || "Loading elections…"}</p>
      </>
    );
  const { office, current: r, history, threshold, available = [] } = data;
  const top = r ? leaders(r.candidates) : [],
    tie = top.length > 1;
  const closed = r && ["Closed", "Unopposed"].includes(r.stage);
  const rerun =
    r?.stage === "Pending" &&
    r.candidates.filter((c) => c.status === "Approved").length > 1;
  function schedule(e: Election) {
    return (
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const f = new FormData(event.currentTarget),
            s = {} as Schedule;
          for (const key of keys)
            s[key] = f.has(key)
              ? new Date(f.get(key) + "+05:00").toISOString()
              : e.schedule![key];
          run(
            {
              op: e.stage === "Pending" ? "restart" : "schedule",
              id: e.id,
              schedule: s,
            },
            "Election",
          );
        }}
      >
        <p>
          All times use Pakistan Standard Time. Leave time for eligibility
          reviews before voting starts.
        </p>
        {keys.map((k, i) =>
          rerun && i < 2 ? null : (
            <label key={k}>
              {titles[i]}
              <input
                required
                type="datetime-local"
                name={k}
                defaultValue={
                  e.stage === "Pending" ? "" : local(e.schedule?.[k])
                }
              />
            </label>
          ),
        )}
        <button className="primary" disabled={busy}>
          Save schedule
        </button>
      </form>
    );
  }
  if (printed)
    return (
      <section className="printout">
        <div className="bar">
          <button onClick={() => P(undefined)}>Back</button>
          <button onClick={() => window.print()}>Print or save PDF</button>
        </div>
        <h1>Presidential election</h1>
        <p>Certified {when(printed.certified)} PKT</p>
        <p>
          Turnout {printed.turnout} of {printed.roll}
        </p>
        <Table e={printed} />
      </section>
    );
  return (
    <>
      <Title title="Presidential elections">
        {refresh}
        {(!r || office) && (
          <button className="primary" onClick={() => M("Start election")}>
            <Plus />
            {r ? "Record vacancy" : "New election"}
          </button>
        )}
      </Title>
      <div className="tabs row">
        {["Election", "Voters", "Nominations", "History", "No confidence"].map(
          (v) => (
            <button
              key={v}
              aria-current={tab === v}
              disabled={busy}
              onClick={() => {
                T(v);
                E("");
              }}
            >
              {v}
            </button>
          ),
        )}
      </div>
      {error && !modal && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <div className="stack">
        {tab === "Election" && (
          <>
            <section className="panel bar">
              <div className="stack tight">
                <small>President</small>
                <h2>
                  {office?.name ||
                    (data.temporary
                      ? "Temporary administrative supervision"
                      : "No president elected")}
                </h2>
                {office ? (
                  <p>
                    {when(office.start)} – {when(office.end)} PKT
                  </p>
                ) : (
                  <p>Two-year term with unlimited re-election.</p>
                )}
              </div>
              <Vote size={32} />
            </section>
            {r ? (
              <section className="panel stack">
                <div className="bar">
                  <h2>{r.reason} election</h2>
                  <strong>{r.stage}</strong>
                </div>
                {r.schedule && <Calendar e={r} />}
                <div className="bar">
                  <strong>
                    Turnout {r.turnout} of {r.roll}
                  </strong>
                  <span>
                    {r.rollApproved
                      ? "Voter list approved"
                      : "Voter list needs approval"}
                  </span>
                </div>
                {r.stage === "Voting" && (
                  <p>
                    Only aggregate turnout is available until voting closes.
                  </p>
                )}
                {r.stage === "Pending" && (
                  <p>
                    {rerun
                      ? "No votes were cast. Schedule a new ballot with the same candidates and voters."
                      : "No candidates qualified. Set a new nomination and voting schedule."}
                  </p>
                )}
                <div className="row">
                  {["Draft", "Scheduled", "Pending"].includes(r.stage) && (
                    <button
                      className="primary"
                      onClick={() => M("Election schedule")}
                    >
                      <CalendarDays />
                      {r.stage === "Pending"
                        ? rerun
                          ? "Repeat voting"
                          : "Reopen nominations"
                        : r.schedule
                          ? "Edit schedule"
                          : "Set schedule"}
                    </button>
                  )}
                  {!r.rollApproved && (
                    <button onClick={() => T("Voters")}>Select voters</button>
                  )}
                  {["Nominations", "Review"].includes(r.stage) && (
                    <button onClick={() => T("Nominations")}>
                      Review nominations
                    </button>
                  )}
                </div>
                {closed && (
                  <>
                    <Table
                      e={{
                        ...r,
                        candidates: r.candidates.filter(
                          (c) => c.status === "Approved",
                        ),
                      }}
                    />
                    {office ? (
                      <p>
                        Certification is available when the current term ends.
                      </p>
                    ) : (
                      <button
                        className="primary"
                        onClick={() => {
                          W(tie ? "" : top[0].id);
                          M(
                            tie
                              ? "Elders’ decision"
                              : r.stage === "Unopposed"
                                ? "Declare unopposed"
                                : "Certify results",
                          );
                        }}
                      >
                        {tie
                          ? "Record elders’ decision"
                          : r.stage === "Unopposed"
                            ? "Declare unopposed"
                            : "Certify results"}
                      </button>
                    )}
                  </>
                )}
              </section>
            ) : (
              <section className="panel stack">
                <h2>No election in progress</h2>
                <p>
                  Start an election to set the schedule and prepare its voter
                  list.
                </p>
              </section>
            )}
          </>
        )}
        {["Voters", "Nominations"].includes(tab) && !r && (
          <section className="panel">No election in progress.</section>
        )}
        {tab === "Voters" && r && (
          <section className="table">
            <div className="filters">
              <label className="search">
                Search members
                <input
                  type="search"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
              </label>
              <strong>{roll.length} selected</strong>
              {!r.rollApproved && (
                <>
                  <button
                    disabled={busy}
                    onClick={() =>
                      run({
                        op: "roll",
                        id: r.id,
                        approve: false,
                        voters: roll,
                      })
                    }
                  >
                    Save selection
                  </button>
                  <button
                    className="primary"
                    disabled={busy || !roll.length}
                    onClick={() => M("Approve voter list?")}
                  >
                    Approve list
                  </button>
                </>
              )}
            </div>
            <p className="gov-help">
              Include eligible adults of both sexes, including married-in
              members. The list is fixed after approval.
            </p>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Gender</th>
                    <th>Eligible</th>
                  </tr>
                </thead>
                <tbody>
                  {available
                    .filter((p) =>
                      p.name.toLowerCase().includes(query.trim().toLowerCase()),
                    )
                    .map((p) => (
                      <tr key={p.id}>
                        <td>
                          {p.name}
                          <br />
                          <small>{p.id.slice(0, 8)}</small>
                        </td>
                        <td>{p.gender}</td>
                        <td>
                          <input
                            aria-label={p.name}
                            type="checkbox"
                            checked={roll.includes(p.id)}
                            disabled={r.rollApproved || busy}
                            onChange={(e) =>
                              R(
                                e.target.checked
                                  ? [...roll, p.id]
                                  : roll.filter((x) => x !== p.id),
                              )
                            }
                          />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!available.length && (
              <p className="gov-help">No active member accounts.</p>
            )}
            {!r.rollApproved &&
              roll.some((id) => !available.some((p) => p.id === id)) && (
                <button
                  onClick={() =>
                    R(roll.filter((id) => available.some((p) => p.id === id)))
                  }
                >
                  Remove inactive accounts
                </button>
              )}
          </section>
        )}
        {tab === "Nominations" && r && (
          <section className="table">
            <div className="filters">
              <h2>Self-nominations</h2>
            </div>
            {r.candidates.length ? (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Eligibility</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.candidates.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>{c.status}</td>
                        <td>
                          <button
                            onClick={() => {
                              C(c);
                              M("Candidate eligibility");
                            }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="gov-help">No nominations received.</p>
            )}
          </section>
        )}
        {tab === "History" &&
          (!history.length ? (
            <section className="panel">No certified results yet.</section>
          ) : (
            history.map((e) => (
              <section key={e.id} className="table">
                <div className="filters">
                  <h2>{e.reason} election</h2>
                  <span>{when(e.certified)} PKT</span>
                  <strong>
                    Turnout {e.turnout} of {e.roll}
                  </strong>
                </div>
                <Table e={e} />
                {e.decision && (
                  <p className="gov-help">Elders’ decision — {e.decision}</p>
                )}
                {data.canExport && (
                  <div className="filters">
                    <button
                      onClick={() => {
                        C(undefined);
                        PExport({ e, format: "xlsx" });
                        M("Aggregate results only");
                      }}
                    >
                      <Download />
                      Excel
                    </button>
                    <button
                      onClick={() => {
                        PExport({ e, format: "pdf" });
                        M("Aggregate results only");
                      }}
                    >
                      <Printer />
                      PDF
                    </button>
                  </div>
                )}
              </section>
            ))
          ))}
        {tab === "No confidence" && (
          <section className="panel stack">
            <h2>Confidential support</h2>
            <p>
              {office?.support || 0} endorsements. All active member accounts
              may support a motion once per term. At the threshold, an early
              election starts automatically.
            </p>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                run({
                  op: "threshold",
                  threshold: Number(
                    new FormData(e.currentTarget).get("threshold"),
                  ),
                });
              }}
            >
              <label>
                Required supporters
                <input
                  type="number"
                  required
                  name="threshold"
                  min="1"
                  max="100000"
                  defaultValue={threshold || ""}
                />
              </label>
              <button className="primary" disabled={busy}>
                Save threshold
              </button>
            </form>
          </section>
        )}
      </div>
      {modal && (
        <Modal title={modal} close={() => M("")}>
          {modal === "Aggregate results only" && pendingExport ? (
            <>
              <p>
                Export certified totals and turnout only. Voters and
                confidential endorsements are excluded.
              </p>
              <button
                className="primary"
                onClick={() => {
                  M("");
                  void download(pendingExport.e, pendingExport.format);
                }}
              >
                {pendingExport.format === "pdf"
                  ? "Print or save PDF"
                  : "Download Excel"}
              </button>
            </>
          ) : modal === "Start election" ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  {
                    op: "create",
                    reason: new FormData(e.currentTarget).get(
                      "reason",
                    ) as Reason,
                  },
                  "Election",
                );
              }}
            >
              <label>
                Election reason
                <select name="reason">
                  {[
                    ...(r ? [] : ["Scheduled"]),
                    ...(office
                      ? [
                          "Resignation",
                          "Death",
                          "Incapacity",
                          "Approved early election",
                        ]
                      : []),
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {office && (
                <p>
                  Starting an early election ends the current term immediately
                  and transfers temporary supervision to administration.{" "}
                  {r &&
                    "The current contest continues with the same voter list, candidates and ballots."}
                </p>
              )}
              <button className="primary" disabled={busy}>
                {r ? "End term and continue election" : "Create election"}
              </button>
            </form>
          ) : r && modal === "Election schedule" ? (
            schedule(r)
          ) : r && modal === "Approve voter list?" ? (
            <>
              <p>
                Confirm that all {roll.length} selected members are eligible
                adults. You cannot change this list once approved.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(
                    { op: "roll", id: r.id, voters: roll, approve: true },
                    "Election",
                  )
                }
              >
                Confirm voter list
              </button>
            </>
          ) : r && modal === "Candidate eligibility" && choice ? (
            <>
              {choice.photo && (
                <span
                  className="avatar"
                  style={{ backgroundImage: "url(" + choice.photo + ")" }}
                />
              )}
              <h2>{choice.name}</h2>
              <p>{choice.intro}</p>
              <p>{choice.manifesto}</p>
              {choice.status === "Pending" && (
                <>
                  <p>
                    Verify adult male eligibility only. Approval and rejection
                    are final for this round.
                  </p>
                  <div className="row">
                    {[true, false].map((approve) => (
                      <button
                        key={String(approve)}
                        className={approve ? "primary" : ""}
                        disabled={busy}
                        onClick={() =>
                          run({
                            op: "verify",
                            id: r.id,
                            candidate: choice.id,
                            approve,
                          })
                        }
                      >
                        {approve ? "Approve eligibility" : "Reject"}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            r &&
            closed && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    {
                      op: "certify",
                      id: r.id,
                      winner,
                      decision: String(
                        new FormData(e.currentTarget).get("decision") || "",
                      ),
                    },
                    "History",
                  );
                }}
              >
                {tie ? (
                  <>
                    <label>
                      Chosen by family elders
                      <select
                        required
                        value={winner}
                        onChange={(e) => W(e.target.value)}
                      >
                        <option value="">Select a tied candidate</option>
                        {top.map((c) => (
                          <option key={c.id} value={c.id}>
                            {r.candidates.find((x) => x.id === c.id)?.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Decision record
                      <textarea name="decision" maxLength={500} required />
                    </label>
                  </>
                ) : (
                  <h2>{r.candidates.find((c) => c.id === winner)?.name}</h2>
                )}
                <p>
                  Certification publishes the result and begins a two-year
                  presidential term.
                </p>
                <button className="primary" disabled={busy}>
                  Confirm certification
                </button>
              </form>
            )
          )}
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
