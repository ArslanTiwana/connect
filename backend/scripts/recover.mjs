// This is an offline maintenance command. It is never exposed by the web API.
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { tables, unseal, unpack, schemaVersion } from "../src/lib/backup.ts";
const [action, file] = process.argv.slice(2);

async function restore(archive) {
  const target = process.env.RESTORE_DATABASE_URL;
  if (
    !target ||
    [process.env.DATABASE_URL, process.env.DIRECT_URL].includes(target)
  )
    throw Error("Set a separate RESTORE_DATABASE_URL.");
  const url = new URL(target);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.searchParams.has("schema") ||
    url.searchParams.has("options")
  )
    throw Error("Use a direct connection to an empty PostgreSQL database.");
  const db = new Client({
    connectionString: target,
    connectionTimeoutMillis: 8000,
  });
  await db.connect();
  try {
    const check =
      await db.query(`SELECT current_schema()='public' AND NOT EXISTS(
    SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
    WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' AND c.relkind IN ('r','p','v','m','f')
    ) AS empty`);
    if (!check.rows[0].empty) throw Error("Target must be empty.");
    // Only this repository's checked-in migrations run, never SQL from the file.
    const prisma = join(
      dirname(createRequire(import.meta.url).resolve("prisma/package.json")),
      "build",
      "index.js",
    );
    execFileSync(process.execPath, [prisma, "migrate", "deploy"], {
      cwd: fileURLToPath(new URL("../", import.meta.url)),
      stdio: "ignore",
      env: { ...process.env, DATABASE_URL: target, DIRECT_URL: target },
    });
    await db.query("BEGIN");
    if ((await schemaVersion(db)) !== archive.version)
      throw Error("Incompatible schema");
    await db.query(
      "LOCK TABLE " +
        tables.map((t) => 'public."' + t + '"').join(",") +
        " IN ACCESS EXCLUSIVE MODE",
    );
    const seed = await db.query("SELECT id,slug FROM public.biradaris");
    if (seed.rowCount !== 1 || seed.rows[0].slug !== "tiwana")
      throw Error("Unexpected seed");
    // Remove only the initial placeholders just created by migrate deploy.
    for (const table of tables) {
      if (
        ["biradaris", "work_categories", "feed_categories", "funds"].includes(
          table,
        )
      )
        continue;
      if (
        (await db.query('SELECT 1 FROM public."' + table + '" LIMIT 1'))
          .rowCount
      )
        throw Error("Target in use");
    }
    for (const table of ["work_categories", "feed_categories", "funds"]) {
      await db.query('DELETE FROM public."' + table + '" WHERE tenant=$1', [
        seed.rows[0].id,
      ]);
    }
    await db.query("DELETE FROM public.biradaris WHERE id=$1", [
      seed.rows[0].id,
    ]);
    for (const [i, table] of tables.entries()) {
      for (const row of archive.records[i])
        await db.query(
          `INSERT INTO public."${table}" SELECT * FROM json_populate_record(NULL::public."${table}",$1::json)`,
          [row],
        );
    }
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    await db.end();
  }
}
try {
  if (
    !file ||
    !["--verify", "--restore-empty"].includes(action) ||
    process.stdin.isTTY
  )
    throw Error(
      "Use a private passphrase pipe and choose --verify or --restore-empty.",
    );
  let phrase = "";
  process.stdin.setEncoding("utf8");
  for await (const part of process.stdin) phrase += part;
  const archive = unpack(
    await unseal(await readFile(file), phrase.replace(/\r?\n$/, "")),
  );
  phrase = "";
  if (action === "--restore-empty") await restore(archive);
  console.log(
    action === "--verify"
      ? "Archive authenticated and verified."
      : "Restored into the separate database. Verify before switching applications.",
  );
} catch {
  console.error(
    "Recovery stopped. Check the archive, passphrase, matching repository version and empty destination. Do not connect the app to a failed restore.",
  );
  process.exitCode = 1;
}
