// Mutants of the rules of parity/interrupted.ts: what is okra's own, and what a
// stopped run leaves. Copies stay in the owned scratch; no working source is edited.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { run } from "./process";

const root = join(import.meta.dir, "..");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
const compiler = join(scratch, "ergo");
const only = process.argv
  .find((a) => a.startsWith("--only="))
  ?.slice(7)
  .split(",");
/**
 * guard is the case of interrupted.ts, and fails is the line of it that must fail;
 * or guard is "test PACKAGE" for a law of a package, "removals" for that check, or
 * "spelling" for a case of spelling.ts.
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
    from: "if marked(dir, area) { out = out.Append(area) }",
    to: "if Ground.Link(at(dir, area+suffix)) != None { out = out.Append(area) }",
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
    name: "room-needs-no-mark",
    file: "staging/staging.ergo",
    from: "isRoom(name) && marked(area, name) && isFolder(at(area, name))",
    to: "isRoom(name) && isFolder(at(area, name))",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "list-sweeps-what-has-no-mark",
    file: "staging/staging.ergo",
    from: "isRoom(name) && marked(area, name) && isFolder(at(area, name))",
    to: "isRoom(name) && isFolder(at(area, name))",
    guard: "list",
    fails: "a list changes nothing but okra's own rooms",
  },
  {
    name: "any-link-marks-a-room",
    file: "staging/staging.ergo",
    from: "isRoom(name) && marked(area, name) && isFolder(at(area, name))",
    to: "isRoom(name) && Ground.Link(at(area, name+suffix)) != None && isFolder(at(area, name))",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "mark-text-by-its-beginning",
    file: "staging/staging.ergo",
    from: "{ Ground.Link(at(dir, name+suffix)) == Some[string]{Value: markText(name)} }",
    to: '{\n\tlet text = match Ground.Link(at(dir, name+suffix)) {\n\tcase Some[string] as t:\n\t\tt.Value\n\tcase None:\n\t\t""\n\t}\n\tstrings.HasPrefix(text, markText(name))\n}',
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "room-may-be-a-link",
    file: "staging/staging.ergo",
    from: "isRoom(name) && marked(area, name) && isFolder(at(area, name))",
    to: "isRoom(name) && marked(area, name)",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "mark-may-name-any-path",
    file: "staging/staging.ergo",
    from: "isRoom(room) && marked(area, room) && !isFolder(at(area, room))",
    to: "marked(area, room) && (!isRoom(room) || !isFolder(at(area, room)))",
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "manifest-is-okras",
    file: "staging/staging.ergo",
    from: "\t\tfor room in looseIn(path) { removed(dir, at(path, room+suffix)) }\n",
    to: '\t\tfor room in looseIn(path) { removed(dir, at(path, room+suffix)) }\n\t\tremoved(dir, at(path, "manifest"))\n',
    guard: "planted",
    fails: "planted in okra's area, untouched by skills",
  },
  {
    name: "mark-with-no-room-stays",
    file: "staging/staging.ergo",
    from: "\t\tfor room in looseIn(path) { removed(dir, at(path, room+suffix)) }\n",
    to: "",
    guard: "nothing-left",
    fails: "add leaves nothing hidden, a hundred times",
  },
  {
    name: "room-made-before-its-mark",
    file: "staging/staging.ergo",
    from: '\ttry Ground.Tie(at(area, name+suffix), markText(name))\n\tlet room = at(area, name)\n\ttry fs.Writes.Mkdir(room, fs.PrivateDir()) catch {\n\tcase fs.Exists:\n\t\treturn fs.Failed{Path: room, Reason: "file exists"}\n\t}\n',
    to: '\tlet room = at(area, name)\n\ttry fs.Writes.Mkdir(room, fs.PrivateDir()) catch {\n\tcase fs.Exists:\n\t\treturn fs.Failed{Path: room, Reason: "file exists"}\n\t}\n\ttry Ground.Tie(at(area, name+suffix), markText(name))\n',
    guard: "test staging",
    fails: "OnlyRecordedGoes",
  },
  {
    name: "install-takes-any-folder",
    file: "skills/folder.ergo",
    from: "\tif !here(folder) { return }\n\tfor room",
    to: '\tif name != "" { return }\n\tfor room',
    guard: "hand-made",
    fails: "hand-made skills untouched and in no lock after add",
  },
  {
    name: "install-goes-by-looks",
    file: "skills/folder.ergo",
    from: "\tif !here(folder) { return }\n\tfor room",
    to: '\tif !here(folder) || !here(folder+"/SKILL.md") { return }\n\tfor room',
    guard: "hand-made",
    fails: "hand-made skills untouched and in no lock after add",
  },
  {
    name: "lock-not-asked",
    file: "cli/skills_add.ergo",
    from: "skills.Get(had, name) != None",
    to: "skills.Get(had, name) != None || true",
    guard: "hand-made",
    fails: "hand-made skills untouched and in no lock after add",
  },
  {
    name: "late-folder-taken",
    file: "skills/folder.ergo",
    from: "\t// Somebody may have made the folder while the files were written.\n\tif !ours { try free(dir, name) }\n",
    to: "",
    guard: "hand-made",
    fails: "a skill made by hand while okra writes it is untouched",
  },
  {
    name: "passed-over-not-named",
    file: "cli/skills_add.ergo",
    from: "\tif len(choices) != 1 || !choices[0].Installed { return }\n",
    to: "\tif len(choices) != 1 || choices[0].Installed { return }\n",
    guard: "hand-made",
    fails: "hand-made skills named, and exit 0 by add",
  },
  {
    name: "remove-path-takes-any-folder",
    file: "cli/skills.ergo",
    from: "\t\t\tif skills.Get(had, c.Name) == None {\n",
    to: "\t\t\tif skills.Get(had, c.Name) == None && !contains(installed, c.Name) {\n",
    guard: "hand-made",
    fails: "hand-made skills untouched and in no lock after remove PATH",
  },
  {
    name: "remove-does-not-tell",
    file: "cli/skills.ergo",
    from: "if skills.Was(gone) && skills.Get(had, name) == None {",
    to: "if !skills.Was(gone) && skills.Get(had, name) == None {",
    guard: "hand-made",
    fails: "remove NAME takes a hand-made skill, and says so",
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
    name: "record-not-compared",
    file: "skills/folder.ergo",
    from: "if len(files) == 0 {\n\t\t\t\tlanded = landed",
    to: "if len(files) >= 0 {\n\t\t\t\tlanded = landed",
    guard: "changed-since",
    fails: "add killed, the folder changed since: left by update --force",
  },
  {
    name: "digest-not-compared",
    file: "skills/folder.ergo",
    from: "if found == w.Value { continue }",
    to: "if found.Kind == w.Value.Kind && found.Size == w.Value.Size && found.Perm == w.Value.Perm { continue }",
    guard: "changed-since",
    fails: "add killed, the folder changed since: left by the list",
  },
  {
    name: "more-files-pass",
    file: "skills/folder.ergo",
    from: "\t\tcase None:\n\t\t\tout = out.Append(found.Path)\n",
    to: "\t\tcase None:\n",
    guard: "changed-since",
    fails: "add killed, the folder changed since: left by the list",
  },
  {
    name: "lock-keeps-a-changed-skill",
    file: "cli/skills_turn.ergo",
    from: "\t\t\tlock = skills.LetGo(lock, c)\n",
    to: "",
    guard: "changed-since",
    fails: "update killed, the folder changed since: left by update --force",
  },
  {
    name: "half-removal-not-named",
    file: "skills/folder.ergo",
    from: "if here(formerAt(x.Room)) && here(folder) { changed",
    to: "if here(formerAt(x.Room)) && !here(folder) { changed",
    guard: "changed-since",
    fails: "remove killed, the folder changed since: left by the list",
  },
  {
    name: "list-needs-no-lock",
    file: "cli/skills_turn.ergo",
    from: "if !staging.Pending(setup.Dir) || !skills.Locks.MaySave() { return }",
    to: "if !staging.Pending(setup.Dir) { return }",
    guard: "changed-since",
    fails: "half an update killed: the list with the lock read-only changes nothing",
  },
  {
    name: "failed-settling-undoes",
    file: "cli/skills_turn.ergo",
    from: "if lock != was { try saveOrFail(lock) }",
    to: "if lock != was { try saveOrUndo(setup, lock) }",
    guard: "changed-since",
    fails: "update killed, the folder changed since: left by add, the lock read-only",
  },
  {
    name: "record-behind-a-link",
    file: "skills/folder.ergo",
    from: "\tif staging.Ground.Link(staging.Note(room)) != None { return None }\n",
    to: "",
    guard: "names",
    fails: "a record behind a link says nothing",
  },
  {
    name: "record-may-name-any-path",
    file: "skills/folder.ergo",
    from: "bool { IsName(n.Note.Name) })",
    to: 'bool { n.Note.Name != "\\n" })',
    guard: "names",
    fails: "a record with no skill's name is refused by update --force",
  },
  {
    name: "lock-may-name-any-path",
    file: "skills/lock.ergo",
    from: "func(n Named) bool { IsName(n.Name) }",
    to: 'func(n Named) bool { n.Name != "\\n" }',
    guard: "names",
    fails: "a lock entry with no skill's name is refused by update --force",
  },
  {
    name: "refused-room-swept",
    file: "skills/folder.ergo",
    from: "staging.ClearBut(dir, kept)",
    to: "staging.ClearBut(dir, kept[:0])",
    guard: "names",
    fails: "a record with no skill's name is refused by update",
  },
  {
    name: "mode-not-compared",
    file: "skills/folder.ergo",
    from: "if found == w.Value { continue }",
    to: "if (wrote{Path: found.Path, Kind: found.Kind, Perm: w.Value.Perm, Size: found.Size, Digest: found.Digest}) == w.Value { continue }",
    guard: "modes",
    fails: "add killed, a mode changed since: left by remove PATH",
  },
  {
    name: "folder-mode-not-recorded",
    file: "skills/folder.ergo",
    from: "if found == w.Value { continue }",
    to: "if found == w.Value || (found.Kind == aFolder && w.Value.Kind == aFolder) { continue }",
    guard: "modes",
    fails: "add killed, a mode changed since: left by update --force",
  },
  {
    name: "before-the-move-not-compared",
    file: "skills/folder.ergo",
    from: "changed = changed.Append(Altered{Name: n.Name, Files: strange(folder, n.Was)})\n\t\t}\n\t}",
    to: "changed = changed.Append(Altered{Name: n.Name, Files: []string{}})\n\t\t}\n\t}",
    guard: "modes",
    fails: "update, nothing moved killed, a mode changed since: left by update --force",
  },
  {
    name: "update-by-another-spelling",
    file: "cli/skills.ergo",
    from: "!slices.Contains(others, n.Name)",
    to: "true || !slices.Contains(others, n.Name)",
    guard: "spelling",
    fails: "his folder stays, the entry is refused by update --force",
  },
  {
    name: "place-by-another-spelling",
    file: "skills/folder.ergo",
    from: "\tmatch OtherSpelling(dir, name) {\n\tcase Some[string] as other:\n\t\treturn",
    to: '\tmatch OtherSpelling(dir, name + ".none") {\n\tcase Some[string] as other:\n\t\treturn',
    guard: "spelling",
    fails: "his folder stays, the entry is refused by add",
  },
  {
    name: "spelling-not-named",
    file: "cli/skills_turn.ergo",
    from: "\tfor m in misnamed(setup) { io.Stderr",
    to: "\tfor m in misnamed(setup)[:0] { io.Stderr",
    guard: "spelling",
    fails: "his folder stays, the entry is refused by the list",
  },
  {
    name: "remove-by-another-spelling-unproved",
    file: "cli/skills.ergo",
    from: "if !isLocked(setup, name, e.Value) {",
    to: "if false && !isLocked(setup, name, e.Value) {",
    guard: "spelling",
    fails: "remove NAME takes the folder only if the lock proves it",
  },
  {
    name: "new-things-not-seen",
    file: "aside/aside.ergo",
    from: "\tif len(changed) > 0 {\n",
    to: "\tif len(changed) > len(found) {\n",
    guard: "test aside",
    fails: "EveryChangeIsNamed",
  },
  {
    name: "bin-not-read-again",
    file: "aside/aside.ergo",
    from: "\t\tif !isBinned(trash, i, p) { return p.Path }\n\t\t// The host",
    to: "\t\t// The host",
    guard: "test aside",
    fails: "NothingOfHisIsLost",
  },
  {
    name: "folder-not-looked-at-in-the-bin",
    file: "aside/aside.ergo",
    from: "\tif !isAs(trash, strconv.Itoa(i), p) { return false }\n\tif p.Kind != Folder",
    to: "\tif p.Kind == Folder { return true }\n\tif !isAs(trash, strconv.Itoa(i), p) { return false }\n\tif p.Kind != Folder",
    guard: "test aside",
    fails: "NothingOfHisIsLost",
  },
  {
    name: "taken-name-ends-it",
    file: "aside/aside.ergo",
    from: '\t\t\tto = name + ".okra-kept-" + strconv.Itoa(n)\n\t\t\tcontinue\n',
    to: '\t\t\tto = name + ".okra-kept-" + strconv.Itoa(n)\n\t\t\tif to != "" { return "" }\n',
    guard: "test aside",
    fails: "NothingOfHisIsLost",
  },
  {
    name: "bin-not-put-back",
    file: "aside/aside.ergo",
    from: '\tif lost != "" {\n\t\trefill(room, trash, record)\n',
    to: '\tif lost != "" {\n',
    guard: "test aside",
    fails: "NothingOfHisIsLost",
  },
  {
    name: "stopped-removal-forgotten",
    file: "aside/aside.ergo",
    from: "\t}\n\trefill(room, trash, record)\n\tlet (found",
    to: "\t}\n\tlet (found",
    guard: "test aside",
    fails: "AKilledRemovalIsFinished",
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
    const check = await run(process.execPath, [join(root, "parity/removals.ts"), module], root, {
      ERGO: compiler,
      OKRA_PARITY_SCRATCH: scratch,
    });
    return check.code === 1 && check.out.includes(mutant.fails)
      ? undefined
      : `survived: ${check.out}${check.err}`;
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
    mutant.guard === "spelling"
      ? [join(root, "parity/spelling.ts"), `--binary=${binary}`]
      : [join(root, "parity/interrupted.ts"), `--binary=${binary}`, `--case=${mutant.guard}`],
    root,
    { OKRA_PARITY_SCRATCH: scratch },
    900_000,
  );
  if (
    result.code !== 1 ||
    !new RegExp(`^FAIL .*${RegExp.escape(mutant.fails)}: `, "m").test(result.out)
  )
    return `survived or wrong failure: ${result.out}${result.err}`;
  return undefined;
}
const selected = mutants.filter((m) => !only || only.includes(m.name));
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
