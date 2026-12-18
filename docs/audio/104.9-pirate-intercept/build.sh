#!/usr/bin/env bash
# Builds the 104.9 pirate intercept (104_9_PIRATE_INTERCEPT.mp3) from five ElevenLabs takes,
# one per transcript line in src/radioUnlock.ts.
#
#   build.sh <takes dir> <output.mp3>
#
# <takes dir> holds 1_alan.mp3, 2_ollie.mp3, 3_alan.mp3, 4_ollie.mp3 and 5_captain.mp3.
set -euo pipefail
R=$(cd "$1" && pwd); OUTFILE=$(realpath -m "$2")
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT; cd "$B"
SR=44100
FF="ffmpeg -nostdin -hide_banner -loglevel error -y"

# --- level every take to the same loudness first (takes from different sessions differ by
# several dB, and the radio compressor alone does not even them out) ---
level() {  # level <in.mp3> <out.wav>: ~-20 dB mean, peak no higher than -1.5 dBFS
  local v m x g
  v=$(ffmpeg -nostdin -hide_banner -i "$1" -af volumedetect -f null - 2>&1)
  m=$(grep -oP 'mean_volume: \K[-0-9.]+' <<<"$v"); x=$(grep -oP 'max_volume: \K[-0-9.]+' <<<"$v")
  g=$(python3 -c "print(round(min(-20 - ($m), -1.5 - ($x)), 2))")
  $FF -i "$1" -af "volume=${g}dB" -ar $SR -ac 1 -c:a pcm_s16le "$2"
}
for f in 1_alan 2_ollie 3_alan 4_ollie 5_captain; do level "$R/$f.mp3" "in_$f.wav"; done

# --- voices: AM-radio band, squashed, a little grit ---
radio="highpass=f=320,lowpass=f=3400,acompressor=threshold=-20dB:ratio=6:attack=5:release=80,volume=2,asoftclip=type=tanh,aformat=sample_rates=$SR:channel_layouts=mono"
for f in 1_alan 2_ollie 3_alan 4_ollie; do
  $FF -i "in_$f.wav" -af "$radio" "$f.wav"
done
# Captain: further away, bleeding in from the prime-time serial (narrower band, flanged, echo)
$FF -i in_5_captain.wav -af "highpass=f=500,lowpass=f=2600,flanger=delay=2:depth=3:speed=0.4,aecho=0.8:0.6:60:0.3,acompressor=threshold=-22dB:ratio=8,volume=2.5,asoftclip=type=tanh,aformat=sample_rates=$SR:channel_layouts=mono" 5_captain.wav

# --- static and tones ---
# short crackle between speakers
$FF -f lavfi -i "anoisesrc=c=white:a=0.5:d=0.45:r=$SR" -af "highpass=f=1200,lowpass=f=6000,tremolo=f=23:d=0.9,afade=t=in:d=0.05,afade=t=out:st=0.3:d=0.15" crackle.wav
# tuning sweep: noise + a whistle sliding down onto the station
$FF -f lavfi -i "anoisesrc=c=pink:a=0.6:d=3:r=$SR" -f lavfi -i "aevalsrc='0.25*sin(2*PI*(2400*t-350*t*t))':d=3:s=$SR" \
  -filter_complex "[0]highpass=f=400,lowpass=f=5000,tremolo=f=7:d=0.8[n];[1]volume=1[w];[n][w]amix=inputs=2:normalize=0,afade=t=out:st=2.4:d=0.6" tune.wav
# glitch burst before the captain's bleed
$FF -f lavfi -i "anoisesrc=c=white:a=0.8:d=0.9:r=$SR" -af "acrusher=bits=4:mode=log:aa=1,tremolo=f=40:d=1,highpass=f=600,afade=t=out:st=0.6:d=0.3" glitch.wav
# relay-clearance tones: three short beeps, then a long one
$FF -f lavfi -i "aevalsrc='0.35*sin(2*PI*1049*t)*(lt(mod(t,0.3),0.12)*lt(t,0.9)+gte(t,1.1)*lt(t,1.7))':d=2:s=$SR" -af "lowpass=f=3000" tones.wav
# silences
$FF -f lavfi -i "anullsrc=r=$SR:cl=mono" -t 0.25 gap.wav

# --- running order ---
printf "file '%s'\n" tune.wav 1_alan.wav crackle.wav 2_ollie.wav crackle.wav 3_alan.wav crackle.wav 4_ollie.wav gap.wav glitch.wav 5_captain.wav glitch.wav tones.wav > order.txt
$FF -f concat -safe 0 -i order.txt -c pcm_s16le voice_bed.wav
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 voice_bed.wav)

# --- background: tape hiss + 50 Hz mains hum under everything, fade out at the end ---
TOTAL=$(echo "$DUR + 1.5" | bc)
$FF -f lavfi -i "anoisesrc=c=brown:a=0.04:d=$TOTAL:r=$SR" -f lavfi -i "anoisesrc=c=white:a=0.012:d=$TOTAL:r=$SR" \
  -f lavfi -i "aevalsrc='0.015*sin(2*PI*50*t)+0.008*sin(2*PI*150*t)':d=$TOTAL:s=$SR" \
  -filter_complex "[0][1][2]amix=inputs=3:normalize=0,lowpass=f=7000" bed.wav

$FF -i bed.wav -i voice_bed.wav -filter_complex \
  "[1]apad=pad_dur=1.5[v];[0][v]amix=inputs=2:normalize=0:duration=first,afade=t=out:st=$(echo "$TOTAL - 1.2" | bc):d=1.2,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.68:level=false" \
  -ar $SR -ac 1 -c:a libmp3lame -b:a 128k -id3v2_version 3 \
  -metadata title="104.9 FM // Four Corners Radio // Intercept" -metadata artist="Four Corners Radio" \
  "$OUTFILE"
ffprobe -v error -show_entries format=duration,size,bit_rate -of default=nw=1 "$OUTFILE"
