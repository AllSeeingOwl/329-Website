#!/usr/bin/env python3
# Rough pitch (F0) estimate per audio file, by autocorrelation: median and 10th-90th percentile.
# Used to check two voices are far enough apart to tell by ear (the twins sat ~35 Hz apart
# in v3 and sounded alike; ~90 Hz apart in v4 and sounded distinct).
#   python3 pitch.py a.mp3 b.mp3 ...   (needs ffmpeg and numpy)
import sys, subprocess, numpy as np
def f0(path, sr=16000):
    raw = subprocess.run(['ffmpeg','-nostdin','-v','error','-i',path,'-ac','1','-ar',str(sr),'-f','s16le','-'],capture_output=True).stdout
    x = np.frombuffer(raw, np.int16).astype(float)/32768
    n, hop = 1024, 160; out=[]
    lo, hi = sr//400, sr//75          # 75–400 Hz
    for i in range(0, len(x)-n, hop):
        w = x[i:i+n]*np.hanning(n)
        if np.sqrt((w**2).mean()) < 0.01: continue
        ac = np.correlate(w, w, 'full')[n-1:]
        lag = lo + np.argmax(ac[lo:hi])
        if ac[lag] > 0.45*ac[0]: out.append(sr/lag)
    a = np.array(out)
    return np.median(a), np.percentile(a,10), np.percentile(a,90), len(a)
for p in sys.argv[1:]:
    m,l,h,k = f0(p); print(f"{p.split('/')[-1]:<14} median {m:6.1f} Hz   range {l:5.0f}-{h:4.0f}   ({k} frames)")
