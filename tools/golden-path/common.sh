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

# Cloudflare answers 403 to GitHub's machines on oore.build. There, take the
# same files from the address behind it, and name the newest release, since the
# installer cannot ask releases.oore.build for it.
site=https://oore.build
if ! curl -fsS -o /dev/null "$site/install"; then
  site=https://oore.pages.dev
  OORE_VERSION="$(curl -fsS https://api.github.com/repos/oore-ci/oore.build/releases/latest | jq -r .tag_name)"
  export OORE_VERSION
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

install_browser() {
  npm install --silent --no-save --prefix /tmp/golden-path playwright@1.63.0
  export NODE_PATH=/tmp/golden-path/node_modules
  "$NODE_PATH/.bin/playwright" install chromium >/dev/null
}
