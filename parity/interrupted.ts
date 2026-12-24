// What okra leaves when it is stopped at any moment, and what it never touches.
// The port alone; what the original leaves is in ergo/measure-notes.md.
//
//   bun parity/interrupted.ts [--binary=FILE] [--kills=20] [--seed=42] [--case=NAME]
import { spawn, spawnSync } from "node:child_process";
import {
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
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const binary = resolve(arg("binary") ?? join(root, "bin/okra-ergo"));
const kills = Number(arg("kills") ?? 20);
const only = arg("case");
let state = Number(arg("seed") ?? 42) >>> 0;
const random = () => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 2 ** 32;
};

const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, "interrupted-"));
const home = join(work, "home");
const skills = join(home, "skills");
const cache = join(home, ".cache/repo");
const outside = join(home, "outside");
const env = { HOME: home, SKILLS_DIR: skills, PATH: "/usr/bin:/bin", TMPDIR: work };

function put(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
function fresh() {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home, { recursive: true });
}
const okra = (...args: string[]) =>
  spawnSync(binary, args, { env, cwd: home, encoding: "utf8", timeout: 60_000 });

/** Every path under at, a link with its text and a file with its bytes. */
function tree(at: string, from = at, into: Record<string, string> = {}): Record<string, string> {
  const info = lstatSync(at, { throwIfNoEntry: false });
  if (!info) return into;
  const name = relative(from, at);
  if (info.isSymbolicLink()) into[name] = `-> ${readlinkSync(at)}`;
  else if (info.isDirectory()) {
    into[name] = "folder";
    for (const e of readdirSync(at)) tree(join(at, e), from, into);
  } else into[name] = readFileSync(at, "utf8");
  return into;
}
const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
const list = (at: string) => (existsSync(at) ? readdirSync(at).sort() : []);
const hidden = (at: string, known: string) =>
  list(at).filter((e) => e.startsWith(".") && e !== known);

/** stopped runs okra and sends it signal after ms; whether it was still running. */
async function stopped(args: string[], signal: "SIGINT" | "SIGKILL", ms: number) {
  const child = spawn(binary, args, { env, cwd: home, stdio: "ignore" });
  const ended = new Promise<void>((done) => child.once("close", () => done()));
  await Bun.sleep(ms);
  const running = child.exitCode === null && child.signalCode === null;
  if (running) child.kill(signal);
  const slow = setTimeout(() => child.kill("SIGKILL"), 20_000);
  await ended;
  clearTimeout(slow);
  return running && (child.signalCode !== null || child.exitCode === 130);
}
function timed(args: string[]): number {
  const start = performance.now();
  const done = okra(...args);
  if (done.status !== 0) throw new Error(`${args.join(" ")}: ${done.stderr}`);
  return performance.now() - start;
}

let failed = 0;
function report(name: string, good: number, of: number, note = "") {
  if (good < of) failed++;
  console.log(`${good === of ? "ok  " : "FAIL"} ${name}: ${good} of ${of}${note && `; ${note}`}`);
}
const asked = (name: string) => !only || only === name;

// ---- skills and checkouts

const names = Array.from({ length: 10 }, (_, i) => `s${i}`);
const sourceOf = (name: string) => join(home, "src", name);
function sources(version: string) {
  for (const n of names) {
    put(join(sourceOf(n), "SKILL.md"), `---\nname: ${n}\ndescription: d\n---\n${version}\n`);
    for (let k = 1; k < 30; k++) put(join(sourceOf(n), `d${k % 3}/f${k}`), `${version} ${k}`);
  }
}
const add = () => ["skills", "add", ...names.map(sourceOf)];
const locked = (): Record<string, { hash: string }> =>
  existsSync(join(skills, ".skill-lock.json"))
    ? JSON.parse(readFileSync(join(skills, ".skill-lock.json"), "utf8")).skills
    : {};
const installed = () => list(skills).filter((e) => !e.startsWith("."));
const parts = () =>
  installed().filter((n) => Object.keys(tree(join(skills, n))).length !== 34).length;
const unlocked = () => installed().filter((n) => !(n in locked())).length;

const day = 864e5;
function checkouts(count: number) {
  const repos = Array.from({ length: count }, (_, i) => {
    const at = new Date(Date.now() - (i % 2 ? 60 : 0) * day).toISOString();
    const name = `o${i % 7}/r${i}`;
    for (const f of ["a", "sub/b", "z/c"]) put(join(cache, name, f), "x");
    return {
      spec: { registry: "github", name },
      fetchedAt: at,
      lastAccessedAt: at,
      sizeBytes: 3,
      path: join(cache, name),
    };
  });
  put(join(cache, "metadata.json"), JSON.stringify({ version: 1, repos }));
  return repos.map((r) => ({ name: r.spec.name, stale: r.lastAccessedAt < repos[0]!.fetchedAt }));
}
const indexed = (): string[] =>
  existsSync(join(cache, "metadata.json"))
    ? JSON.parse(readFileSync(join(cache, "metadata.json"), "utf8")).repos.map(
        (r: { spec: { name: string } }) => r.spec.name,
      )
    : [];

