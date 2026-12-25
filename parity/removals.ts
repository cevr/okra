// Fails when code of the port outside package tree removes something, puts one
// thing in the place of another, or starts a program nobody judged.
//
//   ERGO=/path/to/ergo bun parity/removals.ts [--by-descriptor] [ERGO_FOLDER]
//
// It reads no spelling: the compiler checks each package and says what every
// call resolves to and where it is. So a renamed capability, a call on two lines
// or a module function count as what they are. A call that is not in a table here
// fails, and so does what a table has and the port no longer does.
//
// --by-descriptor also fails on each removal or move that names a path, which the
// disk walks again: package tree's own. It is red until Ergo's std can remove and
// rename by an opened folder (ergo/lack).
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const strict = process.argv.includes("--by-descriptor");
const from = resolve(
  process.argv.slice(2).find((a) => !a.startsWith("--")) ?? join(import.meta.dir, "../ergo"),
);
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
const compiler = process.env.ERGO ?? join(scratch, "ergo");

/** What takes a file's name away, or gives it to another file. */
const removing = ["Remove", "RemoveAll", "Rename", "RenameNoReplace", "Exchange", "OpenRoot"];
/** What puts text where a file may be. */
const writing = ["WriteFile", "WriteFileMode", "AppendFile", "CloneFile"];
/** Host packages: a call of theirs reaches the disk, whatever provides it. */
const host = /^(func|type):(fs|exec)\./;

/** Who may, by file and function; the calls of each are package tree's looks. */
const removers = new Set([
  "tree/tree.ergo clear fs.Writes.Remove",
  "tree/tree.ergo File fs.Writes.Remove",
  "tree/tree.ergo Empty fs.Writes.Remove",
  "tree/tree.ergo Move fs.Writes.Rename",
  "tree/tree.ergo Over fs.Writes.Rename",
  "tree/tree.ergo Check fs.Writes.Rename",
]);
/** The disk's fs.Writes, which only hands calls on. */
const passing = new Set([
  "disk/writes.ergo Remove fs.Writes.Remove",
  "disk/writes.ergo Rename fs.Writes.Rename",
  "disk/writes.ergo WriteFile fs.Writes.WriteFile",
  "disk/writes.ergo WriteFileMode fs.Writes.WriteFileMode",
  "disk/writes.ergo AppendFile fs.Writes.AppendFile",
]);
/** Who writes a file of okra's, or one that the owner named. */
const writers = new Set([
  "cli/counsel.ergo writeText fs.Writes.WriteFile",
  "cli/image.ergo writeImage fs.Writes.WriteFile",
  "imagehttp/models.ergo saveCache fs.Writes.WriteFile",
  "keyfile/store.ergo Save fs.Writes.WriteFileMode",
  "launchd/launchd.ergo Install fs.Writes.WriteFile",
  "skills/folder.ergo added fs.Writes.AppendFile",
  "skills/folder.ergo written fs.Writes.WriteFile",
  "staging/staging.ergo Replace fs.Writes.WriteFile",
  "staging/staging.ergo replaced fs.Writes.WriteFile",
  "taskfile/store.ergo Save fs.Writes.WriteFile",
  // Laws, in the test's own folder.
  "staging/host.ergo lookAlikes fs.Writes.WriteFile",
  "tree/tree.ergo besideLinks fs.Writes.WriteFile",
  "tree/tree.ergo AnotherDiskStays fs.Writes.WriteFile",
]);
/** Functions of the port that start the program they are given. */
const starters = new Set([
  "exec.New",
  "okraport/cli.seen",
  "okraport/gitexec.run",
  "okraport/agentexec.Command",
]);
/** Each start of a program, with the text of the call. */
const starts = new Set<string>([
  "agentexec/agent.ergo Command exec . New ( program , args )",
  "cli/counsel.ergo ExecuteAgent exec . New ( inv . Cmd , inv . Args )",
  'cli/image_antigravity.ergo agyRun exec . New ( "agy" , imageagy . Args ( agyRequest ( refs ) ) )',
  'cli/image_antigravity.ergo agyRun exec . New ( "agy" , imageagy . CleanArgs ( agyConversation ) )',
  'cli/image_antigravity.ergo agyRun exec . New ( "agy" , imageagy . CleanArgs ( agySubagent ) )',
  "cli/schedule.ergo seen exec . New ( name , args )",
  'cli/schedule.ergo captureContext seen ( "git" , [ ] string { "rev-parse" , "--abbrev-ref" , "HEAD" } , dir )',
  'cli/schedule.ergo captureContext seen ( "git" , [ ] string { "remote" , "get-url" , "origin" } , dir )',
  'cli/schedule.ergo captureContext seen ( "git" , [ ] string { "rev-parse" , "--short" , "HEAD" } , dir )',
  'cli/schedule.ergo captureContext seen ( "git" , [ ] string { "rev-parse" , "--abbrev-ref" , "origin/HEAD" } , dir )',
  'cli/schedule.ergo captureContext seen ( "gh" , [ ] string { "pr" , "view" , "--json" , "number,url" } , dir )',
  'cli/schedule.ergo showLogs exec . New ( "tail" , [ ] string { "-f" , file } )',
  "cli/schedule.ergo runTask agentexec . Command ( task . Provider , program , prompt , task . Cwd )",
  "cli/schedule.ergo runTask agentexec . Command ( task . Provider , program , schedule . VerifyPrompt ( output , condition . Value ) , task . Cwd )",
  'cmd/counsel-probe/main.ergo checkSinks exec . New ( "cat" , [ ] string { g . Dir + "/ready" } )',
  'gitexec/git.ergo run exec . New ( "git" , args )',
  'gitexec/git.ergo Clone run ( "clone" , url , args . Append ( url ) . Append ( dest ) )',
  'gitexec/git.ergo Update run ( "fetch" , path , [ ] string { "-C" , path , "fetch" , "--all" , "--prune" } )',
  'gitexec/git.ergo Update run ( "reset" , path , [ ] string { "-C" , path , "reset" , "--hard" , "origin/HEAD" } )',
  'gitexec/git.ergo Update run ( "reset-upstream" , path , [ ] string { "-C" , path , "reset" , "--hard" , "@{upstream}" } )',
  'gitexec/git.ergo IsRepo run ( "rev-parse" , path , [ ] string { "-C" , path , "rev-parse" , "--git-dir" } )',
  'gitexec/git.ergo Describe exec . New ( "git" , [ ] string { "-C" , path , "describe" , "--tags" , "--always" } )',
  'github/transport.ergo ghCommand exec . New ( "gh" , args )',
  "imageagy/agy.ergo Forget exec . New ( Program , CleanArgs ( each ) )",
  "imageagy/agy.ergo Generate exec . New ( Program , Args ( r ) )",
  'launchd/launchd.ergo launchctl exec . New ( "launchctl" , args )',
  'registryhttp/registry.ergo extract exec . New ( "tar" , [ ] string { "-xzf" , "-" , "-C" , dest , "--strip-components=1" } )',
]);
/** Names in the port that are no file's removal, or no program's word for one. */
const harmless = new Set([
  // The operation Remove of repo.Repos, given as a value.
  "repo/repoapi/api.ergo g.Values.Remove",
  // A seed of the law's memory disk.
  "cli/image_antigravity.ergo m.WriteFile",
  // Another name of `skills remove`.
  'cli/run.ergo "rm"',
  'cli/skills_flags.ergo "rm"',
  // agy removes the conversation okra made for this image.
  'imageagy/agy.ergo "clean"',
]);
/** Programs that remove, wherever a string names one. */
const deleting = /^(\S*\/)?(rm|rmdir|unlink|shred|mv|trash)$/;
/** Words that make a judged program remove something; only looked for where one is started. */
const deletingWord = /^(clean|-delete|--remove-source-files)$/;

