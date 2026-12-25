# Mutant ledger

Public seams: the native CLI session against the TypeScript CLI's recorded one (parity/frozen) (streams, status and
fixture file bytes/mode), and operation laws over an in-memory provider. No real
key, token, HOME or paid peer is part of a test.

## O1: keys and how (`bun parity/mutants.ts`)

- `memory-save-drops-value`: Store.LoadSeesSave, not process parity (which binds keyfile).
- `key-domain-keeps-invalid-utf8`: Store.LoadSeesSave on the filesystem provider; generated source byte strings must enter the JSON-text domain through Unicode normalization. CLI argv fixtures are Unicode, so their sessions do not cover this.
- `codec-drops-other-provider`: seeded multi-step sessions preserve unrelated entries.
- `decode-validates-shadowed-value`: object session has a non-string member shadowed by a later string. JSON.parse collapses it before the schema runs; no previous malformed-store fixture covers that distinction.
- `env-loses-precedence`: sessions with both fixture env and stored values.
- `prototype-env-name-treated-as-ordinary`: the generated constructor-provider session must retain the reference's process-visible failure without executing a dynamic prototype value.
- `inherited-remove-treated-as-missing`: removing an inherited prototype name from an empty store succeeds in the reference's `name in current` policy; the smallest compatibility session covers that otherwise-unseen branch.
- `utf16-mask-uses-bytes`: sessions with non-ASCII synthetic values, beyond prior ASCII examples.
- `trim-removes-U0085`: generated boundary whitespace sessions distinguish JS trim from Go TrimSpace.
- `index-order-is-insertion`: numeric provider names in generated sessions check file bytes, not just parsed JSON.

No extra concrete domain rows are needed: seeded command sessions cover domain
behavior; a generated law checks the memory provider's otherwise-unused write.

## O2: repo (`bun parity/repo-mutants.ts`; every mutant runs, all failures are listed at the end)

Each repo mutant names the session that kills it. No earlier test reaches the
repo commands, so each session is the first guard of its seam.

- `sort-nan-moves-earlier` (aged): an unreadable lastAccessedAt keeps its place in the default sort, as the engine's comparator with NaN does.
- `collate-by-code-point` (aged): `--sort name` uses the reference's locale order for ASCII, not byte order.
- `format-bytes-ties-round-down` (aged): sizes print with toFixed's rounding at a tie.
- `pypi-double-equals-kept` (pypi-crates): `pypi:x==1.0` and `pypi:x=1.0` name the same version.
- `prune-window-ignored` (auto-prune): a fetch removes entries older than 30 days and names the count. The `aged` session cleaned the index before its fetch, so it never reached this branch; `auto-prune` fetches with 40- and 400-day entries still present.
- `json-first-member-wins` (file-shapes): a repeated key in metadata.json takes the last value, as JSON.parse does.
- `locate-ignores-case-folder` (case-folder): a GitHub spec finds an existing folder of another case spelling.
- `crates-without-user-agent` (pypi-crates): crates.io requests carry the User-Agent the fake requires.
- `failed-extract-keeps-folder` (npm): a tarball that tar refuses leaves no folder.
- `pinned-fetch-updates` (github-pinned): a pinned cached repo is not updated.
- `quote-drops-control-escape` (law LoadSeesSave on cachefile): control characters in generated names survive a save and load.
- `fetched-path-not-indexed` (law PathIsWhereFetchPutIt): Path answers the path that Fetch answered.
- `removed-stays-indexed` (law RemovedIsNotCached): a removed repository has no path.
- `dry-run-removes` (law DryRunOnlyNames): a dry run changes nothing and names what the same clean then removes.
- `total-size-of-every-registry` (law TotalsAreTheSums): the totals are those of the listed repositories.
- `download-not-told` (law ProgressChangesNoReply): a first fetch tells its step, and the reply is the same whoever hears it.
- `tools-not-served` (law ToolsAnswerAsTheApi on cli): a tool call answers as the Api does in process.

