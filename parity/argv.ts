// The command-line parser, against the live TypeScript source: made-up command
// lines for every command and flag, read by both and run by neither. Both must
// refuse the same ones, and where they accept, the one spelling the port reads
// must give the reference the same values as the line the user typed.
//
//   bun parity/argv.ts --reference=DIR [--seed=42] [--cases=3000]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/* oxlint-disable no-underscore-dangle -- Effect tags its values with _tag */

const root = resolve(import.meta.dir, "..");
const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const dir = arg("reference");
if (!dir) throw new Error("usage: bun parity/argv.ts --reference=DIR [--seed=N] [--cases=N]");
const reference = resolve(dir);
const seed = Number(arg("seed") ?? 42);
const cases = Number(arg("cases") ?? 3000);
const probe = arg("probe") ?? join(root, "bin/okra-argv-probe");

let state = seed >>> 0;
function random(n: number): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) % n;
}
const pick = <A>(from: readonly A[]): A => from[random(from.length)] as A;

// ---- the reference's command tree, its handlers replaced

const load = (path: string) => import(pathToFileURL(join(reference, path)).href);
const { Effect } = await load("node_modules/effect/dist/index.js");
const { Command, CliError } = await load("node_modules/effect/dist/cli/index.js");
const { BunServices } = await load("node_modules/@effect/platform-bun/dist/index.js");

interface Flag {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly kind: string;
}
interface Node {
  readonly name: string;
  readonly config: { readonly flags: readonly unknown[]; readonly arguments: readonly unknown[] };
  readonly subcommands: readonly { readonly commands: readonly Node[] }[];
  handle: (input: unknown, path: readonly string[]) => unknown;
}

let ran: { path: readonly string[]; input: unknown } | undefined;
const leaves: { path: string[]; node: Node }[] = [];

// A command with commands below it hands over to the one that was named, as
// the parser does, but without the services its own handler would start.
function stub(node: Node, path: string[]) {
  const below = node.subcommands.flatMap((g) => g.commands);
  leaves.push({ path, node });
  node.handle = (input, at) => {
    for (const s of Object.getOwnPropertySymbols(input as object)) {
      const named = (input as Record<symbol, { name: string; result: unknown } | undefined>)[s];
      const child = below.find((c) => c.name === named?.name);
      if (named && child) return child.handle(named.result, [...at, child.name]);
    }
    ran = { path: at, input };
    return Effect.void;
  };
  for (const child of below) stub(child, [...path, child.name]);
}

const commands = (await Promise.all(
  [
    ["schedule", "scheduleCommand"],
    ["counsel", "counselCommand"],
    ["repo", "repoCommand"],
    ["skills", "skillsCommand"],
    ["image", "imageCommand"],
    ["keys", "keysCommand"],
    ["how", "howCommand"],
  ].map(async ([folder, name]) => (await load(`src/${folder}/index.ts`))[name as string] as Node),
)) as Node[];
const program = Command.make("okra", {}, () => Effect.void).pipe(Command.withSubcommands(commands));
stub(program as Node, []);

function flagsOf(node: Node): Flag[] {
  const found: Flag[] = [];
  const walk = (p: unknown) => {
    if (typeof p !== "object" || p === null) return;
    const param = p as Record<string, unknown>;
    if (param._tag === "Single") {
      found.push({
        name: param.name as string,
        aliases: param.aliases as string[],
        kind: (param.primitiveType as { _tag: string })._tag,
      });
    }
    walk(param.param);
  };
  for (const f of node.config.flags) walk(f);
  return found;
}

const show = (value: unknown): string =>
  JSON.stringify(value, (_, v) =>
    typeof v === "object" && v !== null && "_tag" in v
      ? { tag: v._tag, value: (v as { value?: unknown }).value }
      : v,
  ) ?? "undefined";

