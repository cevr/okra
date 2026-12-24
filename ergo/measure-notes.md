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
