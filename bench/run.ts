// Measures the okra that ships on the commands of daily use, offline, and writes bench/results.json.
//   ERGO=/path/to/ergo bun run bench [NAME=BUILD ...] [--runs=40] [--series=1] [--only=COMMAND,...] [--json=FILE]
// BUILD is a binary with its offline twin beside it at BUILD-parity (as `bun run build` leaves
// bin/okra-ergo), or a folder that `bun parity/reference.ts DIR` made: the last TypeScript okra.
// This checkout's own build, "okra", is always there. The runs of several builds take turns, so the machine's load falls on each alike.
// bench/check.ts holds the numbers to bench/budgets.json.
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { platforms } from "../scripts/release";
import { counting, countsFile } from "./allocs";
import { host, hostBuild, prepare, root, scratchFolder } from "./build";
import { type Command, world } from "./commands";

export type Metric = "instructions" | "peak" | "cpu_us" | "wall_us";
export type Row = Record<Metric, number>;
export type Build = { name: string; path: string };
type Lane = { name: string; line: string[]; seen: Row[]; exit: number };
type Reading = Row & { exit: number };

export const option = (name: string, or: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or;

/**
 * What a row's runs say. Load only adds instructions and time, so those are the least of the runs.
 * The peak goes both ways, with how the runtime's threads fall, and a lucky low run is rare; the
 * lower quarter of 40 runs is the steadiest reading of it (bench/README.md has the spreads).
 */
export function reading(rows: Row[]): Row {
  const of = (metric: Metric, share: number) =>
    rows.map((row) => row[metric]).toSorted((a, b) => a - b)[Math.floor(rows.length * share)]!;
  return {
    instructions: of("instructions", 0),
    peak: of("peak", 0.25),
    cpu_us: of("cpu_us", 0),
    wall_us: of("wall_us", 0),
  };
}

function must(command: string, args: string[]) {
  const done = spawnSync(command, args, { encoding: "utf8" });
  if (done.status !== 0) throw new Error(`${command} ${args[0]}: ${done.stderr}`);
}

/** A world, a meter and the builds, ready to run any command any number of times. */
export async function bench(named: Build[]) {
  if (process.platform !== "darwin") throw new Error("the meter reads macOS's process counters");
  const scratch = scratchFolder();
  const meter = join(scratch, "meter");
  must("cc", ["-O2", "-Wall", "-o", meter, join(import.meta.dir, "meter.c")]);
  writeFileSync(join(scratch, "empty.c"), "int main(void) { return 0; }\n");
  must("cc", ["-Os", "-o", join(scratch, "empty"), join(scratch, "empty.c")]);
  // Copies: `ergo build -o` links its output into the compiler's own cache.
  const builds = named.map(({ name, path }) => {
    if (statSync(path).isDirectory())
      return {
        name,
        old: true,
        ship: [process.execPath, join(path, "src/main.ts")],
        twin: [
          process.execPath,
          "--preload",
          join(import.meta.dir, "reference-github.ts"),
          join(path, "src/main.ts"),
        ],
      };
    const to = join(scratch, `build-${name}`);
    mkdirSync(to);
    copyFileSync(path, join(to, "okra"));
    copyFileSync(`${path}-parity`, join(to, "okra-parity"));
    return { name, old: false, ship: [join(to, "okra")], twin: [join(to, "okra-parity")] };
  });
  // The package as npm installs it, reached as a user's shell does: a link on PATH, bin/okra, the binary.
  const newest = builds.find((build) => !build.old);
  if (!newest) throw new Error("name at least one binary");
  const pack = join(scratch, "package");
  const platform = join(pack, "npm", platforms[host]!);
  mkdirSync(platform, { recursive: true });
  mkdirSync(join(pack, "bin"));
  copyFileSync(join(root, "bin/okra"), join(pack, "bin/okra"));
  copyFileSync(newest.ship[0]!, join(platform, "okra"));
  symlinkSync(join(pack, "bin/okra"), join(scratch, "okra"));

  const here = await world(join(scratch, "world"), newest.twin[0]!);
  const commands: (Command & { line?: string[] })[] = [
    { name: "empty-c", args: [], own: "absent", line: [join(scratch, "empty")] },
    { name: "version-on-path", args: ["--version"], own: "absent", line: [join(scratch, "okra")] },
    ...here.commands,
  ];
  const environment = (command: Command) => ({
    ...here.env,
    ...(command.home ? { HOME: command.home } : {}),
    ...command.env,
  });

  /** What the command prints, in a sandbox: no network but loopback, no write outside the scratch. */
  async function output(command: Command, line: string[]) {
    command.before?.();
    const rules = `(version 1)(allow default)(deny network*)(allow network* (local ip "localhost:*"))(allow network* (remote ip "localhost:*"))(deny file-write*)(allow file-write* (subpath "${scratch}")(literal "/dev/null"))`;
    const child = Bun.spawn(["/usr/bin/sandbox-exec", "-p", rules, ...line, ...command.args], {
      cwd: here.cwd,
      env: environment(command),
      stdin: command.stdin ? Bun.file(command.stdin) : "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
    const [out, err] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    const exit = await child.exited;
    if (exit !== (command.exit ?? 0)) throw new Error(`${command.name}: exit ${exit}: ${err}`);
    return out;
  }

  /** Runs a command runs times in each build, taking turns, after one check and two warm runs. */
  async function rows(name: string, runs: number): Promise<Record<string, Row[]>> {
    const command = commands.find((c) => c.name === name);
    if (!command) throw new Error(`no command ${name}`);
    const lanes: Lane[] = builds
      .filter((build) => !(build.old && command.own === "absent"))
      .map((build) => ({
        name: build.name,
        line: command.line ?? (command.twin ? build.twin : build.ship),
        seen: [],
        exit: command.exit ?? 0,
      }))
      .slice(0, command.line ? 1 : undefined);
    const said: string[] = [];
    for (const lane of lanes) said.push(await output(command, lane.line));
    if (!command.own && new Set(said).size > 1)
      throw new Error(
        `${name}: the builds print other bytes:\n${said.map((s) => s.slice(0, 300)).join("\n")}`,
      );
    for (let turn = 0; turn < runs + 2; turn++)
      for (let i = 0; i < lanes.length; i++) {
        const lane = lanes[(i + turn) % lanes.length]!;
        command.before?.();
        const child = Bun.spawn(
          [meter, command.stdin ?? "/dev/null", ...lane.line, ...command.args],
          {
            cwd: here.cwd,
            env: environment(command),
            stdout: "pipe",
            stderr: "inherit",
            timeout: 60_000,
          },
        );
        const text = await new Response(child.stdout).text();
        if ((await child.exited) !== 0) throw new Error(`meter: ${name}`);
        const { exit, ...row }: Reading = JSON.parse(text);
        if (exit !== lane.exit) throw new Error(`${name} in ${lane.name}: exit ${exit}`);
        if (turn > 1) lane.seen.push(row);
      }
    return Object.fromEntries(lanes.map((lane) => [lane.name, lane.seen]));
  }
  /** The fewest heap allocations, and their bytes, of runs runs: this checkout's sources with a counter. */
  async function allocations(name: string, runs: number) {
    const command = commands.find((c) => c.name === name);
    if (!command) throw new Error(`no command ${name}`);
    const program = counting();
    const file = join(scratch, "counts");
    const seen: { allocations: number; bytes: number }[] = [];
    for (let run = 0; run < runs; run++) {
      command.before?.();
      const child = Bun.spawn([...(command.twin ? program.twin : program.ship), ...command.args], {
        cwd: here.cwd,
        env: { ...environment(command), [countsFile]: file },
        stdin: command.stdin ? Bun.file(command.stdin) : "ignore",
        stdout: "ignore",
        stderr: "ignore",
        timeout: 60_000,
      });
      const exit = await child.exited;
      if (exit !== (command.exit ?? 0)) throw new Error(`${name}, counting: exit ${exit}`);
      const [count, bytes] = readFileSync(file, "utf8").split(" ").map(Number);
      seen.push({ allocations: count!, bytes: bytes! });
    }
    return {
      allocations: Math.min(...seen.map((s) => s.allocations)),
      bytes: Math.min(...seen.map((s) => s.bytes)),
    };
  }
  return {
    names: commands.map((c) => c.name),
    counted: here.commands.map((c) => c.name),
    rows,
    allocations,
    stop: () => {
      here.stop();
      rmSync(scratch, { recursive: true, force: true });
    },
  };
}

if (import.meta.main) {
  const runs = Number(option("runs", "40"));
  const only = option("only", "").split(",").filter(Boolean);
  const scratch = scratchFolder();
  prepare();
  const builds = [
    { name: "okra", path: hostBuild(join(scratch, "host")) },
    ...process.argv
      .slice(2)
      .filter((a) => /^\w[\w-]*=/.test(a))
      .map((a) => ({
        name: a.slice(0, a.indexOf("=")),
        path: resolve(a.slice(a.indexOf("=") + 1)),
      })),
  ];
  const { names, counted, rows, allocations, stop } = await bench(builds);
  const out: Record<string, Record<string, Partial<Record<string, number>>>> = {};
  for (const name of only.length > 0 ? only : names)
    for (const [build, seen] of Object.entries(await rows(name, runs)))
      (out[name] ??= {})[build] = {
        ...reading(seen),
        ...(build === "okra" && counted.includes(name) ? await allocations(name, 10) : {}),
      };
  stop();
  const sizes = Object.fromEntries(
    builds
      .filter(({ path }) => statSync(path).isFile())
      .map(({ name, path }) => [name, statSync(path).size]),
  );
  const file = option("json", only.length > 0 ? "" : join(root, "bench/results.json"));
  if (file)
    writeFileSync(file, `${JSON.stringify({ host, runs, sizes, commands: out }, null, 1)}\n`);
  const cell = (value: number | undefined, unit: number, digits: number) =>
    value === undefined ? "" : (value / unit).toFixed(digits);
  console.table(
    Object.entries(out).flatMap(([command, by]) =>
      Object.entries(by).map(([build, row]) => ({
        command,
        build,
        "instructions, M": cell(row.instructions, 1e6, 2),
        "peak, KB": cell(row.peak, 1024, 0),
        allocations: cell(row.allocations, 1, 0),
        "allocated, KB": cell(row.bytes, 1024, 0),
        "cpu, ms": cell(row.cpu_us, 1000, 1),
        "wall, ms": cell(row.wall_us, 1000, 1),
      })),
    ),
  );
  console.log("binary, bytes", sizes);
}
