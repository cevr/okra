#!/bin/bash
# Measures okra as it was (TypeScript on Bun, the last commit before the port)
# against okra as it is (one Ergo binary), and writes ergo/MEASURE.md: every
# number with the command that gave it. Offline and in a scratch HOME, apart
# from the first run's package install.
#
#   ERGO=/path/to/ergo bun run build && ergo/measure.sh [REFERENCE_DIR]
#
# REFERENCE_DIR is made by `bun parity/reference.ts DIR` when it is not there.
# AGREE=FILE appends what ergo/agree.sh printed. NATIVE=FILE adds a column for the native image, built apart with
# `ERGO_STD=<checkout>/std ergo-self build -o FILE ./cmd/okra` in ergo/, and
# NATIVE_FROM names the compiler commit it came from.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
work=$(mktemp -d "${TMPDIR:-/tmp}/okra-measure.XXXXXX")
trap 'rm -r "$work"' EXIT
reference=${1:-$work/reference}
runs=${RUNS:-20}
bun parity/reference.ts "$reference"
bun=$(bun -e 'console.log(require("node:fs").realpathSync(process.execPath))')
binary=$root/bin/okra-ergo
native=${NATIVE:-}
old=("$bun" "$reference/src/main.ts")
new=("$binary")

# The recorded inputs: a cache index of 2,000 packages, and 50 skill folders.
mkdir -p "$work/home/.cache/repo" "$work/skills-source"
awk 'BEGIN {
  printf "{\"version\":1,\"repos\":["
  for (i = 0; i < 2000; i++)
    printf "%s{\"spec\":{\"registry\":\"npm\",\"name\":\"pkg-%d\",\"version\":\"1.0.%d\"},\"fetchedAt\":\"2026-01-01T00:00:00.000Z\",\"lastAccessedAt\":\"2026-01-%02dT00:00:00.000Z\",\"sizeBytes\":%d,\"path\":\"/nonexistent/npm/pkg-%d/1.0.%d\"}", (i ? "," : ""), i, i, 1 + i % 28, 1000 + i * 37, i, i
  print "]}"
}' > "$work/home/.cache/repo/metadata.json"
sources=()
for i in $(seq 1 50); do
  sources+=("$work/skills-source/skill-$i")
  mkdir -p "$work/skills-source/skill-$i"
  { printf -- '---\nname: skill-%s\ndescription: Fixture skill %s\n---\n' "$i" "$i"; seq 1 200; } > "$work/skills-source/skill-$i/SKILL.md"
done

