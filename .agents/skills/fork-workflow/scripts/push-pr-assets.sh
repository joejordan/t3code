#!/usr/bin/env bash
# Adds PR screenshots to the fork's pr-assets branch without touching the working tree or
# the PR branch. Each run replaces <folder> on that branch and keeps everything else.
#
# Usage (from the repo root): push-pr-assets.sh [--dry-run] <folder> <file>...
# Prints one embeddable URL per file.
set -euo pipefail

dry_run=false
if [[ "${1:-}" == "--dry-run" ]]; then
  dry_run=true
  shift
fi
folder="${1:?folder name required}"
shift
(($# > 0)) || {
  echo "at least one file required" >&2
  exit 2
}

entries=""
for file in "$@"; do
  blob=$(git hash-object -w "$file")
  entries+="100644 blob ${blob}"$'\t'"$(basename "$file")"$'\n'
done
subtree=$(printf "%s" "$entries" | git mktree)

parent_args=()
root_entries=""
if git fetch -q origin pr-assets 2>/dev/null; then
  parent=$(git rev-parse FETCH_HEAD)
  parent_args=(-p "$parent")
  root_entries=$(git ls-tree "$parent" | awk -F'\t' -v f="$folder" '$2 != f')
  [[ -n "$root_entries" ]] && root_entries+=$'\n'
fi
root=$(printf "%s040000 tree %s\t%s\n" "$root_entries" "$subtree" "$folder" | git mktree)
commit=$(git commit-tree "$root" "${parent_args[@]}" -m "Screenshots for ${folder}")

if $dry_run; then
  echo "dry run: would push $commit to pr-assets" >&2
  git ls-tree -r --name-only "$commit" >&2
else
  git push -q origin "$commit:refs/heads/pr-assets"
fi
for file in "$@"; do
  echo "https://github.com/joejordan/t3code/blob/pr-assets/${folder}/$(basename "$file")?raw=true"
done
