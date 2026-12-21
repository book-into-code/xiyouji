#!/bin/sh
# Copy a development build without registering it as the user's regular ThreeRT installation.
set -eu
if [ "$#" -ne 1 ]; then
  echo 'Usage: sh preview.sh /path/to/patched-ThreeRT-repository' >&2
  exit 64
fi
root=$(cd "$1" && pwd)
build="$root/macos/build"
source_app="$build/ThreeRT.app"
dest="$build/ThreeRT Remix.app"
if [ ! -f "$root/macos/ThreeRT/WebPlayer.swift" ] || [ ! -d "$source_app" ] || [ -e "$dest" ]; then
  echo 'Build the patched app first. An existing ThreeRT Remix.app will not be replaced.' >&2
  exit 1
fi
scratch=$(mktemp -d "$build/remix.XXXXXX")
trap 'rm -rf "$scratch"' EXIT
app="$scratch/ThreeRT Remix.app"
ditto "$source_app" "$app"
plist="$app/Contents/Info.plist"
/usr/libexec/PlistBuddy \
  -c 'Set :CFBundleIdentifier io.github.pocket-nexus.threert-remix' \
  -c 'Set :CFBundleName ThreeRT Remix' \
  -c 'Set :CFBundleDisplayName ThreeRT Remix' \
  -c 'Add :ThreeRTPreview bool true' \
  -c 'Delete :CFBundleURLTypes:0:CFBundleURLSchemes' \
  -c 'Add :CFBundleURLTypes:0:CFBundleURLSchemes array' \
  -c 'Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string threert-remix' \
  -c 'Set :SUEnableAutomaticChecks false' "$plist"
codesign --force --sign - --entitlements "$root/macos/ThreeRT/ThreeRT.entitlements" "$app"
codesign --verify --strict "$app"
mv "$app" "$dest"
printf 'Built %s\n' "$dest"
