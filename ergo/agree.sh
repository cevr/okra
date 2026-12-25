#!/usr/bin/env bash
# Runs every differential against okra's last TypeScript commit, then the Ergo
# checks, one at a time, and prints the two tables ergo/MEASURE.md ends with.
#
#   ERGO=/path/to/ergo bun run build && ergo/agree.sh REFERENCE_DIR > agree.md
#   AGREE=agree.md ergo/measure.sh REFERENCE_DIR
#
# Offline. A failed row says so and the script goes on; it exits 1 at the end.
set -uo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
reference=$(cd "$1" && pwd)
cd "$root"
: "${ERGO:?set ERGO to the ergo compiler}"
export GIT_CONFIG_GLOBAL=/dev/null
log=$(mktemp "${TMPDIR:-/tmp}/okra-agree.XXXXXX")
trap 'rm -f "$log"' EXIT
failed=0
row() {
  local pattern=$1 result; shift
  "$@" > "$log" 2>&1
  local code=$?
  result=$(grep -E "$pattern" "$log" | tail -1)
  if [ "$code" != 0 ]; then failed=1; result="FAILED: $(tail -1 "$log")"; fi
  local shown="$*"
  shown=${shown//$reference/REF}; shown=${shown//$ERGO/ergo}
  printf '| `%s` | %s | %s |\n' "$shown" "$code" "${result//|/\\|}"
}
echo "| Command | Exit | What it printed |"
echo "| --- | ---: | --- |"
for seed in 42 7; do
  row 'EXIT: ' bun parity/run.ts --seed=$seed
  row 'EXIT: ' bun parity/repo.ts --seed=$seed "--reference=$reference"
  row 'command lines' bun parity/argv.ts --seed=$seed "--reference=$reference"
  for suite in skills image counsel schedule; do row 'EXIT: ' bun parity/$suite.ts --seed=$seed; done
done
row 'EXIT: ' bun parity/until.ts --seed=42
row 'EXIT: ' bun parity/help.ts "--reference=$reference"
row 'cases the same' bun parity/disk.ts "--reference=$reference"
row 'INTERRUPTED EXIT' bun parity/interrupted.ts
row 'SPELLING EXIT' bun parity/spelling.ts
row 'REMOVALS EXIT' bun parity/removals.ts
row 'MUTANTS EXIT' bun parity/removals-mutants.ts
for suite in mcp skills-web counsel-stream schedule-stream launcher; do row . bun parity/$suite.ts; done
echo
# ergo takes packages, not a module root, so each line is one command over them.
# lack is a module of its own: programs that show what Ergo's std has not.
packages=$(find ergo -name '*.ergo' -not -path 'ergo/lack/*' -exec dirname {} + | sort -u)
each() { local p; for p in $packages; do "$ERGO" "$1" "$p" || return 1; done; }
summary() {
  local name=$1 count=$2; shift 2
  "$@" > "$log" 2>&1
  local code=$?
  [ "$code" = 0 ] || failed=1
  echo "| $name | $code | $(eval "$count") |"
}
total=$(echo "$packages" | wc -l | xargs)
echo "| Command | Exit | Result |"
echo "| --- | ---: | --- |"
summary "\`ergo check PACKAGE\`, each package" 'echo "$total packages"' each check
summary "\`ergo test PACKAGE\`, each package" 'echo "$(grep -c "^ok " "$log") ran and passed, $(grep -c "^FAIL" "$log") failed; $(sed -n "s/.*: \([0-9]*\) of [0-9]* obligations proved and skipped.*/\1/p" "$log" | awk "{ s += \$1 } END { print s + 0 }") more proved and skipped"' each test
summary "\`ergo lint PACKAGE...\`" 'echo "$(grep -c "no diagnostics" "$log") of $total packages with no diagnostics"' "$ERGO" lint $packages
summary "\`ergo fmt --check ergo\`" 'echo "$(grep -c "^already formatted" "$log") files already formatted, $(grep -cv "^already formatted\|proved formatted" "$log") other lines"' "$ERGO" fmt --check ergo
exit $failed
