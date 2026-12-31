// Proves that the bench's numbers do not depend on where the checkout is or on who runs it: exits 1
// unless one command's allocations are the same from a short path and from a path 200 bytes longer,
// run there with a longer PATH and TMPDIR and with more variables. It needs what the bench needs.
//   ERGO=/path/to/ergo bun bench/place.ts
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { hostBuild, prepare, root, scratchFolder } from "./build";
import { bench } from "./run";

const command = "repo-list";

type Seen = Record<string, { runs: number; bytes: number }>;
/**
 * 40 runs by their count of allocations, with the least bytes of each. Now and then the runtime
 * itself allocates once more or less, so only runs of one count can be compared.
 */
async function read() {
  prepare();
  const world = await bench([{ name: "okra", path: hostBuild(join(scratchFolder(), "host")) }]);
  const seen: Seen = {};
  for (let run = 0; run < 40; run++) {
    const { allocations, bytes } = await world.allocations(command, 1);
    const same = (seen[allocations] ??= { runs: 0, bytes });
    same.runs++;
    same.bytes = Math.min(same.bytes, bytes);
  }
  world.stop();
  return seen;
}

function compare() {
  const top = mkdtempSync(join(realpathSync("/tmp"), "okra-place-"));
  process.once("exit", () => rmSync(top, { recursive: true, force: true }));
  const listed = spawnSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  });
  if (listed.status !== 0) throw new Error(`git ls-files: ${listed.stderr}`);
  const files = listed.stdout.split("\0").filter(Boolean);
  const from = (folder: string, more: Record<string, string>) => {
    const place = join(top, folder);
    for (const file of files) cpSync(join(root, file), join(place, file));
    const done = spawnSync(process.execPath, [join(place, "bench/place.ts"), "--read"], {
      env: { ...process.env, ...more },
      encoding: "utf8",
    });
    if (done.status !== 0) throw new Error(`${folder}: ${done.stderr}`);
    const seen: Seen = JSON.parse(done.stdout);
    return seen;
  };
  const temporary = join(top, "t".repeat(150));
  mkdirSync(temporary);
  const short = from("s", {});
  const long = from("l".repeat(201), {
    PATH: `${process.env.PATH}:/nonexistent/${"p".repeat(200)}`,
    TMPDIR: temporary,
    OKRA_PLACE_ONE: "1".repeat(100),
    OKRA_PLACE_TWO: "2",
  });
  const shared = Object.keys(short)
    .filter((count) => long[count])
    .toSorted((a, b) => short[b]!.runs + long[b]!.runs - short[a]!.runs - long[a]!.runs)[0];
  if (!shared) throw new Error("no two runs made the same number of allocations");
  const [a, b] = [short[shared]!.bytes, long[shared]!.bytes];
  console.log(`${command}, ${shared} allocations: ${a} bytes short, ${b} bytes long`);
  if (a !== b) {
    console.log("the numbers depend on the place");
    process.exitCode = 1;
  }
}

if (process.argv.includes("--read")) console.log(JSON.stringify(await read()));
else compare();
