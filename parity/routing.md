# Parity table

okra is one native program: keys, how, repo (O2), skills (O3), image (O4),
counsel (O5), schedule and its subcommands (O6), the empty argv, root flags
(`--version`, `-v`, `--help`) and unknown commands. The TypeScript CLI it
replaced is deleted (owner, 2026-11-15); its outputs, recorded before the
deletion, are the parity suites' expected results (`parity/frozen`). Effect-only
global flags are dropped (owner q95). The package `bin` is `bin/okra`; `bun run
dev` builds and runs the Ergo binary.

No installed link is changed. `ERGO=/path/to/pinned/ergo bun run build`
generates guide assets and the version line, then builds `okra-ergo` and the
offline `okra-ergo-parity`.

## Package

The npm package ships `bin/okra` and `npm/<os>-<arch>/okra` for darwin and
linux (arm64, x64), built by `scripts/release.ts` with the pinned compiler, and
no TypeScript. In the package the launcher runs the binary for `uname -s`/`-m`;
an unsupported platform or a missing binary fails with one line and status 1;
no variable selects another implementation. A source checkout's
`bin/okra-ergo` wins when it is present. `parity/launcher.ts` holds this over
fake platforms and the links npm and bun make; `scripts/smoke.ts` installs the
packed tarball and runs it.

## Limits

- Help and usage-error layout use std flag; failures keep status 1. Which command
  lines are accepted, and with what values, is effect/cli's own rule: the port
  reads them with a copy of its parser (`ergo/argv`), and `parity/argv.ts`
  compares the two on made-up lines.
- Guides are generated from the registered current topics at build time, because
  the pinned compiler has no embed. The binary reads no guide folder at runtime.
  TS remains a build dependency until a later asset-embedding/compiler step.
- A key file is 0600 from its creation, not chmodded after a write. New key
  directories are private (0700), rather than the original umask-based mode.
- Filesystem failure reasons are native Go text; normal command/domain failures
  are compared byte for byte. Permission-denied paths are in `parity/disk.ts`.
- No image, counsel or other paid/credentialed service has been invoked. All
  parity runs get an isolated HOME and explicit synthetic environment only.
  Image parity (`parity/image.ts`) checks the port against the reference's
  recorded results with one loopback peer; it shows no live-provider
  compatibility.
- The reference's environment-name table inherits Object.prototype. `keys get`
  for prototype names (such as constructor) has a stable internal-error line.
  Native preserves those bytes with a typed failure rather than calling a
  dynamic non-string as configuration. This is compatibility, not a new API.
  Removal also preserves the reference's inherited-name existence policy;
  it does not put prototype values into the native store.

## Repo: declared differences

- The cause after `Failed to parse-metadata from <registry>: ` is the port's own
  text ("invalid JSON", "unexpected shape"); the reference prints Effect's
  schema or parser message. The prefix is compared byte for byte.
- A network failure prints the reference's `HttpClientError: Transport error`
  line for any transport failure; Effect's other client error texts are not
  reproduced. A response over 512 MiB fails (the reference has no bound).
- A refused metadata write, or a tree the host will not remove, is ignored
  silently; the reference logs an Effect warning line.
- `repo clean` first moves the checkouts out of their places into okra's staging
  folder of the cache (below), writes the index once and then deletes them. A
  clean that is stopped at any moment is finished by the next one, whatever its
  flags, and named by a `--dry-run`. Where a folder in a cached tree may not be
  changed, the reference stops at it and leaves whatever its walk had not
  reached; the port frees the rest, and what the host keeps stays in staging,
  where it does not stop a new fetch and every later clean tries it again.
  Guards: `parity/disk.ts`, `parity/interrupted.ts`.
- Clean deletes only checkouts the index names, inside the cache folder. The
  reference's `--all` deletes the whole folder, and its `--days` whatever path an
  entry has, even outside the cache or the cache itself. What the port leaves it
  names: `Left alone: PATH (not okra's to remove)`. So a checkout that
  a killed fetch left with no entry is named by `clean --all`, not deleted.
  Empty package folders under `npm`, `pypi` and `crates` are removed by `--all`,
  whoever made them; an empty GitHub owner folder stays, unnamed.
