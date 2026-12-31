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
  # Not api.github.com: these machines share its hourly limit.
  latest="$(curl -fsSIL -o /dev/null -w '%{url_effective}' https://github.com/oore-ci/oore.build/releases/latest)"
  OORE_VERSION="${latest##*/}"
  [[ "$OORE_VERSION" == v* ]] || stop "No release version in $latest"
  export OORE_VERSION
fi

# Runs a page's code block in this shell, as a reader pastes it. A third
# argument replaces the block's text, for one with a placeholder in it.
run() {
  local code
  code="$(block "$1" "$2")"
  code="${3:-$code}"
  printf '$ %s\n' "$code"
  code="${code//https:\/\/oore.build/$site}"
  if [[ "$code" == *'docker compose'* ]]; then
    # compose.yaml reads OORE_VERSION too, as an image tag.
    OORE_VERSION='' eval "$code"
  else
    eval "$code"
  fi
}

install_browser() {
  npm install --silent --no-save --prefix /tmp/golden-path playwright@1.63.0
  export NODE_PATH=/tmp/golden-path/node_modules
  "$NODE_PATH/.bin/playwright" install chromium >/dev/null
}
