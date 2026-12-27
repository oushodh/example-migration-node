import { existsSync } from "node:fs";
import { OushodhError } from "@oushodh/sdk";
import { createClient } from "./client.ts";
import { migrate } from "./migrate.ts";

const [cmd, input, output] = process.argv.slice(2);

if (cmd !== "match" || !input || !output) {
  console.error("Usage: pnpm match <in.csv> <out.csv>");
  process.exit(2);
}
if (!existsSync(input)) {
  console.error(`There is no file ${input}.`);
  process.exit(2);
}

const api = createClient();
if (!api) {
  console.error("Set OUSHODH_API_KEY in .env, then start again. Get a free key: https://app.oushodh.dev/keys");
  process.exit(1);
}

try {
  const counts = await migrate(api, input, output, console.log);
  console.log(`
matched  ${counts.matched}
review   ${counts.review}
none     ${counts.none}
copied   ${counts.copied} (from an earlier run)

The result is in ${output}. A person picks one of the candidates for each "review" row.`);
} catch (error) {
  const code = error instanceof OushodhError && error.code ? ` (${error.status} ${error.code})` : "";
  console.error(`Stopped: ${error instanceof Error ? error.message : error}${code}`);
  if (existsSync(output)) console.error(`The rows that are done are saved in ${output}. Run the same command again to carry on.`);
  process.exit(1);
}