- A checkout that is a link, or that a link leads to, is somebody's own. `repo
  clean` leaves what is behind the link, and `repo fetch` says that the refresh
  failed and changes nothing; the reference resets it, which loses edits.
- A read-only index is replaced by both; the port keeps its mode.
- `sizeBytes` that is not an integer, a lastAccessedAt that is not ISO text,
  npm versions or dist-tags named like Object.prototype members, and a NaN date
  in a list long enough for the engine to leave insertion sort are outside the
  corpus; the port's rules are stated in its source.
- Case mapping of GitHub names uses Go's simple lower case (no final-sigma or
  U+0130 context rules); name collation follows the root order for printable
  ASCII and code points beyond it. A cache folder that matches a GitHub name in
  two case spellings is found in sorted order, not directory order.
- Paths are the reference's: a spec name with ".." is joined as given. This is
  the reference's behaviour, kept for parity; see the follow-up in state.md.

## Files okra keeps: declared differences

- Unfinished work is in one folder, `.okra-staging`, of the skills folder or the
  cache, and only while there is some. okra knows it as its own by a link beside
  it, `.okra-staging.mark`, whose text says so; the link is made first and
  removed last, each in one host call, so the folder never stands without it.
  Inside, a file `manifest` names each room before the room is made, by a name
  that ends in 128 random bits, so no folder of anybody's has it by accident.
  okra removes a real folder that the manifest names and the manifest itself; a
  link, a file, a folder it does not name, or a manifest that is a link stays and
  is named in a warning, by `okra skills` too. Whoever writes a line for a folder
  of the owner's into the manifest could make okra remove that folder, but who
  can write there can also remove the owner's files beside it without okra.
  Anything else named `.okra-*`
  or `.clean-*` is not okra's: it stays, is named in a warning, and okra takes
  the next free name (`.okra-staging-2`). Guards: the law in `ergo/staging`,
  `parity/interrupted.ts`.
- One package, `ergo/tree`, removes and renames for the whole port, and never
  past a link: a link goes and what it points at stays, a tree is removed only by
  way of real folders below okra's own root, and only on the root's disk. The
  reference's recursive remove follows a link on the way to its path. The looks
  and the removal are separate host calls, so a program of the owner's that swaps
  a folder for a link between them is not caught. Guards: the law in `ergo/tree`,
  `parity/removals.ts` (no other code calls a remove), `parity/interrupted.ts`.
- Keys, tasks and settings are written to a temporary file beside the old one and
  renamed over it (std `fs.Writes`), the skills lock and the repo index to one in
  staging; the reference writes in place. So a
  killed `keys set` never leaves half a keys file, which the reference can, but it
  can leave the temporary file, mode 0600, in `~/.okra`. And a file that may be
  written in a folder that may not is refused by the port only. A read-only file is
  refused by both (`disk/writes.ergo`).

## Skills: declared differences

- `skills add` with several candidates opens a multi-select (std prompt) on
  standard error. Installed skills show as `name (installed)` and are never
  installed; while one is not installed, an empty answer asks again. Escape,
  Ctrl-C or Ctrl-D cancel: both end with status 130, the port with the line
  `[CANCELLED] no skills chosen`. When standard input is not a terminal, the
  reference draws its prompt on stdout and ends with 130; the port writes
  nothing, ends with 130 too and prints the line
  `[NOT_INTERACTIVE] choosing skills needs a terminal on standard input; name
  one skill (owner/repo@skill)`. `parity/skills.ts` checks that shape on every
  case where the reference ends with 130. The prompt frames are std prompt's,
  not effect/cli's.
- A network failure prints `HttpClientError: Transport error (GET <url>)` for
  any transport failure. A GitHub response whose shape does not match prints
  `unexpected response shape` in place of Effect's schema text. A `gh` that
  answers `--version` but then cannot start is named without the platform text.
- Where the host refuses a file or folder, both end with status 1. The
  reference prints `Internal error: PlatformError: ...`, the port
  `[DISK] PATH: reason`. The reference dies on the first refusal, before it
  writes the lock file, so a skill it had installed beside the refused one is on
  the disk and in no lock; the port finishes the others and notes them.
- An install is written to okra's staging folder and moved into place whole; an
  update or removal first moves the old skill there. A note beside it says what
  is under way. Ctrl-C, TERM and HUP settle that work before okra ends; after a
  kill the next `add`, `update`, `remove` or `list` does, before it works:
  a skill that had moved in and is not in the lock is noted there from the note
  (`Noted in the lock: NAME ...`), one that had moved out for an update that did
  not move in is put back, a removal that had begun is finished, the rest is
  deleted. Guard: `parity/interrupted.ts`.
- A file that the owner adds or changes in a skill while `skills update` or
  `skills add` replaces it is not lost. The note lists a digest of each file that
  okra replaces or writes. okra deletes a moved-out file only if it is one of
  those, and a folder only when it is empty. The rest goes back into the skill, or
  to `NAME.kept` beside a file that is there now, and is named (`Kept PATH: ...`).
  Where `NAME.kept` goes is recorded first, so after a kill the next `add`,
  `update`, `remove` or `list` names it. okra never writes to a record that is
  there, and believes one only of a file or link it could have kept there. A kill between the naming and the end of the record
  has it named twice. Still open: a program that has a file of the skill open from
  before the update loses what it writes to it from the moment okra removes the old
  file until the program closes it, and in the two host calls before that. This
  closes only when okra can remove below an open folder. The reference loses more.
  The reference loses what is written before it deletes the skill. `update
  --force` drops what was there before it looked, as the reference does, and names
  each file that the new version does not have (`Dropped from NAME ...`); the lock
  has one hash for a skill, so an earlier edit to a file of the skill cannot be
  told from the old version. `remove` drops all, without a name. Guard:
  `parity/race.ts`.
- A skill folder that is in no lock and holds nothing but files of the skill
  being added, or beginnings of them, is what a killed `add` of the reference or
  of okra up to 0.15.0 left. `skills add` of that skill installs it and notes it
  in the lock; the reference calls it installed. A folder with any other file,
  line or link in it stays as it is, installed and in no lock. Other commands do
  not know the source, so they leave such a folder alone.
- When the lock file cannot be written, the install or removal is taken back, so
  the folder and the lock agree; the reference leaves them apart.
- One okra at a time changes the skills folder (a kernel lock on the folder,
  which ends with its process); a second says it waits. The reference lets two
  overwrite each other's lock.
- A skill with a folder, or on macOS an immutable file, that the host will not
  change is kept whole by `skills remove` and `skills update`; the reference deletes the part of it that its walk
  reaches first. Guard for these: `parity/disk.ts`.
- Two concurrent installs of one skill name race in the reference; the corpus
  does not hold such a pair.

## Schedule: declared differences

`parity/schedule.ts` checks the port against the TypeScript CLI's recorded
results (`parity/frozen/schedule-<seed>.json`, recorded with a frozen `Date.now`
and no network). Each case runs in one HOME, with fake `launchctl`,
`claude`, `codex`, `git`, `gh`, `tail` and `okra` first on PATH (the real agents
are never reached). Stdout, stderr, status, every file under HOME, each agent's
argv and folder, and each launchctl call compare byte for byte, except:

- Tasks and logs are listed in name order; the reference lists them in
  directory order (unspecified). The harness sorts list rows for multi-task
  cases.
- Why a task file does not decode is the port's own text after
  `Decode failed: ` and `Warning: skipping corrupt task file <name>: `; the
  line, its code and its status compare.
- `--until` accepts the ECMAScript date-time format (date only, with time,
  `Z` or an offset, fractions) as Bun reads it, and Go's named time layouts
  that write a date and a year (`Layout`, `ANSIC`, `UnixDate`, `RubyDate`,
  `RFC822`, `RFC822Z`, `RFC850`, `RFC1123`, `RFC1123Z`, `RFC3339`,
  `RFC3339Nano`, `DateTime`, `DateOnly`) as Go's `time.Parse` reads them
  (owner, O6 q1/q2). Where the port and Bun both read a text, they give the
  same instant; any other text fails with
  `[INVALID_DATE] ... Use ISO 8601 or YYYY-MM-DD.` A date-time with no zone
  is local time, in both formats, by ECMA-262's rule: in a daylight-saving
  gap the offset from before the change, in an overlap the earlier instant.
  A local wall clock outside the range a Date holds (within hours of
  `-271821-04-20` or `+275760-09-13`) takes the zone's offset in an
  equivalent year, as Bun's JavaScriptCore does (the year of 2008 to 2035
  with the same leap-ness and the same weekday on January 1; ES5 15.9.1.8),
  so the port gives Bun's instant or Bun's refusal there too.
  `parity/until.ts` holds these rules over seeded texts in nine zones,
  including local wall clocks within 15 hours of both edges of the range.
  Zone data: the port reads only the tzdata the binary carries
  (std's IANA copy, 2026c, bound in its main), so a zone the
  host lacks (`America/Godthab` on hosts without backward names) still
  loads; Bun reads ICU's data (ICU 78.3). The same instant holds where the
  two data sets agree. Measured on this host (`O6/r3-tzcmp-*.txt` in the run
  notes; each Go offset interval's ends and the first of each month,
  1800-2040, against Bun's `Intl`): Go's carried data differs from ICU in
  102 of 598 zone names: in 95, history only, all of it before 1970 (among
  them many zones of Africa and the Caribbean, `Europe/Amsterdam`,
  `Atlantic/Reykjavik`, `Pacific/Majuro`, `America/Creston`; inferred: zones
  that tzdata links to another zone where ICU keeps their own history); in
  7, future rules from 2026 (`Africa/Casablanca`, `Africa/El_Aaiun`,
  `America/Edmonton`, `America/Vancouver`, `America/Yellowknife`,
  `Canada/Mountain`, `Canada/Pacific`; inferred: ICU's tz release is
  older). This host's zoneinfo (Ubuntu 2026c) differs in 121 of the 497
  names it has: history up to 1996 (`WET`), and the same future rules. The
  zones `until.ts` draws agree.
  TZ names a zone only by a name of the carried tzdata (Go 2026c's 598
  names), never by any file of the host's zoneinfo; the data of that name
  is then read host first, as above. The port reads TZ as Bun's ICU does
  (measured on Bun 1.4.4 with ICU 78.1 on macOS and 78.3 on Linux, the same
  table from both; `scripts/zone-names.ts`): one leading
  `:` and then one `posix/` or `right/` are dropped
  (`:posix/America/New_York` is New York); a name may be in any case
  (`america/new_york`); and ICU's 27 aliases that the carried data lacks
  read as the carried zone ICU maps them to, with the same instants:
  `ACT AET AGT ART AST BET BST CAT CNT CST CTT EAT ECT IET IST JST MIT NET
  NST PLT PNT PRT PST SST VST` (as written only: `pst` is not a zone) and
  `US/Pacific-New`, `Canada/East-Saskatchewan` (in any case). ICU's id check
  applies to the whole TZ: letters, then at most two digits at the end, or
  exactly `EST5EDT`, `CST6CDT`, `MST7MDT` or `PST8PDT`.
  A TZ that fails that check is the host's own zone, on both sides, as TZ
  unset is (measured on hosts whose `/etc/localtime` is Toronto, a link,
  or Kolkata, a copy: ICU then reads `/etc/localtime`, and the port reads
  that file's zone data): a POSIX rule (`EST5EDT,M3.2.0,M11.1.0`), a
  digit-named zone in any other form (`:EST5EDT`, `est5edt`,
  `posix/EST5EDT`), three digits or more (`Etc/GMT+100`, `-0330`), an
  offset with a colon (`+05:00`, `GMT+05:00`), and a name with a digit
  before its end (`zone1970.tab`, `iso3166.tab`). On a UTC host that is
  UTC.
  Bun reads every other TZ that names no zone as UTC, on every host, and
  there the port makes a local time fail (`TZ names no time zone`;
  declared, port refuses): an unknown name (`FOO`, `+05`, `UTC+5`), a
  path (`/usr/share/zoneinfo/America/Toronto`), a host zoneinfo file that
  is no zone id and passes the check (`posixrules`, `localtime`,
  `zone.tab`, `tzdata.zi`, `leapseconds`, `leap-seconds.list`), ICU ids
  with no data (`Etc/Unknown`, and the `SystemV/…` ids whose digits end
  them, `SystemV/EST5`; `SystemV/EST5EDT` fails the check),
  a Java-style alias in another case (`pst`), and a prefix in another case
  or twice (`Posix/…`, `posix/right/…`, `::…`). No ICU alias
  that Bun reads as a zone lacks a carried equivalent (measured over ICU's
  639 ids, each in 6 forms). `until.ts` draws TZ values from all three
  name lists in these forms.
  Texts only one side reads (declared):
  - only the port: Go's `Layout` form (`01/02 03:04:05PM '06 -0700`) and a
    comma before the fraction of seconds (`15:04:05,5`), which Go reads and
    Bun refuses;
  - only Bun: its legacy forms outside both formats (a zone after a date
    alone such as `0001Z`, which Bun reads as 2001; leading or trailing
    space; a day past the month's end, `Feb 30`; a one-digit day where Go
    writes two; an unknown weekday name; `GMT+3`; a lower-case or one-letter
    zone; second 60); the `Stamp` layouts, which write no year (Bun reads
    2001, Go year 0); and in a Go layout a year Bun reads another way (a
    four-digit year below 100, which Bun reads as two digits, and the two
    digits 50 to 68, which Go reads as 2050 to 2068 and Bun as 1950 to
    1968). A zone abbreviation is one of `UTC`, `GMT`, `EST`, `EDT`, `CST`,
    `CDT`, `MST`, `MDT`, `PST` and `PDT` (RFC 822's names), at its fixed
    offset; Go would read the others by the host's zone, and it does not
    read RFC 822's `UT`, which Bun reads.
- `--max-runs` reads a Go integer (std flag); Effect reads a JavaScript number
  and then requires an integer.
- Usage errors (a bad `--provider`, extra or missing arguments) print the
  port's help and error layout with status 1 (owner q95).
- launchd is macOS only; on Linux the corpus runs against the fake
  `launchctl`. No scheduler state was changed on any host.
