## Installing skills

`skills add` is faster than the original at every size measured: about 5 times for 50 skills of 1 file,
4 times for 3 files, 3 times for 10 files, and nearly 5 times for one skill of 456 files.
Until this version it was slower as soon as a skill had more than one file (3 files: 653 ms against 320, 10 files: 1,921 against 550, measured on 43269d2),
because std's `WriteFile` syncs each file to the disk and okra wrote every file of every skill with it.
Now the files are written without a sync, into staging, and moved into place whole; the lock, written last, is synced.
The original syncs nothing. So a power cut, unlike a kill, can still lose the content of a skill just installed, as with the original;
a skill that an update replaces is protected by a synced note.

## Where it is weak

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

Four suites check what those recorded cases cannot, against the live original unless they say otherwise:

- `parity/argv.ts` makes up command lines for every command and flag and has both programs read them, running nothing:
  both must refuse the same ones and get the same values from the rest.
- `parity/disk.ts` runs commands on a disk that refuses them (unreadable, read-only and closed files and folders, dangling links, a name too long)
  and `repo clean` on odd input, then compares the status and every file left. Its declared cases are in `parity/routing.md`.
  It also kills `skills add` midway: the original leaves skills with part of their files, the port none.
- `parity/interrupted.ts` runs the port alone and stops `repo clean`, `skills add`, `skills update` and `skills remove` at random moments, 20 for each signal and next command:
  the next run finishes the work, nothing hidden is left and the lock names what the folder holds. After a killed `skills add` the original's rerun
  left installed skills out of the lock in 3 of 20. It also plants folders and links named like okra's own, which every command must leave alone.
- `parity/help.ts` compares the commands and flags that `--help` names.

Not ported: effect/cli's own `--wizard`, `--completions` and `--log-level`.
The original's unit tests were not carried over one by one; the cases above took their place.

## The native image

What ships is the Go-route binary. The native image now builds from the same compiler, but it is not usable yet:
`--help` works, and `repo list`, `skills add`, `repo clean` and `image --help` end in a segfault or a spin. The help, skills and until suites,
the three run on this image, fail; the image from a866168bdf passed help. The cause is known (GAPS.md 10). The native route also has no TLS yet (GAPS.md 11), which okra's downloads need.
It was last measured at 43269d2 (7,668,226 bytes, `--help` in 3.6 ms) and not again here, so the table has no column for it.
