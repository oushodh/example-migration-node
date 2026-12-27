# Oushodh starter: migrate a stock list (Node.js)

A command that matches your stock list, a CSV file, to Oushodh medicine IDs and writes the `uuid` next to your own data.

## Start in 3 steps

You need Node 22.18 or newer and pnpm.

1. Get the code. This also installs the packages and makes your `.env` file.

   ```sh
   git clone https://github.com/oushodh/example-migration-node.git
   cd example-migration-node
   pnpm bootstrap
   ```

2. Get a free key at https://app.oushodh.dev/keys and put it in `.env`, after `OUSHODH_API_KEY=`.

3. Match the list that comes with the code. It has 20 rows. A free key takes 30 searches a minute, so
   the command waits when a longer list goes over that.

   ```sh
   pnpm match data/stock-list.csv out.csv
   ```

To use your own list, give it the columns `sku`, `brand`, `strength`, `form`, `manufacturer` and `price`. Other
columns are copied as they are.

## What you get

`out.csv` has your columns plus three:

| Column | Meaning |
|---|---|
| `oushodh_uuid` | The medicine `uuid`, for `matched` rows only. |
| `match_status` | `matched`, `review` or `none`. |
| `candidates` | The uuids that fit, with spaces between them, for `review` rows only. |

You can run the command again. Rows that are in `out.csv` already (by `sku`) are copied without a new search. Delete
`out.csv` to start from the first row.

`data/stock-list-matched.example.csv` is the result for the list as of 30 Nov, 2026. The data changes, so yours can differ.
These rows show why a person must read the result:

- **1006 Napa Extend:** the form in the data is "Tablet (Extended Release)", so `Tab` (Tablet) does not fit. `none`.
- **1010 Monas:** the manufacturer in the data is "The ACME Laboratories Ltd.", and "ACME" does not start it. `none`.
- **1016 Singlin:** two medicines fit. `review`, with both uuids. A person picks.
- **1017 Sekl0:** the brand is misspelled, so nothing fits. `none`.
- **1018 Paracetamol:** a generic name with no manufacturer, so many medicines fit. `review`.
- **1019 Shop bag and 1020 Hand sanitizer:** not medicines. `none`.

## How it works

- **The SDK makes the calls.** The command uses `@oushodh/sdk` (https://oushodh.dev/docs/sdks), which reads
  `OUSHODH_API_KEY`. The key is never written to a file or to the output.
- **The matching rule.** It searches the brand, 10 rows a page. Search lists the exact brand first, so the next page is read
  only while the last row still has that brand. A row fits when brand, strength, dosage form and manufacturer fit: spaces and
  case are ignored, short forms such as Tab, Cap, Syp, Susp and Inj are expanded, and the manufacturer must start with your
  text. One fit is `matched`, several are `review`, none is `none`. The first result is never taken because it ranks first.
- **IDs are saved, answers are not.** No name, generic name or price from an answer goes into the file.
- **It never reads the whole medicine list.** One search a row, and more pages only for a brand that fills the first.
- **Errors.** The SDK tries again after a `5xx`, a network error or a `429 rate_limited`, and waits the whole `Retry-After`,
  up to a minute. Nobody waits for a page here, so that is right for this command. A used-up month or day is not tried
  again: the command stops, says why, and keeps the rows that are done.

## Where to change things

| I want to… | File |
|---|---|
| Change when a row fits, or add a short form | `src/match.ts` |
| Read other column names, or write other columns | `src/migrate.ts` |
| Change the timeout or the retries | `src/client.ts` |
| Change the messages | `src/cli.ts` |
| Read another kind of file | `src/csv.ts` |

## Tests

```sh
pnpm test        # no network and no key: a fake stands in for the API
pnpm typecheck
```

## Put it online

There is nothing to host: run the command on your own computer or server, where `OUSHODH_API_KEY` is set. Set
`OUSHODH_BASE_URL` only to use another address than `https://api.oushodh.dev`.

After the run, save each `oushodh_uuid` in your own database beside the SKU, and read the details live from then on.

## Limits

- Each row is one search or more, and each search is one request. Check that your list fits your plan:
  https://oushodh.dev/docs/rate-limits
- What you may store: https://oushodh.dev/docs/what-you-may-store

## Links

- This example: https://oushodh.dev/docs/integration/migrate
- Integration guide: https://oushodh.dev/docs/integration
- The SDK: https://oushodh.dev/docs/sdks
- Error codes: https://oushodh.dev/docs/errors
- Terms of use: https://oushodh.dev/terms-of-use

Not medical advice: the data describes medicines.
