# Ergo gaps okra met

Toolchain: origin/main a866168bdf (every entry checked on it unless it says otherwise; first met on 869bd8f46a; 7, 10, 12 and 13 checked on 5b4af7e2ab, the compiler okra is now pinned to), darwin/arm64, unless a line says otherwise. Route "Go" is `ergo build`; route
"native" is `ERGO_STD=<checkout>/std ergo-self build -o OUT ./cmd/okra`, run in the module's folder.
`import go` in okra's sources: none (nine lines were removed, see 6). `extern`: none.

1. **Fixed on a866168bdf: any program that uses `exec` was refused by the native link.** `cmd/okra/main.ergo`. On 869bd8f46a, verbatim:
   `ergo build: native route refused: okraport/cmd/okra.main: emit link: import: input 21: undefined symbol _setrlimit is not one this linker binds from libSystem (__NSGetExecutablePath, ___error, __exit, __tlv_bootstrap, _abort, _accept, _arc4random_buf, _bind, _bzero, _calloc, _chdir, _clock_gettime, _clonefile, _close, _closedir, _connect, _dup, _dup2, _execve, _exit, _faccessat, _fchmod, _fchmodat, _fclonefileat, _fcntl, _fdopendir, _flock, _fork, _free, _fstat, _fstatat, _fsync, _getcwd, _getenv, _getfsstat, _getpagesize, _getpeername, _getpid, _getppid, _getrlimit, _getsockname, _getsockopt, _grantpt, _ioctl, _isatty, _kevent, _kill, _killpg, _kqueue, _linkat, _listen, _lseek, _madvise, _malloc, _memcmp, _memcpy, _memmove, _memset, _mkdirat, _mmap, _munmap, _nanosleep, _open, _openat, _os_sync_wait_on_address, _os_sync_wake_by_address_all, _os_sync_wake_by_address_any, _pipe, _poll, _posix_openpt, _pread, _proc_pidinfo, _pthread_create, _pthread_join, _pthread_key_create, _pthread_mutex_lock, _pthread_mutex_unlock, _pthread_once, _pthread_setspecific, _pthread_sigmask, _ptsname_r, _pwrite, _raise, _read, _readdir, _readlinkat, _realpath, _recvmsg, _renameat, _renameatx_np, _sched_yield, _sendmsg, _setpgid, _setsid, _setsockopt, _sigaction, _sigpending, _sigprocmask, _sigwait, _socket, _stat, _statfs, _strlen, _strncmp, _symlinkat, _sysconf, _sysctl, _tcgetattr, _tcsetattr, _unlinkat, _unlockpt, _wait4, _waitpid, _write) [lane E3]`

2. **Native route refuses a match arm that binds the rest.** Was at `imageagy/agy.ergo:95`, `imagehttp/codex.ergo:54` and `:104`, `imagehttp/transport.ergo:132`; `ergo check` and the Go route take it. Workaround: `case _:` and the matched value.
   `okraport/imageagy.parse: match: other is no variant of Value [lane CORE]`

   ```
   match d.Value {
   case json.Null:
   	0
   case other:
   	len(try jsview.Items(other))
   }
   ```

3. **One refusal hides behind about fifty others.** On 869bd8f46a, with gap 2 present, the native build printed 58 refusals ("nb2 refused 58 construct(s)"): std's recorded tests (`math.AgreesWithRecordedGo: builtin: the program holds no asset for this embed.File call`), `exec.hostOpenPTY: extern: model row: no compiled body`, `tasks.raceBody[int, row, row]: fail: row is not in the fails row`. With gap 2 gone all of them were gone. On a866168bdf a small program with gap 2 still gets one: `fs.ClosedShmRefusesEachOperation: coerce: shmClosedRaw to mapped:…FSHostShmRaw`. Only the program's own five lines were true.

4. **`gen cli` refuses an operation whose record has an Option field.** `repo/repos.ergo:13` (ListHow). `ERGO_STD` set or not, exit 1:
   `ergo gen cli: Repos.List how: List how has the type invalid type, which has no JSON schema here`

   ```
   type Things { List(how How) int }
   type How { Name Option[string] }
   ```

   With `Name string` it exits 0, and `gen api` and `gen mcp` take the Option. The compiler okra shipped on (2f3accc893) generated this type (inferred from the checked-in output).

5. **std api dropped names that generated command lines use, so checked-in `gen cli` output stopped compiling.** `repo/repocli/cli.ergo:232`, `:326`, `:329`, `:342` and more:
   `error S104: api.Failed is not an exported declaration of package api`; also `api.GlobalsOf`, `api.Refused`, `api.NeedsYes`.
   Regenerating is the remedy and gap 4 blocks it. okra removed repo/repocli: no binary imported it.

6. **`import go` is refused by the native route, as documented (S109).** okra had nine lines: `os` for RemoveAll, Getwd and LookupEnv, `path/filepath` for Abs, `time` and `time/tzdata` for local zones. std now has a piece for each except this one:
   std `fs.Writes` has no recursive removal (only `fs.Root.RemoveAll`, inside an opened root). okra walks with Lstat in `tree/tree.ergo`.

