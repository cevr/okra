// Builds okra so that it counts its own heap allocations: the Go text that `ergo build --go-text`
// writes for the same sources, with one hook at the runtime's exit. Nothing else is changed, but
// it is another binary, so it gives allocations only: no time, instructions or size.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ergo, go, scratchFolder } from "./build";

/** The variable that names the file a counting okra writes "ALLOCATIONS BYTES" to at its exit. */
export const countsFile = "OKRA_BENCH_ALLOCS";
const exit = "os.Exit(mainStatus(body))";
const hook = `package v1

import (
	"os"
	"runtime"
	"strconv"
)

func init() { runtime.MemProfileRate = 0 }

func benchCounts() {
	var now runtime.MemStats
	runtime.ReadMemStats(&now)
	if name := os.Getenv("${countsFile}"); name != "" {
		_ = os.WriteFile(name, []byte(strconv.FormatUint(now.Mallocs, 10)+" "+strconv.FormatUint(now.TotalAlloc, 10)), 0o600)
	}
}
`;

let built: { ship: string[]; twin: string[] } | undefined;
/** okra and okra-parity with the hook, built once. */
export function counting() {
  if (built) return built;
  const dir = scratchFolder();
  for (const entry of ["okra", "okra-parity"]) {
    const source = join(dir, `${entry}-source`);
    const unused = join(dir, "unused");
    const from = `ergo/cmd/${entry}`;
    ergo("build", "--go-text", source, "-o", unused, from);
    const file = join(source, "ergo/runtime/v1/exit.go");
    const text = readFileSync(file, "utf8");
    if (text.split(exit).length !== 2)
      throw new Error(`${exit} is not once in the runtime's exit.go`);
    writeFileSync(
      file,
      text.replace(exit, "status := mainStatus(body)\n\tbenchCounts()\n\tos.Exit(status)"),
    );
    writeFileSync(join(source, "ergo/runtime/v1/bench_counts.go"), hook);
    go(source, "build", "-p=4", "-ldflags=-w", "-o", join(dir, entry), ".");
  }
  built = { ship: [join(dir, "okra")], twin: [join(dir, "okra-parity")] };
  return built;
}
