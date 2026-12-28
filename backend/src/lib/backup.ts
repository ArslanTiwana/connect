import type { Client } from "pg";
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  scrypt,
} from "node:crypto";
import { Readable } from "node:stream";
import { createGzip, gunzipSync } from "node:zlib";

// Dependency order for restoring a single family. Session tables, devices, transport
// keys, temporary account setup grants and throttle counters never travel.
export const tables = [
  "biradaris",
  "administrators",
  "people",
  "connections",
  "member_accounts",
  "attachments",
  "admin_activity",
  "elections",
  "nominations",
  "electors",
  "endorsements",
  "presidential_concerns",
  "funds",
  "welfare_donations",
  "welfare_cases",
  "welfare_payments",
  "campaigns",
  "campaign_gifts",
  "campaign_comments",
  "campaign_refunds",
  "family_events",
  "event_guests",
  "event_notices",
  "event_preferences",
  "feed_categories",
  "feed_posts",
  "feed_images",
  "feed_comments",
  "feed_reactions",
  "feed_votes",
  "feed_reports",
  "feed_notices",
  "work_categories",
  "professional_profiles",
  "work_images",
  "network_listings",
  "member_requests",
  "notifications",
] as const;
const children = new Set<string>(["nominations", "electors", "endorsements"]);
const magic = Buffer.from("TCB1");
const trailer = Buffer.from("TCEND");
function key(passphrase: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      passphrase,
      salt,
      32,
      { N: 65536, r: 8, p: 2, maxmem: 128 * 1024 * 1024 },
      (error, value) => (error ? reject(error) : resolve(value)),
    ),
  );
}
export async function* seal(source: AsyncIterable<string>, passphrase: string) {
  const salt = randomBytes(16),
    iv = randomBytes(12),
    header = Buffer.concat([magic, salt, iv]);
  const cipher = createCipheriv("aes-256-gcm", await key(passphrase, salt), iv);
  cipher.setAAD(header);
  yield header;
  const input = Readable.from(source);
  const zip = createGzip();
  input.on("error", (err) => zip.destroy(err));
  try {
    for await (const chunk of input.pipe(zip)) yield cipher.update(chunk);
    yield Buffer.concat([cipher.final(), cipher.getAuthTag(), trailer]);
  } finally {
    input.destroy();
    zip.destroy();
  }
}
export async function unseal(file: Buffer, passphrase: string) {
  if (
    file.length < 54 ||
    !file.subarray(0, 4).equals(magic) ||
    !file.subarray(-5).equals(trailer)
  )
    throw Error("Incomplete archive");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    await key(passphrase, file.subarray(4, 20)),
    file.subarray(20, 32),
  );
  decipher.setAAD(file.subarray(0, 32));
  decipher.setAuthTag(file.subarray(-21, -5));
  const data = Buffer.concat([
    decipher.update(file.subarray(32, -21)),
    decipher.final(),
  ]);
  return gunzipSync(data).toString("utf8");
}
export async function schemaVersion(db: Client) {
  const result = await db.query(
    "SELECT migration_name, checksum FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name",
  );
  if (!result.rows.length) throw Error("Missing migrations");
  return result.rows.map((x) => x.migration_name + "=" + x.checksum).join(",");
}
// Keep each raw row as PostgreSQL JSON text. This preserves exact BIGINT values,
// timestamps, arrays and binary payloads across the JavaScript boundary.
export async function* snapshot(db: Client, tenant: string) {
  const version = await schemaVersion(db);
  yield (
    JSON.stringify({ tenant, version, at: new Date().toISOString() }) + "\n"
  );
  for (const table of tables) {
    yield "#" + table + "\n";
    const where =
      table === "biradaris"
        ? "t.id=$1"
        : children.has(table)
          ? 't."electionId" IN (SELECT id FROM public.elections WHERE tenant=$1)'
          : "t.tenant=$1";
    const row =
      table === "biradaris"
        ? `(to_jsonb(t)-'setupHash'-'setupUntil')`
        : "row_to_json(t)";
    await db.query(
      `DECLARE family_rows NO SCROLL CURSOR FOR SELECT ${row}::text AS value FROM public."${table}" t WHERE ${where}`,
      [tenant],
    );
    for (;;) {
      const { rows } = await db.query("FETCH FORWARD 8 FROM family_rows");
      for (const r of rows) yield r.value + "\n";
      if (rows.length < 8) break;
    }
    await db.query("CLOSE family_rows");
  }
  yield "#complete\n";
}
export function unpack(data: string) {
  const lines = data.split("\n");
  const meta = JSON.parse(lines.shift() || "");
  const valid = (ok: unknown) => {
    if (!ok) throw Error("Invalid family archive");
  };
  valid(
    typeof meta.tenant === "string" &&
      typeof meta.version === "string" &&
      !!meta.version,
  );
  let index = -1;
  const records: string[][] = tables.map(() => []);
  const elections = new Set<string>();
  valid(lines.pop() === "" && lines.pop() === "#complete");
  for (const line of lines) {
    if (line.startsWith("#")) {
      valid(line === "#" + tables[++index] && index < tables.length);
      continue;
    }
    const row = JSON.parse(line),
      table = tables[index];
    valid(index >= 0);
    if (table === "biradaris")
      valid(row.id === meta.tenant && !row.setupHash && !row.setupUntil);
    else if (children.has(table)) valid(elections.has(row.electionId));
    else valid(row.tenant === meta.tenant);
    if (table === "elections") elections.add(row.id);
    records[index].push(line);
  }
  valid(
    index === tables.length - 1 &&
      records[0].length === 1 &&
      records[1].some((line) => {
        const a = JSON.parse(line);
        return a.owner && a.active;
      }),
  );
  return {
    tenant: String(meta.tenant),
    version: String(meta.version),
    records,
  };
}
