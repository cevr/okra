// Mutants of the rules of parity/interrupted.ts: what is okra's own, and what a
// stopped run leaves. Copies stay in the owned scratch; no working source is edited.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { run } from "./process";

const root = join(import.meta.dir, "..");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
const compiler = join(scratch, "ergo");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
/** guard is the case of interrupted.ts, and fails is the line of it that must fail. */
type Mutant = {
  name: string;
  file: string;
  from: string;
  to: string;
  guard: string;
  fails: string;
};
const mutants: Mutant[] = [
  {
    name: "clean-trusts-the-name",
    file: "cachefile/tree.ergo",
    from: "\tif !staging.Pending(dir) { return }\n",
    to: "\tfor path in staging.Foreign(dir) {\n\t\ttree.Remove(path) catch {\n\t\tcase tree.Kept:\n\t\t}\n\t}\n",
    guard: "look-alikes",
    fails: "look-alikes untouched by repo clean --days 30",
  },
  {
    name: "mark-text-not-checked",
    file: "staging/staging.ergo",
    from: "Ground.Link(at(dir, area+suffix)) == Some[string]{Value: markText(area)}",
    to: "Ground.Link(at(dir, area+suffix)) != None",
    guard: "look-alikes",
    fails: "look-alikes untouched by repo clean --days 30",
  },
  {
    name: "area-needs-no-mark",
    file: "staging/staging.ergo",
    from: "\tfor entry in names(dir) {\n\t\tif strings.HasPrefix(entry, base) && strings.HasSuffix(entry, suffix) {",
    to: "\tfor entry in names(dir) {\n\t\tif entry == base { out = out.Append(entry) }\n\t\tif entry != base+suffix && strings.HasPrefix(entry, base) && strings.HasSuffix(entry, suffix) {",
    guard: "look-alikes",
    fails: "look-alikes untouched by repo clean --days 30",
  },
  {
    name: "clean-skips-the-stale-sweep",
    file: "repo/cache.ergo",
    from: "\t\tif !how.DryRun { finish(unfinished) }\n",
    to: "\t\tif false { finish(unfinished) }\n",
    guard: "clean",
    fails: "SIGKILL during clean --days 30: the same clean finishes it",
  },
  {
    name: "list-skips-the-stale-sweep",
    file: "cli/skills.ergo",
    from: "\t\tsettleIfFree(setup)\n",
    to: "",
    guard: "skills",
    fails: "SIGKILL during skills add: nothing hidden is left, after list",
  },
  {
    name: "lock-not-reconciled-first",
    file: "cli/skills_turn.ergo",
    from: "\ttry settle(setup)\n\tlet stops",
    to: "\tlet stops",
    guard: "skills",
    fails: "SIGKILL during skills add: the lock is the folder",
  },
  {
    name: "ctrl-c-leaves-staging",
    file: "cli/skills_turn.ergo",
    from: "\tcase signal.Stopped as s:\n\t\ttry settle(setup)\n",
    to: "\tcase signal.Stopped as s:\n",
    guard: "skills",
    fails: "SIGINT during skills add: nothing hidden is left, at once",
  },
];
// Every selected mutant runs; a surviving, unbuildable or uneditable mutant
// is reported and the run goes on, so one run names every failure.
async function judge(mutant: Mutant, dir: string): Promise<string | undefined> {
  const module = join(dir, "ergo");
  await cp(join(root, "ergo"), module, { recursive: true });
  const path = join(module, mutant.file);
  const source = await readFile(path, "utf8");
  if (source.split(mutant.from).length !== 2) return "edit not unique";
  await writeFile(
    path,
    source.replace(mutant.from, () => mutant.to),
  );
  const binary = join(dir, "okra");
  const built = await run(compiler, ["build", join(module, "cmd/okra"), "-o", binary], root);
  if (built.code !== 0) return `unbuildable: ${built.out}${built.err}`;
  const result = await run(
    process.execPath,
    [join(root, "parity/interrupted.ts"), `--binary=${binary}`, `--case=${mutant.guard}`],
    root,
    { OKRA_PARITY_SCRATCH: scratch },
    900_000,
  );
  if (result.code !== 1 || !result.out.includes(`FAIL ${mutant.fails}: `))
    return `survived or wrong failure: ${result.out}${result.err}`;
  return undefined;
}
const selected = mutants.filter((m) => !only || m.name === only);
if (!selected.length) throw new Error("No mutant selected");
const failed: string[] = [];
for (const mutant of selected) {
  const dir = await mkdtemp(join(scratch, "interrupted-mutant-"));
  let problem: string | undefined;
  try {
    problem = await judge(mutant, dir);
  } catch (error) {
    problem = `harness error: ${error instanceof Error ? error.message : String(error)}`;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  if (problem === undefined) console.log(`killed ${mutant.name}`);
  else {
    failed.push(mutant.name);
    console.log(`NOT KILLED ${mutant.name}: ${problem}`);
  }
}
if (failed.length) {
  console.log(
    `INTERRUPTED MUTANTS EXIT: 1 (${selected.length - failed.length} killed; not killed: ${failed.join(", ")})`,
  );
  process.exit(1);
}
console.log(`INTERRUPTED MUTANTS EXIT: 0 (${selected.length} killed)`);
