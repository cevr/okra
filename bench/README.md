# The bench

`bun run bench` runs eighteen okra commands, chosen from the README and from the skills that call
okra, in an offline world made in a scratch folder (`commands.ts`): git remotes on disk, a loopback
fake of GitHub, a repo index, installed skills, tasks and a key. Nothing outside that folder is read
or written. It needs macOS, whose kernel counts a process's instructions, a C compiler, and the
pinned Ergo compiler as `ERGO` or `ergo` on PATH.

- What is measured is the binary that ships, built from this checkout as `release.yml` builds it.
  `version-on-path` starts it as a shell does: a link on PATH, `bin/okra`, the binary.
  `skills-update-dry` runs `okra-parity`, the same program with GitHub's address sent to the fake.
- A row counts okra's own process, not the git or uname it starts (`meter.c`). `empty-c` is a C
  program that does nothing: the floor of the meter.
- Allocations come from a third build that counts them (`allocs.ts`). About 16 MB of each row's
  bytes is the one block by which Ergo's runtime sets its heap floor. It is not touched, so it is
  not in the peak.
- `bun run bench old=PATH` adds another build: a binary with `PATH-parity` beside it, or a folder made
  by `bun parity/reference.ts DIR`, the last TypeScript okra. The builds must print the same bytes.
- `results.json` is the last full run, beside that TypeScript okra.

## The readings

A series is 40 runs. Load only adds instructions and time, so those are the least of the 40. The
peak also moves with how the runtime's threads fall, in pages of 16 KB, so it is the value a quarter
of the way up, which one lucky run does not set. Over 12 series of unchanged code on a Mac in use,
the instructions of a command differed by 0.2 to 2.3% and its peak by up to 2.8%. The least peak of
the 40 is about as steady: it differed by up to 2.3%.

## The budgets

`bun bench/check.ts` exits 1 when a row is worse than its limit in `budgets.json`. A limit is the
highest of sixteen series plus their spread, highest less lowest. The highest alone was too tight:
unchanged code went over it an hour later. A row over its limit gets up to four more series, each in
a new world, and is judged by the best. Run the check and `--write` with nothing heavy beside them.
Time is reported and not held: it follows the load.

`bun bench/check.ts --write` tightens the limits after a gain. It never raises one. A limit that must
rise is deleted by hand, in a commit that says why.

The sizes of the four shipped binaries are held on every host, CI included. A build made with
`GOFLAGS` set, as the release is, holds the path of the builder's Ergo cache about 250 times, so the
same source gives other bytes, by up to a few pages, under a home folder with a longer name.
