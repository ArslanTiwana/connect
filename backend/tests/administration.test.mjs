import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { unzipSync, strFromU8 } from "fflate";
import { tables, unpack, seal, unseal } from "../src/lib/backup.ts";
import { exportSheet } from "../src/lib/export.ts";

const manifest = () => {
  const records = {
    biradaris: { id: "one" },
    administrators: { tenant: "one", owner: true, active: true },
    elections: { tenant: "one", id: "e1" },
    electors: { electionId: "e1" },
    people: { tenant: "one", name: "A fixture" },
  };
  return [
    JSON.stringify({ version: "v1", tenant: "one" }),
    ...tables.flatMap((t) => [
      "#" + t,
      ...(records[t] ? [JSON.stringify(records[t])] : []),
    ]),
    "#complete",
    "",
  ].join("\n");
};
test("each database model is explicitly covered by recovery or excluded as runtime state", async () => {
  const schema = await readFile(
    new URL("../prisma/schema.prisma", import.meta.url),
    "utf8",
  );
  const names = Array.from(
    schema.matchAll(/@@map\("([^"]+)"\)/g),
    (m) => m[1],
  ).sort();
  const local = [
    "admin_sessions",
    "member_sessions",
    "login_windows",
    "event_devices",
    "web_push_keys",
  ];
  assert.deepEqual([...tables, ...local].sort(), names);
});
test("archive scope includes indirect election records from the same family only", () => {
  const doc = manifest();
  assert.equal(unpack(doc).tenant, "one");
  for (const line of [
    doc.replace('"electionId":"e1"', '"electionId":"foreign"'),
    doc.replace('"tenant":"one","name"', '"tenant":"foreign","name"'),
    doc.replace("#notifications", "#member_sessions"),
    doc.replace('"owner":true', '"owner":false'),
    doc.replace("#complete", ""),
  ])
    assert.throws(() => unpack(line));
});
test("authenticated backup accepts the original file and rejects the wrong passphrase or altered data", async () => {
  const phrase = randomBytes(24).toString("hex"),
    data = manifest();
  const list = [];
  for await (const chunk of seal(
    (async function* () {
      yield data;
    })(),
    phrase,
  ))
    list.push(chunk);
  const file = Buffer.concat(list);
  assert.ok(!file.includes("A fixture"));
  assert.equal(await unseal(file, phrase), data);
  await assert.rejects(unseal(file, phrase + "x"));
  await assert.rejects(unseal(file.subarray(0, -1), phrase));
  const changed = Buffer.from(file);
  changed[35] ^= 1;
  await assert.rejects(unseal(changed, phrase));
});
test("a failed database stream never creates a complete archive", async () => {
  const chunks = [];
  await assert.rejects(async () => {
    for await (const chunk of seal(
      (async function* () {
        yield manifest();
        throw Error("database interruption");
      })(),
      randomBytes(24).toString("hex"),
    ))
      chunks.push(chunk);
  });
  assert.notEqual(Buffer.concat(chunks).subarray(-5).toString(), "TCEND");
});
test("spreadsheet text remains literal and monetary columns keep whole rupee numbers", () => {
  const file = exportSheet(
    [
      ["Fund", "Received", "Paid", "Balance"],
      ["=example & <family>", "103", "2", "101"],
    ],
    "Welfare statement",
  );
  const xml = strFromU8(unzipSync(file)["xl/worksheets/sheet1.xml"]);
  assert.match(xml, /=example &amp; &lt;family&gt;/);
  assert.doesNotMatch(xml, /<f>/);
  assert.match(xml, /<v>101<\/v>/);
});
