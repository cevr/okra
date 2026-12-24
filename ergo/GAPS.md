# Ergo gaps okra met

Toolchain: origin/main 869bd8f46a, darwin/arm64, unless a line says otherwise. Route "Go" is `ergo build`; route
"native" is `ERGO_STD=<checkout>/std ergo-self build -o OUT ./cmd/okra`, run in the module's folder.
`import go` in okra's sources: none (nine lines were removed, see 6). `extern`: none.

1. **Native build refused on main, known.** `cmd/okra/main.ergo` (any program that uses `exec`). The line, verbatim:
   `ergo build: native route refused: okraport/cmd/okra.main: emit link: import: input 21: undefined symbol _setrlimit is not one this linker binds from libSystem (__NSGetExecutablePath, ___error, __exit, __tlv_bootstrap, _abort, _accept, _arc4random_buf, _bind, _bzero, _calloc, _chdir, _clock_gettime, _clonefile, _close, _closedir, _connect, _dup, _dup2, _execve, _exit, _faccessat, _fchmod, _fchmodat, _fclonefileat, _fcntl, _fdopendir, _flock, _fork, _free, _fstat, _fstatat, _fsync, _getcwd, _getenv, _getfsstat, _getpagesize, _getpeername, _getpid, _getppid, _getrlimit, _getsockname, _getsockopt, _grantpt, _ioctl, _isatty, _kevent, _kill, _killpg, _kqueue, _linkat, _listen, _lseek, _madvise, _malloc, _memcmp, _memcpy, _memmove, _memset, _mkdirat, _mmap, _munmap, _nanosleep, _open, _openat, _os_sync_wait_on_address, _os_sync_wake_by_address_all, _os_sync_wake_by_address_any, _pipe, _poll, _posix_openpt, _pread, _proc_pidinfo, _pthread_create, _pthread_join, _pthread_key_create, _pthread_mutex_lock, _pthread_mutex_unlock, _pthread_once, _pthread_setspecific, _pthread_sigmask, _ptsname_r, _pwrite, _raise, _read, _readdir, _readlinkat, _realpath, _recvmsg, _renameat, _renameatx_np, _sched_yield, _sendmsg, _setpgid, _setsid, _setsockopt, _sigaction, _sigpending, _sigprocmask, _sigwait, _socket, _stat, _statfs, _strlen, _strncmp, _symlinkat, _sysconf, _sysctl, _tcgetattr, _tcsetattr, _unlinkat, _unlockpt, _wait4, _waitpid, _write) [lane E3]`
   The same source builds on the branch of 698f2c4391.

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

3. **One refusal hides behind about fifty others.** With gap 2 present the native build prints 58 refusals ("nb2 refused 58 construct(s)"): std's recorded tests (`math.AgreesWithRecordedGo: builtin: the program holds no asset for this embed.File call`), `exec.hostOpenPTY: extern: model row: no compiled body`, `tasks.raceBody[int, row, row]: fail: row is not in the fails row`. With gap 2 gone all of them are gone. Only the program's own five lines were true.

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

7. **`ergo help` names a command `bin/ergo` does not have.** It prints `ergo gen rpc|cli [--check] DIR.OPTYPE`; `ergo gen cli` exits 1 and answers `its command line is bin/ergo-self gen cli DIR.OPTYPE`.

8. **A `with` block as a record field's value falls back to the text path.** `removed{saw: with context { … } { … }}` prints `1 function bodies fall back to the text path … onHost (tree/tree.ergo): trailing block`, and `ergo test` stops there. Workaround: a `let` first (`tree/tree.ergo`).

9. **A test cannot declare a capability row.** `test T needs TestAmbient {` is `error S001: expected "{", found "needs"`, while the call inside says `S102: this call requires TestAmbient, which is not in the capability row of test T`: the advice names a thing with no syntax. Workaround: an operation type with one law on a context (`tree/tree.ergo`).

10. **The native image builds and then crashes: memory corruption, on main too.** Built from 698f2c4391, okra passes the keys, how and help suites (309 + 23 commands) and dies in the other six. SIGSEGV: `okra repo fetch acme/Widget`, `okra skills search widget`, `okra schedule x -s "in 30 minutes" --max-runs 1 --until 2020-01-05`, `okra counsel --from claude --dry-run x` (this one sometimes spins at full CPU instead). The faulting frame and address differ from run to run (0x0, 0xffffffffffffffff, 0x6a6e3432732f6486). The same source by the Go route passes every suite.
    Smallest program so far: `ergo/cmd/crash-std/main.ergo` (89 lines, std only): walk PATH with `fs.Files.Stat`, encode a record with `json.Encode`, twice, with an unreached `timeout.After` around an `http.Fetch` in the image. The first round is right, the second spins, 20 of 20 runs; with okra's packages (`ergo/cmd/crash`) it is SIGSEGV, 20 of 20. It uses no `exec`, so it builds on main 869bd8f46a, and it does the same there. These alone do not crash: `json.Encode` in a loop, the PATH walk, `exec.Runner.Run` in a loop, an HTTP get. On linux/amd64 both pass (the Ergo team's run). In the segfault, `strings.indexByteFrom` gets an address inside PATH as its string's length and 0x350 as its pointer.
