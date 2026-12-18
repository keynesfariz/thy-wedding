#!/bin/sh
set -eu

# Explicit PR/push bases take priority. Staged audits always compare to HEAD.
if [ -z "${FALLOW_AUDIT_BASE:-}" ]; then
  if git rev-parse --verify --quiet refs/remotes/origin/main >/dev/null; then
    export FALLOW_AUDIT_BASE=origin/main
  else
    export FALLOW_AUDIT_BASE=main
  fi
fi
exec fallow audit --format json --quiet --explain "$@"
