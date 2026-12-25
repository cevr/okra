// What okra leaves on the disk when the host refuses it, and what clean
// deletes, against the live TypeScript source: each case sets up one folder,
// runs one command in it with the reference and then with the port, and
// compares the exit status and every file, folder and link after it.
//
//   bun parity/disk.ts --reference=DIR [--binary=FILE] [--case=NAME] [--kills=12]
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { command } from "./reference";

const root = resolve(import.meta.dir, "..");
const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const dir = arg("reference");
if (!dir)
  throw new Error("usage: bun parity/disk.ts --reference=DIR [--binary=FILE] [--case=NAME]");
const reference = command(resolve(dir));
const port = [resolve(arg("binary") ?? join(root, "bin/okra-ergo"))];
const only = arg("case");
const kills = Number(arg("kills") ?? 12);
if (process.getuid?.() === 0) throw new Error("root is refused nothing: run as a user");

const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, "disk-"));
const home = join(work, "home");
const skills = join(home, "skills");
const cache = join(home, ".cache/repo");
const env = {
  HOME: home,
  SKILLS_DIR: skills,
  PATH: "/usr/bin:/bin",
  TMPDIR: work,
  // Bun's own cache would go under HOME, among the files compared.
  BUN_RUNTIME_TRANSPILER_CACHE_PATH: join(work, "bun"),
  OKRA_PARITY_ORIGIN: "http://127.0.0.1:1",
};

// ---- a case's folder

