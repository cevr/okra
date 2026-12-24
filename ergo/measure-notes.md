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