// ---- 1. what is not okra's stays

function lookAlikes(dir: string) {
  put(join(outside, "0/file"), "outside");
  put(join(outside, "1-1/file"), "outside");
  for (const f of [
    ".clean-notes/z",
    ".clean-/z",
    ".clean-7/0/z",
    ".okra-notes/z",
    ".okra-1/new/z",
    ".okra-staging/1-1/note",
    ".notes/z",
  ])
    put(join(dir, f), "mine");
  mkdirSync(join(dir, ".clean-8"));
  symlinkSync(outside, join(dir, ".okra-staging-2"));
  symlinkSync(outside, join(dir, ".clean-9"));
  symlinkSync("somebody else's", join(dir, ".okra-staging-3.mark"));
  return () => ({
    out: tree(outside),
    in: Object.fromEntries(
      Object.entries(tree(dir)).filter(([k]) => /^\.(clean|okra|notes)/.test(k)),
    ),
  });
}
if (asked("look-alikes")) {
  const runs: [string, string, () => string[]][] = [
    ["repo clean --days 30", cache, () => (checkouts(6), ["repo", "clean", "--days", "30"])],
    ["repo clean --all --yes", cache, () => (checkouts(6), ["repo", "clean", "--all", "--yes"])],
    ["repo clean --all --yes, an empty index", cache, () => ["repo", "clean", "--all", "--yes"]],
    ["skills add", skills, () => (sources("1"), add())],
    [
      "skills update",
      skills,
      () => (sources("1"), okra(...add()), sources("2"), ["skills", "update"]),
    ],
    [
      "skills remove",
      skills,
      () => (sources("1"), okra(...add()), ["skills", "remove", names[0]!]),
    ],
  ];
  for (const [name, dir, before] of runs) {
    let kept = 0;
    let named = 0;
    for (let i = 0; i < 5; i++) {
      fresh();
      const args = before();
      const look = lookAlikes(dir);
      const was = look();
      const done = okra(...args);
      if (done.status === 0 && same(was, look())) kept++;
      const staged = list(dir).filter((e) => /^\.(clean|okra)-/.test(e));
      if (staged.length > 0 && staged.every((e) => done.stderr.includes(join(dir, e)))) named++;
    }
    report(`look-alikes untouched by ${name}`, kept, 5);
    report(`look-alikes named by ${name}`, named, 5);
  }
}

// ---- 2. an interrupted clean

if (asked("clean"))
  for (const clean of [
    ["repo", "clean", "--days", "30"],
    ["repo", "clean", "--all", "--yes"],
  ])
    for (const signal of ["SIGINT", "SIGKILL"] as const) {
      fresh();
      checkouts(300);
      const whole = timed(clean);
      const want = clean.includes("--all") ? 0 : 150;
      let landed = 0;
      let finished = 0;
      let named = 0;
      let lost = 0;
      for (let i = 0; i < kills; i++) {
        fresh();
        const all = checkouts(300);
        if (await stopped(clean, signal, random() * whole)) landed++;
        // What still holds files, in its place or staged, is named by a dry run.
        const files = Object.keys(tree(cache)).filter((f) => /\/(a|b|c)$/.test(f));
        const dry = okra(...clean.filter((a) => a !== "--yes"), "--dry-run");
        const said = dry.stderr + dry.stdout;
        const doomed = all.filter((r) => clean.includes("--all") || r.stale);
        const left = doomed.filter((r) =>
          files.some((f) => decodeURIComponent(f).includes(`${r.name}/`)),
        );
        const counted = clean.includes("--all")
          ? Number(/remove (\d+) cached/.exec(said)?.[1] ?? 0) +
            (said.match(/^Would/gm) ?? []).length
          : 0;
        if (
          clean.includes("--all")
            ? counted >= left.length
            : left.every((r) => said.includes(r.name))
        )
          named++;
        okra(...clean);
        const there = Object.keys(tree(cache)).filter((f) => f.endsWith("/a"));
        if (!clean.includes("--all") && all.some((r) => !r.stale && !there.includes(`${r.name}/a`)))
          lost++;
        if (
          there.length === want &&
          same(indexed().sort(), there.map((f) => f.slice(0, -2)).sort()) &&
          list(cache).every((e) => /^(o\d|metadata\.json)$/.test(e))
        )
          finished++;
      }
      const name = `${signal} during ${clean.slice(1).join(" ")}`;
      report(`${name}: the same clean finishes it`, finished, kills, `${landed} landed`);
      report(`${name}: a dry run names what is left`, named, kills);
      report(`${name}: no fresh checkout lost`, kills - lost, kills);
    }