# A cache for clean: 600 checkouts of two files, 300 of them long unused.
awk -v dir="$work/clean-home/.cache/repo" -v made="$work/clean-cache" 'BEGIN {
  printf "{\"version\":1,\"repos\":["
  for (i = 0; i < 600; i++) {
    printf "%s{\"spec\":{\"registry\":\"github\",\"name\":\"o/r%d\"},\"fetchedAt\":\"2026-01-01T00:00:00.000Z\",\"lastAccessedAt\":\"%s-01-01T00:00:00.000Z\",\"sizeBytes\":2,\"path\":\"%s/o/r%d\"}", (i ? "," : ""), i, (i % 2 ? "2020" : "2099"), dir, i
    folders = folders " " made "/o/r" i "/d"
  }
  print "]}"
  system("mkdir -p" folders)
}' > "$work/clean-index.json"
for folder in "$work"/clean-cache/o/*; do echo x > "$folder/a"; echo x > "$folder/d/b"; done
mv "$work/clean-index.json" "$work/clean-cache/metadata.json"
stale_cache() {
  rm -rf "$work/clean-home"
  mkdir -p "$work/clean-home/.cache"
  cp -cR "$work/clean-cache" "$work/clean-home/.cache/repo"
}

list=(repo list --json)
add=(skills add "${sources[@]}")

# once PROGRAM... : runs it in a fresh skills folder; prints seconds and peak bytes.
# prepare runs first, untimed, and home is the program's HOME.
home=$work/home
prepare=:
once() {
  $prepare
  rm -rf "$work/installed"
  mkdir "$work/installed"
  env -i PATH="$PATH" HOME="$home" SKILLS_DIR="$work/installed" NO_COLOR=1 TERM=dumb \
    /usr/bin/time -l perl -MTime::HiRes=time -e '
      my $log = shift; my $start = time;
      my $pid = fork; if (!$pid) { exec @ARGV or die }
      $SIG{ALRM} = sub { kill 9, $pid }; alarm 30;
      waitpid $pid, 0; my $status = $?;
      open my $f, ">", $log; printf $f "%.6f\n", time - $start; exit($status & 127 ? 1 : $status >> 8);
    ' "$work/seconds" "$@" > "$work/out" 2> "$work/err" ||
    { echo "failed: $*" >&2; cat "$work/err" >&2; exit 1; }
  # Seconds, then peak bytes.
  echo "$(cat "$work/seconds") $(awk '/maximum resident set size/ { print $1 }' "$work/err")"
}
median() { sort -n | awk '{ v[NR] = $1 } END { print (v[int((NR + 1) / 2)] + v[int(NR / 2) + 1]) / 2 }'; }
times() { echo "$(cut -d' ' -f1 "$1" | median) $(cut -d' ' -f1 "$1" | sort -n | head -1)" | awk '{ printf "%.1f ms (min %.1f)", $1 * 1000, $2 * 1000 }'; }
peak() { cut -d' ' -f2 "$1" | median | awk '{ printf "%d", $1 }'; }
rows=""
# compare COMMAND ARGS... : the programs take turns, so a busy host slows all.
# COMMAND is how the table names it, after the program.
compare() {
  local shown=$1; shift
  local sides=(old new)
  local crashed=
  if [ -n "$native" ]; then
    if (run_side native "$@") > /dev/null 2>&1; then sides+=(native); else crashed=1; fi
  fi
  local side i a b
  for side in "${sides[@]}"; do
    run_side "$side" "$@" > /dev/null
    cp "$work/out" "$work/$side-out"
    : > "$work/$side"
    [ "$1" = --help ] || cmp "$work/old-out" "$work/$side-out"
  done
  for ((i = 0; i < runs; i++)); do
    for side in "${sides[@]}"; do run_side "$side" "$@" >> "$work/$side"; done
  done
  a="| \`$shown\`, wall time | \`okra $shown\`, timed by perl's Time::HiRes |"
  b="| \`$shown\`, peak memory (bytes) | \`/usr/bin/time -l okra $shown\` |"
  for side in "${sides[@]}"; do a+=" $(times "$work/$side") |"; b+=" $(peak "$work/$side") |"; done
  if [ -n "$crashed" ]; then a+=" crashes or hangs |"; b+=" crashes or hangs |"; fi
  rows+="$a"$'\n'"$b"$'\n'
}
run_side() {
  local side=$1; shift
  case $side in
    old) once "${old[@]}" "$@" ;;
    new) once "${new[@]}" "$@" ;;
    native) once "$native" "$@" ;;
  esac
}
bytes() { find "$@" -type f -exec stat -f %z {} + | awk '{ s += $1 } END { printf "%d", s }'; }

before=$(sysctl -n vm.loadavg | tr -d '{}' | xargs)
compare "--help" --help
compare "repo list --json" "${list[@]}"
compare "skills add DIR..., 50 skills of 1 file" "${add[@]}"
# filled DIR N : gives the skill at DIR N files, the added ones of 2 KB.
filled() {
  local dir=$1 count=$2 k
  for ((k = 1; k < count; k++)); do
    mkdir -p "$dir/part-$((k % 7))"
    printf 'file %s\n%2000s' "$k" "" > "$dir/part-$((k % 7))/f$k.txt"
  done
}
for count in 3 10; do
  for folder in "${sources[@]}"; do filled "$folder" "$count"; done
  compare "skills add DIR..., 50 skills of $count files" "${add[@]}"
done
filled "${sources[0]}" 456
compare "skills add DIR, one skill of 456 files" skills add "${sources[0]}"
home=$work/clean-home
prepare=stale_cache
compare "repo clean --days 30" repo clean --days 30
after=$(sysctl -n vm.loadavg | tr -d '{}' | xargs)

runtime=$(bytes "$bun")
packages=$(bytes "$reference/src" "$reference/package.json" "$reference/node_modules")
commit=$(sed -n 's/^export const lastTypeScript = "\(.......\).*/\1/p' parity/reference.ts)
old_lines=$(find "$reference/src" -name '*.ts' -exec cat {} + | wc -l | xargs)
new_lines=$(find ergo -name '*.ergo' ! -path '*/crash*' -exec cat {} + | wc -l | xargs)
old_deps=$(find "$reference/node_modules" -path '*/node_modules/*' -name package.json -print |
  grep -cE '/node_modules/(@[^/]+/)?[^/]+/package.json$')