function put(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// source is a local skill folder; its path is the argument that installs it.
function source(name: string, called = name): string {
  const at = join(home, "src", name);
  put(join(at, "SKILL.md"), `---\nname: ${called}\ndescription: d\n---\nx\n`);
  put(join(at, "sub/k"), "k");
  put(join(at, "sub/two/m"), "m");
  return at;
}

const then = "2026-01-02T03:04:05.000Z";

// installed is a skill the reference itself put there from its source.
function installed(name: string): string {
  const from = source(name);
  const done = run(reference, ["skills", "add", from]);
  if (done.status !== 0) throw new Error(`setup of ${name}: ${done.stderr}`);
  return join(skills, name);
}

function cached(entries: readonly { name: string; days: number }[]) {
  const at = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
  put(
    join(cache, "metadata.json"),
    JSON.stringify({
      version: 1,
      repos: entries.map((e) => ({
        spec: { registry: "github", name: e.name },
        fetchedAt: at(e.days),
        lastAccessedAt: at(e.days),
        sizeBytes: 2,
        path: join(cache, e.name),
      })),
    }),
  );
  for (const e of entries) {
    put(join(cache, e.name, "a"), "a");
    put(join(cache, e.name, "sub/b"), "b");
    put(join(cache, e.name, "z/c"), "c");
  }
}
const two = () =>
  cached([
    { name: "o/fresh", days: 0 },
    { name: "o/old", days: 60 },
  ]);

function keyfile(): string {
  const at = join(home, ".okra/keys.json");
  put(at, '{"openai":"made-up"}\n');
  return at;
}

interface Case {
  readonly name: string;
  readonly before: () => readonly string[];
  /** Why the folders differ on purpose; the status must still be the same. */
  readonly declared?: { readonly why: string; readonly holds: (left: Snapshot) => boolean };
}

const mode = (path: string, bits: number) => chmodSync(path, bits);
const clean = (...rest: string[]): Case => ({
  name: `clean ${rest.join(" ")}`,
  before: () => (two(), ["repo", "clean", ...rest]),
});
const locks = (left: Snapshot): string[] =>
  Object.keys(
    (JSON.parse(left["skills/.skill-lock.json"] ?? '{"skills":{}}') as { skills: object }).skills,
  ).sort();

// The reference deletes from the deepest folder up until one refuses it, so a
// part of the tree may be gone; the port looks at every folder first.
const whole = (at: string, note: (left: Snapshot) => boolean): Case["declared"] => ({
  why: "a tree the host will not let go is kept whole",
  holds: (left) => left[`${at}/sub/two/m`] === "m" && left[`${at}/sub/k`] === "k" && note(left),
});
// In the cache the reference stops where its walk meets such a folder, in the
// order the folder lists its entries; the port goes on and frees the rest. What
// is left of a cleaned checkout is moved out of its place, so it can be fetched
// again.
// The room it is moved into has a random name, which okra's mark beside it must hold.
const ownRoom = (left: Snapshot, path: string) =>
  path.replace(/(?<=\/\.okra-staging\/)0-[0-9a-f]{32}(?=\/)/, (room) =>
    left[`.cache/repo/.okra-staging/${room}.mark`] ===
    `-> okra made ${room} beside this link and removes it`
      ? "ROOM"
      : room,
  );
const freed = (kept: readonly string[], index: number): Case["declared"] => ({
  why: "clean frees all that the host lets go",
  holds: (left) =>
    Object.keys(left)
      .filter((k) => /\/(a|b|c)$/.test(k))
      .map((k) => ownRoom(left, k))
      .sort()
      .join() === [...kept].sort().join() &&
    (JSON.parse(left[".cache/repo/metadata.json"] ?? "{}") as { repos: unknown[] }).repos.length ===
      index,
});
const others = ["a", "sub/b", "z/c"].map((f) => `.cache/repo/o/fresh/${f}`);
const inLock = (left: Snapshot) => locks(left).join() === "one";

const cases: Case[] = [
  {
    name: "add, a file is unreadable",
    before: () => {
      const at = source("one");
      mode(join(at, "sub/k"), 0);
      return ["skills", "add", at];
    },
  },
  {
    name: "add, a folder is unreadable",
    before: () => {
      const at = source("one");
      mode(join(at, "sub"), 0);
      return ["skills", "add", at];
    },
  },
  {
    name: "add, a link points nowhere",
    before: () => {
      const at = source("one");
      symlinkSync("/nonexistent/x", join(at, "l"));
      return ["skills", "add", at];
    },
  },
  {
    name: "add, a name of 300 letters",
    before: () => ["skills", "add", source("one", "n".repeat(300))],
  },
  {
    name: "add, the skills folder is read-only",
    before: () => {
      mkdirSync(skills);
      mode(skills, 0o555);
      return ["skills", "add", source("one")];
    },
  },
  {
    name: "add, the lock file is read-only",
    before: () => {
      installed("old");
      mode(join(skills, ".skill-lock.json"), 0o400);
      return ["skills", "add", source("one")];
    },
    declared: {
      why: "a skill the lock cannot note is taken out again",
      holds: (left) =>
        locks(left).join() === "old" && !("skills/one" in left) && "skills/old" in left,
    },
  },
  {
    name: "add, an installed SKILL.md is unreadable",
    before: () => {
      mode(join(installed("old"), "SKILL.md"), 0);
      return ["skills", "add", source("one")];
    },
  },
  { name: "add, all is well", before: () => ["skills", "add", source("one")] },
  {
    name: "add, one is there already and is a link",
    before: () => {
      put(join(home, "real/SKILL.md"), "x");
      mkdirSync(skills);
      symlinkSync(join(home, "real"), join(skills, "one"));
      return ["skills", "add", source("one")];
    },
  },
  {
    name: "add two, one is unreadable",
    before: () => {
      const bad = source("bad");
      mode(join(bad, "sub/k"), 0);
      return ["skills", "add", source("good"), bad];
    },
    declared: {
      why: "the good one is installed and noted; the reference dies before the lock",
      holds: (left) =>
        locks(left).join() === "good" &&
        left["skills/good/sub/k"] === "k" &&
        !("skills/bad" in left),
    },
  },
  {
    name: "remove, a folder in it is read-only",
    before: () => {
      mode(join(installed("one"), "sub"), 0o555);
      return ["skills", "remove", "one"];
    },
    declared: whole("skills/one", inLock),
  },
  {
    name: "remove, a folder in it is closed",
    before: () => {
      mode(join(installed("one"), "sub"), 0);
      return ["skills", "remove", "one"];
    },
  },
  {
    name: "remove, the skill's folder is read-only",
    before: () => {
      mode(installed("one"), 0o555);
      return ["skills", "remove", "one"];
    },
    declared: whole("skills/one", inLock),
  },
  {
    name: "remove, the lock file is read-only",
    before: () => {
      installed("one");
      mode(join(skills, ".skill-lock.json"), 0o400);
      return ["skills", "remove", "one"];
    },
    declared: whole("skills/one", inLock),
  },
  {
    name: "remove, the folder is gone",
    before: () => {
      rmSync(installed("one"), { recursive: true });
      return ["skills", "remove", "one"];
    },
  },
  {
    name: "remove, all is well",
    before: () => {
      installed("one");
      return ["skills", "remove", "one"];
    },
  },
  {
    name: "update, a source file is unreadable",
    before: () => {
      installed("one");
      put(join(home, "src/one/new"), "n");
      mode(join(home, "src/one/sub/k"), 0);
      return ["skills", "update"];
    },
  },
  {
    name: "update, the installed folder is closed inside",
    before: () => {
      mode(join(installed("one"), "sub"), 0);
      return ["skills", "update"];
    },
  },
  {
    name: "update, a folder of the installed one is read-only",
    before: () => {
      const at = installed("one");
      put(join(home, "src/one/new"), "n");
      mode(join(at, "sub"), 0o555);
      return ["skills", "update"];
    },
    declared: whole("skills/one", (left) => inLock(left) && !("skills/one/new" in left)),
  },
  {
    name: "update, all is well",
    before: () => {
      installed("one");
      put(join(home, "src/one/new"), "n");
      return ["skills", "update"];
    },
  },
  {
    name: "list, an installed SKILL.md is unreadable",
    before: () => {
      mode(join(installed("one"), "SKILL.md"), 0);
      return ["skills"];
    },
  },
  {
    name: "keys set, the file is read-only",
    before: () => {
      mode(keyfile(), 0o400);
      return ["keys", "set", "groq", "made-up-2"];
    },
  },
  {
    name: "keys rm, the file is read-only",
    before: () => {
      mode(keyfile(), 0o400);
      return ["keys", "rm", "openai"];
    },
  },
  {
    name: "keys set, all is well",
    before: () => {
      mode(keyfile(), 0o600);
      return ["keys", "set", "groq", "made-up-2"];
    },
  },
  {
    name: "keys set, the file is a link",
    before: () => {
      put(join(home, "real.json"), "{}\n");
      mkdirSync(join(home, ".okra"));
      symlinkSync(join(home, "real.json"), join(home, ".okra/keys.json"));
      return ["keys", "set", "groq", "made-up-2"];
    },
  },
  clean("-all", "-yes"),
  clean("-days", "30"),
  clean("--days", "0x10"),
  clean("--days", "1_0"),
  clean("--days", "200000000000"),
  clean("--days", "213503982335"),
  clean("--days", "9007199254740991"),
  clean("--days", "9223372036854775807"),
  clean("--days", "-9007199254740991"),
  clean("--days", "1e1"),
  clean("--days", "30"),
  clean("--days", "-1"),
  clean("--days", "30", "--dry-run"),
  clean("--all", "--yes"),
  clean("--all"),
  clean("--max-size", "1"),
  clean("--days"),
  {
    name: "clean, a folder in a tree is read-only",
    before: () => {
      two();
      mode(join(cache, "o/old/sub"), 0o555);
      return ["repo", "clean", "--days", "30"];
    },
    declared: freed([...others, ".cache/repo/.okra-staging/ROOM/0-o%2Fold/sub/b"], 1),
  },
  {
    name: "clean, a folder in a tree is closed",
    before: () => {
      two();
      mode(join(cache, "o/old/sub"), 0);
      return ["repo", "clean", "--days", "30"];
    },
    declared: freed([...others, ".cache/repo/.okra-staging/ROOM/0-o%2Fold/sub/b"], 1),
  },
  {
    name: "clean, the index is read-only",
    before: () => {
      two();
      mode(join(cache, "metadata.json"), 0o400);
      return ["repo", "clean", "--days", "30"];
    },
    declared: {
      why: "the index is replaced by both; the port keeps its mode",
      holds: (left) =>
        left[".cache/repo/metadata.json mode"] === "400" && !(".cache/repo/o/old/a" in left),
    },
  },
  {
    name: "clean all, a folder in a tree is read-only",
    before: () => {
      two();
      mode(join(cache, "o/old/sub"), 0o555);
      return ["repo", "clean", "--all", "--yes"];
    },
    declared: freed([".cache/repo/.okra-staging/ROOM/1-o%2Fold/sub/b"], 0),
  },
  {
    name: "repo remove, a folder in the tree is read-only",
    before: () => {
      two();
      mode(join(cache, "o/old/sub"), 0o555);
      return ["repo", "remove", "o/old"];
    },
    declared: freed([...others, ".cache/repo/o/old/sub/b"], 1),
  },
];

// ---- runs

const run = (program: readonly string[], args: readonly string[]) =>
  spawnSync(program[0] as string, [...program.slice(1), ...args], {
    env,
    cwd: home,
    encoding: "utf8",
    timeout: 60_000,
    stdio: ["ignore", "pipe", "pipe"],
  });

type Snapshot = Record<string, string>;

// snapshot is every path under home with its text, its link or, where the
// owner lacks a right, its mode. It opens what is closed as it goes.
function snapshot(at = home, into: Snapshot = {}, name = ""): Snapshot {
  const info = lstatSync(at);
  if (info.isSymbolicLink()) {
    into[name] = `-> ${readlinkSync(at)}`;
    return into;
  }
  const bits = info.mode & 0o777;
  if ((bits & 0o600) !== 0o600) chmodSync(at, info.isDirectory() ? 0o700 : 0o600);
  if (info.isDirectory()) {
    into[name] = `folder ${bits.toString(8)}`;
    for (const e of readdirSync(at).sort())
      snapshot(join(at, e), into, name === "" ? e : `${name}/${e}`);
  } else {
    // The time of a write is the only thing that may differ.
    into[name] = readFileSync(at, "utf8").replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, then);
    if (bits !== 0o644) into[`${name} mode`] = bits.toString(8);
  }
  return into;
}

