// The TypeScript CLI the port is checked against, live: its last commit's
// source from this repository's history, with its three packages, in a folder
// outside the checkout. The suites read parity/frozen where a record holds on
// every host; a case whose bytes follow the host (what git writes into a
// clone) runs this source beside the port instead.
//
//   bun parity/reference.ts DIR        # makes DIR, or leaves a made one alone
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const lastTypeScript = "c30423b307a5477b43e1b2a74232bc2927f545e9";
const root = resolve(import.meta.dir, "..");

// command starts the reference in dir with its fetches sent to the offline
// fake that OKRA_PARITY_ORIGIN names.
export const command = (dir: string): string[] => [
  process.execPath,
  "--preload",
  join(import.meta.dir, "reference-fetch.ts"),
  join(dir, "src/main.ts"),
];

function must(program: string, args: string[], cwd: string, input?: Buffer) {
  const done = spawnSync(program, args, { cwd, input, maxBuffer: 1 << 28 });
  if (done.status !== 0) throw new Error(`${program} ${args[0]}: ${String(done.stderr)}`);
  return done.stdout;
}

export function make(dir: string) {
  if (existsSync(join(dir, ".ready"))) return;
  mkdirSync(dir, { recursive: true });
  const archive = must("git", ["archive", lastTypeScript], root);
  must("tar", ["-x"], dir, archive);
  // Its install hooks set up a developer's checkout, not the program.
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  delete manifest.scripts;
  writeFileSync(join(dir, "package.json"), JSON.stringify(manifest, null, 2));
  must(process.execPath, ["install", "--production", "--ignore-scripts"], dir);
  writeFileSync(join(dir, ".ready"), "");
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (!dir) throw new Error("usage: bun parity/reference.ts DIR");
  make(resolve(dir));
}