## O3: skills (`bun parity/skills-mutants.ts`; every mutant runs, all failures are listed at the end)

No earlier test reaches the skills commands. The three prompt mutants are
killed by the scripted-key tests in `ergo/cli/skills_add.ergo`; a process
case cannot reach them, because a process case has no terminal.

- `installed-choice-installs` (test AddMarksOnlyWhatIsNotInstalled): an installed skill marked in the multi-select is not installed again.
- `installed-not-labelled` (test AddMarksOnlyWhatIsNotInstalled): an installed option shows `(installed)`.
- `empty-answer-accepted` (test AddAsksAgainUntilOneIsChosen): an empty answer asks again while an option is not installed.
- `prompt-skipped` (local): several candidates never install silently; the reference's 130 case keeps the declared shape (status 1, nothing written).
- `dry-run-writes` (http): `update --dry-run` writes no skill files.
- `local-edit-overwritten` (http): a skill whose files changed since the last write is reported as modified, not overwritten, without `--force`.
- `kebab-drops-capitals` (local; frontmatter-42 at seed 42 reads no name with a description, so it misses this): front matter names map to the reference's kebab case, lower-cased first.
- `lock-drops-ref` (law LoadSeesSave on skillfile): a lock entry's ref survives a save and load.

## Interrupted work (`bun parity/interrupted-mutants.ts`; every mutant runs, all failures are listed at the end)

Each names the line of `parity/interrupted.ts` that must fail, or the law of a package, or `parity/removals.ts`. No other suite stops okra part way or puts look-alike folders beside its own.

- `clean-trusts-the-name`: clean removes every `.clean-*` and `.okra-*` folder, whoever made it.
- `mark-text-not-checked`: any link beside a staging folder makes it okra's, whatever the link says.
- `area-needs-no-mark`: a `.okra-staging` folder with no link beside it is taken for okra's.
- `clean-skips-the-stale-sweep`: a clean no longer finishes what a killed clean left.
- `list-skips-the-stale-sweep`: `okra skills` leaves what a killed add left.
- `lock-not-reconciled-first`: a writing skills command starts on a lock that differs from the folder.
- `ctrl-c-leaves-staging`: Ctrl-C ends a skills command without settling its work.
- `room-needs-no-mark`, `list-sweeps-what-has-no-mark`: any folder named as a room is one, for a writing command and for `okra skills`.
- `any-link-marks-a-room`, `mark-text-by-its-beginning`: a mark that names another room, or says more than okra's, counts.
- `room-may-be-a-link`: a link in the place of a marked room is taken for the room.
- `mark-may-name-any-path`: a mark for a name okra never gives a room is taken for okra's.
- `manifest-is-okras`: a file called `manifest` in the area goes with it.
- `mark-with-no-room-stays`: a run that ended between the mark and the room leaves its area for good.
- `room-made-before-its-mark`: a run that ends between the two leaves a folder nobody can prove is okra's.
- `removal-descends-a-link`, `removal-goes-by-way-of-a-link`: a link inside a tree, or on the way to it, leads okra to the owner's files.
- `removal-crosses-to-another-disk`: a disk mounted in a tree is emptied (test in `ergo/tree`).
- `fetch-resets-a-linked-clone`: `repo fetch` runs `git reset --hard` in the owner's clone behind a link.
- `another-remover`: a command calls the host's remove itself (`parity/removals.ts`).
- `install-takes-any-folder`, `install-goes-by-looks`: `skills add` replaces a folder that okra did not make, always or when it has no SKILL.md.
- `lock-not-asked`: every skill is taken for one the lock has.
- `late-folder-taken`: a folder made by hand while okra writes the files is replaced.
- `passed-over-not-named`: `skills add` says only `Nothing to install.` of a hand-made skill.
- `remove-path-takes-any-folder`: `skills remove PATH` removes skills in no lock.
- `remove-does-not-tell`: `skills remove NAME` is silent about a skill in no lock.
- `record-not-compared`, `digest-not-compared`, `more-files-pass`: a folder counts as okra's because a leftover record names it, with other bytes in it or with files okra did not write.
- `lock-keeps-a-changed-skill`: the lock keeps a skill whose folder became somebody's own after a killed update.
- `half-removal-not-named`: a folder made where a killed removal took a skill out is not named.
- `list-needs-no-lock`, `failed-settling-undoes`: where the lock cannot be written, the list or an add still changes the folder.
- `record-behind-a-link`: a record that is a link to other text is read.
- `record-may-name-any-path`, `lock-may-name-any-path`: a name such as `..` or `mine/deep` in a record or the lock is acted on.
- `refused-room-swept`: the room of a refused record is removed.
- `mode-not-compared`, `folder-mode-not-recorded`: a folder with only a mode changed since a killed run counts as okra's.
- `before-the-move-not-compared`: the same, for a run killed before it had moved the skill out.
- `update-by-another-spelling`, `place-by-another-spelling`, `remove-by-another-spelling-unproved`: a lock entry acts on a folder that the disk only takes for its own (`parity/spelling.ts`).
- `spelling-not-named`: such an entry is passed over in silence.
- `new-things-not-seen`, `bin-not-read-again`, `folder-not-looked-at-in-the-bin`, `taken-name-ends-it`, `bin-not-put-back`: a removal by opened folder loses what somebody wrote meanwhile (tests in `ergo/aside`).
- `stopped-removal-forgotten`: a removal killed half-way leaves okra's own files for good (the same).