7. **`ergo help` names a command `bin/ergo` does not have.** It prints `ergo gen rpc|cli [--check] DIR.OPTYPE`; `ergo gen cli` exits 2 and answers `its command line is bin/ergo-self gen cli DIR.OPTYPE`.

8. **A `with` block as a record field's value falls back to the text path.** `removed{saw: with context { … } { … }}` prints `1 function bodies fall back to the text path … onHost (tree/tree.ergo): trailing block`, and `ergo test` stops there. Workaround: a `let` first (`tree/tree.ergo`).

9. **A test cannot declare a capability row.** `test T needs TestAmbient {` is `error S001: expected "{", found "needs"`, while the call inside says `S102: this call requires TestAmbient, which is not in the capability row of test T`: the advice names a thing with no syntax. Workaround: an operation type with one law on a context (`tree/tree.ergo`).

10. **The native image builds, then crashes or spins on darwin/arm64. The cause is known.** `cmd/okra/main.ergo`. okra's image from a866168bdf passes the keys, how and help suites and fails the other six (repo, skills, image, counsel, schedule, until): SIGSEGV or a spin at full CPU. At 5b4af7e2ab, built from okra's newer source, fewer commands get through: `--help` ends well in 5 of 5 runs, but `image --help`, `repo list` and `skills add` spin and `repo clean` is SIGSEGV, so the help, skills and until suites, the three tried there, all fail. The Go route passes them all, and the two programs below pass on linux/amd64 (the Ergo team's run).
    Smallest programs: `cmd/crash-std/main.ergo` (89 lines, std only) and `cmd/crash/main.ergo`, with okra's packages. Built with ergo-self 5b4af7e2ab on darwin/arm64, run with no arguments and only HOME and PATH set, stopped after 8 s.
    What always held: `crash-std` hangs (a spin at full CPU) with a short PATH, `/bin` or `/usr/bin:/bin`: 20 of 20 for each in one setup, 10 of 10 for each in another with a different HOME.
    Everything else varies with the environment, so no table of outcomes by PATH is given. In one setup the same outcome repeats 10 or 20 times, and in another HOME it is a different one: `crash` under `/usr/bin:/bin` hung in 20 of 20 in the first and ended with exit 0 in 10 of 10 in the second, and with a PATH of about 1,000 bytes `crash-std` was SIGSEGV in 20 of 20 and then exit 0 in 10 of 10. So a clean run of either program proves nothing. Probably the length of the environment moves the point where the step grant runs out (inferred).
    Cause, found by the Ergo team and confirmed here in lldb: when a fiber's step grant runs out, a routine's prologue does `bl` to the steps trap before it has saved x30. It then saves the trap's return address as its own, and its `ret` goes back to its own prologue.

11. **No TLS on the native route** (said by the Ergo team, not tried here). okra's repo, skills search, image and model lookups need HTTPS, so gap 10's fix alone does not make the native image shippable.

12. **std flag accepts more than most command lines should, and a program cannot say otherwise.** `cli/run.ergo`. `flag.Int` reads with base 0, so `--days 0x10` is 16 and `--days 1_0` is 10, and `-days 30` and `-all` name the long flags. okra's original refuses all of them, and `repo clean` deletes by these values.
    No option on a flag or a set turns either off, and a flag's own name, alias and kind are private, so a parser put in front of std's cannot ask for them. okra reads the name and the alias back from the text of `flag.Defaults` (`argv/argv.ergo`, `spellingOf`), then hands std flag only `--name=value`.
    Smallest program: `flag.ParseCommand` with one `flag.Int("days", 0, "")`, given `-days 0x10`: it runs, with 16.

13. **`fs.Writes.WriteFile` replaces a file its owner made read-only.** It writes a temporary file and renames it over the old one, which only the folder's mode can refuse; a write in place fails with EACCES. The doc comment does not say so. okra asks for the mode first (`disk/writes.ergo`), which leaves a moment between the question and the write.

14. **`ergo-self test` does not get through okra's tests; `ergo test` does.** `ergo/localzone`. In `ergo/`, `ERGO_STD=<checkout>/std ergo-self test --fresh ./...` prints, on a866168bdf and on 5b4af7e2ab:

    ```
    package okraport/localzone
    REFUSED EveryNamedZoneIsCarried: incomplete: step budget exceeded at native.ergo:43:2; the nb2 runner also refused: nb2 interp: step budget spent
    ```

    It was still in `okraport/keyfile` when stopped, after 14 to 15 minutes, on both. On 5b4af7e2ab, at a load of 20 to 65, `disk` (six laws of std's `fs.Writes`, 100 cases each) took 470 s and `localzone` 123 s. `ergo test` passes the same tests, in every package.

15. **A folder held open cannot be emptied safely.** Checked on the compiler in `ergo-toolchain.json`. `fs.OpenRoot` promises only that nothing outside its folder is reached: its `Remove` follows a link that stays inside, by rule and not by fault (`ergo run lack/follows` prints `files left in his folder: 0`), so okra must not remove with it. Std has no other call: `ergo check lack/lacks` prints the three refusals. Asked of Ergo, and what `ergo/aside` is written against: open a folder by path, and below an opened folder, on one name with no link followed, open a folder, the entry with its mode (and the folder's own), the names, a file's text, a move that replaces nothing, a remove and a new folder.
