# Measurements

Written by `ergo/measure.sh`; do not edit. The original is okra's last TypeScript
commit, c30423b, in a folder REF that `bun parity/reference.ts REF` makes, run as
`bun REF/src/main.ts` on Bun 1.4.4. The Go-route binary is `bin/okra-ergo`
from `bun run build` (`ergo build ergo/cmd/okra`), compiler 869bd8f46a.
The native image is the same source by `ERGO_STD=<checkout>/std ergo-self build -o FILE ./cmd/okra`, compiler 698f2c4391.
`okra` in a command is the column's program.

Medians of 20 runs after one that warms the caches, the programs taking turns.
`repo list` reads an index of 2,000 packages; `skills add` installs 50 local skills.
Their output is compared too: each program printed the original's bytes.

Host: Darwin arm64, Apple M4 Pro, 12 cores.
Load average (1, 5, 15 min) before 29.49 24.47 18.21, after 22.89 23.31 17.97.

| Measure                                  | Command                                                                                                                                                                                               |                           TypeScript on Bun |       Ergo, Go route |     Ergo, native |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------: | -------------------: | ---------------: |
| Program to install (bytes)               | `stat -f %z FILE`; for the original, the Bun binary and every file of src, node_modules and package.json                                                                                              | 168264677 (Bun 88660864, the rest 79603813) |             10101794 |          8327282 |
| `--help`, wall time                      | `okra --help`, timed by perl's Time::HiRes                                                                                                                                                            |                        194.8 ms (min 185.9) |     6.9 ms (min 6.2) | 3.3 ms (min 3.1) |
| `--help`, peak memory (bytes)            | `/usr/bin/time -l okra --help`                                                                                                                                                                        |                                   125091840 |             12115968 |          5423104 |
| `repo list --json`, wall time            | `okra repo list --json`, timed by perl's Time::HiRes                                                                                                                                                  |                        207.7 ms (min 200.1) |   39.7 ms (min 37.7) |          crashes |
| `repo list --json`, peak memory (bytes)  | `/usr/bin/time -l okra repo list --json`                                                                                                                                                              |                                   131284992 |             64348160 |          crashes |
| `skills add DIR...`, wall time           | `okra skills add DIR...`, timed by perl's Time::HiRes                                                                                                                                                 |                        235.6 ms (min 228.5) | 187.4 ms (min 167.2) |          crashes |
| `skills add DIR...`, peak memory (bytes) | `/usr/bin/time -l okra skills add DIR...`                                                                                                                                                             |                                   138043392 |             15736832 |          crashes |
| Source lines                             | `find REF/src -name '*.ts' -exec cat {} + \| wc -l`; `find ergo -name '*.ergo' ! -path '*/crash*' -exec cat {} + \| wc -l` (its tests and the parity entries are in it, the original's tests are not) |                                       10139 |                11746 |            11746 |
| Packages it depends on                   | folders with a package.json directly in a node_modules of REF; `grep -c '^require' ergo/ergo.mod`                                                                                                     |                                           8 |                    0 |                0 |

## Agreement and checks

Printed by `ergo/agree.sh REF` for the Go-route binary; every suite compares output, status and files.

| Command                                        | Exit | What it printed                                                                                                         |
| ---------------------------------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------- |
| `bun parity/run.ts --seed=42`                  |    0 | PARITY EXIT: 0 (309 process pairs, seed 42)                                                                             |
| `bun parity/repo.ts --seed=42 --reference=REF` |    0 | REPO PARITY EXIT: 0 (145 process pairs, seed 42, live reference)                                                        |
| `bun parity/skills.ts --seed=42`               |    0 | SKILLS PARITY EXIT: 0 (94 process pairs, 2 declared prompt cases, seed 42)                                              |
| `bun parity/image.ts --seed=42`                |    0 | IMAGE PARITY EXIT: 0 (57 process pairs, seed 42)                                                                        |
| `bun parity/counsel.ts --seed=42`              |    0 | COUNSEL PARITY EXIT: 0 (88 process pairs, seed 42)                                                                      |
| `bun parity/schedule.ts --seed=42`             |    0 | SCHEDULE PARITY EXIT: 0 (82 cases, seed 42)                                                                             |
| `bun parity/run.ts --seed=7`                   |    0 | PARITY EXIT: 0 (309 process pairs, seed 7)                                                                              |
| `bun parity/repo.ts --seed=7 --reference=REF`  |    0 | REPO PARITY EXIT: 0 (145 process pairs, seed 7, live reference)                                                         |
| `bun parity/skills.ts --seed=7`                |    0 | SKILLS PARITY EXIT: 0 (94 process pairs, 2 declared prompt cases, seed 7)                                               |
| `bun parity/image.ts --seed=7`                 |    0 | IMAGE PARITY EXIT: 0 (57 process pairs, seed 7)                                                                         |
| `bun parity/counsel.ts --seed=7`               |    0 | COUNSEL PARITY EXIT: 0 (88 process pairs, seed 7)                                                                       |
| `bun parity/schedule.ts --seed=7`              |    0 | SCHEDULE PARITY EXIT: 0 (82 cases, seed 7)                                                                              |
| `bun parity/until.ts --seed=42`                |    0 | UNTIL PARITY EXIT: 0 (833 texts, seed 42: 542 same instant, 193 both refuse, 82 only Bun reads, 16 only the port reads) |
| `bun parity/help.ts --reference=REF`           |    0 | HELP PARITY EXIT: 0 (23 commands, 46 flags, live reference)                                                             |
| `bun parity/mcp.ts`                            |    0 | MCP EXIT: 0 (handshake, 5 tools, 2 calls)                                                                               |
| `bun parity/skills-web.ts`                     |    0 | SKILLS WEB EXIT: 0 (29 checks)                                                                                          |
| `bun parity/counsel-stream.ts`                 |    0 | COUNSEL STREAM EXIT: 0 (live files, timeout, TERM trap status 37)                                                       |
| `bun parity/schedule-stream.ts`                |    0 | SCHEDULE STREAM EXIT: 0 (a chunk with no line feed reached stdout while the agent ran)                                  |
| `bun parity/launcher.ts`                       |    0 | LAUNCHER EXIT: 0                                                                                                        |

| Command                            | Exit | Result                                                 |
| ---------------------------------- | ---: | ------------------------------------------------------ |
| `ergo check PACKAGE`, each package |    0 | 34 packages                                            |
| `ergo test PACKAGE`, each package  |    0 | 50 ran and passed, 0 failed; 0 more proved and skipped |
| `ergo lint PACKAGE...`             |    0 | 34 of 34 packages with no diagnostics                  |
| `ergo fmt --check ergo`            |    0 | 77 files already formatted, 0 other lines              |

## How many cases are equal

Seed 42, output, status and files of each case against the original's: **731 of 775 are byte-equal.**
The other 44 differ only in what is named here:

| Suite     |      Equal | Differ | Which                                                                                                                                      |
| --------- | ---------: | -----: | ------------------------------------------------------------------------------------------------------------------------------------------ |
| keys, how | 303 of 309 |      6 | usage errors                                                                                                                               |
| repo      | 135 of 145 |     10 | 7 usage errors; 3 metadata failures, the text after `Failed to parse-metadata from REGISTRY: `                                             |
| skills    |   89 of 94 |      5 | 3 usage errors; 2 `skills add` with no terminal to choose in: status 1 and one line, where the original draws its prompt and ends with 130 |
| image     |   52 of 57 |      5 | `missing-created`, `malformed-json`, `transport`, `codex-malformed-sse`, `codex-transport`: the text after the failure's prefix            |
| counsel   |   81 of 88 |      7 | usage errors                                                                                                                               |
| schedule  |   71 of 82 |     11 | 7 usage errors; `list-corrupt`, `list-null-optional`, `run-decode-mistyped`, `run-decode-failed`: why a task file does not decode          |

A usage error prints std flag's help and wording in place of effect/cli's; status 1 and an error line are compared.
Schedule's lists are sorted before they are compared, since the original's order is the folder's.
Repo ran against the live original; the others against its recorded results (`parity/frozen`).

`--until` is compared apart: of 833 generated texts 735 agree (542 the same instant, 193 refused by both),
82 are read by Bun only and 16 by the port only; none gives two different instants.
`--help`: all 23 commands and 46 flags are there under the same names; the layout is std flag's.
Not ported: effect/cli's own `--wizard`, `--completions` and `--log-level`.
The original's unit tests were not carried over one by one; the cases above took their place.

## The native image

The compiler okra is pinned to refuses okra's native build (its line is GAPS.md 1), so the Go-route binary is what ships.
The native column is an image from a compiler branch that has the fix. It passes the keys, how and help suites
and crashes in the other six (GAPS.md 10), so read its size and its `--help` row as what is to come, not as a program to install.
