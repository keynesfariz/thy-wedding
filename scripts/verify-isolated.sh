#!/usr/bin/env bash
set -euo pipefail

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

cd "$work"
run_browser_suite() {
  local result=0
  bun run "$1" || result=$?
  if [[ -d test-results ]]; then
    find test-results -type f -name browser-diagnostics.json -print0 |
      while IFS= read -r -d '' report; do
        destination="$root/test-results/isolated/${work##*/}/$1/${report#test-results/}"
        mkdir -p "$(dirname "$destination")"
        cp "$report" "$destination"
        echo "Saved $destination"
      done
  fi
  return "$result"
}

# The prepare hook configures Git hooks, which this copy doesn't need.
bun install --frozen-lockfile --ignore-scripts
bun scripts/verify-local.ts
bun run test:integration
run_browser_suite test:e2e:dev
bun run build
run_browser_suite test:e2e
run_browser_suite test:e2e:mobile
