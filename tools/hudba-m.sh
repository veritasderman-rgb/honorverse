#!/bin/sh
# Menší verze hudby pro telefon (-m, 64 kb/s). Spustit po přidání nebo změně skladby.
cd "$(dirname "$0")/../public/audio" || exit 1
for f in hudba-*.mp3; do case $f in *-m.mp3) continue;; esac; ffmpeg -v error -y -i "$f" -map 0:a -map_metadata -1 -c:a libmp3lame -b:a 64k "${f%.mp3}-m.mp3"; done
