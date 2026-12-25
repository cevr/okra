// What okra leaves when it is stopped at any moment, and what it never touches.
// The port alone; what the original leaves is in ergo/measure-notes.md.
//
//   bun parity/interrupted.ts [--binary=FILE] [--kills=20] [--seed=42] [--case=NAME] [--earlier=FILE]
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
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
async function stopped(args: string[], signal: "SIGINT" | "SIGKILL", ms: number, program = binary) {
  const child = spawn(program, args, { env, cwd: home, stdio: "ignore" });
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

/** The text of okra's mark of an area, or of a room in one. */
const markOf = (name: string) => `okra made ${name} beside this link and removes it`;

const roomOf = (digit: string) => `0-${digit.repeat(32)}`;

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
  // A copy of a whole area of okra's, without the mark beside it.
  const room = `1-${"ab".repeat(16)}`;
  put(join(dir, ".okra-staging", room, "note"), "mine");
  symlinkSync(markOf(room), join(dir, ".okra-staging", `${room}.mark`));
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

if (asked("nothing-left")) {
  let good = 0;
  for (let i = 0; i < 100; i++) {
    fresh();
    sources("1");
    // A run may end after it made a room's mark and before it made the room, or
    // between the area and its first mark.
    if (i % 2) {
      mkdirSync(join(skills, ".okra-staging"), { recursive: true });
      symlinkSync(markOf(".okra-staging"), join(skills, ".okra-staging.mark"));
      for (let k = 0; k < i % 4; k++)
        symlinkSync(
          markOf(roomOf(`${k}`)),
          join(skills, ".okra-staging", `${roomOf(`${k}`)}.mark`),
        );
    }
    okra(...add());
    if (same(hidden(skills, ".skill-lock.json"), []) && unlocked() === 0) good++;
  }
  report("add leaves nothing hidden, a hundred times", good, 100);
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

// ---- 5. in an area of okra's own, only a room with okra's mark is okra's

const older = ["okra made each folder named here, and removes it", roomOf("b"), roomOf("c"), ""];
/** What somebody may have put in the area as "manifest", which no okra makes. */
const manifests: ((at: string, away: string) => void)[] = [
  (at) => put(at, ""),
  (at) => put(at, "\n\nmy own text\n"),
  (at) => put(at, "o\nmy own text\n"),
  (at) => put(at, "okra\nmy own text\n"),
  (at) => put(at, older.join("\n")),
  (at) => put(at, older.join("\n").slice(0, 60)),
  (at, away) => (
    put(join(away, "manifest"), older.join("\n")),
    symlinkSync(join(away, "manifest"), at)
  ),
  (at) => put(join(at, "note"), "mine"),
];
/** planted puts an area of okra's in dir with what somebody else put there; whole is a room of okra's. */
function planted(dir: string, turn: number) {
  const area = join(dir, ".okra-staging");
  const away = join(outside, "area");
  const mark = (name: string, text = markOf(name)) => symlinkSync(text, join(area, `${name}.mark`));
  mkdirSync(area, { recursive: true });
  symlinkSync(markOf(".okra-staging"), join(dir, ".okra-staging.mark"));
  for (const f of ["a/note", "a/new/x", "b/note", "b/old/x", "c/sub/x"]) put(join(away, f), "mine");
  const swapped = join(area, roomOf("a"));
  const whole = join(area, roomOf("b"));
  symlinkSync(join(away, "a"), join(area, "123"));
  for (const n of ["2024-01-05/note", "2024-01-05/photos/1", "7", "my notes/1", "Été ☀/é", "note"])
    put(join(area, n), "mine");
  mark(roomOf("a"));
  symlinkSync(join(away, "b"), swapped);
  mark(roomOf("b"));
  put(join(whole, "0-o1%2Fr1/a"), "okra's");
  put(join(whole, "deep/er/x"), "okra's");
  symlinkSync(join(away, "c"), join(whole, "deep/link"));
  symlinkSync("../../../../outside/area/c/sub/x", join(whole, "deep/er/file"));
  manifests[turn % manifests.length]!(join(area, "manifest"), away);
  // Folders named as rooms are, with no mark, or one that says something else.
  const kept = ["123", "2024-01-05", "7", "my notes", "Été ☀", "note", "manifest"].map((n) =>
    join(area, n),
  );
  kept.push(swapped);
  const forged = [
    undefined,
    markOf(roomOf("b")),
    markOf(`../${roomOf("3")}`),
    `${markOf(roomOf("4"))}\n`,
    away,
  ];
  forged.forEach((text, i) => {
    const room = roomOf(`${i + 1}`);
    put(join(area, room, "note"), "mine");
    kept.push(join(area, room));
    if (text === undefined) return;
    mark(room, text);
    kept.push(join(area, `${room}.mark`));
  });
  // A mark that is a file, and marks whose names lead out of the area.
  put(join(area, roomOf("9"), "note"), "mine");
  put(join(area, `${roomOf("9")}.mark`), markOf(roomOf("9")));
  mark("..");
  mark("2024-01-05");
  for (const n of [roomOf("9"), `${roomOf("9")}.mark`, "...mark", "2024-01-05.mark"])
    kept.push(join(area, n));
  return {
    kept,
    look: () => [tree(outside), ...kept.map((p) => tree(p))],
    swept: () => !existsSync(whole),
  };
}
const six = () => (checkouts(6), [] as string[]);
const withSkills = () => (sources("1"), okra(...add()), [] as string[]);
/** Each command with what it needs before it, and the folder it works in. */
const commands: [string, string, () => string[]][] = [
  ["skills", skills, () => (withSkills(), ["skills"])],
  ["skills add", skills, () => (sources("1"), add())],
  ["skills update", skills, () => (withSkills(), sources("2"), ["skills", "update"])],
  ["skills remove", skills, () => (withSkills(), ["skills", "remove", names[0]!])],
  ["repo clean --days 30", cache, () => (six(), ["repo", "clean", "--days", "30"])],
  ["repo clean --all --yes", cache, () => (six(), ["repo", "clean", "--all", "--yes"])],
];
if (asked("planted"))
  for (const [name, dir, before] of commands) {
    fresh();
    const whole = timed(before());
    let kept = 0;
    let named = 0;
    let swept = 0;
    let landed = 0;
    for (let i = 0; i < kills; i++) {
      fresh();
      const args = before();
      const plants = planted(dir, i);
      const was = plants.look();
      if (await stopped(args, "SIGKILL", random() * whole)) landed++;
      const between = same(was, plants.look());
      const done = okra(...args);
      if (between && same(was, plants.look())) kept++;
      if (plants.kept.every((p) => done.stderr.includes(p))) named++;
      if (plants.swept()) swept++;
    }
    report(`planted in okra's area, untouched by ${name}`, kept, kills, `${landed} landed`);
    report(`planted in okra's area, named by ${name}`, named, kills);
    report(`okra's own room in it, removed by ${name}`, swept, kills);
  }

// ---- 6. a link is never a way out

if (asked("links")) {
  const away = join(outside, "linked");
  const runs: [string, () => string[], () => boolean][] = [
    [
      "repo clean --all --yes",
      () => {
        const spec = (n: string) => ({
          spec: { registry: "github", name: n },
          fetchedAt: "2020-01-01T00:00:00.000Z",
          lastAccessedAt: "2020-01-01T00:00:00.000Z",
          sizeBytes: 3,
          path: join(cache, n),
        });
        for (const n of ["own/plain", "own/holds"]) put(join(cache, n, "a"), "okra's");
        symlinkSync(join(away, "r"), join(cache, "own/holds/link"));
        symlinkSync(join(away, "r"), join(cache, "own/link"));
        symlinkSync(away, join(cache, "way"));
        const repos = ["own/plain", "own/holds", "own/link", "way/r"].map(spec);
        put(join(cache, "metadata.json"), JSON.stringify({ version: 1, repos }));
        return ["repo", "clean", "--all", "--yes"];
      },
      () => list(cache).join() === "metadata.json,way",
    ],
    [
      "repo fetch of a clone",
      () => {
        const git = (at: string, ...a: string[]) =>
          spawnSync("git", ["-C", at, "-c", "user.name=f", "-c", "user.email=f@x", ...a], { env });
        const clone = join(away, "clone");
        spawnSync("git", ["init", "-q", join(home, "remote")], { env });
        put(join(home, "remote/file"), "theirs");
        git(join(home, "remote"), "add", ".");
        git(join(home, "remote"), "commit", "-qm", "x");
        spawnSync("git", ["clone", "-q", join(home, "remote"), clone], { env });
        put(join(clone, "file"), "mine, not committed");
        mkdirSync(join(cache, "own"), { recursive: true });
        symlinkSync(clone, join(cache, "own/clone"));
        const now = new Date().toISOString();
        const entry = { fetchedAt: now, lastAccessedAt: now, sizeBytes: 3 };
        const spec = { registry: "github", name: "own/clone" };
        const repos = [{ spec, ...entry, path: join(cache, "own/clone") }];
        put(join(cache, "metadata.json"), JSON.stringify({ version: 1, repos }));
        return ["repo", "fetch", "own/clone"];
      },
      () => indexed().join() === "own/clone",
    ],
    [
      "skills update",
      () => {
        withSkills();
        for (const n of names) symlinkSync(join(away, "r"), join(skills, n, "link"));
        sources("2");
        return ["skills", "update", "--force"];
      },
      () => names.every((n) => readFileSync(join(skills, n, "SKILL.md"), "utf8").includes("\n2\n")),
    ],
    [
      "skills remove",
      () => {
        withSkills();
        rmSync(join(skills, "s1"), { recursive: true });
        symlinkSync(join(away, "s"), join(skills, "s1"));
        symlinkSync(join(away, "r"), join(skills, "s2/link"));
        return ["skills", "remove", "s1", "s2"];
      },
      () => !installed().includes("s1") && !installed().includes("s2"),
    ],
    [
      "schedule rm",
      () => {
        put(join(home, ".okra/schedule/logs/t1.log"), "x");
        rmSync(join(home, ".okra/schedule/logs"), { recursive: true });
        mkdirSync(join(home, ".okra/schedule/tasks"), { recursive: true });
        symlinkSync(join(away, "logs"), join(home, ".okra/schedule/logs"));
        return ["schedule", "remove", "t1"];
      },
      () => true,
    ],
  ];
  for (const [name, before, finished] of runs) {
    let kept = 0;
    let done = 0;
    for (let i = 0; i < 5; i++) {
      fresh();
      for (const f of ["r/file", "r/sub/file", "s/SKILL.md", "s/file"]) put(join(away, f), "mine");
      mkdirSync(join(away, "logs"));
      const args = before();
      const was = tree(outside);
      okra(...args);
      if (same(was, tree(outside))) kept++;
      if (finished()) done++;
    }
    report(`what a link leads to, untouched by ${name}`, kept, 5);
    report(`${name} still does its work beside links`, done, 5);
  }
}

// ---- 7. a list loses nothing

if (asked("list")) {
  let kept = 0;
  const lists = [
    ["skills"],
    ["skills", "update", "--dry-run"],
    ["repo", "list"],
    ["repo", "clean", "--all", "--dry-run"],
  ];
  for (const [i, args] of lists.entries()) {
    fresh();
    withSkills();
    checkouts(6);
    const plants = [planted(skills, i), planted(join(home, "other"), i)];
    for (const f of ["mine/SKILL.md", ".notes/x", "s1/extra", ".okra-1/new/z"])
      put(join(skills, f), "mine");
    const all = () =>
      Object.fromEntries(
        Object.entries(tree(home)).filter(
          ([k]) => !k.includes(roomOf("b")) && !k.endsWith(`${roomOf("a")}.mark`),
        ),
      );
    const was = all();
    okra(...args);
    if (same(was, all()) && plants.every((p) => p.kept.every((k) => lstatSync(k)))) kept++;
  }
  report("a list changes nothing but okra's own rooms", kept, lists.length);
}

// ---- 8. a skill that okra cannot prove it made is somebody's own

/** What somebody may have at a skill's place, the source's own text among it. */
const looks: Record<string, (at: string, from: string) => void> = {
  "an empty folder": (at) => mkdirSync(at, { recursive: true }),
  "no SKILL.md": (at) => put(join(at, "note"), "mine"),
  "an empty SKILL.md": (at) => put(join(at, "SKILL.md"), ""),
  "SKILL.md alone": (at, from) => copy(from, at, (f) => f === "SKILL.md"),
  "the start of SKILL.md": (at, from) =>
    put(join(at, "SKILL.md"), readFileSync(join(from, "SKILL.md"), "utf8").slice(0, 9)),
  "an exact copy": (at, from) => copy(from, at, () => true),
  "half of the files": (at, from) => copy(from, at, (f) => f === "SKILL.md" || f.startsWith("d1")),
  "a write that did not end": (at, from) => (
    copy(from, at, (f) => f !== "d2/f2"),
    put(join(at, "d2/f2.tmp4021"), "1 ")
  ),
  "a copy and an empty folder": (at, from) => (
    copy(from, at, () => true),
    mkdirSync(join(at, "mine here"))
  ),
  "a copy and a file": (at, from) => (copy(from, at, () => true), put(join(at, "Été ☀"), "mine")),
  "a file": (at) => put(at, "mine"),
  "a link to a folder": (at) => (
    put(join(outside, "own/SKILL.md"), "mine"),
    symlinkSync("../outside/own", at)
  ),
  "a link to nothing": (at) => symlinkSync("../nowhere", at),
};
function copy(from: string, to: string, wanted: (file: string) => boolean) {
  for (const [f, text] of Object.entries(tree(from)))
    if (text !== "folder" && wanted(f)) put(join(to, f), text);
}
/** Each path at at with its bytes and its inode: the same text put there again is a change. */
const things = (at: string) =>
  Object.entries(tree(at)).map(([p, text]) => [p, text, lstatSync(join(at, p)).ino]);
const spaced = ["my own skill", "Séance ☀"];
function handMade(turn: number) {
  sources("1");
  for (const n of spaced) put(join(sourceOf(n), "SKILL.md"), "no name in front\n");
  okra(...add().slice(0, 2), ...names.slice(5).map(sourceOf));
  sources("2");
  const all = Object.entries(looks);
  const mine = [...names.slice(0, 5), ...spaced];
  mine.forEach((n, i) => {
    const at = join(skills, n);
    all[(turn * mine.length + i) % all.length]![1](at, sourceOf(n));
  });
  return {
    mine,
    look: () => [tree(outside), ...mine.map((n) => things(join(skills, n)))],
    out: () => mine.every((n) => !(n in locked())),
  };
}
const named = (text: string, n: string) =>
  text.includes(`Left alone: ${join(skills, n)} (`) &&
  text.includes(`okra skills remove ${spaced.includes(n) ? `'${n}'` : n})`);
if (asked("hand-made")) {
  const everything = () => [...names, ...spaced].map(sourceOf);
  // Whether the command would act on the skills by name, and so names them.
  const acts: [string, string[], boolean][] = [
    ["add", ["skills", "add", ...everything()], true],
    ["update", ["skills", "update"], false],
    ["update --force", ["skills", "update", "--force"], false],
    ["remove of another", ["skills", "remove", "s5"], false],
    ["remove PATH", ["skills", "remove", join(home, "src")], true],
    ["list", ["skills"], false],
  ];
  for (const [name, args, tells] of acts) {
    const took = [0, 1, 2].map((i) => (fresh(), handMade(i), timed(args)));
    let kept = 0;
    let said = 0;
    let landed = 0;
    for (let i = 0; i < kills; i++) {
      fresh();
      const own = handMade(i);
      const was = own.look();
      if (await stopped(args, "SIGKILL", random() * Math.min(...took))) landed++;
      const between = same(was, own.look()) && own.out();
      const done = okra(...args);
      if (done.status === 0 && (!tells || own.mine.every((n) => named(done.stderr, n)))) said++;
      okra("skills", "update");
      if (between && same(was, own.look()) && own.out()) kept++;
    }
    report(
      `hand-made skills untouched and in no lock after ${name}`,
      kept,
      kills,
      `${landed} landed`,
    );
    report(`${tells ? "hand-made skills named, and " : ""}exit 0 by ${name}`, said, kills);
  }
  // Somebody makes the folder while okra writes the files that are to go there.
  let raced = 0;
  let during = 0;
  for (let i = 0; i < 10; i++) {
    fresh();
    for (let k = 0; k < 1500; k++) put(join(sourceOf("s1"), `d${k % 9}/f${k}`), "okra's");
    put(join(sourceOf("s1"), "SKILL.md"), "no name in front\n");
    const child = spawn(binary, ["skills", "add", sourceOf("s1")], { env, stdio: "ignore" });
    const ended = new Promise<number | null>((done) => child.once("close", done));
    const area = join(skills, ".okra-staging");
    const until = performance.now() + 20_000;
    while (performance.now() < until)
      if (list(area).some((r) => existsSync(join(area, r, "new")))) break;
      else await Bun.sleep(0);
    const at = join(skills, "s1");
    if (!existsSync(at)) {
      during++;
      put(join(at, "SKILL.md"), "mine");
    }
    if ((await ended) === 0 && same(tree(at), { "": "folder", "SKILL.md": "mine" })) raced++;
  }
  report("a skill made by hand while okra writes it is untouched", raced, 10, `${during} landed`);
  // NAME is the owner's own word, so it goes; a link goes and not what is behind it.
  let gone = 0;
  const each = Object.entries(looks);
  for (const [, make] of each)
    for (const n of ["s1", spaced[0]!]) {
      fresh();
      sources("1");
      put(join(sourceOf(n), "SKILL.md"), "x y z, more than nine\n");
      mkdirSync(skills, { recursive: true });
      make(join(skills, n), sourceOf(n));
      put(join(skills, "s2/SKILL.md"), "mine");
      const behind = tree(outside);
      const done = okra("skills", "remove", n);
      if (
        done.status === 0 &&
        done.stderr.includes(`Not in the lock: ${n} `) &&
        lstatSync(join(skills, n), { throwIfNoEntry: false }) === undefined &&
        same(behind, tree(outside)) &&
        existsSync(join(skills, "s2/SKILL.md")) &&
        same(hidden(skills, ".skill-lock.json"), [])
      )
        gone++;
    }
  report("remove NAME takes a hand-made skill, and says so", gone, each.length * 2);
}
// --earlier=FILE is a build of an okra that left no record of what it installed.
// What its killed add left at a skill's name has the form of somebody's own.
const earlier = arg("earlier");
if (earlier && asked("earlier")) {
  let good = 0;
  let left = 0;
  const long = Math.min(
    ...[0, 1, 2].map(() => {
      fresh();
      sources("1");
      const start = performance.now();
      spawnSync(earlier, add(), { env, cwd: home });
      return performance.now() - start;
    }),
  );
  for (let i = 0; i < kills; i++) {
    fresh();
    sources("1");
    await stopped(add(), "SIGKILL", long * (0.3 + 0.7 * random()), resolve(earlier));
    const strays = installed().filter((n) => !(n in locked()));
    const was = strays.map((n) => things(join(skills, n)));
    if (strays.length) left++;
    const done = okra(...add());
    const rest = names.filter((n) => !strays.includes(n));
    if (
      done.status === 0 &&
      same(
        was,
        strays.map((n) => things(join(skills, n))),
      ) &&
      strays.every((n) => named(done.stderr, n)) &&
      same(Object.keys(locked()).sort(), rest) &&
      rest.every((n) => same(tree(join(skills, n)), tree(sourceOf(n))))
    )
      good++;
  }
  report(
    "what a killed add of --earlier left is left and named, the rest installed",
    good,
    kills,
    `${left} left some`,
  );
}

// ---- 9. a leftover record says what okra wrote, and no more

/** room is the staging rooms of skills. */
const rooms = () =>
  list(join(skills, ".okra-staging"))
    .filter((e) => !e.endsWith(".mark"))
    .map((e) => join(skills, ".okra-staging", e));
const has = (room: string, what: string) => existsSync(join(room, what));
/** recorded is the skill that a room's note names; a kill may come before it is whole. */
const recorded = (room: string) => {
  if (!has(room, "note")) return undefined;
  const last = readFileSync(join(room, "note"), "utf8").trim().split("\n").at(-1)!;
  try {
    return Object.keys((JSON.parse(last) as Lock).skills)[0];
  } catch {
    return undefined;
  }
};
type Lock = { version: 1; skills: Record<string, Record<string, string>> };
/** leftover is what a really killed command left, kept in a folder: the skill it is of is s. */
async function leftover(kind: "add" | "update" | "remove", into: string): Promise<string> {
  for (let i = 0; i < 400; i++) {
    fresh();
    sources("1");
    okra("skills", "add", sourceOf("s9"));
    if (kind !== "add") okra(...add());
    if (kind === "update") sources("2");
    const args = kind === "add" ? add() : ["skills", kind, ...(kind === "remove" ? names : [])];
    const was = readFileSync(join(skills, ".skill-lock.json"), "utf8");
    const child = spawn(binary, args, { env, cwd: home, stdio: "ignore" });
    const ended = new Promise((done) => child.once("close", done));
    const found = () =>
      rooms().filter(
        (r) =>
          has(r, "note") &&
          (kind === "remove"
            ? has(r, "old")
            : !has(r, "new") && has(r, "old") === (kind === "update")),
      );
    const until = performance.now() + 2000;
    while (performance.now() < until && child.exitCode === null)
      if (found().length) break;
      else await Bun.sleep(0);
    child.kill("SIGKILL");
    await ended;
    const s = found()
      .map(recorded)
      .find((n) => n && n !== "s9" && existsSync(join(skills, n)) === (kind !== "remove"));
    if (!s || readFileSync(join(skills, ".skill-lock.json"), "utf8") !== was) continue;
    rmSync(into, { recursive: true, force: true });
    cpSync(skills, into, { recursive: true, verbatimSymlinks: true });
    return s;
  }
  throw new Error("no kill of skills " + kind + " landed");
}
/** What the owner did with the folder since; from is okra's own form of it. */
const since: Record<string, (at: string, from: string) => void> = {
  "his own SKILL.md": (at) => (rmSync(at, { recursive: true }), put(join(at, "SKILL.md"), "mine")),
  "his notes": (at) => (rmSync(at, { recursive: true }), put(join(at, "notes"), "mine")),
  "nothing in it": (at) => (rmSync(at, { recursive: true }), mkdirSync(at)),
  "one byte": (at) =>
    writeFileSync(
      join(at, "SKILL.md"),
      readFileSync(join(at, "SKILL.md"), "utf8").replace("description", "Description"),
    ),
  "a file more": (at) => put(join(at, "d1/Été ☀"), "mine"),
  "a hidden file more": (at) => put(join(at, ".notes"), "mine"),
  "an empty folder more": (at) => mkdirSync(join(at, "d1/mine")),
  "a file less": (at) => rmSync(join(at, "SKILL.md")),
  "a link for a file, to the same bytes": (at, from) => (
    rmSync(join(at, "SKILL.md")),
    symlinkSync(join(from, "SKILL.md"), join(at, "SKILL.md"))
  ),
  "a link for the folder, to the same files": (at, from) => (
    rmSync(at, { recursive: true }),
    symlinkSync(from, at)
  ),
};
/** Only the mode of something in it, or of the folder itself. */
const modes: typeof since = {
  "a file's mode": (at) => chmodSync(join(at, "SKILL.md"), 0o755),
  "a script's mode": (at) => chmodSync(join(at, "d1/f1"), 0o700),
  "a folder's mode": (at) => chmodSync(join(at, "d1"), 0o700),
  "the mode of the folder itself": (at) => chmodSync(at, 0o700),
};
const permissions = (at: string) =>
  existsSync(at)
    ? ["", ...Object.keys(tree(at))].map((p) => [p, lstatSync(join(at, p)).mode & 0o7777])
    : [];
async function changedSince(
  what: string,
  changes: typeof since,
  kinds: (
    | "add"
    | "add, the lock saved"
    | "update"
    | "update, nothing moved"
    | "half an update"
    | "remove"
  )[],
) {
  const kept = join(work, "leftover");
  const readOnly = "the list, the lock read-only";
  const nexts: Record<string, (s: string) => string[]> = {
    "the list": () => ["skills"],
    [readOnly]: () => ["skills"],
    update: () => ["skills", "update"],
    "update --force": () => ["skills", "update", "--force"],
    "remove of another": () => ["skills", "remove", "s9"],
    "remove PATH": (s) => ["skills", "remove", sourceOf(s)],
    "the same add": () => add(),
    "add, the lock read-only": () => add(),
  };
  for (const kind of kinds) {
    const s = await leftover(
      kind.includes("update") ? "update" : kind === "remove" ? kind : "add",
      kept,
    );
    const isAdd = kind === "add" || kind === "add, the lock saved";
    if (kind === "add, the lock saved") {
      const room = join(
        kept,
        ".okra-staging",
        relative(
          join(skills, ".okra-staging"),
          rooms().find((r) => recorded(r) === s)!,
        ),
      );
      const entry = (
        JSON.parse(readFileSync(join(room, "note"), "utf8").trim().split("\n").at(-1)!) as Lock
      ).skills[s]!;
      const lock = JSON.parse(readFileSync(join(kept, ".skill-lock.json"), "utf8")) as Lock;
      lock.skills[s] = {
        ...lock.skills.s9!,
        ...entry,
        installedAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };
      writeFileSync(join(kept, ".skill-lock.json"), JSON.stringify(lock));
    }
    const good = Object.fromEntries(Object.keys(nexts).map((n) => [n, 0]));
    let byName = 0;
    const from = join(outside, "okra-wrote");
    const set = (change?: (at: string, from: string) => void) => {
      rmSync(skills, { recursive: true, force: true });
      cpSync(kept, skills, { recursive: true, verbatimSymlinks: true });
      rmSync(from, { recursive: true, force: true });
      sources(isAdd || kind === "remove" ? "1" : "2");
      const at = join(skills, s);
      cpSync(sourceOf(s), from, { recursive: true });
      if (kind === "update, nothing moved") {
        const room = rooms().find((r) => recorded(r) === s && has(r, "old"))!;
        renameSync(at, join(room, "new"));
        renameSync(join(room, "old"), at);
      }
      if (kind === "half an update")
        renameSync(
          at,
          join(
            rooms().find((r) => recorded(r) === s && has(r, "old"))!,
            "new",
          ),
        );
      if (change && !existsSync(at)) cpSync(from, at, { recursive: true });
      change?.(at, from);
      return at;
    };
    for (const change of Object.values(changes)) {
      for (const [next, args] of Object.entries(nexts)) {
        const at = set(change);
        const lock = join(skills, ".skill-lock.json");
        const tied = next.endsWith("read-only");
        if (tied) chmodSync(lock, 0o400);
        const look = () => JSON.stringify([things(outside), things(at), permissions(at)]);
        const [was, whole] = [look(), JSON.stringify(things(skills))];
        const done = okra(...args(s));
        const left = look() === was;
        if (tied) {
          const exit = next === readOnly ? 0 : 1;
          if (
            left &&
            done.status === exit &&
            ((next !== readOnly && isAdd) || JSON.stringify(things(skills)) === whole)
          )
            good[next]!++;
          continue;
        }
        const told = done.status === 0 && done.stderr.includes(`Left alone: ${at} (`);
        // Nor does a later command take it for okra's.
        okra("skills", "update", "--force");
        if (left && told && look() === was && !(s in locked())) good[next]!++;
      }
      const at = set(change);
      const was = JSON.stringify(things(outside));
      const done = okra("skills", "remove", s);
      if (
        done.status === 0 &&
        done.stderr.includes("not as okra wrote it: ") &&
        done.stderr.includes(`Not in the lock: ${s} `) &&
        !lstatSync(at, { throwIfNoEntry: false }) &&
        JSON.stringify(things(outside)) === was
      )
        byName++;
    }
    set();
    // One leftover alone: another may need the lock, and hide what this one does.
    for (const r of rooms())
      if (recorded(r) !== s) {
        rmSync(r, { recursive: true });
        rmSync(`${r}.mark`);
      }
    chmodSync(join(skills, ".skill-lock.json"), 0o400);
    const whole = JSON.stringify(things(skills));
    const still = okra("skills").status === 0 && JSON.stringify(things(skills)) === whole;
    report(
      `${kind} killed${changes === since ? "" : ", for modes"}: the list with the lock read-only changes nothing`,
      still ? 1 : 0,
      1,
    );
    const of = Object.keys(changes).length;
    for (const [next, n] of Object.entries(good))
      report(`${kind} killed, ${what} since: left by ${next}`, n, of);
    report(`${kind} killed, ${what} since: remove NAME takes it and says so`, byName, of);
  }
}

if (asked("changed-since"))
  await changedSince("the folder changed", since, ["add", "update", "half an update", "remove"]);
if (asked("modes"))
  await changedSince("a mode changed", modes, [
    "add",
    "add, the lock saved",
    "update",
    "update, nothing moved",
    "half an update",
    "remove",
  ]);

/** Somebody writes while okra works, with --case=race alone: in no other run. It is
 * red until okra removes by the opened folder (ergo/aside), for which Ergo's std
 * lacks the calls (ergo/lack). */
if (only === "race") {
  const tries = Number(arg("tries") ?? 200);
  const kept = join(work, "leftover");
  const s = await leftover("add", kept);
  const whole = join(work, "whole");
  fresh();
  sources("1");
  okra(...add());
  cpSync(skills, whole, { recursive: true });
  const lock = join(skills, ".skill-lock.json");
  const remove = ["skills", "remove", sourceOf(s)];
  const races: [what: string, from: string, args: string[], tied?: boolean][] = [
    ["update --force after a killed add", kept, ["skills", "update", "--force"]],
    ["remove SRC after a killed add", kept, remove],
    ["update after a killed add", kept, ["skills", "update"]],
    ["update of whole skills", whole, ["skills", "update"]],
    ["update --force of whole skills", whole, ["skills", "update", "--force"]],
    ["remove SRC of a whole skill", whole, remove],
    ["add with the lock read-only", "", add(), true],
  ];
  for (const [what, from, args, tied] of races) {
    const set = () => {
      rmSync(skills, { recursive: true, force: true });
      if (from) {
        cpSync(from, skills, { recursive: true, verbatimSymlinks: true });
        sources("2");
        return;
      }
      sources("1");
      okra("skills", "add", sourceOf("s9"));
      chmodSync(lock, 0o400);
    };
    set();
    const begun = performance.now();
    okra(...args);
    const length = performance.now() - begun;
    for (const when of tied
      ? ["at a random moment"]
      : ["at a random moment", "just after the lock is saved"]) {
      let wrote = 0;
      let left = 0;
      for (let i = 0; i < tries * 3 && wrote < tries; i++) {
        set();
        const ino = lstatSync(lock).ino;
        const at = join(skills, s, "mine.md");
        const child = spawn(binary, args, { env, cwd: home, stdio: "ignore" });
        const ended = new Promise((done) => child.once("close", done));
        const until = performance.now() + (when.startsWith("just") ? 5000 : random() * length);
        while (performance.now() < until)
          if (when.startsWith("just") && lstatSync(lock, { throwIfNoEntry: false })?.ino !== ino)
            break;
        try {
          writeFileSync(at, "mine");
          wrote++;
        } catch {
          await ended;
          continue;
        }
        await ended;
        if (Object.values(tree(skills)).some((t) => t.includes("mine"))) left++;
      }
      report(`${what}: a file written ${when} is not lost`, left, wrote);
    }
  }
  // Somebody makes the folder okra is removing a link to his own.
  const swaps: [what: string, area: string, set: () => void, args: string[]][] = [
    [
      "remove NAME",
      join(skills, ".okra-staging"),
      () => {
        rmSync(skills, { recursive: true, force: true });
        cpSync(whole, skills, { recursive: true });
        for (let k = 0; k < 300; k++) put(join(skills, s, `d${k % 3}/more${k}`), "x");
      },
      ["skills", "remove", s],
    ],
    [
      "repo clean --all",
      join(cache, ".okra-staging"),
      () => {
        fresh();
        const big = join(cache, checkouts(1)[0]!.name);
        for (let k = 0; k < 300; k++) put(join(big, `d${k % 3}/more${k}`), "x");
      },
      ["repo", "clean", "--all", "--yes"],
    ],
  ];
  for (const [what, area, set, args] of swaps) {
    let swapped = 0;
    let safe = 0;
    for (let i = 0; i < tries * 3 && swapped < tries; i++) {
      set();
      const docs = join(outside, "docs");
      for (const e of [docs, join(outside, "swapped")]) rmSync(e, { recursive: true, force: true });
      for (let k = 0; k < 300; k++) put(join(docs, `more${k}`), "mine");
      const was = JSON.stringify(things(docs));
      const before = swapped;
      const child = spawn(binary, args, { env, cwd: home, stdio: "ignore" });
      const ended = new Promise((done) => child.once("close", done));
      const until = performance.now() + 3000;
      while (performance.now() < until) {
        let at: string | undefined;
        try {
          at = ["old", "0-o0%2Fr0"]
            .flatMap((e) => list(area).map((room) => join(area, room, e, "d1")))
            .find((e) => existsSync(e));
        } catch {
          /* okra took the area away */
        }
        if (!at) continue;
        const pause = performance.now() + random() * 25;
        while (performance.now() < pause);
        try {
          renameSync(at, join(outside, "swapped"));
          symlinkSync(docs, at);
          swapped++;
        } catch {
          /* okra was first */
        }
        break;
      }
      await ended;
      if (swapped > before && JSON.stringify(things(docs)) === was) safe++;
    }
    report(`${what}: what a folder swapped for a link leads to is not lost`, safe, swapped);
  }
}

if (asked("names")) {
  const kept = join(work, "leftover");
  const s = await leftover("add", kept);
  const bad = [
    "..",
    "",
    "mine/deep",
    "../outside/f",
    ".",
    "/",
    join(outside, "f"),
    "mine/",
    "./mine",
    "mine/../mine",
    "a\0b",
    "x".repeat(256),
    ".skill-lock.json",
    ".okra-staging",
  ];
  const nexts: [string, string[]][] = [
    ["the list", ["skills"]],
    ["the list, the lock read-only", ["skills"]],
    ["update", ["skills", "update"]],
    ["update --force", ["skills", "update", "--force"]],
    ["add", ["skills", "add", sourceOf("s8")]],
    ["remove of another", ["skills", "remove", "s9"]],
  ];
  const lock = join(skills, ".skill-lock.json");
  const read = () => JSON.parse(readFileSync(lock, "utf8")) as Lock;
  const set = () => {
    fresh();
    sources("2");
    cpSync(kept, skills, { recursive: true, verbatimSymlinks: true });
    for (const f of ["mine/SKILL.md", "mine/deep/SKILL.md"]) put(join(skills, f), "mine");
    put(join(outside, "f/SKILL.md"), "mine");
  };
  const own = () => JSON.stringify([things(outside), things(join(skills, "mine"))]);
  for (const [next, args] of nexts) {
    let records = 0;
    let entries = 0;
    for (const name of bad) {
      const refused = (done: { status: number | null; stderr: string }) =>
        done.status === 0 &&
        done.stderr
          .split("\n")
          .some((l) => l.startsWith("Refused: ") && l.includes(JSON.stringify(name)));
      set();
      const room = rooms().find((r) => recorded(r) === s)!;
      for (const r of rooms())
        if (r !== room) {
          rmSync(r, { recursive: true });
          rmSync(`${r}.mark`);
        }
      for (const n of names)
        if (n !== "s9") rmSync(join(skills, n), { recursive: true, force: true });
      const note = readFileSync(join(room, "note"), "utf8");
      writeFileSync(
        join(room, "note"),
        note.replace(`"${s}":`, () => JSON.stringify(name) + ":"),
      );
      // The very files of the record: only its name tells that they are not okra's.
      for (const at of [join(skills, "mine/deep"), join(outside, "f")]) {
        rmSync(at, { recursive: true });
        cpSync(join(kept, s), at, { recursive: true, verbatimSymlinks: true });
      }
      if (next.endsWith("read-only")) chmodSync(lock, 0o400);
      let was = own();
      const inRoom = JSON.stringify(things(room));
      let done = okra(...args);
      if (refused(done) && own() === was && !(name in read().skills) && existsSync(room))
        if (JSON.stringify(things(room)) === inRoom) records++;

      set();
      rmSync(join(skills, ".okra-staging"), { recursive: true });
      rmSync(join(skills, ".okra-staging.mark"));
      const held = read();
      const entry = { ...held.skills.s9!, source: `local:${sourceOf("s7")}`, hash: "sha256:0" };
      held.skills[name] = entry;
      writeFileSync(lock, JSON.stringify(held));
      if (next.endsWith("read-only")) chmodSync(lock, 0o400);
      was = own();
      done = okra(...args);
      if (refused(done) && own() === was && same(read().skills[name] ?? {}, entry)) entries++;
    }
    report(`a record with no skill's name is refused by ${next}`, records, bad.length);
    report(`a lock entry with no skill's name is refused by ${next}`, entries, bad.length);
  }
  set();
  for (const n of names)
    if (n !== "s9" && n !== s) rmSync(join(skills, n), { recursive: true, force: true });
  const room = rooms().find((x) => recorded(x) === s)!;
  renameSync(join(room, "note"), join(outside, "note"));
  symlinkSync(join(outside, "note"), join(room, "note"));
  const text = JSON.stringify(things(outside));
  const listed = okra("skills").status === 0;
  report(
    "a record behind a link says nothing",
    listed &&
      !(s in read().skills) &&
      existsSync(join(skills, s)) &&
      JSON.stringify(things(outside)) === text
      ? 1
      : 0,
    1,
  );
  let dropped = 0;
  const typed = bad.filter((n) => !n.includes("\0"));
  for (const name of typed) {
    set();
    rmSync(join(skills, ".okra-staging"), { recursive: true });
    rmSync(join(skills, ".okra-staging.mark"));
    const held = read();
    const s9 = held.skills.s9!;
    writeFileSync(lock, JSON.stringify({ ...held, skills: { s9, [name]: s9 } }));
    const was = own();
    const done = okra("skills", "remove", name);
    if (done.status === 0 && own() === was && same(Object.keys(read().skills), ["s9"])) dropped++;
  }
  report("remove takes such an entry out of the lock, and no folder", dropped, typed.length);
}

rmSync(work, { recursive: true, force: true });
console.log(`INTERRUPTED EXIT: ${failed === 0 ? 0 : 1}`);
process.exit(failed === 0 ? 0 : 1);
