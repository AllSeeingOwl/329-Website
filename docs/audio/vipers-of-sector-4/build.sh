#!/usr/bin/env bash
# Mixes "Captain Overhere Vs. The Vipers of Sector 4" (pilot sketch) from per-line clips.
#
#   build.sh <clips dir> <output.mp3>
#
# <clips dir> is the output of ../tools/cut-lines.sh run on cuts.txt (alan1.wav, jake1.wav, ...).
# Every sound effect is synthesised here with ffmpeg; nothing else is needed.
set -euo pipefail
C=$(cd "$1" && pwd); OUTFILE=$(realpath -m "$2")
B=$(mktemp -d); trap 'rm -rf "$B"' EXIT; cd "$B"
SR=44100; FF="ffmpeg -nostdin -hide_banner -loglevel error -y"
fmt="aformat=sample_rates=$SR:channel_layouts=mono"

# Asteroid-belt Foley clicks. The count is the puzzle answer, which is not decided yet:
# set it when it is. Keep the real answer out of this public repo if it must stay secret.
CLICKS=${CLICKS:-7}

# ---- per-character treatment (clips arrive levelled to the same loudness) ----
for i in 1 2 3; do $FF -i $C/alan$i.wav  -af "highpass=f=120,acompressor=threshold=-20dB:ratio=4,volume=1.6,$fmt" alan$i.wav; done
for i in 1 2 3; do $FF -i $C/avery$i.wav -af "aecho=0.8:0.9:7|13:0.45|0.3,highpass=f=200,lowpass=f=5000,volume=1.3,$fmt" avery$i.wav; done  # metallic ship's computer
for i in 1 2 3; do $FF -i $C/jake$i.wav  -af "highpass=f=100,$fmt" jake$i.wav; done
for i in 1 2;   do $FF -i $C/ollie$i.wav -af "highpass=f=100,$fmt" ollie$i.wav; done
for i in 1 2 3 4; do $FF -i $C/mars$i.wav -af "highpass=f=350,lowpass=f=4000,volume=1.3,asoftclip=type=tanh,$fmt" mars$i.wav; done  # megaphone-ish
for i in 1 2 3; do  # Kit & Kat: two separate voices trading halves of each line
  $FF -i $C/rhonda$i.wav -af "highpass=f=150,$fmt" rhonda$i.wav
  $FF -i $C/wanda$i.wav  -af "highpass=f=150,$fmt" wanda$i.wav
done
# The Captain is cut off mid-word by the cart machine: trim the tail hard
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 jake3.wav); $FF -i jake3.wav -t $(echo "$D-0.1" | bc) jake3cut.wav

# ---- sound effects ----
$FF -f lavfi -i "anoisesrc=c=pink:a=0.5:d=2.5:r=$SR" -f lavfi -i "aevalsrc='0.25*sin(2*PI*(2400*t-400*t*t))':d=2.5:s=$SR" \
  -filter_complex "[0]highpass=f=400,lowpass=f=5000,tremolo=f=7:d=0.8[n];[n][1]amix=inputs=2:normalize=0,afade=t=out:st=1.9:d=0.6,$fmt" tune.wav
# bland easy-listening chord fading out under Alan's first words
$FF -f lavfi -i "aevalsrc='0.06*(sin(2*PI*261.6*t)+sin(2*PI*329.6*t)+sin(2*PI*392*t))*(1+0.2*sin(2*PI*5*t))':d=4:s=$SR" -af "afade=t=out:st=0.5:d=3.5,$fmt" bland.wav
# fanfare (brassy saw triad up), then a deflating kazoo
$FF -f lavfi -i "aevalsrc='0.18*(2*mod(t*(if(lt(t,0.35),392,if(lt(t,0.7),523,659))),1)-1)*lt(t,1.5)':d=1.5:s=$SR" -af "lowpass=f=2500,aecho=0.8:0.5:40:0.3,afade=t=out:st=1.2:d=0.3,$fmt" fanfare.wav
$FF -f lavfi -i "aevalsrc='0.2*sgn(sin(2*PI*(520-160*t)*t+3*sin(2*PI*6*t)))':d=1.4:s=$SR" -af "bandpass=f=900:t=h:w=700,afade=t=out:st=1.1:d=0.3,$fmt" kazoo.wav
# snake hiss swelling, then a giant zipper (bandpass needs t=h: w is Q by default)
$FF -f lavfi -i "anoisesrc=c=white:a=0.35:d=1.6:r=$SR" -af "highpass=f=3500,afade=t=in:d=0.9,afade=t=out:st=1.3:d=0.3,$fmt" hiss.wav
$FF -f lavfi -i "anoisesrc=c=white:a=0.6:d=0.7:r=$SR" -af "tremolo=f=55:d=1,bandpass=f=2500:t=h:w=2000,afade=t=out:st=0.55:d=0.15,$fmt" zipper.wav
# engines, asteroid rumble and the Foley clicks (0.48 s apart, from 2.2 s in)
AD=$(python3 -c "print(max(6.5, 2.2 + $CLICKS*0.48 + 1.5))")
$FF -f lavfi -i "anoisesrc=c=brown:a=0.7:d=$AD:r=$SR" -f lavfi -i "aevalsrc='0.2*(2*mod(t*(45+12*t),1)-1)':d=$AD:s=$SR" \
  -f lavfi -i "aevalsrc='0.9*sin(2*PI*2200*t)*exp(-300*mod(t-2.2,0.48))*gte(t,2.2)*lt(t,2.2+$CLICKS*0.48-0.2)':d=$AD:s=$SR" \
  -filter_complex "[0]lowpass=f=400,volume=1.2[r];[1]lowpass=f=300[e];[r][e]amix=inputs=2:normalize=0,afade=t=in:d=0.8,afade=t=out:st=$(echo "$AD-1" | bc):d=1[bed];[2]highpass=f=800[k];[bed][k]amix=inputs=2:normalize=0,$fmt" asteroids.wav
