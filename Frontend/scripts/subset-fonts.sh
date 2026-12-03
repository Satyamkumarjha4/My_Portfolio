#!/usr/bin/env bash
# Rebuilds the two self-hosted fonts in src/assets/fonts/ from the Fontsource packages.
#
#   Archivo         weight 400-800, width 100-125%  (the stretched headings use 118-125%)
#   JetBrains Mono  weight 400-500
#
# Both keep Basic Latin, Latin-1, typographic punctuation (– — ‘ ’ “ ” • …), ↑ ↓ and the minus
# sign. The arrows ← → ↗ are not in these fonts' Latin files; the site draws ↗ as an SVG.
#
# Needs npm and fonttools with brotli (pip install fonttools brotli).
set -euo pipefail

out="$(cd "$(dirname "$0")/.." && pwd)/src/assets/fonts"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"

npm pack --silent @fontsource-variable/archivo@5.3.0 @fontsource-variable/jetbrains-mono@5.3.0 >/dev/null
for f in *.tgz; do mkdir "${f%.tgz}" && tar -xzf "$f" -C "${f%.tgz}"; done

unicodes="U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+2010-2027,U+2030-203A,U+2190-2199,U+2212"

fonttools varLib.instancer -q -o archivo.ttf \
  fontsource-variable-archivo-5.3.0/package/files/archivo-latin-wdth-normal.woff2 wght=400:800 wdth=100:125
fonttools varLib.instancer -q -o mono.ttf \
  fontsource-variable-jetbrains-mono-5.3.0/package/files/jetbrains-mono-latin-wght-normal.woff2 wght=400:500

pyftsubset archivo.ttf --unicodes="$unicodes" --layout-features+=tnum --flavor=woff2 \
  --output-file="$out/archivo-latin-var.woff2"
pyftsubset mono.ttf --unicodes="$unicodes" --flavor=woff2 \
  --output-file="$out/jetbrains-mono-latin-var.woff2"

ls -l "$out"
