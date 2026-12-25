// Fails when code of the port outside package tree removes something or renames
// one thing over another: tree.ergo is where okra looks before it does either.
//
//   bun parity/removals.ts [ERGO_FOLDER]
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const from = resolve(process.argv[2] ?? join(import.meta.dir, "../ergo"));
/** The remover itself, and the disk's fs.Writes, which only hands calls on. */
const allowed = new Map([
  ["tree/tree.ergo", /./],
  ["disk/writes.ergo", /^d\.writes\.(Remove|Rename)$/],
  // The operation Remove of repo.Repos, not a file's.
  ["repo/repoapi/api.ergo", /^(inner|g\.Values)\.Remove$/],
]);
/** Packages of okra whose own Remove goes through package tree, or is no file's. */
const own = /^(tree|cachefile|repo|keys|Repos|repo\.Repos|keys\.Store|Store)\.Remove$/;
/** Host packages that reach a file's name past fs.Writes. */
const past = /\b(extern go|RootWrites|OpenRoot|fs\.Durable|NewScratch|cgo)\b/;
const programs = /exec\.New\("(rm|rmdir|unlink|mv|find|trash|sh|bash)"/;

const found: string[] = [];
let calls = 0;
for (const file of readdirSync(from, { recursive: true, encoding: "utf8" }).sort()) {
  if (!file.endsWith(".ergo")) continue;
  for (const [at, line] of readFileSync(join(from, file), "utf8").split("\n").entries()) {
    if (/^\s*\/\//.test(line)) continue;
    const code = line.replace(/\s\/\/ .*$/, "");
    const names = code.matchAll(/[\w.]*\.(Remove|RemoveAll|Rename|RenameNoReplace|Exchange)\b/g);
    for (const [name] of names) {
      calls++;
      if (!own.test(name) && !allowed.get(file)?.test(name))
        found.push(`${file}:${at + 1}: ${name}: go through package tree`);
    }
    if (past.test(code) || programs.test(code))
      found.push(
        `${file}:${at + 1}: ${code.trim()}: a way to a file that package tree does not see`,
      );
  }
}
for (const line of found) console.log(line);
if (calls === 0) found.push("no removal found at all");
console.log(
  `REMOVALS EXIT: ${found.length ? 1 : 0} (${calls} calls, ${found.length} outside package tree)`,
);
process.exit(found.length ? 1 : 0);
