// Builds, from this checkout's sources, the binaries the package ships, as scripts/release.ts does.
// The bench builds for itself, so it never measures an old file that lies in bin/ or npm/.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { platforms } from "../scripts/release";

export const root = resolve(import.meta.dir, "..");
export const host = `${process.platform}/${process.arch === "x64" ? "amd64" : process.arch}`;

const folders: string[] = [];
process.once("exit", () => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
  process.once(signal, () => process.exit(1));

/**
 * A scratch folder, removed at the process's exit. Its path has one length on every Mac, since
 * okra's work grows with it.
 */
export function scratchFolder(): string {
  const base = join(realpathSync(tmpdir()), "okra-bench-");
  const folder = mkdtempSync(base.padEnd(Math.max(base.length, 114), "x"));
  folders.push(folder);
  return folder;
}

function must(command: string, args: string[]) {
  // GOFLAGS as release.yml sets it: with it set, at any value, ergo links through `go build`, whose
  // binary is larger than the one it links itself.
  const env = { ...process.env, GOFLAGS: "-buildvcs=false", GOMAXPROCS: "4" };
  const done = spawnSync(command, args, { cwd: root, encoding: "utf8", env });
  if (done.status !== 0)
    throw new Error(`${command} ${args.join(" ")}: ${done.error ?? done.stderr}`);
}
/** Runs the pinned compiler: ERGO names it, else `ergo` on PATH. */
export const ergo = (...args: string[]) => must(process.env.ERGO ?? "ergo", args);
export const go = (cwd: string, ...args: string[]) => must("go", ["-C", cwd, ...args]);

/** Writes the generated sources (the guides, the version line), which git ignores. */
export const prepare = () => must(process.execPath, ["scripts/build.ts", "--prepare"]);

/** Builds okra for one platform into dir, and answers where it is. */
export function ship(platform: string, dir: string): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `okra-${platforms[platform]!}`);
  ergo("build", "--platform", platform, "-o", path, "ergo/cmd/okra");
  return path;
}

/** Builds okra and its offline twin for this host into dir, as run.ts takes a build. */
export function hostBuild(dir: string): string {
  const path = ship(host, dir);
  ergo("build", "--platform", host, "-o", `${path}-parity`, "ergo/cmd/okra-parity");
  return path;
}
