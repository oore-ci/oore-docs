#!/usr/bin/env bash
# Updates the Mac that mac.sh set up from the newest stable release to the
# channel $1, and checks that nothing was lost and that builds still work.
# Run it after mac.sh, on the same throwaway Mac.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/common.sh"
[[ "$(uname -s)" == Darwin ]] || stop 'Runs only on macOS.'
channel="$1"
app="$HOME/code/my_app"
export PATH="$HOME/.oore/bin:$PATH" OORE_WEB_URL=http://127.0.0.1:4173

step 'An installation in use'
# Update with the CLI that readers have, not with one built from a branch.
[[ ! -e /tmp/released-oore ]] || mv /tmp/released-oore ~/.oore/bin/oore
from="$(oore version)"
echo "$from"
add_settings oore
settings_kept oore

step 'A copy, then the update'
oore backup create --output /tmp/before.tar.gz
oore backup verify --input /tmp/before.tar.gz
if [[ "${UPDATE_IN:-terminal}" == web ]]; then
  # The services look for releases too, and are refused like this machine is.
  if [[ -n "${OORE_RELEASE_INDEX_BASE_URL:-}" ]]; then
    sudo launchctl setenv OORE_RELEASE_INDEX_BASE_URL "$OORE_RELEASE_INDEX_BASE_URL"
    for service in oored oore-web; do
      sudo launchctl kickstart -k "system/build.oore.$service"
    done
    sleep 10
  fi
  web update
else
  run operate/maintain/upgrade.mdx 'oore update --channel alpha' \
    "$(block operate/maintain/upgrade.mdx 'oore update --channel alpha' | sed "s/alpha/$channel/")"
fi
[[ "$(oore version)" != "$from" ]] || stop "Still $from"
oore version
oore status | tee /tmp/status.txt
grep -q '^State:    ready' /tmp/status.txt
web runners-online 1

step 'Nothing was lost'
oore backup create --output /tmp/after.tar.gz
settings_kept oore
oore artifact download "$(oore build artifacts latest --json | jq -r '.artifacts[] | select(.name == "app-release.aab").id')" \
  --output /tmp/again.aab
cmp /tmp/release/app-release.aab /tmp/again.aab
python3 "$here/compare.py" /tmp/before.tar.gz /tmp/after.tar.gz

step 'A signed build with the old key and secret'
perl -pi -e 's/build: (flutter.*)/build: test "\$\{\{ secrets.KEPT_SECRET }}" = kept-value && $1/' "$app/.oore/release-android.yaml"
grep KEPT_SECRET "$app/.oore/release-android.yaml"
git -C "$app" commit -qam 'Read the secret'
oore build run --pipeline 'my_app/Release Android' --wait
oore build artifacts latest | grep 'app-release.aab'
oore doctor

step 'The update works'