// ---- 3 and 4. an interrupted add, update or remove

if (asked("skills")) {
  const start: Record<string, () => string[]> = {
    add: () => (sources("1"), add()),
    update: () => (sources("1"), okra(...add()), sources("2"), ["skills", "update"]),
    remove: () => (sources("1"), okra(...add()), ["skills", "remove", ...names]),
  };
  const nexts: Record<string, () => string[]> = {
    add,
    update: () => ["skills", "update"],
    remove: () => ["skills", "remove", "s9"],
    list: () => ["skills"],
  };
  for (const [command, before] of Object.entries(start)) {
    fresh();
    const whole = timed(before());
    for (const signal of ["SIGINT", "SIGKILL"] as const) {
      const kinds = signal === "SIGINT" ? ["at once"] : Object.keys(nexts);
      const clear = Object.fromEntries(kinds.map((k) => [k, 0]));
      let landed = 0;
      let halves = 0;
      let agree = 0;
      let complete = 0;
      let runs = 0;
      for (let i = 0; i < kills; i++)
        for (const kind of kinds) {
          runs++;
          fresh();
          if (await stopped(before(), signal, random() * whole)) landed++;
          halves += parts();
          if (kind !== "at once") okra(...nexts[kind]!());
          if (hidden(skills, ".skill-lock.json").length === 0) clear[kind]!++;
          const lock = locked();
          if (unlocked() === 0 && Object.keys(lock).every((n) => installed().includes(n))) agree++;
          // The same command again completes it.
          const again = okra(
            ...(command === "add"
              ? add()
              : command === "update"
                ? ["skills", "update"]
                : ["skills", "remove", ...installed()]),
          );
          const done = Object.keys(locked()).sort();
          const wanted =
            command === "remove"
              ? []
              : kind === "remove" && command === "update"
                ? names.slice(0, 9)
                : names;
          const right = installed().every((n) => same(tree(join(skills, n)), tree(sourceOf(n))));
          if (
            (again.status === 0 || (command === "remove" && installed().length === 0)) &&
            same(done, wanted) &&
            same(installed(), wanted) &&
            right &&
            hidden(skills, ".skill-lock.json").length === 0
          )
            complete++;
        }
      const name = `${signal} during skills ${command}`;
      report(`${name}: no partial skill`, runs - halves, runs, `${landed} landed`);
      for (const k of kinds)
        report(
          `${name}: nothing hidden is left, ${k === "at once" ? k : `after ${k}`}`,
          clear[k]!,
          kills,
        );
      report(`${name}: the lock is the folder`, agree, runs);
      report(`${name}: the same command again completes it`, complete, runs);
    }
  }
}

if (asked("refused")) {
  let good = 0;
  for (let i = 0; i < 5; i++) {
    fresh();
    sources("1");
    okra(...add());
    const was = tree(join(skills, "s1"));
    sources("2");
    const file = join(skills, "s1/d0/f3");
    if (process.platform === "darwin") spawnSync("/usr/bin/chflags", ["uchg", file]);
    const done = okra("skills", "update");
    if (process.platform === "darwin") spawnSync("/usr/bin/chflags", ["-R", "nouchg", home]);
    if (
      process.platform !== "darwin" ||
      (done.status === 1 &&
        same(was, tree(join(skills, "s1"))) &&
        hidden(skills, ".skill-lock.json").length === 0)
    )
      good++;
  }
  report("update keeps a skill with an immutable file whole and exits 1", good, 5);
}

if (asked("two at once")) {
  let good = 0;
  for (let i = 0; i < 10; i++) {
    fresh();
    sources("1");
    const both = [names.slice(0, 5), names.slice(5)].map(
      (half) =>
        new Promise<number | null>((done) =>
          spawn(binary, ["skills", "add", ...half.map(sourceOf)], {
            env,
            cwd: home,
            stdio: "ignore",
          }).once("close", done),
        ),
    );
    const codes = await Promise.all(both);
    if (
      codes.every((c) => c === 0) &&
      same(Object.keys(locked()).sort(), names) &&
      parts() === 0 &&
      hidden(skills, ".skill-lock.json").length === 0
    )
      good++;
  }
  report("two adds at once: all ten whole and in the lock", good, 10);
}

rmSync(work, { recursive: true, force: true });
console.log(`INTERRUPTED EXIT: ${failed === 0 ? 0 : 1}`);
process.exit(failed === 0 ? 0 : 1);
