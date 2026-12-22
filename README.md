# Oushodh example: migrate a stock list (Node.js)

This example matches an existing stock list (a CSV file) to Oushodh medicine IDs. For each row it searches the API,
keeps only the answers that fit the row, and writes the medicine `uuid` next to your own data. It is an example, not
production software.

## Rules it shows

- **The key stays on the server.** It is read from `OUSHODH_API_KEY`, never written in code or files.
- **Store IDs, not API answers.** The output holds the `uuid` and your own columns. No name, generic or price from an
  answer is copied into the file.
- **Matching rule.** Search the brand, 10 rows a page. Search lists the exact brand first, so the next page is read
  only while the last row still has that brand. Keep answers whose brand, strength, dosage form and maker fit
  (spaces and case removed, short forms such as Tab, Cap, Syp, Susp, Inj expanded, maker compared by "starts with").
  One fit is `matched`. Several are `review`, with their uuids. None is `none`. The first result is never taken only
  because it ranks first.
- **No bulk collection.** One search per row, with more pages only for a brand that fills the first. The medicine
  list is never paged through.
- **Errors.** The SDK retries `429 rate_limited` (it waits for `Retry-After`), `5xx` and network errors
  (`maxRetries: 3`). A used-up daily or monthly limit is not retried. If a row still fails, the command
  stops, keeps the finished rows in the output file, and can be run again.

## Setup

Node 22.18 or newer (it runs TypeScript directly) and pnpm.

```sh
pnpm install
cp .env.example .env     # then put your key after OUSHODH_API_KEY=
```

| Variable | Meaning |
|---|---|
| `OUSHODH_API_KEY` | Your API key (starts with `oush_`). Required. |
| `OUSHODH_BASE_URL` | Optional. Defaults to `https://api.oushodh.dev`. Use a local or test API address here. |

To use a test key, put it in `.env` (git ignores that file) or set it in your shell for one run:
`OUSHODH_API_KEY=... OUSHODH_BASE_URL=... pnpm match data/stock-list.csv out.csv`.

## Run

```sh
pnpm match data/stock-list.csv out.csv
```

`out.csv` has the input columns plus:

| Column | Meaning |
|---|---|
| `oushodh_uuid` | The medicine `uuid`, for `matched` rows only. |
| `match_status` | `matched`, `review` or `none`. |
| `candidates` | Space-separated uuids, for `review` rows only. |

The run can be repeated. Rows already in `out.csv` (by `sku`) are copied without a new search. Delete `out.csv` to
start again.

`data/stock-list-matched.example.csv` is the expected result for `data/stock-list.csv` as of 30 November 2026. The
data changes, so your result can differ later. (The example file has Windows line endings; this command writes
plain `\n`.)

## The rows in the sample list

- **1001 to 1005, 1007 to 1009, 1011 to 1015:** one medicine fits. `matched`.
- **1006 Napa Extend:** the form in the data is "Tablet (Extended Release)", so the short form `Tab` (Tablet) does not
  fit. `none`.
- **1010 Monas:** the maker in the data is "The ACME Laboratories Ltd.", and "ACME" does not start it. `none`.
- **1016 Singlin:** two medicines fit. `review`, with both uuids. A person picks.
- **1017 Sekl0:** the brand is misspelled, so nothing fits. `none`.
- **1018 Paracetamol:** a generic name with no maker, so many medicines fit. `review`.
- **1019 Shop bag and 1020 Hand sanitizer:** not medicines. `none`.

## Test and check

```sh
pnpm test        # no network: a fake client stands in for the SDK
pnpm typecheck
```

## Layout

- `src/match.ts`: the matching rule.
- `src/migrate.ts`: reads the list, writes the output, resumes.
- `src/csv.ts`: a small CSV reader and writer.
- `src/client.ts`: builds the SDK client (`@oushodh/sdk`).
- `src/cli.ts`: the `match` command.

## Links

- Integration guide: https://oushodh.dev/docs/integration
- This example: https://oushodh.dev/docs/integration/migrate
- Terms of use: https://oushodh.dev/terms-of-use

Not medical advice: the data describes medicines.
