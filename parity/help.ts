// Help, against the live TypeScript source: every command the reference
// documents answers --help here with the same status and an empty stderr, and
// names every flag and subcommand the reference names. The layout is the
// port's own (parity/routing.md, Limits), so bytes are not compared, and the
// four global flags only Effect's parser had are not looked for.
//
//   bun parity/help.ts --reference=DIR      # DIR from bun parity/reference.ts DIR
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { join, resolve } from "node:path";
import { command } from "./reference";

const root = resolve(import.meta.dir, "..");
const arg = (name: string) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const dir = arg("reference");
if (!dir) throw new Error("usage: bun parity/help.ts --reference=DIR [--binary=FILE]");
const binary = arg("binary") ?? join(root, "bin/okra-ergo");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
mkdirSync(scratch, { recursive: true });
const home = mkdtempSync(join(scratch, "help-"));

function help(program: string[], path: string[]) {
  const done = spawnSync(program[0]!, [...program.slice(1), ...path, "--help"], {
    cwd: home,
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: home, NO_COLOR: "1" },
    encoding: "utf8",
    timeout: 30_000,
  });
  return { code: done.status, out: done.stdout, err: done.stderr };
}

// section is the lines under a heading of the reference's help.
function section(text: string, heading: string) {
  const lines = text.split("\n");
  const at = lines.indexOf(heading);
  if (at < 0) return [];
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => !line.startsWith("  "));
  return rest.slice(0, end < 0 ? undefined : end);
}
const subcommands = (text: string) =>
  section(text, "SUBCOMMANDS").flatMap((line) => {
    const names = /^ {2}([^\s,]+(?:, [^\s,]+)*)/.exec(line)?.[1];
    return names ? [names.split(", ")] : [];
  });
const flags = (text: string) =>
  section(text, "FLAGS").flatMap((line) =>
    [...line.split(/ {4}/)[0]!.matchAll(/(?<=^\s*|, )--?([a-z][a-z-]*)/g)].map((m) => m[1]!),
  );

// aliased is whether usage is a command directly under parent: an alias's
// help names the command it stands for.
const aliased = (usage: string, parent: string) =>
  usage.startsWith(`${parent} `) && /^[a-z]/.test(usage.slice(parent.length + 1));

const wrong: string[] = [];
let commands = 0;
let named = 0;
function visit(path: string[]) {
  const want = help(command(resolve(dir!)), path);
  const got = help([binary], path);
  const at = ["okra", ...path].join(" ");
  commands++;
  // The reference answers a name it does not know with its parent's help, so a
  // misread name would walk the tree again without end.
  const usage = section(want.out, "USAGE")[0]?.trim() ?? "";
  const parent = ["okra", ...path.slice(0, -1)].join(" ");
  if (path.length > 0 && !aliased(usage, parent))
    throw new Error(`the reference does not know "${at}": ${usage}`);
  if (commands > 60) throw new Error("the reference's command tree did not end");
  if (want.code !== got.code || want.err !== got.err || !got.out.startsWith(`Usage of ${at}`))
    wrong.push(`${at} --help: status ${want.code}/${got.code}, stderr ${got.err}`);
  for (const flag of flags(want.out)) {
    named++;
    if (!new RegExp(`^ .*-${flag}(?![a-z-])`, "m").test(got.out)) wrong.push(`${at}: no --${flag}`);
  }
  for (const names of subcommands(want.out))
    for (const name of names) {
      const listed = path.length > 0 || got.out.includes(`\n  ${name}\n`);
      if (!listed) wrong.push(`${at}: no ${name}`);
      visit([...path, name]);
    }
}
visit([]);
if (commands < 2 || named === 0) throw new Error("the reference's help was not read");
if (wrong.length) {
  console.error(wrong.join("\n"));
  process.exit(1);
}
console.log(`HELP PARITY EXIT: 0 (${commands} commands, ${named} flags, live reference)`);
