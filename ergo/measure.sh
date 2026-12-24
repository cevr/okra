#!/bin/bash
# Measures okra as it was (TypeScript on Bun, the last commit before the port)
# against okra as it ships (one Ergo binary), and writes ergo/MEASUREMENTS.md.
# Offline and in a scratch HOME, apart from the first run's package install.
#
#   ERGO=/path/to/ergo bun run build && ergo/measure.sh [REFERENCE_DIR]
#
# REFERENCE_DIR is made by `bun parity/reference.ts DIR` when it is not there.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
work=$(mktemp -d "${TMPDIR:-/tmp}/okra-measure.XXXXXX")
trap 'rm -r "$work"' EXIT
reference=${1:-$work/reference}
runs=${RUNS:-20}
bun parity/reference.ts "$reference"
bun=$(bun -e 'console.log(require("node:fs").realpathSync(process.execPath))')
native=$root/bin/okra-ergo
old=("$bun" "$reference/src/main.ts")
new=("$native")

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

list=(repo list --json)
add=(skills add "${sources[@]}")

# once PROGRAM... : runs it in a fresh skills folder; prints seconds and peak bytes.
once() {
  rm -rf "$work/installed"
  mkdir "$work/installed"
  env -i PATH="$PATH" HOME="$work/home" SKILLS_DIR="$work/installed" NO_COLOR=1 TERM=dumb \
    /usr/bin/time -l perl -MTime::HiRes=time -e '
      my $log = shift; my $start = time;
      my $pid = fork; if (!$pid) { exec @ARGV or die }
      waitpid $pid, 0; my $status = $?;
      open my $f, ">", $log; printf $f "%.6f\n", time - $start; exit($status >> 8);
    ' "$work/seconds" "$@" > "$work/out" 2> "$work/err" ||
    { echo "failed: $*" >&2; cat "$work/err" >&2; exit 1; }
  echo "$(cat "$work/seconds") $(awk '/maximum resident set size/ { print $1 }' "$work/err")"
}
median() { sort -n | awk '{ v[NR] = $1 } END { print (v[int((NR + 1) / 2)] + v[int(NR / 2) + 1]) / 2 }'; }

rows=""
# compare LABEL ARGS... : the two programs take turns, so a busy host slows both.
compare() {
  local label=$1 side; shift
  : > "$work/old"; : > "$work/new"
  once "${old[@]}" "$@" > /dev/null; cp "$work/out" "$work/old-out"
  once "${new[@]}" "$@" > /dev/null; cp "$work/out" "$work/new-out"
  [ "$1" = --help ] || cmp "$work/old-out" "$work/new-out"
  for _ in $(seq 1 "$runs"); do
    once "${old[@]}" "$@" >> "$work/old"
    once "${new[@]}" "$@" >> "$work/new"
  done
  local a b c d
  a=$(cut -d' ' -f1 "$work/old" | median); b=$(cut -d' ' -f1 "$work/new" | median)
  c=$(cut -d' ' -f2 "$work/old" | median); d=$(cut -d' ' -f2 "$work/new" | median)
  rows+=$(awk -v l="$label" -v a="$a" -v b="$b" -v c="$c" -v d="$d" 'BEGIN {
    printf "| %s, wall time | %.1f ms | %.1f ms | %.1fx |\n", l, a * 1000, b * 1000, a / b
    printf "| %s, peak memory | %.1f MB | %.1f MB | %.1fx |", l, c / 1e6, d / 1e6, c / d
  }')$'\n'
}
bytes() { find "$@" -type f -exec stat -f %z {} + | awk '{ s += $1 } END { printf "%d", s }'; }

before=$(sysctl -n vm.loadavg | tr -d '{}' | xargs)
compare "Start (\`--help\`)" --help
compare "\`repo list --json\`, 2,000 packages" "${list[@]}"
compare "\`skills add DIR...\`, 50 skills" "${add[@]}"
after=$(sysctl -n vm.loadavg | tr -d '{}' | xargs)

runtime=$(bytes "$bun"); source=$(bytes "$reference/src" "$reference/package.json" "$reference/node_modules")
binary=$(bytes "$native")
{
  echo "# Measurements"
  echo
  echo "Written by \`ergo/measure.sh\`; do not edit. The original is okra's last TypeScript"
  echo "commit ($(sed -n 's/^export const lastTypeScript = "\(.......\).*/\1/p' parity/reference.ts)) on Bun $("$bun" --version); the Ergo program is this tree's \`bin/okra-ergo\`."
  echo "Times and memory are medians of $runs runs, the two programs taking turns."
  echo "Peak memory is \`/usr/bin/time -l\`'s maximum resident set size. MB is 1,000,000 bytes."
  echo
  echo "Host: $(uname -sm), $(sysctl -n machdep.cpu.brand_string), $(sysctl -n hw.ncpu) cores."
  echo "Load average (1, 5, 15 min) before $before, after $after."
  echo
  echo "| Measure | TypeScript on Bun | Ergo | Original / Ergo |"
  echo "| --- | ---: | ---: | ---: |"
  awk -v r="$runtime" -v s="$source" -v b="$binary" 'BEGIN {
    printf "| Installed size | %.1f MB (Bun %.1f, sources and packages %.1f) | %.1f MB | %.1fx |\n", (r + s) / 1e6, r / 1e6, s / 1e6, b / 1e6, (r + s) / b }'
  printf '%s' "$rows"
} > ergo/MEASUREMENTS.md
bunx oxfmt ergo/MEASUREMENTS.md > /dev/null
cat ergo/MEASUREMENTS.md
