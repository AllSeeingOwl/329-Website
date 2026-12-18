#!/usr/bin/env bash
# Builds a Team Rabbit off-air tape (see docs/audio/BOOTLEG_PLAN.md) from a lines file.
#
#   build-tape.sh <lines.tsv> <output.mp3> [title]
#
# <lines.tsv> is the format oss-voice.py reads. Every REDACT segment becomes a drop-out: static,
# then the relay voice saying "Redacted by MLTK." The tape opens with the relay voice's
# synthetic-reconstruction notice over a glitch burst. No broadcast sound effects are added:
# a transcript doesn't have any.
#
# Needs ffmpeg, python3 with kokoro-onnx and soundfile, and $KOKORO_DIR (see oss-voice.py).
# $PYTHON picks the interpreter (default python3).
set -euo pipefail
LINES=$(realpath "$1"); OUTFILE=$(realpath -m "$2"); TITLE=${3:-"Off-air tape"}
TOOLS=$(cd "$(dirname "$0")" && pwd)
PY=${PYTHON:-python3}
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT; cd "$B"
SR=44100
FF="ffmpeg -nostdin -hide_banner -loglevel error -y"
RELAY_VOICE=af_sky  # flat, clearly synthetic; never a cast voice

# --- the relay voice's own lines ---
printf 'notice\t%s\t0.95\t%s\nredacted\t%s\t0.95\t%s\n' \
  "$RELAY_VOICE" "Team Rabbit relay. Synthetic reconstruction of an M.L.T.K. broadcast log. Voices generated from transcript." \
  "$RELAY_VOICE" "Redacted by M.L.T.K." > relay.tsv
"$PY" -I "$TOOLS/oss-voice.py" relay.tsv raw >/dev/null
mapfile -t ORDER < <("$PY" -I "$TOOLS/oss-voice.py" "$LINES" raw)

# --- level every segment the same way as the broadcast builds (~-20 dB mean, peak <= -1.5) ---
level() {
  local v m x g
  v=$(ffmpeg -nostdin -hide_banner -i "$1" -af volumedetect -f null - 2>&1)
  m=$(grep -oP 'mean_volume: \K[-0-9.]+' <<<"$v"); x=$(grep -oP 'max_volume: \K[-0-9.]+' <<<"$v")
  g=$(python3 -c "print(round(min(-20 - ($m), -1.5 - ($x)), 2))")
  $FF -i "$1" -af "volume=${g}dB" -ar $SR -ac 1 -c:a pcm_s16le "$2"
}
for f in raw/*.wav; do level "$f" "lv_$(basename "$f")"; done

# --- pieces ---
# Team Rabbit glitch burst under the notice
$FF -f lavfi -i "anoisesrc=c=white:a=0.6:d=1.2:r=$SR" -af "acrusher=bits=3:mode=log:aa=1,tremolo=f=31:d=1,highpass=f=700,afade=t=out:st=0.7:d=0.5,volume=0.5" glitch.wav
$FF -i glitch.wav -i lv_notice.wav -filter_complex "[1]adelay=500[n];[0][n]amix=inputs=2:normalize=0:duration=longest" notice.wav
# redaction: two seconds of harsh static, then the relay voice
$FF -f lavfi -i "anoisesrc=c=white:a=0.5:d=2:r=$SR" -af "highpass=f=900,lowpass=f=7000,tremolo=f=13:d=0.7,afade=t=in:d=0.03,afade=t=out:st=1.8:d=0.2" static.wav
$FF -f lavfi -i "anullsrc=r=$SR:cl=mono" -t 0.35 gap.wav
$FF -f lavfi -i "anullsrc=r=$SR:cl=mono" -t 0.8 lead.wav
$FF -f lavfi -i "anullsrc=r=$SR:cl=mono" -t 0.15 tick.wav

# --- running order: notice, then each segment; REDACT becomes static + "Redacted by MLTK." ---
{
  echo "file 'lead.wav'"; echo "file 'notice.wav'"; echo "file 'lead.wav'"
  for s in "${ORDER[@]}"; do
    if [ "$s" = REDACT ]; then
      echo "file 'static.wav'"; echo "file 'tick.wav'"; echo "file 'lv_redacted.wav'"
    else
      echo "file 'lv_$s.wav'"
    fi
    echo "file 'gap.wav'"
  done
  echo "file 'lead.wav'"
} > order.txt
$FF -f concat -safe 0 -i order.txt -c pcm_s16le dry.wav
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 dry.wav)

# --- tape treatment: dub-generation EQ, wow and flutter, saturation, hiss, two dropouts ---
$FF -i dry.wav -af "highpass=f=90,lowpass=f=6500,vibrato=f=0.6:d=0.08,vibrato=f=7:d=0.03,acompressor=threshold=-18dB:ratio=3,asoftclip=type=tanh,volume='if(between(t,${DUR}*0.31,${DUR}*0.31+0.18)+between(t,${DUR}*0.72,${DUR}*0.72+0.12),0.25,1)':eval=frame" tape.wav
$FF -f lavfi -i "anoisesrc=c=pink:a=0.018:d=$DUR:r=$SR" -f lavfi -i "anoisesrc=c=brown:a=0.03:d=$DUR:r=$SR" \
  -filter_complex "[0][1]amix=inputs=2:normalize=0,highpass=f=60,lowpass=f=9000" hiss.wav

$FF -i hiss.wav -i tape.wav -filter_complex \
  "[0][1]amix=inputs=2:normalize=0:duration=longest,afade=t=in:d=0.3,afade=t=out:st=$(echo "$DUR - 0.6" | bc):d=0.6,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false" \
  -ar $SR -ac 1 -c:a libmp3lame -b:a 128k -id3v2_version 3 \
  -metadata title="$TITLE" -metadata artist="Team Rabbit" \
  -metadata comment="Synthetic reconstruction from MLTK broadcast log" \
  "$OUTFILE"
echo "wrote $OUTFILE ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUTFILE") s)"