type Span = { file: string; offset: number; length: number; line: number };
type Call = { caller: string; callee?: string; kind: string; span: Span };
type Facts = {
  checked: boolean;
  sources: { file: string }[];
  calls?: Call[];
  imports?: { path: string; kind: string; span: Span }[];
};
type Token = { text: string; at: number; line: number };

/** tokens is the words, literals and signs of an Ergo source, comments left out. */
function tokens(source: Buffer): Token[] {
  const text = source.toString("latin1");
  const form =
    /\/\/[^\n]*|"(?:\\[^\n]|[^"\\\n])*"|`[^`]*`|'(?:\\[^\n]|[^'\\\n])+'|[A-Za-z_\x80-\xff][\w\x80-\xff]*|\d[\w.]*|\n|[^\s]/g;
  const out: Token[] = [];
  let line = 1;
  for (const m of text.matchAll(form)) {
    if (m[0] === "\n") line++;
    else if (!m[0].startsWith("//")) out.push({ text: m[0], at: m.index, line });
    if (m[0].startsWith("`")) line += m[0].split("\n").length - 1;
  }
  return out;
}

/** lack is a module of its own, which the port does not use. */
const files = readdirSync(from, { recursive: true, encoding: "utf8" })
  .filter((f) => !f.startsWith("lack/"))
  .sort();
const sources = new Map(
  files.filter((f) => f.endsWith(".ergo")).map((f) => [f, readFileSync(join(from, f))]),
);
const packages = [...new Set([...sources.keys()].map((f) => `./${dirname(f)}`))];

