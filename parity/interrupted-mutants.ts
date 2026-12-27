// Mutants of the rules of parity/interrupted.ts: what is okra's own, and what a
// stopped run leaves. Copies stay in the owned scratch; no working source is edited.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { run } from "./process";

const root = join(import.meta.dir, "..");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
const compiler = join(scratch, "ergo");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
/**
 * guard is the case of interrupted.ts, and fails is the line of it that must fail;
 * or guard is "test PACKAGE" for a law of a package, or "removals" for that check.
 */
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
    to: "\tfor path in staging.Foreign(dir) {\n\t\ttree.Remove(dir, path) catch {\n\t\tcase tree.Kept:\n\t\t}\n\t}\n",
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
  {
    name: "room-needs-no-record",
    file: "staging/staging.ergo",
    from: "slices.Contains(n.Rooms, name) && isFolder(at(area, name))",
    to: "(slices.Contains(n.Rooms, name) || true) && isFolder(at(area, name))",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "list-sweeps-what-is-not-recorded",
    file: "staging/staging.ergo",
    from: "slices.Contains(n.Rooms, name) && isFolder(at(area, name))",
    to: "(slices.Contains(n.Rooms, name) || true) && isFolder(at(area, name))",
    guard: "list",
    fails: "a list changes nothing but okra's own rooms",
  },
  {
    name: "room-may-be-a-link",
    file: "staging/staging.ergo",
    from: "slices.Contains(n.Rooms, name) && isFolder(at(area, name))",
    to: "slices.Contains(n.Rooms, name)",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "manifest-may-be-a-link",
    file: "staging/staging.ergo",
    from: "\tif seen.Kind != fs.FileEntry { return Strange }\n",
    to: "\tif seen.Kind == fs.DirEntry { return Strange }\n",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "half-a-manifest-is-not-okras",
    file: "staging/staging.ergo",
    from: "!strings.HasPrefix(heading, lines[0])",
    to: "lines[0] != heading",
    guard: "nothing-left",
    fails: "add leaves nothing hidden, a hundred times",
  },
  {
    name: "room-made-before-its-record",
    file: "staging/staging.ergo",
    from: '\t// A line of its own, whatever a run that ended left before it.\n\tlet first = if manifestOf(area) == Missing { heading } else { "" }\n\ttry fs.Writes.AppendFile(at(area, manifest), first+"\\n"+name+"\\n")\n\tlet room = at(area, name)\n\ttry fs.Writes.Mkdir(room, fs.PrivateDir()) catch {\n\tcase fs.Exists:\n\t\treturn fs.Failed{Path: room, Reason: "file exists"}\n\t}\n',
    to: '\tlet room = at(area, name)\n\ttry fs.Writes.Mkdir(room, fs.PrivateDir()) catch {\n\tcase fs.Exists:\n\t\treturn fs.Failed{Path: room, Reason: "file exists"}\n\t}\n\t// A line of its own, whatever a run that ended left before it.\n\tlet first = if manifestOf(area) == Missing { heading } else { "" }\n\ttry fs.Writes.AppendFile(at(area, manifest), first+"\\n"+name+"\\n")\n',
    guard: "test staging",
    fails: "OnlyRecordedGoes",
  },
  {
    name: "removal-descends-a-link",
    file: "tree/tree.ergo",
    from: "\tif seen.Kind == fs.DirEntry {\n\t\tlet entries = fs.Files.ReadDir(path) catch {\n\t\tcase _:\n\t\t\t[]string{}\n\t\t}\n\t\tlet again = fs.Entries.ReadEntry(path) catch {\n\t\tcase _:\n\t\t\treturn Kept{Path: path}\n\t\t}\n\t\tif again.Kind != fs.DirEntry || again.ID != seen.ID { return Kept{Path: path} }\n",
    to: "\tlet through = fs.Files.Stat(path) catch {\n\tcase _:\n\t\treturn Kept{Path: path}\n\t}\n\tif through.Dir {\n\t\tlet entries = fs.Files.ReadDir(path) catch {\n\t\tcase _:\n\t\t\t[]string{}\n\t\t}\n",
    guard: "links",
    fails: "what a link leads to, untouched by repo clean --all --yes",
  },
  {
    name: "removal-goes-by-way-of-a-link",
    file: "tree/tree.ergo",
    from: "\t\t\tif !isFolder(at) { return false }\n",
    to: '\t\t\tif at == "" { return false }\n',
    guard: "links",
    fails: "what a link leads to, untouched by repo clean --all --yes",
  },
  {
    name: "removal-crosses-to-another-disk",
    file: "tree/tree.ergo",
    from: "\tif seen.ID.Dev() != disk { return Kept{Path: path} }\n",
    to: '\tif seen.ID.Dev() != disk && path == "" { return Kept{Path: path} }\n',
    guard: "test tree",
    fails: "AnotherDiskStays",
  },
  {
    name: "fetch-resets-a-linked-clone",
    file: "checkout/folder.ergo",
    from: "\t\tif !cachefile.Own(f.dir, path) { return repo.RefreshRefused }\n",
    to: "",
    guard: "links",
    fails: "what a link leads to, untouched by repo fetch of a clone",
  },
  {
    name: "another-remover",
    file: "launchd/launchd.ergo",
    from: "\ttree.File(a.Dir, plist) catch {",
    to: "\tfs.Writes.Remove(plist) catch {",
    guard: "removals",
    fails: "fs.Writes.Remove",
  },
  {
    name: "half-skill-counts-as-installed",
    file: "cli/skills_add.ergo",
    from: "{ !contains(have.Managed, name) && skills.PartOf(setup.Dir, name, files) }",
    to: '{ !contains(have.Managed, name) && name == "" && skills.PartOf(setup.Dir, name, files) }',
    guard: "half",
    fails: "add completes a half skill that no lock names",
  },
  {
    name: "half-skill-may-hold-anything",
    file: "skills/folder.ergo",
    from: "\tmatch want.Get(asked(path)) {\n\tcase None:\n\t\tfalse\n",
    to: "\tmatch want.Get(asked(path)) {\n\tcase None:\n\t\ttrue\n",
    guard: "half",
    fails: "add leaves a skill with anything else in it",
  },
  {
    name: "old-skill-goes-whole",
    file: "skills/sweep.ergo",
    from: "isRecord(room, entry) || (n.Kind == removing && path == formerAt(room))",
    to: "isRecord(room, entry) || path == formerAt(room)",
    guard: "race",
    fails: "update, file added",
  },
  {
    name: "changed-file-goes-as-known",
    file: "skills/sweep.ergo",
    from: '\t\tif w.known.Get(digestOf(inside, "file", text)) == None && !alike(filepath.Join([]string{w.folder, inside}), text) {',
    to: '\t\tif w.known.Get(digestOf(inside, "file", text)) == None && !here(filepath.Join([]string{w.folder, inside})) {',
    guard: "race",
    fails: "update, file edited",
  },
  {
    name: "keep-goes-unrecorded",
    file: "skills/sweep.ergo",
    from: "\tif aside && !record(w, to) { return []Kept{} }\n",
    to: "",
    guard: "race",
    fails: "update killed after a keep, then one whole command",
  },
  {
    name: "record-is-believed",
    file: "skills/sweep.ergo",
    from: "if couldKeep(w, inside) {",
    to: "if here(filepath.Join([]string{dir, inside})) {",
    guard: "race",
    fails: "a record that names what okra did not keep",
  },
  {
    name: "written-to-since-it-was-read",
    file: "tree/tree.ergo",
    from: " || now.Size != seen.Size || now.ModTime != seen.ModTime",
    to: "",
    guard: "test tree",
    fails: "WrittenToStays",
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
  if (mutant.guard === "removals") {
    const check = await run(process.execPath, [join(root, "parity/removals.ts"), module], root);
    return check.code === 1 && check.out.includes(mutant.fails)
      ? undefined
      : `survived: ${check.out}`;
  }
  if (mutant.guard.startsWith("test ")) {
    const test = await run(compiler, ["test", join(module, mutant.guard.slice(5))], root);
    const said = test.out + test.err;
    return test.code !== 0 && new RegExp(`^FAIL.*${mutant.fails}`, "m").test(said)
      ? undefined
      : `survived or wrong failure: ${said}`;
  }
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
