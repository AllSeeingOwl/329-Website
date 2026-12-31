#!/usr/bin/env bash
# Voices MLTK's lines for the orientation tape: one treated WAV per script line (a1.wav ... b8.wav),
# each passed between three voices so no one can tell which is MLTK.
#
#   build-mltk-voice.sh <out dir>
#
# Needs ffmpeg and what ../tools/oss-voice.py needs ($KOKORO_DIR; $PYTHON picks the interpreter).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; OUT=$(cd "$1" && pwd)
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT; cd "$B"
FF="ffmpeg -nostdin -hide_banner -loglevel error -y"
"${PYTHON:-python3}" -I "$HERE/../tools/oss-voice.py" "$HERE/mltk-lines.tsv" raw > names

# Trim the silence round every part and bring all three voices to one level.
trim="silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02"
while read -r n; do
  $FF -i "raw/$n.wav" -af "$trim,areverse,$trim,areverse" t.wav
  m=$(ffmpeg -nostdin -hide_banner -i t.wav -af volumedetect -f null - 2>&1 | grep -oP 'mean_volume: \K[-0-9.]+')
  $FF -i t.wav -af "volume=$(python3 -c "print(-20 - ($m))")dB,alimiter=limit=0.84:level=false" -ar 44100 -ac 1 "$n.wav"
done < names

# Parts follow each other closely, a little longer after a full stop, so it stays one announcement.
$FF -f lavfi -i "anullsrc=r=44100:cl=mono" -t 0.07 short.wav
$FF -f lavfi -i "anullsrc=r=44100:cl=mono" -t 0.38 long.wav
for line in $(cut -d- -f1 names | uniq); do
  : > order.txt
  for part in $(grep "^$line-" names | cut -d- -f1,2 | uniq); do
    takes=("$part"-*.wav); in=(); for t in "${takes[@]}"; do in+=(-i "$t"); done
    $FF "${in[@]}" -filter_complex "amix=inputs=${#takes[@]}:normalize=0:duration=longest,volume=$([ ${#takes[@]} -gt 1 ] && echo 0.65 || echo 1)" "$part.wav"
    echo "file '$part.wav'" >> order.txt
    if grep -m1 -P "^$part-" "$HERE/mltk-lines.tsv" | grep -q '[.:]$'; then echo "file 'long.wav'"; else echo "file 'short.wav'"; fi >> order.txt
  done
  # One shared tape treatment glues the voices together: pitched down, narrow band, slow wow.
  $FF -f concat -safe 0 -i order.txt -af "asetrate=44100*0.89,aresample=44100,atempo=1.06,highpass=f=250,lowpass=f=4200,vibrato=f=0.7:d=0.06,acompressor=threshold=-18dB:ratio=4,asoftclip=type=tanh" -ar 44100 -ac 1 "$OUT/$line.wav"
done
