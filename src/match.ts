import type { Api, Medicine } from "./client.ts";
import type { Row } from "./csv.ts";

export type Status = "matched" | "review" | "none";
export interface Match {
  status: Status;
  uuid: string;
  candidates: string[];
}

// Your own short forms, expanded before comparing.
const SHORT: Record<string, string> = { tab: "tablet", cap: "capsule", syp: "syrup", inj: "injection", susp: "suspension" };

const squash = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/\s+/g, "");
const form = (s: string) => {
  const f = squash(s).replace(/\.$/, "");
  return SHORT[f] ?? f;
};

/** Brand, strength, form and manufacturer must all fit. Exactly one fit is a match; never the first result by rank. */
export async function matchRow(api: Api, row: Row): Promise<Match> {
  const brand = (row.brand ?? "").trim();
  if (brand.length < 2) return { status: "none", uuid: "", candidates: [] };

  // The API lists the exact brand first, 10 rows a page: read on only while the last row still has it.
  const items: Medicine[] = [];
  let total = 0;
  do {
    const page = await api.search(brand, { limit: 10, offset: items.length });
    if (page.items.length === 0) break;
    items.push(...page.items);
    total = page.total;
  } while (items.length < total && squash(items.at(-1)!.brand) === squash(brand));

  const found = items
    .filter(
      (m) =>
        squash(m.brand) === squash(row.brand) &&
        squash(m.strength) === squash(row.strength) &&
        squash(m.dosage_form) === form(row.form ?? "") &&
        squash(m.manufacturer?.name).startsWith(squash(row.manufacturer)),
    )
    .map((m) => m.uuid);

  if (found.length === 1) return { status: "matched", uuid: found[0]!, candidates: [] };
  return { status: found.length > 1 ? "review" : "none", uuid: "", candidates: found };
}
