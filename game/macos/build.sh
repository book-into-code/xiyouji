#!/bin/sh
# Build a local, ad-hoc signed app in a new directory. No installation or model calls.
set -eu
if [ "$#" -ne 1 ] || [ -e "$1" ] || [ -L "$1" ]; then
  echo 'Usage: sh game/macos/build.sh /path/to/a/new-directory' >&2
  exit 64
fi
here=$(cd "$(dirname "$0")" && pwd)
revision=b2fc3fd5eac3687d4e651f9e96a80ddb2fcb2976
for command in git node npm rustup xcodegen xcodebuild; do
  command -v "$command" >/dev/null || { echo "Missing $command" >&2; exit 1; }
done
mkdir -- "$1"
cd "$1"
git init --quiet
git remote add origin https://github.com/meshy-dev/ThreeRT.git
git fetch --depth 1 --no-tags origin "$revision"
git checkout --detach "$revision"
git apply --check "$here/ThreeRT.patch"
git apply "$here/ThreeRT.patch"
npm ci
npm --prefix android ci
node macos/build.ts --version 0.6.0
sh "$here/preview.sh" "$PWD"