let printed = "";
const quiet = Object.fromEntries(
  Object.keys(console).map((k) => [k, (...said: unknown[]) => (printed += said.join(" "))]),
) as unknown as Console;
const loud = globalThis.console;
const print = (line: string) => process.stdout.write(`${line}\n`);

// read is what the reference makes of args: "refused", "help", "version", or
// the command it would run with its values.
async function read(args: readonly string[]): Promise<string> {
  ran = undefined;
  printed = "";
  globalThis.console = quiet;
  const result = await Effect.runPromise(
    Command.runWith(program, { version: "0" })(args).pipe(
      Effect.match({
        onSuccess: () => undefined,
        onFailure: (e: unknown) => e,
      }),
      Effect.provide(BunServices.layer),
    ),
  );
  globalThis.console = loud;
  const done = ran as { path: readonly string[]; input: unknown } | undefined;
  if (done) return `${done.path.join(" ")} ${show(done.input)}`;
  // Help and the version print and end well.
  if (result === undefined) return printed.includes("USAGE") ? "help" : "version";
  if (!CliError.isCliError(result)) throw new Error(`not a parse failure: ${String(result)}`);
  // --file on a folder is a well-formed line: the port looks at the disk when
  // it runs the command.
  const errors = (result as { errors?: readonly unknown[] }).errors ?? [];
  if (
    errors.length > 0 &&
    errors.every((e) => String((e as Error).message).includes("Path is not a file"))
  ) {
    return "folder";
  }
  return "refused";
}

// ---- made-up command lines

const numbers = [
  "0",
  "1",
  "30",
  "-1",
  "-5",
  "+3",
  "007",
  "0x10",
  "0b1",
  "0o7",
  "1_0",
  "1e1",
  "1E+2",
  "1e-1",
  "1.0",
  "1.5",
  ".5",
  "5.",
  "-.5e1",
  " 5",
  "5 ",
  "",
  "NaN",
  "Infinity",
  "-Infinity",
  "200000000000",
  "9007199254740991",
  "9007199254740992",
  "1e400",
  "ten",
  "\u0663",
];
const truths = [
  "true",
  "false",
  "yes",
  "no",
  "on",
  "off",
  "1",
  "0",
  "y",
  "n",
  "TRUE",
  "t",
  "maybe",
  "",
];
const texts = [
  "png",
  "webp",
  "high",
  "claude",
  "codex",
  "PNG",
  "a b",
  "--",
  "-",
  "-x",
  "x=y",
  "é",
  "1024x1024",
  "",
];
const words = [
  "x",
  "npm:left-pad",
  "a/b",
  "list",
  "get",
  "add",
  "-",
  "-3",
  "-3.5",
  "true",
  "0",
  "",
  "--=x",
  "clean",
];

function valueFor(f: Flag): string {
  if (random(8) === 0) return pick([...numbers, ...truths, ...texts]);
  if (f.kind === "Boolean") return pick(truths);
  if (f.kind === "Integer" || f.kind === "Float") return pick(numbers);
  return pick(texts);
}

// spelled writes one flag in one of the ways a user might.
function spelled(f: Flag): string[] {
  const value = valueFor(f);
  const short = f.aliases[0] ?? f.name[0] ?? "x";
  switch (random(12)) {
    case 0:
      return [`-${f.name}`];
    case 1:
      return [`-${f.name}`, value];
    case 2:
      return [`-${f.name}=${value}`];
    case 3:
      return [`-${short}`, value];
    case 4:
      return [`-${short}${pick(["", "h", "v", short, value])}`];
    case 5:
      return [`-${short}=${value}`];
    case 6:
      return [`--no-${f.name}`];
    case 7:
      return [`--no-${f.name}${pick(["", "=true", "=0"])}`];
    case 8:
      return [
        pick([
          `--${f.name.toUpperCase()}`,
          `--${f.name.slice(0, -1)}`,
          `--${short}`,
          `---${f.name}`,
        ]),
      ];
    case 9:
      return [`--${f.name}`];
    case 10:
      return [`--${f.name}`, value];
    default:
      return [`--${f.name}=${value}`];
  }
}

