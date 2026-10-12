#!/usr/bin/env bash
# Omarchy obsidian-focused-search plugin: full-text search for the /text query.
# Searches the raw file contents, so text inside fenced code blocks (Mermaid
# diagrams included), callouts and canvas nodes is found too.
#
# Rows: Vault path \t Relative path \t First matching line
#
# The matching line has every control character (tabs, newlines, escape
# sequences) replaced with a space, so a note cannot shift columns or emit
# terminal escapes into the row it is displayed in.
#
# One row per matching file (the first hit only). Matching is a literal
# substring, smart-case like the fuzzy search: all-lowercase input ignores
# case, any uppercase letter makes it exact. Hidden directories (.obsidian,
# .trash) and gitignored files are skipped, the same set search.sh lists.
#
# Usage: grep.sh PHRASE VAULT_PATH...

set -uo pipefail

phrase="${1:-}"
shift || true
[[ -n "$phrase" ]] || exit 0

max_rows=500

for vault in "$@"; do
  [[ "$vault" == /* && -d "$vault" ]] || continue
  # An explicit "." keeps rg from reading stdin when it is not a terminal.
  (cd -- "$vault" && rg --json --smart-case --fixed-strings --max-count 1 \
    -g '*.md' -g '*.canvas' -g '*.base' -e "$phrase" -- .) 2>/dev/null |
    jq -r --arg vault "$vault" '
      select(.type == "match" and (.data.path.text // "") != "")
      | [$vault,
         (.data.path.text | ltrimstr("./")),
         ((.data.lines.text // "") | explode
          | map(if . < 32 or . == 127 then 32 else . end) | implode | .[0:400])]
      | join("\t")' 2>/dev/null |
    head -n "$max_rows"
done
exit 0
