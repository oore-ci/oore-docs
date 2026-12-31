#!/usr/bin/env bash
# Materialize the files Astro expects. Never run code from the core checkout.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -n "${CONTRACTS_DIR:-}" ]]; then
  [[ -z "${CORE_DIR:-}" ]] || { echo "Choose either CONTRACTS_DIR or CORE_DIR" >&2; exit 1; }
  contracts="$CONTRACTS_DIR"
  echo "Reading preview contracts from $contracts"
elif [[ -n "${CORE_DIR:-}" ]]; then
  contracts="$CORE_DIR/contracts"
  echo "Reading local contracts from $contracts"
else
  sha="$(cat tools/core.commit)"
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid tools/core.commit" >&2; exit 1; }
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  git init -q "$tmp"
  git -C "$tmp" fetch --quiet --depth=1 --no-tags https://github.com/karyalabs/oore.git "$sha"
  test "$(git -C "$tmp" rev-parse FETCH_HEAD)" = "$sha"
  git -C "$tmp" checkout --quiet FETCH_HEAD -- contracts
  contracts="$tmp/contracts"
  echo "Reading core contracts at $sha"
fi

stage() {
  local src="$contracts/$1" dst="$2"
  [[ -f "$src" && ! -L "$src" && ! -L "$dst" ]] || {
    echo "Missing contract or unexpected symlink: $1 -> $dst" >&2
    exit 1
  }
  mkdir -p "$(dirname "$dst")"
  if ! cmp -s "$src" "$dst"; then
    cp "$src" "$dst"
  fi
}

stage openapi.json public/openapi.json
stage schema/oore-yaml-v2.json public/schema/oore-yaml-v2.json
stage cli/commands.mdx content/docs/reference/cli/commands.mdx
stage reference/errors.mdx 'content/docs/reference/(product-values)/errors.mdx'
stage reference/oore-yaml-v2.mdx content/docs/reference/config/oore-yaml-v2.mdx
stage reference/webhooks.mdx content/docs/reference/webhooks.mdx
