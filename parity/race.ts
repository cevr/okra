// What the owner writes into a skill while okra runs is there afterwards, or
// okra names where it is. The moments go over the whole run of each program, so
// a faster one is not judged at the moments of a slower one.
//
//   bun parity/race.ts [--main=FILE] [--binary=FILE] [--runs=200] [--case=NAME]
//
// --main is an okra to compare with, built by the same toolchain; the runs of
// the two alternate. Without it only the port's own rules are checked.
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const head = resolve(arg("binary") ?? join(root, "bin/okra-ergo"));
const main = arg("main") ? resolve(arg("main")!) : undefined;
const runs = Number(arg("runs") ?? 200);
const only = arg("case");

const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, "race-"));
const home = join(work, "home");
const skills = join(home, "skills");
const cache = join(home, ".cache/repo");
const env = { HOME: home, SKILLS_DIR: skills, PATH: "/usr/bin:/bin", TMPDIR: work };

function put(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
const names = Array.from({ length: 10 }, (_, i) => `s${i}`);
const sourceOf = (name: string) => join(home, "src", name);
function sources(version: string) {
  for (const n of names) {
    put(join(sourceOf(n), "SKILL.md"), `---\nname: ${n}\ndescription: d\n---\n${version}\n`);
    for (let k = 1; k < 30; k++) put(join(sourceOf(n), `d${k % 3}/f${k}`), `${version} ${k}`);
  }
}
const add = () => ["skills", "add", ...names.map(sourceOf)];
const okra = (program: string, args: string[]) =>
  spawnSync(program, args, { env, cwd: home, encoding: "utf8", timeout: 60_000 });
const settled = (program: string) => (sources("1"), okra(program, add()), sources("2"));

/** The files below at that are, or were, of the owner: path and text. */
function files(at: string, into: [string, string][] = []): [string, string][] {
  const info = lstatSync(at, { throwIfNoEntry: false });
  if (info?.isDirectory()) for (const e of readdirSync(at)) files(join(at, e), into);
  else if (info?.isFile()) into.push([at, readFileSync(at, "utf8")]);
  return into;
}

type Case = {
  name: string;
  /** Makes the folder ready with program, and gives the command to race. */
  before: (program: string) => string[];
  /** Where the owner writes at the moment; a run's number picks the skill. */
  at: (n: number) => string;
  /** The folder the owner holds open since before the run, and writes through. */
  from?: (n: number) => string;
  /** okra runs again after a kill at a random moment. */
  killed?: boolean;
  /** 0 of the port's may be lost; else no more than main loses. */
  strict: boolean;
  share?: number;
};
const skill = (n: number) => join(skills, names[n % 10]!);
const update = (program: string) => (settled(program), ["skills", "update"]);
const cases: Case[] = [
  {
    name: "update, file added",
    before: update,
    at: (n) => join(skill(n), "mine.md"),
    strict: true,
  },
  {
    name: "update, file added in a new folder",
    before: update,
    at: (n) => join(skill(n), "notes/deep/mine.md"),
    strict: true,
  },
  { name: "update, file edited", before: update, at: (n) => join(skill(n), "d1/f1"), strict: true },
  {
    name: "add over an interrupted add, file added",
    before: () => {
      sources("1");
      for (const n of names)
        for (const [path, text] of files(sourceOf(n)))
          if (!/f\d?[05]$/.test(path)) put(path.replace(sourceOf(n), join(skills, n)), text);
      return add();
    },
    at: (n) => join(skill(n), "mine.md"),
    strict: true,
  },
  {
    name: "update killed, file added",
    before: update,
    at: (n) => join(skill(n), "mine.md"),
    killed: true,
    strict: true,
  },
  {
    name: "update that cannot save the lock, file added",
    before: (program) => {
      settled(program);
      chmodSync(join(skills, ".skill-lock.json"), 0o444);
      return ["skills", "update"];
    },
    at: (n) => join(skill(n), "mine.md"),
    strict: true,
  },
  {
    name: "update, file added through a folder held open",
    before: update,
    at: () => "mine.md",
    from: skill,
    strict: true,
  },
  {
    // The one window left: a write between the read that knows a file and its removal.
    name: "update, file edited through a folder held open",
    before: update,
    at: () => "d1/f1",
    from: skill,
    strict: false,
  },
  {
    name: "update --force, file added",
    before: (program) => (settled(program), ["skills", "update", "--force"]),
    at: (n) => join(skill(n), "mine.md"),
    strict: true,
    share: 0.5,
  },
  {
    name: "remove all, file added",
    before: (program) => (settled(program), ["skills", "remove", ...names]),
    at: (n) => join(skill(n), "mine.md"),
    strict: false,
    share: 0.75,
  },
  {
    name: "clean --all, file added",
    before: () => {
      const repos = Array.from({ length: 300 }, (_, i) => {
        const now = new Date().toISOString();
        const name = `o${i % 7}/r${i}`;
        for (const f of ["a", "sub/b", "z/c"]) put(join(cache, name, f), "x");
        const spec = { registry: "github", name };
        const path = join(cache, name);
        return { spec, fetchedAt: now, lastAccessedAt: now, sizeBytes: 3, path };
      });
      put(join(cache, "metadata.json"), JSON.stringify({ version: 1, repos }));
      return ["repo", "clean", "--all", "--yes"];
    },
    at: (n) => join(cache, `o${n % 7}/r${n}`, "mine.md"),
    strict: false,
    share: 0.75,
  },
];

type Fate = "in place" | "kept and named" | "dropped and named" | "lost" | "not written";

function fresh() {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home, { recursive: true });
}

