#!/bin/bash
set -euo pipefail

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

cd "$(dirname "$0")/.."
mode=${1:---install}
case "$mode" in
  --check|--build-only|--install) ;;
  *) fail "Usage: $0 [--check|--build-only|--install]" ;;
esac
[[ $# -le 1 && $(uname -s) == Darwin ]] || fail 'Run on macOS with at most one option.'
[[ $EUID != 0 ]] || fail 'Run as the owner of the signing certificate, without sudo.'
unset ELECTRON_RUN_AS_NODE CSC_LINK CSC_KEY_PASSWORD
node_major=$(cat .nvmrc)
export PATH="$HOME/.local/share/mise/installs/node/$node_major/bin:/opt/homebrew/bin:$PATH"
[[ $(node -p 'process.versions.node.split(".")[0]') == "$node_major" ]] || fail "Install Node.js $node_major."
bun_version=$(node -p 'require("./package.json").packageManager.split("@")[1]')
export PATH="$PWD/.openbot-build/tools/bun-$bun_version/bin:$PATH"
[[ $(bun --version) == "$bun_version" ]] || fail "Install Bun $bun_version."

destination=/Applications/OpenBot.app
output="$PWD/.openbot-build/mac-local"
case $(node -p 'process.arch') in
  arm64) app="$output/mac-arm64/OpenBot.app" ;;
  x64) app="$output/mac/OpenBot.app" ;;
  *) fail 'Unsupported Mac architecture.' ;;
esac

check_destination() {
  [[ -w /Applications && ! -L $destination ]] || fail "Cannot safely replace $destination."
  if [[ -e $destination ]]; then
    local plist="$destination/Contents/Info.plist"
    [[ $(plutil -extract CFBundleIdentifier raw "$plist") == app.openbot.desktop ]] || fail 'Unexpected application at the install path.'
    local installed
    installed=$(plutil -extract CFBundleShortVersionString raw "$plist")
    bun -e 'import {isNewerRelease} from "@openbot/contracts/release-version"; if (isNewerRelease(process.argv[1], require("./package.json").version)) process.exit(1)' "$installed" || fail "Cannot upgrade from $installed. Check the installed version and dependencies."
  fi
}

identity=$(security find-identity -v -p codesigning | awk -v wanted="${OPENBOT_SIGNING_SHA1:-}" '
  /"Apple Development: / && (!wanted || $2 == toupper(wanted)) { print $2 }
' | sort -u)
[[ $identity =~ ^[A-F0-9]{40}$ ]] || fail 'Select one valid Apple Development identity with OPENBOT_SIGNING_SHA1. See security find-identity -v -p codesigning.'
team=$(node - "$identity" <<'NODE'
const { execFileSync } = require('node:child_process')
const { X509Certificate } = require('node:crypto')
const chain = execFileSync('security', ['find-certificate', '-a', '-p', '-c', 'Apple Development:'], {encoding: 'utf8'})
for (const pem of chain.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? []) {
  const cert = new X509Certificate(pem)
  if (cert.fingerprint.replaceAll(':', '') === process.argv[2]) {
    console.log(cert.subject.match(/^OU=([A-Z0-9]{10})$/m)?.[1] ?? '')
    break
  }
}
NODE
)
[[ -n $team ]] || fail 'Cannot read the Team ID from the selected certificate.'
echo "Apple Development team $team, Node.js $node_major, Bun $bun_version"
if [[ $mode == --check ]]; then
  node -p 'require.resolve("@electron/osx-sign")' >/dev/null
  check_destination
  echo "Ready to build and install $destination."
  exit 0
fi

bun install --frozen-lockfile
if [[ $mode == --install ]]; then check_destination; fi
bun run package --publish never --config.directories.output="$output"
plist="$app/Contents/Info.plist"
[[ $(plutil -extract CFBundleIdentifier raw "$plist") == app.openbot.desktop ]] || fail 'Unexpected package identifier.'
[[ $(plutil -extract CFBundleShortVersionString raw "$plist") == "$(node -p 'require("./package.json").version')" ]] || fail 'Unexpected package version.'
plutil -replace ElectronTeamID -string "$team" "$plist"
entitlements="$output/development.plist"
cp build/entitlements.mac.plist "$entitlements"
/usr/libexec/PlistBuddy -c 'Delete :com.apple.developer.associated-domains' "$entitlements"
/usr/libexec/PlistBuddy -c 'Delete :com.apple.developer.team-identifier' "$entitlements"

echo 'Signing OpenBot with the local development certificate.'
node --input-type=module - "$app" "$identity" "$entitlements" <<'NODE'
import { signApp } from '@electron/osx-sign'
const [app, identity, entitlements] = process.argv.slice(2)
await signApp({
  app, identity, platform: 'darwin', type: 'development',
  preAutoEntitlements: false, preEmbedProvisioningProfile: false,
  ignore: file => file.includes('/Contents/Resources/cua-driver/'),
  optionsForFile: file => ({
    entitlements: file === app ? entitlements : 'build/entitlements.mac.inherit.plist',
    hardenedRuntime: true, timestamp: 'none',
  }),
})
NODE
codesign --verify --deep --strict "$app"
codesign --verify -R="certificate leaf = H\"$identity\"" "$app"
echo "Verified $app"
if [[ $mode == --build-only ]]; then exit 0; fi

check_destination
[[ $(stat -f %d "$output") == "$(stat -f %d /Applications)" ]] || fail 'Build and install on the same volume.'
backup=$(mktemp -d "$output/previous.XXXXXXXX")/OpenBot.app
osascript -l JavaScript - "$destination" <<'JXA'
ObjC.import('AppKit')
function run([path]) {
  const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier('app.openbot.desktop').js
  for (const app of apps.filter(item => item.bundleURL.path.js === path)) {
    if (!app.terminate) throw Error('OpenBot declined to quit.')
    for (let retry = 0; retry < 120 && !app.terminated; retry++) delay(0.25)
    if (!app.terminated) throw Error('Quit OpenBot and try again.')
  }
}
JXA

restore_previous() {
  if [[ -d $backup && ! -e $destination ]]; then mv "$backup" "$destination"; fi
}
trap restore_previous EXIT
if [[ -d $destination ]]; then
  echo "Saving the previous app in $backup"
  mv "$destination" "$backup"
fi
mv "$app" "$destination"
echo "Installed $destination"
