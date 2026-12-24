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
Load average (1, 5, 15 min) before 10.41 8.89 12.79, after 9.72 8.83 12.65.

| Measure                                  | Command                                                                                                                                                                            |                           TypeScript on Bun |       Ergo, Go route |     Ergo, native |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------: | -------------------: | ---------------: |
| Program to install (bytes)               | `stat -f %z FILE`; for the original, the Bun binary and every file of src, node_modules and package.json                                                                           | 168264677 (Bun 88660864, the rest 79603813) |             10101794 |          8327282 |
| `--help`, wall time                      | `okra --help`, timed by perl's Time::HiRes                                                                                                                                         |                        196.7 ms (min 189.7) |     6.6 ms (min 6.0) | 3.2 ms (min 2.8) |
| `--help`, peak memory (bytes)            | `/usr/bin/time -l okra --help`                                                                                                                                                     |                                   125591552 |             12107776 |          5423104 |
| `repo list --json`, wall time            | `okra repo list --json`, timed by perl's Time::HiRes                                                                                                                               |                        212.7 ms (min 202.1) |   39.7 ms (min 38.1) |          crashes |
| `repo list --json`, peak memory (bytes)  | `/usr/bin/time -l okra repo list --json`                                                                                                                                           |                                   131407872 |             64299008 |          crashes |
| `skills add DIR...`, wall time           | `okra skills add DIR...`, timed by perl's Time::HiRes                                                                                                                              |                        237.9 ms (min 226.8) | 184.5 ms (min 163.6) |          crashes |
| `skills add DIR...`, peak memory (bytes) | `/usr/bin/time -l okra skills add DIR...`                                                                                                                                          |                                   137953280 |             15695872 |          crashes |
| Source lines                             | `find REF/src -name '*.ts' -exec cat {} + \| wc -l`; `find ergo -name '*.ergo' -exec cat {} + \| wc -l` (its tests and the parity entries are in it, the original's tests are not) |                                       10139 |                11746 |            11746 |
| Packages it depends on                   | folders with a package.json directly in a node_modules of REF; `grep -c '^require' ergo/ergo.mod`                                                                                  |                                           8 |                    0 |                0 |
