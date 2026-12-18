#!/usr/bin/env python3
"""Voices a lines file with Kokoro (open source, Apache 2.0) for the off-air tapes.

    oss-voice.py <lines.tsv> <out dir>

<lines.tsv> has one segment per line, tab-separated:

    <name>  <voice>  <speed>  <text>

Lines starting with # are comments. A segment named REDACT (any voice, speed or text) is
skipped here: build-tape.sh puts the redaction drop-out in its place. Writes <out dir>/<name>.wav
and prints the segment names in order, one per line, for build-tape.sh.

Needs the kokoro-onnx package and the model files kokoro-v1.0.onnx and voices-v1.0.bin in
$KOKORO_DIR (from the kokoro-onnx GitHub release "model-files-v1.0"). British voices (bf_*,
bm_*) are read with en-gb rules, the rest with en-us.
"""
import os
import sys

import soundfile as sf
from kokoro_onnx import Kokoro


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    lines_path, out_dir = sys.argv[1], sys.argv[2]
    model_dir = os.environ.get("KOKORO_DIR", ".")
    kokoro = Kokoro(
        os.path.join(model_dir, "kokoro-v1.0.onnx"), os.path.join(model_dir, "voices-v1.0.bin")
    )
    os.makedirs(out_dir, exist_ok=True)
    with open(lines_path, encoding="utf-8") as f:
        for raw in f:
            line = raw.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            name, voice, speed, text = line.split("\t", 3)
            if name == "REDACT":
                print("REDACT")
                continue
            lang = "en-gb" if voice[:2] in ("bf", "bm") else "en-us"
            audio, rate = kokoro.create(text, voice=voice, speed=float(speed), lang=lang)
            sf.write(os.path.join(out_dir, f"{name}.wav"), audio, rate)
            print(name)


if __name__ == "__main__":
    main()
