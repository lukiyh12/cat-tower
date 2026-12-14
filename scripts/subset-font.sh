#!/bin/sh
# Regenerates fonts/jua-subset.woff2 from Jua-Regular.ttf (SIL OFL, google/fonts) with only the glyphs the game uses.
# Usage: scripts/subset-font.sh path/to/Jua-Regular.ttf   (needs: pip install fonttools brotli)
set -e
cd "$(dirname "$0")/.."
TEXT=$(cat index.html src/*.js src/*.css | tr -d '\n')
python3 -m fontTools.subset "$1" --output-file=fonts/jua-subset.woff2 --flavor=woff2 \
  --text="$TEXT 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!?.,:;·×∞★♥−+-→←▲()/%'" --layout-features='*'
