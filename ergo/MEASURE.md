# Measurements

Written by `ergo/measure.sh`; do not edit. The original is okra's last TypeScript
commit, c30423b, in a folder REF that `bun parity/reference.ts REF` makes, run as
`bun REF/src/main.ts` on Bun 1.4.4. The Go-route binary is `bin/okra-ergo`
from `bun run build` (`ergo build ergo/cmd/okra`), compiler 5b4af7e2ab.
The native image is the same source by `ERGO_STD=<checkout>/std ergo-self build -o FILE ./cmd/okra`, compiler main 5b4af7e2ab.
`okra` in a command is the column's program.

Medians of 20 runs after one that warms the caches, the programs taking turns.
`repo list` reads an index of 2,000 packages; `skills add` installs 50 local skills;
`repo clean --days 30` has 600 cached repositories of two files and deletes 300.
The output of those three is compared with the original's, byte for byte; `--help` is not, its layout differs.

Host: Darwin arm64, Apple M4 Pro, 12 cores.
Load average (1, 5, 15 min) before 16.31 14.77 16.07, after 23.26 16.16 16.37.

| Measure                                     | Command                                                                                                                                                                                               |                           TypeScript on Bun |       Ergo, Go route | Ergo, native, main 5b4af7e2ab |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------: | -------------------: | ----------------------------: |
| Program to install (bytes)                  | `stat -f %z FILE`; for the original, the Bun binary and every file of src, node_modules and package.json                                                                                              | 168264677 (Bun 88660864, the rest 79603813) |             10188338 |                       7668226 |
| `--help`, wall time                         | `okra --help`, timed by perl's Time::HiRes                                                                                                                                                            |                        202.8 ms (min 192.2) |     7.5 ms (min 6.1) |              3.6 ms (min 3.0) |
| `--help`, peak memory (bytes)               | `/usr/bin/time -l okra --help`                                                                                                                                                                        |                                   125067264 |             12181504 |                       5423104 |
| `repo list --json`, wall time               | `okra repo list --json`, timed by perl's Time::HiRes                                                                                                                                                  |                        212.3 ms (min 201.8) |   40.1 ms (min 39.0) |              crashes or hangs |
| `repo list --json`, peak memory (bytes)     | `/usr/bin/time -l okra repo list --json`                                                                                                                                                              |                                   131137536 |             64413696 |              crashes or hangs |
| `skills add DIR...`, wall time              | `okra skills add DIR...`, timed by perl's Time::HiRes                                                                                                                                                 |                        254.0 ms (min 230.5) | 203.1 ms (min 185.9) |              crashes or hangs |
| `skills add DIR...`, peak memory (bytes)    | `/usr/bin/time -l okra skills add DIR...`                                                                                                                                                             |                                   137388032 |             16285696 |              crashes or hangs |
| `repo clean --days 30`, wall time           | `okra repo clean --days 30`, timed by perl's Time::HiRes                                                                                                                                              |                        739.0 ms (min 459.4) | 175.6 ms (min 133.8) |              crashes or hangs |
| `repo clean --days 30`, peak memory (bytes) | `/usr/bin/time -l okra repo clean --days 30`                                                                                                                                                          |                                   231088128 |             18350080 |              crashes or hangs |
| Source lines                                | `find REF/src -name '*.ts' -exec cat {} + \| wc -l`; `find ergo -name '*.ergo' ! -path '*/crash*' -exec cat {} + \| wc -l` (its tests and the parity entries are in it, the original's tests are not) |                                       10139 |                12493 |                         12493 |
| Packages it depends on                      | folders with a package.json directly in a node_modules of REF; `grep -c '^require' ergo/ergo.mod`                                                                                                     |                                           8 |                    0 |                             0 |

## Agreement and checks

Printed by `ergo/agree.sh REF` for the Go-route binary; every suite compares output, status and files.

| Command                                        | Exit | What it printed                                                                                                         |
| ---------------------------------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------- |
| `bun parity/run.ts --seed=42`                  |    0 | PARITY EXIT: 0 (309 process pairs, seed 42)                                                                             |
| `bun parity/repo.ts --seed=42 --reference=REF` |    0 | REPO PARITY EXIT: 0 (145 process pairs, seed 42, live reference)                                                        |
| `bun parity/argv.ts --seed=42 --reference=REF` |    0 | 3006 command lines over 27 commands, seed 42: 1364 accepted, 1268 refused, 183 help, 191 version, 0 differ              |
| `bun parity/skills.ts --seed=42`               |    0 | SKILLS PARITY EXIT: 0 (94 process pairs, 2 declared prompt cases, seed 42)                                              |
| `bun parity/image.ts --seed=42`                |    0 | IMAGE PARITY EXIT: 0 (57 process pairs, seed 42)                                                                        |
| `bun parity/counsel.ts --seed=42`              |    0 | COUNSEL PARITY EXIT: 0 (88 process pairs, seed 42)                                                                      |
| `bun parity/schedule.ts --seed=42`             |    0 | SCHEDULE PARITY EXIT: 0 (82 cases, seed 42)                                                                             |
| `bun parity/run.ts --seed=7`                   |    0 | PARITY EXIT: 0 (309 process pairs, seed 7)                                                                              |
| `bun parity/repo.ts --seed=7 --reference=REF`  |    0 | REPO PARITY EXIT: 0 (145 process pairs, seed 7, live reference)                                                         |
| `bun parity/argv.ts --seed=7 --reference=REF`  |    0 | 3006 command lines over 27 commands, seed 7: 1413 accepted, 1261 refused, 177 help, 155 version, 0 differ               |
| `bun parity/skills.ts --seed=7`                |    0 | SKILLS PARITY EXIT: 0 (94 process pairs, 2 declared prompt cases, seed 7)                                               |
| `bun parity/image.ts --seed=7`                 |    0 | IMAGE PARITY EXIT: 0 (57 process pairs, seed 7)                                                                         |
| `bun parity/counsel.ts --seed=7`               |    0 | COUNSEL PARITY EXIT: 0 (88 process pairs, seed 7)                                                                       |
| `bun parity/schedule.ts --seed=7`              |    0 | SCHEDULE PARITY EXIT: 0 (82 cases, seed 7)                                                                              |
| `bun parity/until.ts --seed=42`                |    0 | UNTIL PARITY EXIT: 0 (833 texts, seed 42: 542 same instant, 193 both refuse, 82 only Bun reads, 16 only the port reads) |
| `bun parity/help.ts --reference=REF`           |    0 | HELP PARITY EXIT: 0 (23 commands, 46 flags, live reference)                                                             |
| `bun parity/disk.ts --reference=REF`           |    0 | 38 cases the same, 9 as declared, 0 differ                                                                              |
| `bun parity/mcp.ts`                            |    0 | MCP EXIT: 0 (handshake, 5 tools, 2 calls)                                                                               |
| `bun parity/skills-web.ts`                     |    0 | SKILLS WEB EXIT: 0 (29 checks)                                                                                          |
| `bun parity/counsel-stream.ts`                 |    0 | COUNSEL STREAM EXIT: 0 (live files, timeout, TERM trap status 37)                                                       |
| `bun parity/schedule-stream.ts`                |    0 | SCHEDULE STREAM EXIT: 0 (a chunk with no line feed reached stdout while the agent ran)                                  |
| `bun parity/launcher.ts`                       |    0 | LAUNCHER EXIT: 0                                                                                                        |

| Command                            | Exit | Result                                                 |
| ---------------------------------- | ---: | ------------------------------------------------------ |
| `ergo check PACKAGE`, each package |    0 | 37 packages                                            |
| `ergo test PACKAGE`, each package  |    0 | 60 ran and passed, 0 failed; 0 more proved and skipped |
| `ergo lint PACKAGE...`             |    0 | 37 of 37 packages with no diagnostics                  |
| `ergo fmt --check ergo`            |    0 | 81 files already formatted, 0 other lines              |

## Where it is weak

- `skills add` is about 1.2 times faster, not many times: installing 50 skills is file work, which costs both programs the same.
  Each skill is written beside its place and moved in when it is whole, which costs more file work than the original does.
- The port has more source lines than the original, not fewer (the row above). Its tests and the test entries are in the count and the original's are not;
  Without the tests, the test entries and the in-memory stand-ins it is still about 12,200 lines.

## How many cases are equal

Seed 42, output, status and files of each case against the original's: **731 of 775 are byte-equal.**
The other 44 differ only in what is named here:

| Suite     |      Equal | Differ | Which                                                                                                                             |
| --------- | ---------: | -----: | --------------------------------------------------------------------------------------------------------------------------------- |
| keys, how | 303 of 309 |      6 | usage errors                                                                                                                      |
| repo      | 135 of 145 |     10 | 7 usage errors; 3 metadata failures, the text after `Failed to parse-metadata from REGISTRY: `                                    |
| skills    |   89 of 94 |      5 | 3 usage errors; 2 `skills add` with no terminal to choose in: 130 on both sides, one line where the original draws its prompt     |
| image     |   52 of 57 |      5 | `missing-created`, `malformed-json`, `transport`, `codex-malformed-sse`, `codex-transport`: the text after the failure's prefix   |
| counsel   |   81 of 88 |      7 | usage errors                                                                                                                      |
| schedule  |   71 of 82 |     11 | 7 usage errors; `list-corrupt`, `list-null-optional`, `run-decode-mistyped`, `run-decode-failed`: why a task file does not decode |

A usage error prints std flag's help and wording in place of effect/cli's; status 1 and an error line are compared.
Schedule's lists are sorted before they are compared, since the original's order is the folder's.
Repo ran against the live original; the others against its recorded results (`parity/frozen`).

`--until` is compared apart: of 833 generated texts 735 agree (542 the same instant, 193 refused by both),
82 are read by Bun only and 16 by the port only; none gives two different instants.
`--help`: all 23 commands and 46 flags are there under the same names; the layout is std flag's.

Three suites compare what those recorded cases cannot, against the live original:

- `parity/argv.ts` makes up command lines for every command and flag and has both programs read them, running nothing:
  both must refuse the same ones and get the same values from the rest.
- `parity/disk.ts` runs commands on a disk that refuses them (unreadable, read-only and closed files and folders, dangling links, a name too long)
  and `repo clean` on odd input, then compares the status and every file left. Its nine declared cases are in `parity/routing.md`.
  It also kills `skills add` midway: the original leaves skills with part of their files, the port none.
- `parity/help.ts` compares the commands and flags that `--help` names.

Not ported: effect/cli's own `--wizard`, `--completions` and `--log-level`.
The original's unit tests were not carried over one by one; the cases above took their place.

## The native image

What ships is the Go-route binary. The native image now builds from the same compiler, but it is not usable yet:
`--help` works, and `repo list`, `skills add`, `repo clean` and `image --help` end in a segfault or a spin. The help, skills and until suites,
the three run on this image, fail; the image from a866168bdf passed help. The cause is known (GAPS.md 10). The native route also has no TLS yet (GAPS.md 11), which okra's downloads need.
Read its size and its `--help` row as what is to come, not as a program to install.
