#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
version="${1:-2.0.2-beta}"
stage="$(mktemp -d)"
out="$root/webdoka-modern-${version}.zip"

mkdir -p "$stage/skins/webdoka_modern" "$stage/plugins/webdoka_modern"
cp -R "$root/skin/." "$stage/skins/webdoka_modern/"
cp "$root"/*.php "$root"/*.js "$root"/*.css "$stage/plugins/webdoka_modern/"
cp -R "$root/localization" "$root/search_view" "$stage/plugins/webdoka_modern/"
cp "$root/README.md" "$root/LICENSE.md" "$stage/"
cp -R "$root/docs" "$stage/"

rm -f "$out"
(
  cd "$stage"
  zip -qr "$out" .
)
rm -rf "$stage"
echo "$out"