`bun parity/removals-mutants.ts` adds sixteen hidden removals to one copy of the port (a call on two lines, a renamed capability, the host's own function, a removal used as a value, an opened folder's, a rename, a file written over, `rm` by path, by variable, by a shell and by `env`, `cp`, `git clean`, Go code, a judged call changed, a row with no call): the check must name each at its place.

## SHIP: the package launcher (`bun parity/launcher.ts --mutants`; no earlier probe ran the package layout)

- `arch-x64-as-arm64`, `arch-aarch64-unmapped`, `os-darwin-as-linux`: a supported `uname` pair runs another platform's binary.
- `link-unresolved`, `relative-link-from-cwd`: the npm (relative) or bun (absolute, then relative) link does not reach the package's `npm/` folder.
- `unsupported-arch-as-x64`, `unsupported-os-as-linux`: an unsupported platform runs a binary instead of the refusal line.
- `checkout-binary-ignored`: a source checkout's `bin/okra-ergo` is skipped for the package path.
- `impl-switch-kept`: `OKRA_IMPL=ts` still selects another program (the switch and the TypeScript CLI are gone; owner 2026-11-15).

The shim-*-to-ts mutants of `parity/switch.ts` (O1-O6) are gone with the switch: nothing can route to TypeScript, and `impl-switch-kept` holds that.

## Recorded references (`parity/frozen.ts`)

`bun parity/mutants.ts` (`--only=<name>` runs one):

- `frozen-unused-record-ignored`: a full run no longer fails on a record that no case reached. The guard adds one entry to a copy's `keys-42.json`, and the full run must fail with `records no case reached`.
- `frozen-missing-record-ignored`: a case with no record no longer fails. The guard removes `inherited-remove#0`, and that session must fail with `no frozen reference for`.

Both guards are checked on the real `frozen.ts` first. No other run edits the records, so nothing else reaches these checks.

- `umask-not-fixed`: `frozen.ts` no longer sets umask 022 for the suites, so a host with umask 002 fails every mode-bearing case. The guard runs repo session `empty` (it makes `.cache` folders) under umask 002. It must pass with the real `frozen.ts` and fail with `parity mismatch` without the umask line. Every earlier run used the host's 022, so none reached this.
