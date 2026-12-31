#!/usr/bin/env bash
# Follows "Run Oore in Docker" and "Add a Linux runner" on a Linux machine that
# has never had Oore, until both runners are online. Commands come out of the
# pages themselves (block.mjs) and the web app is used by the labels the pages
# name (web.mjs).
#
# It installs a system service, so run it only on a throwaway machine:
# .github/workflows/golden-path.yml uses a GitHub-hosted one.
#
# Not covered: adding an app, because a container takes code only from GitHub or
# GitLab, which need an account. mac.sh builds one from a folder.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/common.sh"
[[ "$(uname -s)" == Linux ]] || stop 'Runs only on Linux.'

step 'start/docker'
mkdir -p ~/oore && cd ~/oore
run start/docker.mdx '-fsSLO https://oore.build/compose.yaml' | tee /tmp/up.txt
install_browser
web setup "$(grep -o 'http://localhost:4173/setup#[^ ]*' /tmp/up.txt | tail -1 | tr -d '\r')"

step 'The Android builder joins by itself'
for _ in $(seq 60); do
  docker compose logs android | grep -q "Starting runner 'Docker'" && break
  sleep 5
done
docker compose logs android | grep "Starting runner 'Docker'"

step 'operate/runners/linux'
run operate/runners/linux.mdx 'apt-get install' >/dev/null
run operate/runners/linux.mdx 'commandlinetools-linux' >/dev/null
run operate/runners/linux.mdx 'export ANDROID_HOME'
run operate/runners/linux.mdx 'sdkmanager "platform-tools"' </dev/null >/dev/null
run operate/runners/linux.mdx 'flutter precache'
# The page shows an example code. Settings > Runners has a real one.
join="$(web runner-join Linux | grep 'oore runner join')"
run operate/runners/linux.mdx 'oore runner join' \
  "$(block operate/runners/linux.mdx 'oore runner join' | head -1)
$join"
systemctl is-active oore-runner.service
~/.oore/bin/oore doctor --platform android
web runners-online 2

step 'Update, and remove the runner again'
run operate/runners/linux.mdx 'oore update'
systemctl is-active oore-runner.service
# A person confirms `oore uninstall`; without a terminal it wants --yes.
remove="$(block operate/runners/linux.mdx 'uninstall-service')"
run operate/runners/linux.mdx 'uninstall-service' \
  "${remove/%oore uninstall/oore uninstall --yes}"

step 'start/docker: sign in again, update and back up'
cd ~/oore
run start/docker.mdx 'docker compose exec oore link' | grep http
run start/docker.mdx 'docker compose pull'
run start/docker.mdx 'tar czf'
test -s oore-data.tgz
tar tzf oore-data.tgz | grep -E 'oore\.db$|encryption\.key$'
run start/docker.mdx 'tar xzf'
run start/docker.mdx 'docker compose exec oore link' | grep http

step 'The path works'
