#!/usr/bin/env bash
# Re-renders the link preview image (src/app/opengraph-image.jpg) from scripts/share-card.html.
# Needs chromium (or google-chrome) and ImageMagick 7 on PATH, plus network for Google Fonts.
set -euo pipefail

cd "$(dirname "$0")/.."
browser="$(command -v chromium || command -v chromium-browser || command -v google-chrome || true)"
if [[ -z "$browser" ]]; then
  echo "chromium or google-chrome is required" >&2
  exit 1
fi
command -v magick >/dev/null || { echo "ImageMagick 7 (magick) is required" >&2; exit 1; }

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

"$browser" --headless=new --hide-scrollbars --window-size=1200,630 \
  --virtual-time-budget=10000 --screenshot="$tmp/share-card.png" \
  "file://$PWD/scripts/share-card.html" 2>/dev/null
magick "$tmp/share-card.png" -strip -interlace Plane -sampling-factor 4:2:0 \
  -quality 82 src/app/opengraph-image.jpg

size=$(wc -c < src/app/opengraph-image.jpg)
echo "src/app/opengraph-image.jpg: $((size / 1024)) KB"
if (( size >= 300 * 1024 )); then
  echo "Over the 300 KB budget (WhatsApp skips large previews): lower -quality." >&2
  exit 1
fi
echo "Check that src/app/opengraph-image.alt.txt still describes the card."