/** Runs that kept, or named, a file that okra itself wrote. */
let own = 0;

/** One run of program with the owner's write after ms. */
async function raced(c: Case, program: string, n: number, ms: number, kill: number): Promise<Fate> {
  fresh();
  const args = c.before(program);
  const mine = `of the owner ${n}`;
  const path = c.at(n);
  if (c.from) process.chdir(c.from(n));
  const child = spawn(program, args, { env, cwd: home, stdio: ["ignore", "pipe", "pipe"] });
  let said = "";
  child.stdout.on("data", (d) => (said += d));
  child.stderr.on("data", (d) => (said += d));
  const ended = new Promise<void>((done) => child.once("close", () => done()));
  const killer = c.killed ? setTimeout(() => child.kill("SIGKILL"), kill) : undefined;
  await Bun.sleep(ms);
  let wrote = true;
  try {
    if (c.from) writeFileSync(path, mine);
    else put(path, mine);
  } catch {
    wrote = false;
  }
  process.chdir(work);
  await ended;
  clearTimeout(killer);
  if (c.killed) {
    const next = okra(program, n % 2 ? ["skills"] : ["skills", "update"]);
    said += next.stdout + next.stderr;
  }
  // Only what the owner wrote is kept: okra knows its own files, and they go.
  const kept = [...said.matchAll(/^(?:Kept|Left at) (.+?): /gm)].map(([, at]) => at!);
  const strays = files(home).filter(([at, text]) => /\.kept/.test(at) && text !== mine);
  if (strays.length || kept.some((at) => !existsSync(at) || readFileSync(at, "utf8") !== mine))
    own++;
  if (!wrote) return "not written";
  const left = files(home).filter(([, text]) => text === mine);
  if (left.some(([at]) => at === path || (c.from && at === join(c.from(n), path))))
    return "in place";
  if (left.some(([at]) => said.includes(at))) return "kept and named";
  return new RegExp("Dropped from [^\\n]*mine\\.md").test(said) ? "dropped and named" : "lost";
}

const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
function length(c: Case, program: string): number {
  return median(
    Array.from({ length: 7 }, () => {
      fresh();
      const args = c.before(program);
      const start = performance.now();
      okra(program, args);
      return performance.now() - start;
    }),
  );
}

let failed = 0;
for (const c of cases) {
  if (only && !c.name.startsWith(only)) continue;
  const programs = { ...(main && { main }), head };
  const count = Math.round(runs * (c.share ?? 1));
  const long = Object.fromEntries(Object.entries(programs).map(([k, p]) => [k, length(c, p)]));
  const fates: Record<string, Partial<Record<Fate, number>>> = { main: {}, head: {} };
  for (let i = 0; i < count; i++)
    for (const [k, program] of Object.entries(programs)) {
      const kill = long[k]! * ((i * 0.618034) % 1);
      const fate = await raced(c, program, i, (long[k]! * i) / count, kill);
      fates[k]![fate] = (fates[k]![fate] ?? 0) + 1;
    }
  if (own) failed++;
  console.log(`${own ? "FAIL" : "ok  "} ${c.name}: ${own} runs kept a file of okra's own`);
  own = 0;
  const lost = (k: string) => fates[k]!.lost ?? 0;
  // Two shares of count runs differ by chance; two standard errors are allowed.
  const both = (lost("main") + lost("head")) / (2 * count);
  const chance = 2 * Math.sqrt(2 * both * (1 - both) * count);
  const good =
    (!c.strict || lost("head") === 0) && (!main || lost("head") <= lost("main") + chance);
  if (!good) failed++;
  for (const k of Object.keys(programs))
    console.log(
      `${k === "main" ? "    " : good ? "ok  " : "FAIL"} ${c.name}: ${k} lost ${lost(k)} of ${count} (run ${long[k]!.toFixed(0)} ms); ${Object.entries(
        fates[k]!,
      )
        .filter(([f]) => f !== "lost")
        .map(([f, n]) => `${n} ${f}`)
        .join(", ")}`,
    );
}
// ---- a kill after a keep