# cannon backfire
$FF -f lavfi -i "aevalsrc='0.9*sin(2*PI*(120-80*t)*t)*exp(-3*t)':d=1.8:s=$SR" -f lavfi -i "anoisesrc=c=brown:a=0.9:d=1.8:r=$SR" \
  -filter_complex "[1]afade=t=out:st=0.1:d=1.5,lowpass=f=1500[n];[0][n]amix=inputs=2:normalize=0,asoftclip,$fmt" boom.wav
# cart-machine jingle (bright bell arpeggio)
$FF -f lavfi -i "aevalsrc='0.35*sin(2*PI*(if(lt(t,0.18),784,if(lt(t,0.36),988,if(lt(t,0.54),1175,1568))))*t)*exp(-4*mod(t,0.18))':d=1.2:s=$SR" -af "aecho=0.8:0.6:90:0.3,afade=t=out:st=0.9:d=0.3,$fmt" jingle.wav
for g in 0.05 0.15 0.35 0.6 1.0; do $FF -f lavfi -i "anullsrc=r=$SR:cl=mono" -t $g gap$g.wav; done
$FF -i alan1.wav -i bland.wav -filter_complex "[1]volume=0.8[b];[0][b]amix=inputs=2:normalize=0:duration=first" alan1bed.wav

# ---- running order ----
order=(tune alan1bed gap0.35 fanfare kazoo gap0.35 avery1 gap0.35 jake1 gap0.35 ollie1 gap0.35 avery2 gap0.15
  hiss zipper gap0.15 mars1 gap0.15 rhonda1 gap0.05 wanda1 gap0.35 mars2 gap0.15 rhonda2 gap0.05 wanda2 gap0.35
  jake2 gap0.15 ollie2 asteroids avery3 gap0.35 mars3 gap0.15 rhonda3 gap0.05 wanda3 gap0.6
  alan2 gap0.35 mars4 boom jake3cut jingle gap0.35 alan3 gap1.0)
mkdir -p norm; : > order.txt; t=0
for f in "${order[@]}"; do
  [ -f norm/$f.wav ] || $FF -i $f.wav -ar $SR -ac 1 -c:a pcm_s16le norm/$f.wav
  echo "file 'norm/$f.wav'" >> order.txt
  [ "$f" = asteroids ] && printf 'asteroid clicks start at %s\n' "$(python3 -c "t=$t+2.2; print('%d:%05.2f' % divmod(t, 60))")"
  t=$(python3 -c "print($t + $(ffprobe -v error -show_entries format=duration -of csv=p=0 norm/$f.wav))")
done
$FF -f concat -safe 0 -i order.txt -c pcm_s16le show.wav
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 show.wav)

# ---- broadcast chain: tape hiss + mains hum, radio band, levelling ----
$FF -f lavfi -i "anoisesrc=c=brown:a=0.03:d=$DUR:r=$SR" -f lavfi -i "anoisesrc=c=white:a=0.008:d=$DUR:r=$SR" \
  -f lavfi -i "aevalsrc='0.012*sin(2*PI*50*t)+0.006*sin(2*PI*150*t)':d=$DUR:s=$SR" -i show.wav \
  -filter_complex "[3]highpass=f=180,lowpass=f=5500,acompressor=threshold=-18dB:ratio=3:attack=10:release=150[s];[0][1][2][s]amix=inputs=4:normalize=0,afade=t=out:st=$(echo "$DUR-1" | bc):d=1,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false" \
  -ar $SR -ac 1 -c:a libmp3lame -b:a 128k -id3v2_version 3 \
  -metadata title="Captain Overhere Vs. The Vipers of Sector 4 (pilot sketch)" -metadata artist="Four Corners Radio" \
  "$OUTFILE"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$OUTFILE"
