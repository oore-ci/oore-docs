#!/usr/bin/env bash
# Follows "Get started" on a Mac that has never had Oore, from the
# prerequisites to a signed App Bundle and an unsigned iOS build. Commands come
# out of the pages themselves (block.mjs) and the web app is used by the labels
# the pages name (web.mjs).
#
# It installs system services and Android Studio, so run it only on a throwaway
# Mac: .github/workflows/golden-path.yml uses a GitHub-hosted one.
#
# Not covered, because they need an Apple or Google account: iOS signing,
# TestFlight, the App Store and Google Play.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/common.sh"
[[ "$(uname -s)" == Darwin ]] || stop 'Runs only on macOS.'
app="$HOME/code/my_app"

step 'start/prerequisites'
run start/prerequisites.mdx 'uname -s'
run start/prerequisites.mdx 'git clone --branch'
hash -r
brew install --cask android-studio >/dev/null
(yes || true) | flutter doctor --android-licenses >/dev/null
sudo xcodebuild -license accept
run start/prerequisites.mdx 'flutter precache'
run start/prerequisites.mdx 'flutter doctor'

step 'An app to build'
flutter create --platforms android,ios "$app" >/dev/null
git -C "$app" init -q -b main
git -C "$app" config user.name Reader
git -C "$app" config user.email reader@example.com
git -C "$app" add -A
git -C "$app" commit -qm 'First version'

step 'start/install and start/first-run'
run start/install.mdx $'oore.build/install | bash\n'
export PATH="$HOME/.oore/bin:$PATH"
install_browser
# The guided install needs a terminal and a person at the browser.
# Oore opens the setup link, which works once, in Safari. Leave it to web.mjs.
mkdir -p /tmp/no-safari && ln -sf /usr/bin/true /tmp/no-safari/open
guided() { PATH="/tmp/no-safari:$PATH" expect "$here/guided-install.exp" "$here/web.mjs" "$@"; }
if [[ -n "${OORE_CLI:-}" ]]; then
  # A CLI built from a branch, to check a fix before its release. It takes over
  # where the released one stops, as after an update.
  guided || echo "The released CLI stopped with $?"
  mv ~/.oore/bin/oore /tmp/released-oore
  cp "$OORE_CLI" ~/.oore/bin/oore
  guided oore setup | tee /tmp/install.txt
else
  guided | tee /tmp/install.txt
fi
grep -q 'Complete setup is ready' /tmp/install.txt
# The address setup prints. The browser is signed in there, not on localhost.
export OORE_WEB_URL=http://127.0.0.1:4173
grep -q "$OORE_WEB_URL" /tmp/install.txt
oore version
oore status | tee /tmp/status.txt
grep -q '^State:    ready' /tmp/status.txt
grep -q '^Access:   this device (passwordless loopback)' /tmp/status.txt
web runners-online 1
oore login
oore doctor --platform android
run start/ios/first-build.mdx 'oore doctor --platform ios'

step 'start/android/first-build'
web first-build "$app"
oore build watch latest
oore build artifacts latest | tee /tmp/files.txt
grep -q '\.apk ' /tmp/files.txt

step 'start/ios/first-build'
web ios-build my_app
oore build watch latest
oore build artifacts latest | tee /tmp/files.txt
grep -q 'Runner.app.zip' /tmp/files.txt

step 'start/android/release'
mkdir -p /tmp/release && cd /tmp/release
# keytool reads the answers a person types from standard input.
run start/android/release.mdx '"$JAVA_BIN/keytool" -genkeypair' <<'ANSWERS'
upload-secret
upload-secret
Ada Lovelace
Engineering
Example
London
London
GB
yes
ANSWERS
web keystore my_app /tmp/release/upload-keystore.jks upload-secret
mkdir -p "$app/.oore"
block start/android/release.mdx 'android: upload-key' >"$app/.oore/release-android.yaml"
git -C "$app" add -A
git -C "$app" commit -qm 'Add the release pipeline'
web release-build my_app
oore build watch latest
bundle="$(oore build artifacts latest --json | jq -r '.artifacts[] | select(.name == "app-release.aab").id')"
oore artifact download "$bundle" --output app-release.aab
run start/android/release.mdx 'jarsigner" -verify' | tee /tmp/verify.txt
grep -q 'jar verified\.' /tmp/verify.txt
grep -q 'Owner: CN=Ada Lovelace' /tmp/verify.txt

step 'The path works'
