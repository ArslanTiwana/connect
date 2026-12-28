"use client";
import { useState, useEffect } from "react";
import { DatabaseBackup, Check, ShieldCheck } from "lucide-react";
import { form, Password, Title, type Controls } from "./ui";

export function Backup({ go, data }: Controls) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [saved, done] = useState<{ file: string; size: number; url: string }>();
  useEffect(
    () => () => {
      if (saved) URL.revokeObjectURL(saved.url);
    },
    [saved],
  );
  return (
    <>
      <Title title={saved ? "Backup created" : "Manual backup"}>
        <button onClick={() => go("super")}>Super admin</button>
      </Title>
      {saved ? (
        <section className="panel narrow stack">
          <div className="row">
            <Check />
            <h2>Encrypted file prepared</h2>
          </div>
          <strong>{saved.file}</strong>
          <p>
            {saved.size.toLocaleString("en-GB")} bytes · {data.family.name}
          </p>
          <p>
            Check that your browser saved the file. Keep it in private storage
            and keep the passphrase separately. Verify the file with the offline
            recovery tool before relying on it.
          </p>
          <div className="row">
            <a className="link" href={saved.url} download={saved.file}>
              Download again
            </a>
            <button onClick={() => done(undefined)}>
              Create another backup
            </button>
            <button className="primary" onClick={() => go("super")}>
              Done
            </button>
          </div>
        </section>
      ) : (
        <form
          className="panel narrow stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const f = e.currentTarget,
              { current, phrase, confirm } = form(f);
            fail("");
            if (String(phrase).trim().length < 16 || phrase === current) {
              fail(
                "Use at least 16 characters and choose a different passphrase from your password.",
              );
              return;
            }
            if (phrase !== confirm) {
              fail("The recovery passphrases do not match.");
              return;
            }
            wait(true);
            try {
              const res = await fetch("/api/v1/admin/backup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ current, phrase }),
              });
              if (!res.ok) {
                fail((await res.json()).error || "Please try again.");
                return;
              }
              const blob = new Blob([await res.arrayBuffer()], {
                type: "application/octet-stream",
              });
              if (
                blob.size < 54 ||
                (await blob.slice(0, 4).text()) !== "TCB1" ||
                (await blob.slice(-5).text()) !== "TCEND"
              )
                throw Error();
              const a = document.createElement("a");
              a.download =
                "family-" +
                new Date().toISOString().slice(0, 19).replaceAll(":", "-") +
                "Z.tcb";
              a.href = URL.createObjectURL(blob);
              a.click();

              f.reset();
              done({ file: a.download, size: blob.size, url: a.href });
            } catch {
              fail(
                "Download interrupted. Discard any incomplete file and try again.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          <div className="row">
            <DatabaseBackup />
            <h2>{data.family.name}</h2>
          </div>
          <p>
            This manual download includes private family records, documents,
            account data, administration history and all modules for this
            family. Sessions, device subscriptions and setup grants are
            excluded.
          </p>
          <div className="notice">
            <div className="row">
              <ShieldCheck />
              <strong>Store your passphrase separately</strong>
            </div>
            <p>
              Use a unique recovery passphrase of at least 16 characters. It
              cannot be recovered. Restoring requires the file, the passphrase
              and an empty database.
            </p>
          </div>
          <Password label="Current admin password" field="current" current />
          <Password label="Recovery passphrase" field="phrase" minimum={16} />
          <Password label="Confirm passphrase" field="confirm" minimum={16} />
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            <DatabaseBackup />
            {busy ? "Preparing backup…" : "Create backup"}
          </button>
        </form>
      )}
    </>
  );
}
