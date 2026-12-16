#!/bin/sh
# usage: sheet.sh <dir-with-jpgs> <out.jpg> [cols]
D="$1"; OUT="$2"; C="${3:-7}"; T=$(mktemp -d); i=0
for f in "$D"/*.jpg; do cp "$f" "$T/$(printf %03d $i).jpg"; i=$((i+1)); done
R=$(( (i + C - 1) / C ))
ffmpeg -v error -y -framerate 1 -i "$T/%03d.jpg" -vf "scale=270:480,tile=${C}x${R}" -frames:v 1 "$OUT"; rm -rf "$T"
