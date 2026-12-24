# Measurements

Written by `ergo/measure.sh`; do not edit. The original is okra's last TypeScript
commit, c30423b, in a folder REF that `bun parity/reference.ts REF` makes, run as
`bun REF/src/main.ts` on Bun 1.4.4. The Go-route binary is `bin/okra-ergo`
from `bun run build` (`ergo build ergo/cmd/okra`), compiler a866168bdf.
The native image is the same source by `ERGO_STD=<checkout>/std ergo-self build -o FILE ./cmd/okra`, compiler main a866168bdf.
`okra` in a command is the column's program.

Medians of 20 runs after one that warms the caches, the programs taking turns.
`repo list` reads an index of 2,000 packages; `skills add` installs 50 local skills.
The output of those two is compared with the original's, byte for byte; `--help` is not, its layout differs.

Host: Darwin arm64, Apple M4 Pro, 12 cores.
Load average (1, 5, 15 min) before 11.12 15.96 18.03, after 12.55 15.59 17.76.

| Measure                                  | Command                                                                                                                                                                                               |                           TypeScript on Bun |       Ergo, Go route | Ergo, native, main a866168bdf |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------: | -------------------: | ----------------------------: |
| Program to install (bytes)               | `stat -f %z FILE`; for the original, the Bun binary and every file of src, node_modules and package.json                                                                                              | 168264677 (Bun 88660864, the rest 79603813) |             10101794 |                       7426962 |
| `--help`, wall time                      | `okra --help`, timed by perl's Time::HiRes                                                                                                                                                            |                        192.7 ms (min 175.6) |     6.8 ms (min 6.3) |              3.2 ms (min 2.7) |
| `--help`, peak memory (bytes)            | `/usr/bin/time -l okra --help`                                                                                                                                                                        |                                   125468672 |             12124160 |                       5431296 |
| `repo list --json`, wall time            | `okra repo list --json`, timed by perl's Time::HiRes                                                                                                                                                  |                        211.6 ms (min 198.3) |   40.6 ms (min 38.0) |              crashes or hangs |
| `repo list --json`, peak memory (bytes)  | `/usr/bin/time -l okra repo list --json`                                                                                                                                                              |                                   130138112 |             64471040 |              crashes or hangs |
| `skills add DIR...`, wall time           | `okra skills add DIR...`, timed by perl's Time::HiRes                                                                                                                                                 |                        224.2 ms (min 209.7) | 187.7 ms (min 177.7) |              crashes or hangs |
| `skills add DIR...`, peak memory (bytes) | `/usr/bin/time -l okra skills add DIR...`                                                                                                                                                             |                                   138305536 |             15720448 |              crashes or hangs |
| Source lines                             | `find REF/src -name '*.ts' -exec cat {} + \| wc -l`; `find ergo -name '*.ergo' ! -path '*/crash*' -exec cat {} + \| wc -l` (its tests and the parity entries are in it, the original's tests are not) |                                       10139 |                11746 |                         11746 |
| Packages it depends on                   | folders with a package.json directly in a node_modules of REF; `grep -c '^require' ergo/ergo.mod`                                                                                                     |                                           8 |                    0 |                             0 |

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

What ships is the Go-route binary. The native image now builds from the same compiler, but it is not usable yet:
it passes the keys, how and help suites and fails the other six, by a segfault or a spin (repo, skills, image,
counsel, schedule, until). The cause is known (GAPS.md 10). The native route also has no TLS yet (GAPS.md 11), which okra's downloads need.
Read its size and its `--help` row as what is to come, not as a program to install.
