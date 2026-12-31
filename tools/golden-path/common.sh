# Shared by mac.sh and linux.sh.
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]] || {
  echo 'Runs only on a GitHub-hosted machine: it installs services and tools.' >&2
  exit 1
}

stop() {
  echo "$*" >&2
  exit 1
}
step() { printf '\n=== %s\n' "$*"; }
block() { node "$here/block.mjs" "$@"; }
web() { node "$here/web.mjs" "$@"; }

# Cloudflare answers 403 to GitHub's machines on oore.build and
# releases.oore.build. There, take the same files from the addresses behind them.
site=https://oore.build
if ! curl -fsS -o /dev/null "$site/install"; then
  site=https://oore.pages.dev
  export OORE_RELEASE_INDEX_BASE_URL=https://oore-releases.pages.dev
fi

# Runs a page's code block in this shell, as a reader pastes it. A third
# argument replaces the block's text, for one with a placeholder in it.
run() {
  local code
  code="$(block "$1" "$2")"
  code="${3:-$code}"
  printf '$ %s\n' "$code"
  eval "${code//https:\/\/oore.build/$site}"
}

# Settings, secrets, people and tokens, for an update to keep. $1 is the
# command, and what follows its options.
add_settings() {
  printf 'kept-value' | "$@" secret set KEPT_SECRET
  "$@" tester group create --name 'Kept testers' --member tester@example.com
  "$@" token create --name 'Kept token' --role developer --json
}
settings_kept() {
  "$@" secret list | grep KEPT_SECRET
  "$@" tester group list | grep 'Kept testers'
  "$@" token list | grep 'Kept token'
}

install_browser() {
  npm install --silent --no-save --prefix /tmp/golden-path playwright@1.63.0
  export NODE_PATH=/tmp/golden-path/node_modules
  "$NODE_PATH/.bin/playwright" install chromium >/dev/null
}
