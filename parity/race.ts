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
  linkSync,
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
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
const home = join(work, "home");
const skills = join(home, "skills");
const cache = join(home, ".cache/repo");
const env = { HOME: home, SKILLS_DIR: skills, PATH: "/usr/bin:/bin", TMPDIR: work };

function put(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
const names = Array.from({ length: 10 }, (_, i) => `s${i}`);
/** Whether each skill comes with a file of its own that is called NAME.kept. */
let ships = false;
const sourceOf = (name: string) => join(home, "src", name);
function sources(version: string) {
  for (const n of names) {
    put(join(sourceOf(n), "SKILL.md"), `---\nname: ${n}\ndescription: d\n---\n${version}\n`);
    for (let k = 1; k < 30; k++) put(join(sourceOf(n), `d${k % 3}/f${k}`), `${version} ${k}`);
    if (ships) put(join(sourceOf(n), "d2/own.kept"), `${version} own`);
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
 * With linked, d1/f1 becomes a link to it in place of a changed file.
 */
async function keeping(program: string, ms?: number, linked?: string) {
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
          if (linked && f === "d1/f1") {
            rmSync(join(old, f));
            symlinkSync(linked, join(old, f));
            continue;
          }
          writeFileSync(join(old, f), text, { flag: "r+" });
          mine.push(text);
        } catch {}
      }
    }
  const first = performance.now();
  if (first >= limit) {
    child.kill("SIGKILL");
    await ended;
    throw new Error("okra kept no file that the owner changed");
  }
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
// ---- the record of a keep, which anybody can write

const outside = join(home, "outside");
/** What is at at and below it, links not followed: a line for each. */
function shape(at: string): string[] {
  const info = lstatSync(at, { throwIfNoEntry: false });
  if (!info) return [];
  if (info.isSymbolicLink()) return [`${at} -> ${readlinkSync(at)}`];
  if (info.isFile()) return [`${at} = ${readFileSync(at, "utf8")}`];
  if (!info.isDirectory()) return [`${at} other`];
  return [`${at}/`, ...readdirSync(at).flatMap((e) => shape(join(at, e)))];
}
const twiceIn = (all: string[]) => all.filter((x, i) => all.indexOf(x) !== i);
/** The paths that the records in okra's rooms hold, a list for each room. */
function recorded(): string[][] {
  const area = join(skills, ".okra-staging");
  if (!existsSync(area)) return [];
  return readdirSync(area).map((room) =>
    lstatSync(join(area, room)).isDirectory()
      ? readdirSync(join(area, room))
          .filter((e) => /^kept(-\d+)?$/.test(e) && lstatSync(join(area, room, e)).isFile())
          .flatMap((e) => readFileSync(join(area, room, e), "utf8").split("\0"))
          .filter(Boolean)
      : [],
  );
}

/** An update killed with files still to keep: a room with three and no record. */
async function pending() {
  for (let i = 0; i < 20; i++) {
    const { said, mine } = await keeping(head, 0);
    for (const old of olds()) {
      const room = dirname(old);
      const three = ["d0/f3", "d1/f1", "d2/f2"].map((f) => join(old, f));
      const all = three.every((f) => existsSync(f) && mine.includes(readFileSync(f, "utf8")));
      const name = /name: (\w+)/.exec(readFileSync(join(old, "SKILL.md"), "utf8"))![1]!;
      if (!all || existsSync(join(room, "kept")) || !existsSync(join(skills, name))) continue;
      put(join(outside, "secret"), "outside");
      put(join(outside, "secret.kept"), "outside");
      return { said, mine, room, name };
    }
  }
  throw new Error("no killed update left a room with files to keep");
}

/** What is wrong with what okra did and said; mine is the owner's texts. */
function wrong(before: string, mine: string[], said: string[]): string[] {
  const out: string[] = [];
  if (shape(outside).join("\n") !== before) out.push("changed what is outside");
  const named = said.map(naming);
  for (const n of named) for (const at of twiceIn(n)) out.push(`named ${at} twice`);
  const here = new Map(files(skills));
  for (const at of new Set(named.flat()))
    if (!mine.includes(here.get(at) ?? "")) out.push(`named ${at}, which it did not keep`);
  for (const [at, text] of here)
    if (isKept(at) && mine.includes(text) && !named.flat().includes(at))
      out.push(`did not name ${at}`);
  const texts = new Set(here.values());
  for (const text of mine) if (!texts.has(text)) out.push(`lost ${text}`);
  return out;
}

const whole = (i: number) => [["skills"], ["skills", "update"], add()][i % 3]!;
const saying = (args: string[]) => {
  const r = spawnSync(head, args, { env, cwd: home, encoding: "utf8", timeout: 10_000 });
  return r.stdout + r.stderr + (r.signal ? "\nKept nothing, hung: " : "");
};
type Planted = { room: string; name: string; mine: string[] };
async function row(name: string, plants: Record<string, (p: Planted) => void>) {
  if (only && !name.startsWith(only)) return;
  const faults: string[] = [];
  let i = 0;
  for (const [what, plant] of Object.entries(plants)) {
    const p = await pending();
    plant(p);
    const before = shape(outside).join("\n");
    const args = whole(i++);
    faults.push(...wrong(before, p.mine, [p.said, saying(args)]).map((f) => `${what}: ${f}`));
    if (naming(saying(["skills"])).length) faults.push(`${what}: named again by the next run`);
  }
  if (faults.length) failed++;
  console.log(`${faults.length ? "FAIL" : "ok  "} ${name}: ${i} records, ${faults.length} faults`);
  for (const f of faults.slice(0, 40))
    console.log(`       ${JSON.stringify(f.replaceAll(work, ""))}`);
}

const kept = (p: Planted) => join(p.room, "kept");
await row("a record that is no file of okra's", {
  "a link to a file": (p) => symlinkSync(join(outside, "secret"), kept(p)),
  "a link to nothing": (p) => symlinkSync(join(outside, "new"), kept(p)),
  "a link to a folder": (p) => symlinkSync(outside, kept(p)),
  "a second name of a file": (p) => linkSync(join(outside, "secret"), kept(p)),
  "a pipe": (p) => void spawnSync("/usr/bin/mkfifo", [kept(p)]),
  "a folder": (p) => {
    p.mine.push("of the owner in a folder");
    put(join(kept(p), "deep/x"), "of the owner in a folder");
  },
  "links under the next names too": (p) => {
    for (const n of ["", "-2", "-3", "-4"]) symlinkSync(join(outside, "secret"), kept(p) + n);
  },
});

ships = true;
const holding = (path: (p: Planted) => string) => (p: Planted) => {
  const other = names.find((n) => n !== p.name)!;
  symlinkSync(outside, join(skills, "linked"));
  symlinkSync(outside, join(skills, p.name, "out"));
  mkdirSync(join(skills, p.name, "folder.kept"));
  put(join(skills, other, "other.kept"), "of another skill");
  writeFileSync(kept(p), Buffer.from(`\0${path(p)}\0`, "latin1"));
};
await row("a record that names what okra did not keep", {
  "a path that leaves": holding(() => "../outside/secret.kept"),
  "a path that leaves later": holding((p) => `${p.name}/../../outside/secret.kept`),
  "a path from the root": holding(() => join(outside, "secret.kept")),
  "the lock": holding(() => ".skill-lock.json"),
  "the skills folder": holding(() => "."),
  "the skill": holding((p) => p.name),
  "a file of the skill": holding((p) => `${p.name}/SKILL.md`),
  "a file the skill has called .kept": holding((p) => `${p.name}/d2/own.kept`),
  "a folder called .kept": holding((p) => `${p.name}/folder.kept`),
  "a file in another skill": holding((p) => `${names.find((n) => n !== p.name)}/other.kept`),
  "a skill that is a link": holding(() => "linked/secret.kept"),
  "a folder that is a link": holding((p) => `${p.name}/out/secret.kept`),
  "bytes that are no text": holding((p) => `\xff\xfe\0${p.name}\0\x01\0${p.name}/d1\0\xc3`),
  "a path cut short": (p) => writeFileSync(kept(p), `\0${p.name}/d1/f1.k`),
});
ships = false;

const doubled = (times: number) => (p: Planted) => {
  p.mine.push("of the owner, kept before");
  put(join(skills, p.name, "d0/f6.kept"), "of the owner, kept before");
  writeFileSync(kept(p), `\0${p.name}/d0/f6.kept\0`.repeat(times));
};
await row("a kept file is named once by a record", {
  "that holds it once": doubled(1),
  "that holds it twice": doubled(2),
  "that holds it nine times": doubled(9),
});

const twoKills = "two kills after a keep, then one whole command";
if (!only || twoKills.startsWith(only)) {
  const count = Math.round(runs / 2);
  const spans: number[] = [];
  for (let i = 0; i < 5; i++) {
    await pending();
    const from = performance.now();
    saying(["skills"]);
    spans.push(performance.now() - from);
  }
  const span = median(spans);
  let found = 0;
  let again = 0;
  const faults: string[] = [];
  for (let i = 0; i < count; i++) {
    const { said, mine } = await keeping(head, (span * i) / count);
    const second = spawn(head, whole(i), { env, cwd: home, stdio: ["ignore", "pipe", "pipe"] });
    let says = "";
    second.stdout.on("data", (d) => (says += d));
    second.stderr.on("data", (d) => (says += d));
    const ended = new Promise<void>((done) => second.once("close", () => done()));
    await Bun.sleep(span * ((i * 0.618034) % 1));
    second.kill("SIGKILL");
    await ended;
    again += recorded().filter((r) => twiceIn(r).length).length;
    faults.push(...wrong("", mine, [said, says, saying(whole(i + (i % 2)))]));
    found += keptNow().length;
  }
  if (faults.length || again || !found) failed++;
  console.log(
    `${faults.length || again || !found ? "FAIL" : "ok  "} ${twoKills}: ${faults.length} faults over ${found} kept files, ${again} rooms with a path recorded twice; ${count} pairs of kills over ${span.toFixed(0)} ms`,
  );
  for (const f of faults.slice(0, 5)) console.log(`       ${f.replaceAll(work, "")}`);
}

const keptLink = "a kept link is named after a kill, and not followed";
if (!only || keptLink.startsWith(only)) {
  const count = Math.round(runs / 10);
  const to = join(work, "secret");
  const sum = { links: 0, before: 0, wrong: 0 };
  for (let i = 0; i < count; i++) {
    writeFileSync(to, "outside");
    const { said } = await keeping(head, i % 4, to);
    const isLink = (n: string) =>
      lstatSync(join(skills, n, "d1/f1.kept"), { throwIfNoEntry: false })?.isSymbolicLink();
    sum.before += names.filter(isLink).length;
    const named = [...naming(said), ...naming(saying(whole(i))), ...naming(saying(["skills"]))];
    for (const n of names.filter(isLink)) {
      sum.links++;
      if (named.filter((at) => at === join(skills, n, "d1/f1.kept")).length !== 1) sum.wrong++;
    }
    if (readFileSync(to, "utf8") !== "outside" || named.includes(to)) sum.wrong++;
  }
  const good = sum.before > 0 && !sum.wrong;
  if (!good) failed++;
  console.log(
    `${good ? "ok  " : "FAIL"} ${keptLink}: ${sum.wrong} faults over ${sum.links} kept links (${sum.before} kept before the kill); ${count} kills`,
  );
}

const shut = "a room that stays read-only is named once by a run";
if (!only || shut.startsWith(only)) {
  const faults: string[] = [];
  let left = 0;
  for (const args of [["skills"], ["skills", "update"], add(), ["skills", "update", "--force"]]) {
    const { said, mine, room } = await pending();
    chmodSync(room, 0o500);
    const says = saying(args);
    if (existsSync(room)) chmodSync(room, 0o700);
    const lines = says.split("\n").filter((l) => l.startsWith("Left at "));
    left += new Set(lines).size;
    for (const l of twiceIn(lines)) faults.push(`${args[1] ?? "list"}: ${l}`);
    if (args[2] !== "--force")
      faults.push(
        ...wrong("", mine, [said, says, saying(["skills"])]).filter(
          (f) => f !== "changed what is outside",
        ),
      );
  }
  if (faults.length || !left) failed++;
  console.log(
    `${faults.length || !left ? "FAIL" : "ok  "} ${shut}: ${faults.length} faults, ${left} places named`,
  );
  for (const f of faults.slice(0, 8)) console.log(`       ${f.replaceAll(work, "")}`);
}
console.log(`RACE EXIT: ${failed === 0 ? 0 : 1}`);
process.exit(failed === 0 ? 0 : 1);
