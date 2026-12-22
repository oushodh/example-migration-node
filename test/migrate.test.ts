import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Api, Medicine } from "../src/client.ts";
import { parseCsv } from "../src/csv.ts";
import { matchRow } from "../src/match.ts";
import { migrate } from "../src/migrate.ts";

const med = (uuid: string, brand: string, strength: string, dosage_form: string, manufacturer: string) =>
  ({ uuid, brand, strength, dosage_form, manufacturer: { id: 1, name: manufacturer } }) as Medicine;

const CATALOGUE = [
  med("u-napa", "Napa", "500 mg", "Tablet", "Beximco Pharmaceuticals Ltd."),
  med("u-napa-ext", "Napa Extend", "665 mg", "Tablet (Extended Release)", "Beximco Pharmaceuticals Ltd."),
  med("u-sing-1", "Singlin", "0.5 mg", "Tablet", "Renata Limited"),
  med("u-sing-2", "Singlin", "0.5 mg", "Tablet", "Renata PLC"),
];

function fakeApi(calls: string[] = [], catalogue = CATALOGUE): Api {
  return {
    async search(q, { limit = 10, offset = 0 } = {}) {
      calls.push(q);
      const all = catalogue.filter((m) => m.brand.toLowerCase().startsWith(q.toLowerCase()));
      return { items: all.slice(offset, offset + Math.min(limit, 10)), total: all.length };
    },
  };
}

test("one fit is a match, and a short form expands (Tab is Tablet)", async () => {
  const r = await matchRow(fakeApi(), { sku: "1", brand: "Napa", strength: "500mg", form: "Tab", maker: "Beximco" });
  assert.deepEqual(r, { status: "matched", uuid: "u-napa", candidates: [] });
});

test("several fits are review, with every candidate", async () => {
  const r = await matchRow(fakeApi(), { sku: "2", brand: "Singlin", strength: "0.5 mg", form: "Tab", maker: "Renata" });
  assert.equal(r.status, "review");
  assert.deepEqual(r.candidates, ["u-sing-1", "u-sing-2"]);
});

test("a fit past the first 10 rows is found, and paging stops after the brand", async () => {
  const many = [
    ...Array.from({ length: 11 }, (_, i) => med(`s-${i}`, "Napa", `${i} mg`, "Syrup", "Beximco")),
    med("u-late", "Napa", "500 mg", "Tablet", "Beximco"),
    ...Array.from({ length: 30 }, (_, i) => med(`x-${i}`, "Napa Extra", "500 mg", "Tablet", "Beximco")),
  ];
  const calls: string[] = [];
  const r = await matchRow(fakeApi(calls, many), { sku: "5", brand: "Napa", strength: "500 mg", form: "Tab", maker: "Beximco" });
  assert.deepEqual([r.status, r.uuid, calls.length], ["matched", "u-late", 2]);
});

test("no fit is none: the form does not fit, and the maker must start with the text", async () => {
  const form = await matchRow(fakeApi(), { sku: "3", brand: "Napa Extend", strength: "665 mg", form: "Tab", maker: "Beximco" });
  const maker = await matchRow(fakeApi(), { sku: "4", brand: "Napa", strength: "500 mg", form: "Tab", maker: "Pharmaceuticals" });
  assert.equal(form.status, "none");
  assert.equal(maker.status, "none");
});

test("migrate writes the match columns and skips rows already in the output", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mig-"));
  const input = join(dir, "in.csv");
  const output = join(dir, "out.csv");
  writeFileSync(input, "sku,brand,strength,form,maker,price\n1,Napa,500 mg,Tab,Beximco,1.20\n2,Singlin,0.5 mg,Tab,Renata,6\n");

  const calls: string[] = [];
  await migrate(fakeApi(calls), input, output);
  assert.equal(calls.length, 2);

  const { rows } = parseCsv(readFileSync(output, "utf8"));
  assert.deepEqual(rows.map((r) => [r.sku, r.match_status, r.oushodh_uuid, r.candidates]), [
    ["1", "matched", "u-napa", ""],
    ["2", "review", "", "u-sing-1 u-sing-2"],
  ]);

  const again: string[] = [];
  await migrate(fakeApi(again), input, output);
  assert.equal(again.length, 0);
});