/** facts is what the compiler knows of every package below from. */
function facts(): Facts[] {
  const work = mkdtempSync(join(scratch, "removals-"));
  try {
    const manifest = join(work, "pack.json");
    writeFileSync(
      manifest,
      JSON.stringify({
        manifestVersion: 1,
        namespace: "okra",
        version: "1",
        factSchema: { name: "ergo.lint.facts", versions: [2] },
        executable: {
          path: process.execPath,
          args: [join(import.meta.dir, "calls-pack.ts"), work],
        },
        rules: [
          {
            name: "calls",
            version: "1",
            description: "hands on the checked calls",
            defaultSeverity: "warning",
            requires: ["calls", "imports"],
            targets: ["go"],
          },
        ],
      }),
    );
    const lint = Bun.spawnSync([compiler, "lint", ...packages, "--rules", manifest], { cwd: from });
    const got = readdirSync(work)
      .filter((f) => f.endsWith(".json") && f !== "pack.json")
      .map((f) => JSON.parse(readFileSync(join(work, f), "utf8")) as Facts);
    // What the compiler refuses it still resolves as far as it can: that is judged too.
    if (lint.exitCode !== 0)
      for (const line of `${lint.stdout}${lint.stderr}`.split("\n"))
        if (line && !line.endsWith(": no diagnostics")) found.add(line);
    if (got.length === 0) throw new Error("the compiler gave no facts");
    return got;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const found = new Set<string>();
const say = (file: string, line: number, what: string) => found.add(`${file}:${line}: ${what}`);
for (const f of files) if (f.endsWith(".go")) say(f, 1, "Go code, which no rule here sees");

const judged = new Set<string>();
const used = new Set<string>();
/** The names of removing and writing calls that the compiler resolved, by place. */
const resolved = new Map<string, Call[]>();
const starting = new Set<string>();
const all = facts();
for (const unit of all) for (const s of unit.sources) judged.add(s.file);
for (const f of sources.keys()) if (!judged.has(f)) say(f, 1, "no package has it: not judged");
const words = new Map([...sources].map(([f, text]) => [f, tokens(text)]));
let calls = 0;
const seen = new Set<string>();
for (const unit of all) {
  for (const i of unit.imports ?? [])
    if (i.kind === "host")
      say(i.span.file, i.span.line, `${i.path}: Go code, which no rule here sees`);
  for (const call of unit.calls ?? []) {
    const file = relative(from, resolve(from, call.span.file));
    const place = `${file} ${call.span.offset} ${call.span.length} ${call.callee}`;
    if (!call.callee || seen.has(place)) continue;
    seen.add(place);
    const callee = call.callee.replace(/^\w+:/, "");
    const operation = callee.split(".").at(-1)!;
    const caller = call.caller.replace(/^\w+:/, "").split(".").at(-1)!;
    const row = `${file} ${caller} ${callee}`;
    if (removing.includes(operation) || writing.includes(operation))
      resolved.set(file, [...(resolved.get(file) ?? []), call]);
    if (
      host.test(call.callee) &&
      (removing.includes(operation) || /[Dd]urable|RootWrites|HostRoot/.test(callee))
    ) {
      calls++;
      used.add(row);
      if (removers.has(row)) {
        if (strict)
          say(file, call.span.line, `${callee}: names a path, which the disk walks again`);
      } else if (!passing.has(row)) say(file, call.span.line, `${callee}: go through package tree`);
    }
    if (host.test(call.callee) && writing.includes(operation)) {
      used.add(row);
      if (!writers.has(row) && !passing.has(row))
        say(file, call.span.line, `${callee}: may put a file in the place of another`);
    }
    const starter = callee.startsWith("main.")
      ? `okraport/${file.split("/")[0]}.${operation}`
      : callee;
    if (starters.has(starter)) {
      starting.add(file);
      const text = words
        .get(file)!
        .filter((t) => t.at >= call.span.offset && t.at < call.span.offset + call.span.length)
        .map((t) => t.text)
        .join(" ");
      const start = `${file} ${caller} ${text}`;
      used.add(start);
      if (!starts.has(start)) say(file, call.span.line, `${start}: a program nobody judged`);
    }
  }
}
for (const [file, list] of words)
  for (const [i, token] of list.entries()) {
    if (token.text === "extern") say(file, token.line, "extern: Go code, which no rule here sees");
    const literal = /^["`]/.test(token.text) ? token.text.slice(1, -1) : "";
    if (deleting.test(literal) || (starting.has(file) && deletingWord.test(literal))) {
      const row = `${file} ${token.text}`;
      used.add(row);
      if (!harmless.has(row)) say(file, token.line, `${token.text}: a program's word for removing`);
    }
    // A removal that is named and not called is handed to somebody.
    if (list[i - 1]?.text !== "." || ![...removing, ...writing].includes(token.text)) continue;
    const called = (resolved.get(file) ?? []).some(
      (c) =>
        c.callee!.endsWith(`.${token.text}`) &&
        token.at >= c.span.offset &&
        token.at < c.span.offset + c.span.length,
    );
    if (called && list[i + 1]?.text === "(") continue;
    let start = i;
    while (list[start - 1]?.text === "." && /^\w/.test(list[start - 2]?.text ?? "")) start -= 2;
    const name = list
      .slice(start, i + 1)
      .map((t) => t.text)
      .join("");
    used.add(`${file} ${name}`);
    if (!harmless.has(`${file} ${name}`))
      say(file, token.line, `${name}: used as a value, so its calls cannot be seen`);
  }
for (const row of [...removers, ...passing, ...writers, ...starts, ...harmless])
  if (!used.has(row))
    say(row.split(" ")[0]!, 1, `${row}: in a table of removals.ts and not in the port`);

for (const line of [...found].sort()) console.log(line);
console.log(
  `REMOVALS EXIT: ${found.size ? 1 : 0} (${calls} calls in ${judged.size} files, ${found.size} not allowed)`,
);
process.exit(found.size ? 1 : 0);
