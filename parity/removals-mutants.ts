// Proves that parity/removals.ts sees each way of removing or replacing a file:
// one copy of the port gets them all, and each must be named at its own place.
//   ERGO=/path/to/ergo bun parity/removals-mutants.ts
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
const raises = "fails fs.NotFound | fs.Denied | fs.Failed";

/** Each hidden removal: its name, its code, what the check must say of it. */
const probes: [name: string, code: string, says: string][] = [
  [
    "twoLines",
    `(path string) ${raises} needs fs.Writes {\n\ttry fs.Writes.\n\t\tRemove(path)\n}`,
    "fs.Writes.Remove: go through",
  ],
  [
    "renamed",
    `(keys fs.Writes, path string) ${raises} { try keys.Remove(path) }`,
    "fs.Writes.Remove: go through",
  ],
  ["onHost", `(h fs.Host, path string) ${raises} { try h.Remove(path) }`, "fs.Remove: go through"],
  [
    "asValue",
    `(h fs.Writes, path string) ${raises} {\n\tlet f = h.Remove\n\ttry f(path)\n}`,
    "h.Remove: used as a value",
  ],
  [
    "opened",
    `(path string) ${raises} | fs.Escapes needs os.Ambient {\n\tlet r = try fs.OpenRoot(".")\n\ttry r.Remove(path)\n}`,
    "Remove: go through",
  ],
  [
    "moved",
    `(path string) ${raises} | fs.CrossDevice needs fs.Writes { try fs.Writes.Rename(path, path + "x") }`,
    "fs.Writes.Rename: go through",
  ],
  [
    "overwritten",
    `(path string) ${raises} needs fs.Writes { try fs.Writes.WriteFile(path, "") }`,
    "fs.Writes.WriteFile: may put",
  ],
  [
    "byProgram",
    `(path string) exec.Command { exec.New("/bin/rm", []string{"-rf", path}) }`,
    "nobody judged",
  ],
  [
    "byVariable",
    `(path string) exec.Command {\n\tlet p = "rm"\n\texec.New(p, []string{"-rf", path})\n}`,
    "nobody judged",
  ],
  [
    "byShell",
    `(path string) exec.Command { exec.New("zsh", []string{"-c", "rm -rf " + path}) }`,
    "nobody judged",
  ],
  [
    "byEnv",
    `(path string) exec.Command { exec.New("env", []string{"rm", path}) }`,
    "nobody judged",
  ],
  ["byCopy", `(path string) exec.Command { exec.New("cp", []string{"a", path}) }`, "nobody judged"],
  [
    "byGit",
    `(path string) exec.Command { exec.New("git", []string{"-C", path, "clean", "-fdx"}) }`,
    "nobody judged",
  ],
];

const work = mkdtempSync(join(scratch, "removals-mutants-"));
let missed = 0;
try {
  const module = join(work, "ergo");
  cpSync(join(root, "ergo"), module, { recursive: true });
  mkdirSync(join(module, "probe"));
  for (const [name, code] of probes) {
    const uses = ["exec", "fs", "os"].filter((p) => code.includes(`${p}.`));
    writeFileSync(
      join(module, "probe", `${name}.ergo`),
      `${uses.map((p) => `import ${p}\n`).join("")}\nfunc ${name}${code}\n`,
    );
  }
  writeFileSync(join(module, "gitexec/remove.go"), "package gitexec\n");
  // A judged call that goes on to something else: a word added to its arguments.
  const git = join(module, "gitexec/git.ergo");
  const was = readFileSync(git, "utf8");
  const now = was.replace('"reset", "--hard", "origin/HEAD"', '"clean", "-fdx", "origin/HEAD"');
  if (now === was) throw new Error("the judged call to change is gone");
  writeFileSync(git, now);
  const check = Bun.spawnSync([process.execPath, join(root, "parity/removals.ts"), module], {
    env: process.env,
  });
  const lines = check.stdout.toString().split("\n");
  const wanted: [name: string, at: string, says: string][] = [
    ...probes.map(
      ([name, , says]) => [name, `probe/${name}.ergo:`, says] as [string, string, string],
    ),
    ["goFile", "gitexec/remove.go:", "Go code"],
    ["judgedCallChanged", "gitexec/git.ergo:", '"clean" , "-fdx"'],
    ["tableRowGone", "gitexec/git.ergo:1:", "not in the port"],
  ];
  for (const [name, at, says] of wanted) {
    const seen = lines.some((l) => l.startsWith(at) && l.includes(says));
    if (!seen) missed++;
    console.log(`${seen ? "killed" : "SURVIVED"} ${name}`);
  }
  if (missed) console.log(check.stdout.toString() + check.stderr.toString());
  if (check.exitCode !== 1) missed++;
  console.log(
    `REMOVALS MUTANTS EXIT: ${missed ? 1 : 0} (${wanted.length} cases, ${missed} missed)`,
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exit(missed ? 1 : 0);