/** The rooms of okra's that hold an old skill now. */
function olds(): string[] {
  const area = join(skills, ".okra-staging");
  try {
    return readdirSync(area)
      .map((room) => join(area, room, "old"))
      .filter((old) => existsSync(join(old, "d1/f1")));
  } catch {
    return [];
  }
}
const isKept = (path: string) => !path.includes("/.okra-staging/") && path.includes(".kept");
const keptNow = () => files(skills).filter(([at]) => isKept(at));
/** The paths that okra named as kept, one for each time. */
const naming = (said: string) => [...said.matchAll(/^Kept (.+?): /gm)].map(([, at]) => at!);

/**
 * An update in which the owner changes three files of each old skill while okra
 * has it out, so okra has 30 to keep. It is killed ms after the first is kept;
 * without ms it ends by itself. The time is from the first keep to the end.
 */
async function keeping(program: string, ms?: number) {
  fresh();
  const args = update(program);
  const child = spawn(program, args, { env, cwd: home, stdio: ["ignore", "pipe", "pipe"] });
  let said = "";
  child.stdout.on("data", (d) => (said += d));
  child.stderr.on("data", (d) => (said += d));
  const ended = new Promise<void>((done) => child.once("close", () => done()));
  const mine: string[] = [];
  const seen = new Set<string>();
  const limit = performance.now() + 10_000;
  // Nothing here waits, so the writes and the kill come when they are due.
  while (performance.now() < limit && !names.some((n) => existsSync(join(skills, n, "d1/f1.kept"))))
    for (const old of olds()) {
      if (seen.has(old)) continue;
      seen.add(old);
      for (const f of ["d0/f3", "d1/f1", "d2/f2"]) {
        const text = `of the owner ${mine.length}`;
        try {
          writeFileSync(join(old, f), text, { flag: "r+" });
          mine.push(text);
        } catch {}
      }
    }
  const first = performance.now();
  if (ms !== undefined) {
    while (performance.now() < first + ms) {}
    child.kill("SIGKILL");
  }
  await ended;
  return { said, mine, took: performance.now() - first };
}

const afterKeep = "update killed after a keep, then one whole command";
if (!only || afterKeep.startsWith(only)) {
  const count = Math.round(runs / 2);
  const spans: number[] = [];
  for (let i = 0; i < 5; i++) spans.push((await keeping(head)).took);
  const span = median(spans);
  const sum = { kept: 0, before: 0, unnamed: 0, twice: 0, again: 0, lost: 0, both: 0 };
  for (let i = 0; i < count; i++) {
    const { said, mine } = await keeping(head, (span * i) / count);
    const was = keptNow();
    const whole = [["skills"], ["skills", "update"], add(), ["skills", "remove", "s9"]][i % 4]!;
    const next = okra(head, whole);
    const now = keptNow();
    const named = [naming(said), naming(next.stdout + next.stderr)] as const;
    const last = okra(head, i % 8 < 4 ? ["skills"] : ["skills", "update"]);
    const paths = [...new Set([...was, ...now].map(([at]) => at))];
    sum.kept += paths.length;
    sum.before += was.length;
    sum.unnamed += paths.filter((at) => !named.some((n) => n.includes(at))).length;
    sum.twice += named.filter((n) => new Set(n).size !== n.length).length;
    // A kill after okra said the names, and before it noted that, says them again.
    sum.both += paths.filter((at) => named.every((n) => n.includes(at))).length;
    sum.again += naming(last.stdout + last.stderr).length;
    const there = new Set([...was, ...files(home)].map(([, text]) => text));
    // What okra still had to keep of s9 went with it, named, when that was removed.
    const gone = named[1].filter((at) => at.startsWith(join(skills, "s9/")) && !existsSync(at));
    sum.lost += Math.max(0, mine.filter((text) => !there.has(text)).length - gone.length);
  }
  const good = sum.kept > 0 && !sum.unnamed && !sum.twice && !sum.again && !sum.lost;
  if (!good) failed++;
  console.log(
    `${good ? "ok  " : "FAIL"} ${afterKeep}: ${sum.unnamed} of ${sum.kept} kept files never named (${sum.before} kept before the kill); ${sum.lost} lost, ${sum.twice} runs named one twice, ${sum.again} named again by a third run; ${count} kills over ${span.toFixed(0)} ms, ${sum.both} named by both runs`,
  );
}
if (existsSync(work)) rmSync(work, { recursive: true, force: true });
console.log(`RACE EXIT: ${failed === 0 ? 0 : 1}`);
process.exit(failed === 0 ? 0 : 1);
