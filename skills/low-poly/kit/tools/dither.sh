#!/bin/sh
# Cuts a photo crop to 24 colours with Floyd-Steinberg dither, the PS1 look's
# palette, and writes a PNG for a piece's textures/ folder. Resize first: a
# texture is 64 to 256 px a side, so the dither reads as texels, not noise.
#   tools/dither.sh in.jpg out.png [size, default 128x128] [colours, default 24]
set -e
IN=$1
OUT=$2
SIZE=${3:-128x128}
COLORS=${4:-24}
magick "$IN" -resize "$SIZE^" -gravity center -extent "$SIZE" -dither FloydSteinberg -colors "$COLORS" -strip "PNG24:$OUT"
echo "wrote $OUT ($SIZE, $COLORS colours)"
