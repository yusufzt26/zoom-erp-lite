#!/bin/sh
# Sign an unsigned MY ZT build with the MY ZT key and put it on the site as public/myzt.apk.
#   android/sign.sh my-zt-unsigned-<commit>.apk /path/to/myzt-release.jks /path/to/myzt-release.password.txt
# Needs apksigner and zipalign (Ubuntu: apt-get install apksigner zipalign).
set -e
export MYZT_PW
IN="$1"; KS="$2"; PWF="$3"
[ -f "$IN" ] && [ -f "$KS" ] && [ -f "$PWF" ] || { echo "usage: $0 unsigned.apk key.jks password.txt"; exit 1; }
OUT="$(dirname "$0")/../public/myzt.apk"
zipalign -f -p 4 "$IN" /tmp/myzt-aligned.apk
MYZT_PW=$(cat "$PWF") apksigner sign --v4-signing-enabled false --ks "$KS" --ks-key-alias myzt --ks-pass env:MYZT_PW --key-pass env:MYZT_PW --out "$OUT" /tmp/myzt-aligned.apk
apksigner verify --print-certs "$OUT" | head -3
echo "Signed: $OUT"
