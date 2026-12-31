// Holds okra to bench/budgets.json: exit 1 when a row is worse than its limit.
//   ERGO=/path/to/ergo bun bench/check.ts [--only=COMMAND,...]
//   ERGO=/path/to/ergo bun bench/check.ts --write [--series=16]    measure, and tighten the limits
// The four shipped binaries' sizes are held on every host. They hold the path of the builder's Ergo
// cache (bench/README.md), so a home folder with a longer name than the limits' may add a page or two.
// Instructions, peak memory and allocations are held on darwin/arm64, where they were measured.
// A row over its limit is measured again, up to four times more, and judged by its best series:
// a loss stays over in all five, and a moment of load does not.
// --write sets a limit to the highest reading of the series plus their spread (highest less lowest):
// sixteen series in a row do not show how far the next session drifts. It never raises a limit: one
// that must rise is deleted by hand, in a commit that says why. Run it with nothing heavy beside it.
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { platforms } from "../scripts/release";
import { host, hostBuild, prepare, scratchFolder, ship } from "./build";
import { bench, option, reading } from "./run";

const file = join(import.meta.dir, "budgets.json");
const held = ["instructions", "peak", "allocations", "bytes"] as const;
type Held = (typeof held)[number];
type Counts = Partial<Record<Held, number>>;
type Budget = { measured: number; limit: number };
type Budgets = {
  sizes: Record<string, number>;
  commands: Record<string, Partial<Record<Held, Budget>>>;
};
const budgets: Budgets = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : { sizes: {}, commands: {} };
const writing = process.argv.includes("--write");
const only = option("only", "").split(",").filter(Boolean);
const runs = 40;

const scratch = scratchFolder();
prepare();
let over = 0;
function judge(row: string, metric: string, value: number, limit: number | undefined) {
  if (limit !== undefined && value <= limit) return;
  over++;
  console.log(
    limit === undefined
      ? `NO BUDGET ${row}: ${metric} ${value}`
      : `OVER BUDGET ${row}: ${metric} ${value}, limit ${limit} (+${((value / limit - 1) * 100).toFixed(2)}%)`,
  );
}

for (const [platform, name] of Object.entries(platforms)) {
  const { size } = statSync(ship(platform, join(scratch, "ship")));
  if (writing) budgets.sizes[name] = Math.min(size, budgets.sizes[name] ?? Infinity);
  else judge(name, "size", size, budgets.sizes[name]);
}

if (host === "darwin/arm64") {
  const builds = [{ name: "okra", path: hostBuild(join(scratch, "host")) }];
  // A command's work follows how the disk laid its files out, so no two series share a world.
  let world = await bench(builds);
  const renew = async () => {
    world.stop();
    world = await bench(builds);
  };
  /** One series: what 40 runs of a command, and 10 of its counting twin, read. */
  const series = async (name: string): Promise<Counts> => {
    const { instructions, peak } = reading(Object.values(await world.rows(name, runs)).flat());
    if (!world.counted.includes(name)) return { instructions, peak };
    return { instructions, peak, ...(await world.allocations(name, 10)) };
  };
  const wanted = world.names.filter(
    (name) => name !== "empty-c" && (only.length === 0 || only.includes(name)),
  );
  if (writing) {
    // Whole series one after another, so that each row is measured at several times.
    const seen: Record<string, Counts[]> = {};
    for (let s = 0; s < Number(option("series", "16")); s++) {
      for (const name of wanted) (seen[name] ??= []).push(await series(name));
      await renew();
    }
    for (const [name, all] of Object.entries(seen))
      for (const metric of held) {
        const values = all.flatMap((one) => one[metric] ?? []).toSorted((a, b) => a - b);
        if (values.length === 0) continue;
        const row = (budgets.commands[name] ??= {});
        const highest = values.at(-1)!;
        const limit = Math.min(highest + (highest - values[0]!), row[metric]?.limit ?? Infinity);
        row[metric] = { measured: values[values.length >> 1]!, limit };
      }
  } else
    for (const name of wanted) {
      const budget = budgets.commands[name] ?? {};
      const isOver = (now: Counts) =>
        held.some((m) => (now[m] ?? 0) > (budget[m]?.limit ?? Infinity));
      let now = await series(name);
      for (let again = 0; again < 4 && isOver(now); again++) {
        await renew();
        const next = await series(name);
        for (const metric of held)
          if (now[metric] !== undefined) now[metric] = Math.min(now[metric], next[metric]!);
      }
      for (const metric of held)
        if (now[metric] !== undefined) judge(name, metric, now[metric], budget[metric]?.limit);
    }
  world.stop();
} else
  console.log(`${host}: only the binaries' sizes are held here; the other rows need darwin/arm64`);

if (writing) writeFileSync(file, `${JSON.stringify(budgets, null, 2)}\n`);
else console.log(over === 0 ? "within budget" : `${over} over budget`);
process.exitCode = over === 0 ? 0 : 1;
