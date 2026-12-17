#!/usr/bin/env bash
# Cuts per-character ElevenLabs takes into one WAV per line and levels each line.
#
#   cut-lines.sh <cuts.txt> <takes dir> <clips dir>
#
# <takes dir> holds one MP3 per source take named in cuts.txt (alan.mp3, jake.mp3, ...).
# Each line is cut from 40 ms before its first word, with 20 ms / 50 ms fades, then
# levelled to about -19.5 dB mean without letting its peak go above -1.5 dBFS.
set -euo pipefail
CUTS=$1; TAKES=$2; OUT=$3
mkdir -p "$OUT"
grep -v '^\s*#' "$CUTS" | grep -v '^\s*$' | while read -r clip src a b; do
  a2=$(python3 -c "print(max(0, $a - 0.04))")
  d=$(python3 -c "print($b - $a2)")
  fo=$(python3 -c "print($d - 0.05)")
  # -nostdin: otherwise ffmpeg eats the loop's input and mangles the next line.
  ffmpeg -nostdin -hide_banner -loglevel error -y -ss "$a2" -t "$d" -i "$TAKES/$src.mp3" \
    -af "afade=t=in:d=0.02,afade=t=out:st=$fo:d=0.05" -ar 44100 -ac 1 -c:a pcm_s16le "$OUT/$clip.raw.wav"
  v=$(ffmpeg -nostdin -hide_banner -i "$OUT/$clip.raw.wav" -af volumedetect -f null - 2>&1)
  m=$(grep -oP 'mean_volume: \K[-0-9.]+' <<<"$v"); x=$(grep -oP 'max_volume: \K[-0-9.]+' <<<"$v")
  g=$(python3 -c "print(round(min(-19.5 - ($m), -1.5 - ($x)), 2))")
  ffmpeg -nostdin -hide_banner -loglevel error -y -i "$OUT/$clip.raw.wav" -af "volume=${g}dB" -c:a pcm_s16le "$OUT/$clip.wav"
  rm "$OUT/$clip.raw.wav"
  echo "$clip  gain ${g} dB"
done
