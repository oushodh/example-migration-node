import type { Api } from "./client.ts";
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

/** Brand, strength, form and maker must all fit. Exactly one fit is a match; never the first result by rank. */
export async function matchRow(api: Api, row: Row): Promise<Match> {
  const brand = (row.brand ?? "").trim();
  if (brand.length < 2) return { status: "none", uuid: "", candidates: [] };

  const { items } = await api.search(brand, { limit: 50 });
  const found = items
    .filter(
      (m) =>
        squash(m.brand) === squash(row.brand) &&
        squash(m.strength) === squash(row.strength) &&
        squash(m.dosage_form) === form(row.form ?? "") &&
        squash(m.manufacturer).startsWith(squash(row.maker)),
    )
    .map((m) => m.uuid);

  if (found.length === 1) return { status: "matched", uuid: found[0]!, candidates: [] };
  return { status: found.length > 1 ? "review" : "none", uuid: "", candidates: found };
}
