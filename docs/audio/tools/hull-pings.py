#!/usr/bin/env python3
"""Asteroid-belt hull pings for the Captain Overhere click puzzle.

    hull-pings.py <pattern> <out.wav> [seed]

<pattern> is a string of digits, e.g. "1049". Each digit becomes one group of bright metallic
"tinks" (debris pinging off the hull), like pulses on a rotary phone dial: 1 = one ping,
9 = nine pings, 0 = ten pings. Groups are separated by a longer pause. Timing, pitch and
loudness vary a little so the pings sound like random impacts, not a metronome.

Decoys (low thuds and hull creaks) fall between and around the groups. They have a different
sound, so a careful listener can tell them apart; only the bright tinks count.

Prints the length of the WAV in seconds. The pattern is the puzzle answer: pass it at build
time and never commit the real one to the public repository.
"""
import sys
import wave

import numpy as np

SR = 44100
pattern, out = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(int(sys.argv[3]) if len(sys.argv) > 3 else 329)
if not pattern.isdigit():
    sys.exit("pattern must be digits, e.g. 1049")


def tink(gain, pitch):
    """A small metallic impact: inharmonic partials with a fast decay."""
    d = 0.35
    t = np.arange(int(d * SR)) / SR
    partials = [(1.0, 1.0, 38), (2.76, 0.55, 55), (5.40, 0.30, 80)]
    s = sum(a * np.sin(2 * np.pi * pitch * r * t) * np.exp(-k * t) for r, a, k in partials)
    s[: int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return gain * s / 1.85


def thud(gain):
    """Decoy: a dull low knock against the hull."""
    d = 0.4
    t = np.arange(int(d * SR)) / SR
    f = 70 + 30 * rng.random()
    s = np.sin(2 * np.pi * f * t * (1 - 0.4 * t)) * np.exp(-14 * t)
    noise = np.convolve(rng.standard_normal(len(t)), np.ones(40) / 40, "same") * np.exp(-25 * t)
    return gain * (0.8 * s + 0.5 * noise)


def creak(gain):
    """Decoy: a slow strained creak of the hull."""
    d = 0.7 + 0.3 * rng.random()
    t = np.arange(int(d * SR)) / SR
    f = 180 + 60 * rng.random() + 40 * np.sin(2 * np.pi * 1.3 * t)
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t))
    env = np.sin(np.pi * t / d) ** 2
    return gain * 0.25 * s * env


events = []  # (time, sound)
t = 0.0
for i, ch in enumerate(pattern):
    n = 10 if ch == "0" else int(ch)
    for _ in range(n):
        events.append((t, tink(0.75 + 0.25 * rng.random(), 2300 * (0.9 + 0.2 * rng.random()))))
        t += 0.24 + 0.14 * rng.random()  # uneven spacing inside a group
    t += 0.2
    if i < len(pattern) - 1:  # a decoy in most gaps, then the longer pause
        if rng.random() < 0.8:
            make = thud if rng.random() < 0.6 else creak
            events.append((t + 0.15, make(0.5 + 0.3 * rng.random())))
        t += 1.0 + 0.4 * rng.random()
# a couple of decoys before the first group and after the last
events.append((-0.9, thud(0.6)))
events.append((t + 0.4, creak(0.6)))

start = min(e[0] for e in events)
length = max(e[0] - start + len(e[1]) / SR for e in events) + 0.1
buf = np.zeros(int(length * SR))
for at, s in events:
    i = int((at - start) * SR)
    buf[i : i + len(s)] += s
buf = np.clip(buf * 0.8, -1, 1)
with wave.open(out, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((buf * 32767).astype("<i2").tobytes())
# first ping's offset into the file, then the file length
print(f"{-start:.3f} {length:.3f}")