function fresh() {
  if (existsSync(home)) {
    snapshot();
    rmSync(home, { recursive: true, force: true });
  }
  mkdirSync(home);
}

function attempt(program: readonly string[], c: Case) {
  fresh();
  const args = c.before();
  const done = run(program, args);
  if (done.signal) throw new Error(`${c.name}: ended by ${done.signal}`);
  return { status: done.status, left: snapshot(), stderr: done.stderr, stdout: done.stdout };
}

const differences = (a: Snapshot, b: Snapshot): string[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .sort()
    .filter((k) => a[k] !== b[k])
    .map(
      (k) =>
        `${k}: ${JSON.stringify(a[k])?.slice(0, 160)} | ${JSON.stringify(b[k])?.slice(0, 160)}`,
    );

let failed = 0;
let same = 0;
let declared = 0;
for (const c of cases) {
  if (only && only !== c.name) continue;
  const want = attempt(reference, c);
  const got = attempt(port, c);
  const found = c.declared ? [] : differences(want.left, got.left);
  if (want.status !== got.status) found.unshift(`exit ${want.status} | ${got.status}`);
  if (c.declared && !c.declared.holds(got.left))
    found.push(`not as declared: ${JSON.stringify(got.left)}`);
  if (found.length === 0) {
    if (c.declared) declared++;
    else same++;
    continue;
  }
  failed++;
  console.log(
    `DIFFERS ${c.name} (reference | port)\n  ${found.slice(0, 8).join("\n  ")}\n  port said: ${got.stderr.trim().split("\n").at(-1)}`,
  );
}

// ---- interrupted installs: a skill is whole or it is not there

async function interrupted(
  program: readonly string[],
  signal: "SIGINT" | "SIGKILL",
  after: number,
): Promise<number> {
  fresh();
  const count = 60;
  const files = 40;
  for (let i = 0; i < count; i++) {
    const at = join(home, "many", `s${i}`);
    put(join(at, "SKILL.md"), `---\nname: s${i}\ndescription: d\n---\nx\n`);
    for (let k = 0; k < files; k++) put(join(at, `d${k % 4}`, `f${k}`), "x".repeat(2000));
  }
  const args = Array.from({ length: count }, (_, i) => join(home, "many", `s${i}`));
  const child = spawn(program[0] as string, [...program.slice(1), "skills", "add", ...args], {
    env,
    cwd: home,
    stdio: "ignore",
  });
  const ended = new Promise<void>((done) => child.once("close", () => done()));
  // Counted from the first folder that is there, so the start-up time of the
  // two programs does not decide where the signal lands.
  const begun = Date.now();
  while (
    child.exitCode === null &&
    Date.now() - begun < 20_000 &&
    !(existsSync(skills) && readdirSync(skills).length > 0)
  )
    await Bun.sleep(1);
  await Bun.sleep(after);
  if (child.exitCode === null) child.kill(signal);
  await ended;
  if (!existsSync(skills)) return 0;
  return readdirSync(skills).filter((e) => {
    if (e.startsWith(".")) return false;
    const at = join(skills, e);
    const there = [0, 1, 2, 3].flatMap((k) =>
      existsSync(join(at, `d${k}`)) ? readdirSync(join(at, `d${k}`)) : [],
    );
    return there.length !== files || !existsSync(join(at, "SKILL.md"));
  }).length;
}

if (!only || only === "interrupts") {
  for (const signal of ["SIGINT", "SIGKILL"] as const) {
    const partial = { reference: 0, port: 0 };
    for (let i = 0; i < kills; i++) {
      partial.reference += await interrupted(reference, signal, i * 4);
      partial.port += await interrupted(port, signal, i * 4);
    }
    console.log(
      `${signal} during skills add, ${kills} runs: ${partial.reference} partial skills by the reference, ${partial.port} by the port`,
    );
    if (partial.port > 0) failed++;
  }
}

fresh();
rmSync(work, { recursive: true, force: true });
console.log(`${same} cases the same, ${declared} as declared, ${failed} differ`);
console.log(`EXIT: ${failed === 0 ? 0 : 1}`);
process.exit(failed === 0 ? 0 : 1);