const common = [
  "--help",
  "-h",
  "--version",
  "-v",
  "--help=false",
  "--no-version",
  "--bogus",
  "-z",
  "--",
  "-1",
];

function made(): string[] {
  const { path, node } = pick(leaves);
  const flags = flagsOf(node);
  const parts: string[][] = [];
  const least = node.config.arguments.length > 0 && random(6) > 0 ? 1 : 0;
  for (let n = least + (random(4) === 0 ? random(3) : 0); n > 0; n--) parts.push([pick(words)]);
  if (flags.length > 0) {
    for (let n = 1 + random(2); n > 0; n--)
      parts.splice(random(parts.length + 1), 0, spelled(pick(flags)));
  }
  if (random(8) === 0) parts.splice(random(parts.length + 1), 0, [pick(common)]);
  const line = [...path, ...parts.flat()];
  // Now and then a flag goes before the command's own words.
  if (random(15) === 0)
    line.splice(random(path.length + 1), 0, pick(["--help", "-v", "--json", "--all", "x"]));
  return line;
}

// The spellings the clean findings used, then the made-up ones.
const lines: string[][] = [
  ["repo", "clean", "-all", "-yes"],
  ["repo", "clean", "-days", "30"],
  ["repo", "clean", "--days", "0x10"],
  ["repo", "clean", "--days", "1_0"],
  ["repo", "clean", "--days", "200000000000"],
  ["repo", "clean", "--days", "1e1"],
];
const named = lines.length;
while (lines.length < named + cases) lines.push(made());
// The probe's lines are split by these two.
for (const line of lines)
  if (line.some((w) => w.includes("\n") || w.includes("\x1f")))
    throw new Error("a split character");

const answer = spawnSync(probe, [], {
  input: `${lines.map((l) => (l.length === 1 && l[0] === "" ? "\u0000" : l.join("\x1f"))).join("\n")}\n`,
  encoding: "utf8",
  maxBuffer: 1 << 28,
});
if (answer.status !== 0) throw new Error(`${probe}: ${answer.stderr || String(answer.error)}`);
const read2 = answer.stdout
  .trimEnd()
  .split("\n")
  .map((l) => l.split("\x1f"));
if (read2.length !== lines.length)
  throw new Error(`${read2.length} answers for ${lines.length} lines`);

const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
mkdirSync(scratch, { recursive: true });
const home = mkdtempSync(join(scratch, "argv-"));
process.chdir(home);
// A flag that names a file checks that it is there.
writeFileSync(join(home, "x"), "");
const count = { accepted: 0, refused: 0, help: 0, version: 0 };
let failed = 0;
for (const [i, line] of lines.entries()) {
  const port = read2[i] as string[];
  const expected = await read(line);
  if (expected === "folder" && (port[0] === "run" || port[0] === "refused")) {
    count.refused++;
    continue;
  }
  const kind =
    expected === "refused" || expected === "help" || expected === "version" ? expected : "accepted";
  const got = port[0] === "run" ? `run ${await read(port.slice(1))}` : (port[0] as string);
  if (got === (kind === "accepted" ? `run ${expected}` : expected)) {
    count[kind]++;
    continue;
  }
  failed++;
  if (failed <= 40)
    print(
      `DIFFERS ${JSON.stringify(line)}\n  reference: ${expected}\n  port:      ${JSON.stringify(port)} ${got}`,
    );
}
process.chdir(root);
rmSync(home, { recursive: true, force: true });
print(
  `${lines.length} command lines over ${leaves.length} commands, seed ${seed}: ${count.accepted} accepted, ${count.refused} refused, ${count.help} help, ${count.version} version, ${failed} differ`,
);
print(`EXIT: ${failed === 0 ? 0 : 1}`);
process.exit(failed === 0 ? 0 : 1);
