import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Api } from "./client.ts";
import { formatCsv, parseCsv, type Row } from "./csv.ts";
import { matchRow } from "./match.ts";

const NEEDED = ["sku", "brand", "strength", "form", "manufacturer"];
const EXTRA = ["oushodh_uuid", "match_status", "candidates"];

/**
 * Reads the input list and writes the input columns plus the three match columns.
 * Rows already in the output file (by sku) are copied without a new search, so a stopped run can be started again.
 * The output file is rewritten after every searched row.
 */
export async function migrate(api: Api, input: string, output: string, log: (line: string) => void = () => {}) {
  // Excel puts a mark before the first column name, which would hide it.
  const { header, rows } = parseCsv(readFileSync(input, "utf8").replace(/^\uFEFF/, ""));
  const missing = NEEDED.filter((name) => !header.includes(name));
  if (missing.length) throw new Error(`${input} has no column ${missing.join(", ")}.`);
  // The SKU says which rows are done, so two rows cannot share one.
  const skus = new Set(rows.map((r) => r.sku?.trim()));
  if (skus.has("") || skus.size < rows.length) throw new Error(`Each row of ${input} needs its own SKU.`);
  const outHeader = [...header, ...EXTRA];
  const done = new Map<string, Row>();

  if (existsSync(output)) {
    for (const r of parseCsv(readFileSync(output, "utf8")).rows) done.set(r.sku ?? "", r);
  }

  const write = () => writeFileSync(output, formatCsv(outHeader, rows.map((r) => done.get(r.sku ?? "")).filter((r) => r !== undefined)));
  const counts = { matched: 0, review: 0, none: 0, copied: 0 };

  for (const [i, row] of rows.entries()) {
    const sku = row.sku ?? "";
    const old = done.get(sku);
    if (old) {
      counts.copied++;
      continue;
    }

    const m = await matchRow(api, row);
    done.set(sku, { ...row, oushodh_uuid: m.uuid, match_status: m.status, candidates: m.status === "review" ? m.candidates.join(" ") : "" });
    counts[m.status]++;
    write();
    log(`${i + 1} of ${rows.length}  ${sku} ${row.brand}: ${m.status}${m.candidates.length ? `, ${m.candidates.length} candidates` : ""}`);
  }

  write();
  return counts;
}