new_deps=$(grep -c '^require' ergo/ergo.mod || true)
extra() { [ -z "$native" ] || printf ' %s |' "$1"; }
{
  echo "# Measurements"
  echo
  echo "Written by \`ergo/measure.sh\`; do not edit. The original is okra's last TypeScript"
  echo "commit, $commit, in a folder REF that \`bun parity/reference.ts REF\` makes, run as"
  echo "\`bun REF/src/main.ts\` on Bun $("$bun" --version). The Go-route binary is \`bin/okra-ergo\`"
  echo "from \`bun run build\` (\`ergo build ergo/cmd/okra\`), compiler $(sed -n 's/.*"ergo": "\(..........\).*/\1/p' ergo-toolchain.json)."
  [ -z "$native" ] || echo "The native image is the same source by \`ERGO_STD=<checkout>/std ergo-self build -o FILE ./cmd/okra\`, compiler ${NATIVE_FROM:-not named}."
  echo "\`okra\` in a command is the column's program."
  echo
  echo "Medians of $runs runs after one that warms the caches, the programs taking turns."
  echo "\`repo list\` reads an index of 2,000 packages; \`skills add\` installs local skills;"
  echo "\`repo clean --days 30\` has 600 cached repositories of two files and deletes 300."
  echo "Their output is compared with the original's, byte for byte; \`--help\` is not, its layout differs."
  echo
  echo "Host: $(uname -sm), $(sysctl -n machdep.cpu.brand_string), $(sysctl -n hw.ncpu) cores."
  echo "Load average (1, 5, 15 min) before $before, after $after."
  echo
  echo "| Measure | Command | TypeScript on Bun | Ergo, Go route |$(extra "Ergo, native${NATIVE_FROM:+, $NATIVE_FROM}")"
  echo "| --- | --- | ---: | ---: |$(extra "---:")"
  echo "| Program to install (bytes) | \`stat -f %z FILE\`; for the original, the Bun binary and every file of src, node_modules and package.json | $((runtime + packages)) (Bun $runtime, the rest $packages) | $(bytes "$binary") |$(extra "$([ -z "$native" ] || bytes "$native")")"
  printf '%s' "$rows"
  echo "| Source lines | \`find REF/src -name '*.ts' -exec cat {} + \\| wc -l\`; \`find ergo -name '*.ergo' ! -path '*/crash*' -exec cat {} + \\| wc -l\` (its tests and the parity entries are in it, the original's tests are not) | $old_lines | $new_lines |$(extra "$new_lines")"
  echo "| Packages it depends on | folders with a package.json directly in a node_modules of REF; \`grep -c '^require' ergo/ergo.mod\` | $old_deps | $new_deps |$(extra "$new_deps")"
  if [ -n "${AGREE:-}" ]; then
    echo
    echo "## Agreement and checks"
    echo
    echo "Printed by \`ergo/agree.sh REF\` for the Go-route binary; every suite compares output, status and files."
    echo
    cat "$AGREE"
  fi
  if [ -f ergo/measure-notes.md ]; then echo; cat ergo/measure-notes.md; fi
} > ergo/MEASURE.md
bunx oxfmt ergo/MEASURE.md > /dev/null
cat ergo/MEASURE.md
