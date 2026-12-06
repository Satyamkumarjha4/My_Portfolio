#!/usr/bin/env bash
# Rebuilds the two self-hosted fonts in src/assets/fonts/ from the variable fonts in the Google
# Fonts repository, pinned to one commit and checked against their SHA-256.
#
#   Archivo         weight 400-800, width 100-125%  (the stretched headings use 118-125%)
#   JetBrains Mono  weight 400-500
#
# Both keep Basic Latin, Latin-1, typographic punctuation (– — ‘ ’ “ ” • …), the minus sign and
# the arrows (← ↑ → ↓ and, in JetBrains Mono only, ↗), which the content uses ("Sep 2026 →",
# "intern → developer"). Archivo has no ↗, so the site draws that one as an SVG.
# (The Fontsource packages used before drop every arrow but ↑ and ↓.)
#
# Needs curl, sha256sum and fonttools with brotli (pip install fonttools brotli).
set -euo pipefail

commit="ea38d571f5afd617cab890d5e86377c75ced3e99"
base="https://raw.githubusercontent.com/google/fonts/$commit/ofl"

out="$(cd "$(dirname "$0")/.." && pwd)/src/assets/fonts"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"

curl -sSfL -o archivo-full.ttf "$base/archivo/Archivo%5Bwdth,wght%5D.ttf"
curl -sSfL -o mono-full.ttf "$base/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf"
sha256sum -c - <<'EOF'
0e094a7d3c7c4c25cf1310c4b30014f1dae9332220b1c2c88f4fa996f0b05053  archivo-full.ttf
48715a42ec242c21e9f02692891e147d022299a52e48d5e413e1a942193ffeda  mono-full.ttf
EOF

unicodes="U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+2010-2027,U+2030-203A,U+2190-2199,U+2212"

fonttools varLib.instancer -q -o archivo.ttf archivo-full.ttf wght=400:800 wdth=100:125
fonttools varLib.instancer -q -o mono.ttf mono-full.ttf wght=400:500

# No hinting: browsers on the devices that matter ignore it, and it is most of the file size.
pyftsubset archivo.ttf --unicodes="$unicodes" --layout-features+=tnum --no-hinting --desubroutinize --flavor=woff2 \
  --output-file="$out/archivo-latin-var.woff2"
pyftsubset mono.ttf --unicodes="$unicodes" --no-hinting --desubroutinize --flavor=woff2 \
  --output-file="$out/jetbrains-mono-latin-var.woff2"

ls -l "$out"
