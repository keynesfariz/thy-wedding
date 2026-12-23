#!/usr/bin/env bash
set -euo pipefail

suite=${1:-all}
if (( $# )); then shift; fi
case "$suite" in
  all) if (( $# )); then echo 'Choose a single suite to pass filters.' >&2; exit 2; fi ;;
  integration|dev|desktop|mobile) ;;
  *) echo 'Usage: bun run verify:isolated [integration|dev|desktop|mobile] [test arguments...]' >&2; exit 2 ;;
esac

root=$(git rev-parse --show-toplevel)
cd "$root"
work=$(mktemp -d "${TMPDIR:-/tmp}/thy-verify.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Include the current contents of staged and unstaged files, omitting deletions.
git ls-files -z --cached --others --exclude-standard |
  while IFS= read -r -d '' path; do
    if [[ -f "$path" || -L "$path" ]]; then printf '%s\0' "$path"; fi
  done |
  tar -cf - --null -T - | tar -xf - -C "$work"
if [[ -f .env.local ]]; then cp .env.local "$work/"; fi

reports="$root/isolated-reports/${work##*/}"
mkdir -p "$reports"
summary="$reports/summary.txt"
cd "$work"

# The prepare hook configures Git hooks, which this copy doesn't need.
bun install --frozen-lockfile --ignore-scripts
bun scripts/verify-local.ts

failed=0
run_check() {
  local name=$1 status=0
  shift
  bun run "$name" "$@" || status=$?
  if (( status )); then
    failed=1
    echo "FAIL $name (exit $status)" >> "$summary"
  else
    echo "PASS $name" >> "$summary"
  fi
  return "$status"
}

run_browser_suite() {
  run_check "$@" || :
  if [[ -d test-results ]]; then
    find test-results -type f \( -name browser-diagnostics.json -o -name error-context.md -o -name '*.png' \) -print0 |
      while IFS= read -r -d '' report; do
        destination="$reports/$1/${report#test-results/}"
        mkdir -p "$(dirname "$destination")"
        cp "$report" "$destination"
      done
  fi
}

if [[ $suite == all || $suite == integration ]]; then
  run_check test:integration "$@" || :
fi
if [[ $suite == all || $suite == dev ]]; then
  run_browser_suite test:e2e:dev "$@"
fi
if [[ $suite == all || $suite == desktop || $suite == mobile ]]; then
  if run_check build; then
    if [[ $suite != mobile ]]; then run_browser_suite test:e2e "$@"; fi
    if [[ $suite != desktop ]]; then run_browser_suite test:e2e:mobile "$@"; fi
  else
    if [[ $suite != mobile ]]; then echo 'SKIP test:e2e (build failed)' >> "$summary"; fi
    if [[ $suite != desktop ]]; then echo 'SKIP test:e2e:mobile (build failed)' >> "$summary"; fi
  fi
fi

echo "Verification results in $reports"
cat "$summary"
exit "$failed"
