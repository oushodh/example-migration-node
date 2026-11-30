import { createClient } from "./client.ts";
import { migrate } from "./migrate.ts";

const [cmd, input, output] = process.argv.slice(2);

if (cmd !== "match" || !input || !output) {
  console.error("Usage: pnpm match <in.csv> <out.csv>");
  process.exit(2);
}

try {
  const counts = await migrate(createClient(), input, output, console.log);
  console.log(`Done. matched ${counts.matched}, review ${counts.review}, none ${counts.none}, copied from earlier run ${counts.copied}.`);
} catch (error) {
  // The output file holds every row finished so far. Run the same command again to carry on.
  console.error(`Stopped: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
