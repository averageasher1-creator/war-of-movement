# Cuts the war's sounds out of the recordings listed in audio/SOURCES.md and packs them for shared/sound.js.
#   python tools/make-sfx.py audio/recordings     needs numpy and ffmpeg; writes shared/sfx/war.mp3, band.mp3 and index.json
# A clip is [start, length] in seconds, a tuned hit [pitch, start, length], a held note [pitch, start, loop from, loop to]. After a rebuild raise VER in shared/sound.js. Both files begin with a click at 0.1 s: the game finds it, because browsers disagree about the silence before an mp3.
import functools, glob, json, os, subprocess, sys
import numpy as np
SR, SRC, OUT = 44100, sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shared', 'sfx')
NOTE = {n: i for i, n in enumerate('C Cs D Ds E F Fs G Gs A As B'.split())}

@functools.lru_cache(None)
def load(pattern):
    f = glob.glob(os.path.join(SRC, pattern)); assert len(f) == 1, (pattern, f)
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f[0], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def band(x, lo, hi): # keep lo to hi Hz, with soft edges
    X, f = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 6) / np.sqrt(1 + (f / hi) ** 6), len(x))
def loud(x): # brass blown harder than it was recorded: more of what is above 900 Hz
    X, f = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * (1 + 2.2 * f ** 2 / (f ** 2 + 900 ** 2)), len(x))
def shape(x, peak, fade): # no click at the start, a fade at the end, a set peak
    x = x - x.mean(); n, m = int(.003 * SR), min(len(x), int(fade * SR)); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m) ** 2; return x * peak / np.abs(x).max()
def cut(k, t, d, peak=.9, fade=None, lo=28, hi=16000): a = max(0, int((t - .4) * SR)); x = band(load(f'red/{k}-*.flac')[a:int((t + d + .4) * SR)], lo, hi); x = x[int((t - .008) * SR) - a:int((t + d) * SR) - a]; return shape(x[onset(x):].copy(), peak, fade or d * .55) # from where it is first heard
def seam(x, a, b, w): # x[a:b] goes round without a bump: move b to where the wave fits best, then blend the end into what comes before a
    ref = x[a - w:a]; best = max(range(b - 900, b + 900, 3), key=lambda q: np.dot(ref, x[q - w:q]) / (np.linalg.norm(x[q - w:q]) + 1e-9)); f = np.sin(np.linspace(0, np.pi / 2, w)) ** 2; y = x[:best].copy(); y[-w:] = y[-w:] * (1 - f) + ref * f; return y, best
def level(x, a, amount=.85): # from a on, take out most of the slow swelling, which would pump each time round
    w = int(.16 * SR); k = np.hanning(w); e = np.sqrt(np.convolve(x ** 2, k / k.sum(), 'same')) + 1e-6; g = np.clip((np.median(e[a:]) / e) ** amount, .3, 3.5); g[:a] = g[a]; return x * g
def onset(x): return max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .06)) - int(.006 * SR))

class Pack:
    def __init__(s): s.x = [np.zeros(int(.1 * SR)), np.r_[np.full(40, .9), np.full(40, -.9), np.zeros(int(.1 * SR))]]; s.i = {}; s.n = sum(map(len, s.x))
    def add(s, name, x, *extra): at = s.n / SR; s.x += [x, np.zeros(int(.06 * SR))]; s.n += len(x) + int(.06 * SR); return at
    def clip(s, name, x): s.i.setdefault(name, []).append([round(s.add(name, x), 4), round(len(x) / SR, 4)])
    def note(s, name, pitch, x, hold, tail): # a held note: how it begins, then two seconds that can go round for as long as needed
        x = band(x[onset(x):][:int((hold + tail + 1) * SR)], 28, 15000); x = loud(x) if name in ('horn', 'bone', 'tuba') else x; a, w = int(hold * SR), int(.45 * SR); x = level(x, a - w); y, b = seam(x, a, a + int(tail * SR), w); y = y * .11 / np.sqrt((y[a:b] ** 2).mean()); y[:200] *= np.linspace(0, 1, 200); at = s.add(name, np.clip(y, -.98, .98)); s.i.setdefault(name, []).append([pitch, round(at, 5), round(at + a / SR, 5), round(at + b / SR, 5)])
    def save(s, name, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', os.path.join(OUT, name)], input=np.concatenate(s.x).astype(np.float32).tobytes(), check=True); print(name, round(s.n / SR), 's', round(os.path.getsize(os.path.join(OUT, name)) / 1e6, 2), 'MB', {k: len(v) for k, v in s.i.items()})

os.makedirs(OUT, exist_ok=True); W, B = Pack(), Pack()
for k, t, d in [('R12-02', 11.26, 3.2), ('R09-48', 1.13, 3.6), ('R30-06', 9.74, 3), ('R30-06', 24.69, 2.8), ('R30-07', 12.54, 2.6), ('R30-07', 19.92, 3.2), ('R09-49', .74, 2.9), ('R12-02', 45.13, 1.55), ('R30-04', 6.98, 1.75), ('R30-07', 4.19, 2)]: W.clip('near', cut(k, t, d))
for k, t, d in [('R09-52', .39, 6), ('R30-07', 40.1, 5), ('R28-38', 37.57, 3.4)]: W.clip('big', cut(k, t, d))
for k, t, d in [('R12-37', 6.16, 2.2), ('R12-37', 9.59, 2.2), ('R12-37', 13.66, 2.4), ('R12-39', 11.44, 1.5), ('R12-07', 8.82, 1.5)]: W.clip('gun', cut(k, t, d))
for k, t, d in [('R12-36', 8.23, 2.1), ('R12-35', 6.74, 1.6), ('R12-38', 1.21, 3), ('R12-38', 5.46, 3)]: W.clip('how', cut(k, t, d))
for k, t, d in [('R11-54', 30.26, 5), ('R30-11', 6.24, 2.9), ('R30-11', 10.92, 3), ('R30-11', 26.85, 3), ('R12-31', 13.03, 5), ('R09-47', .47, 4)]: W.clip('far', cut(k, t, d, hi=2200))
for k, t, d in [('R12-10', 8.34, 1.15), ('R12-10', 14.71, 1.65), ('R12-10', 11.37, 1.35), ('R12-18', .11, 1.15), ('R12-18', 17.45, 1.1), ('R12-16', 2.17, 1.7), ('R12-16', 12.76, 2.4), ('R30-20', .47, 2.2), ('R30-43', 12.78, 1.15), ('R12-09', .25, 1.7), ('R12-09', 14.06, 1.7), ('R12-09', 21, 1.7)]: W.clip('arms', cut(k, t, d, fade=.5))
for k, t, d in [('R18-04', .16, 2.3), ('R18-04', 5.3, 2.4)]: W.clip('over', cut(k, t, d, fade=.5, lo=200))
for k, t, d in [('R20-19', 7.47, .16), ('R20-19', 8.83, .16), ('R20-19', 10.26, .16), ('R20-19', 16.53, .16), ('R12-26', 6.49, .15)]: W.clip('tick', cut(k, t, d, fade=.1, lo=120))
for k, t, d in [('R12-25', .17, .75), ('R12-26', 2.27, .75), ('R12-26', 7.51, .75)]: W.clip('order', cut(k, t, d, fade=.2, lo=120))
for k, t, d in [('R18-23', 9.05, .75), ('R18-23', 11.35, .75), ('R18-23', 12.2, .7), ('R18-23', 12.95, .6)]: W.clip('radio', cut(k, t, d, fade=.12, lo=300, hi=3400))
W.clip('bell', cut('R04-59', 13.6, 1.4, fade=.9))
x = band(load('red/R22-07-*.flac'), 28, 750); r = int(.5 * SR); e = np.sqrt((x[:len(x) // r * r].reshape(-1, r) ** 2).mean(1)); q = min(range(2, len(e) - 28), key=lambda i: e[i:i + 26].std() / e[i:i + 26].mean()); y, b = seam(x[q * r:], int(1.2 * SR), int(13 * SR), int(1.1 * SR)); at = W.add('bed', y * .5 / np.abs(y).max()); W.i['bed'] = [[round(at + 1.2, 4), round(at + b / SR, 4)]] # the battle a long way off, going round
W.save('war.mp3', '112k')

def held(name, folder, pat, notes, hold=.9, tail=2.4):
    for n in notes.split(): p = n.split('_')[0]; B.note(name, 12 * (int(p[-1]) + 2) + NOTE[p[:-1]], load(f'vsco/{folder}__{pat.replace("*", n)}.wav'), hold, tail)
held('cello', 'Strings__Cello_Section__susvib', 'susvib_*_1', 'C1_v1 E1_v1 G1_v1 B1_v1 D2_v1'); held('celloF', 'Strings__Cello_Section__susvib', 'susvib_*_1', 'C1_v3 G1_v3 D2_v3 A2_v3 E3_v3')
held('bass', 'Strings__Solo_Contrabass__SusVib', 'BKCtbss_SusVib_*_v1_rr1', 'G0 As0 C1 D1 E1'); held('viola', 'Strings__Viola_Section__susvib', 'ViolaEns_susvib_*_v1_1', 'E2 G2 B2 D3 F3 A3'); held('violin', 'Strings__Violin_Section__susVib', 'VlnEns_susVib_*_v1', 'G2 B2 D3 Fs3 A3 C4', 1.1)
held('horn', 'Brass__F_Horn__sus', 'MOHorn_sus_*_1', 'As1_v2 D2_v2 F2_v2 A2_v2', .7, 1.9); held('bone', 'Brass__Tenor_Trombone__sus', 'tenortbn_sus_*_1', 'As0_v2 Cs1_v2 Ds1_v2 F1_v2 As1_v2 D2_v2 F2_v2', .7, 1.9); held('tuba', 'Brass__Tuba__sus', 'Tuba3_sus_*_rr1_Mid', 'F0_v1 As0_v2 Ds1_v2', .6, 1.7)
B.note('roll', 47.65, load('vsco/Percussion__Timpani__Rolls__Timpani2_Roll_v5_rr1_Sum.wav'), .5, 2.6)
def one(name, f, d, pitch=None, peak=.9, fade=None):
    x = band(load(f'vsco/{f}.wav'), 24, 16000); x = x[onset(x):]; x = shape(x[:int(d * SR)].copy(), peak, fade or d * .5); at = B.add(name, x); B.i.setdefault(name, []).append(([pitch] if pitch else []) + [round(at, 4), round(len(x) / SR, 4)])
for n, p in (('C1', 36), ('E1', 40), ('G1', 43), ('B1', 47), ('D2', 50), ('F2', 53)):
    for rr in 1, 2: one('spic', f'Strings__Cello_Section__spic__spic_{n}_v2_RR{rr}', .75, p)
for n, p in ((2, 46.76), (3, 49.48), (4, 51.9)):
    for rr in 1, 2: one('timp', f'Percussion__Timpani__Timpani{n}_Hit_v3_rr{rr}_Sum', 2.4, p)
for n in '_f_1', '_fff_1', '_fff_2', '3_fff_1', '_mp_1': one('boom', f'VSCO_1_Percussion__drums__bass__bdrum{n}', 2.4)
for n in 'f_1', 'f_2', 'fff_1': one('snare', f'VSCO_1_Percussion__drums__snare__drum3_marching__snare3_{n}', .4)
one('crash', 'Percussion__cymbal-crash1_ff_rr2', 4); one('gong', 'Percussion__gongHit_mf', 7); one('gong', 'Percussion__gongHit_fff', 7)
x = band(load('vsco/Percussion__susCymb1-cresc-Long_v1.wav'), 60, 16000); r = 2205; e = np.sqrt((x[:len(x) // r * r].reshape(-1, r) ** 2).mean(1)); top = (int(np.argmax(e)) + 1) * r; s = max(0, top - int(2.6 * SR)); y = x[s:top + int(3 * SR)].copy(); y[:SR] *= np.linspace(0, 1, SR); at = B.add('swell', shape(y, .8, 2.6)); B.i['swell'] = [[round(at, 4), round(len(y) / SR, 4), round((top - s) / SR, 4)]] # a cymbal roll: the last number is where it is loudest
B.save('band.mp3', '96k')
json.dump({'war': W.i, 'band': B.i}, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
for name, idx in (('war', W.i), ('band', B.i)): # the check: what the list says is what the packed file holds
    x = np.abs(np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(OUT, name + '.mp3'), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)); mark = int(np.argmax(x > .3)); assert abs(mark / SR - .1) < .002, mark
    for k, l in idx.items():
        for c in l: at = c[1] if len(c) == 4 or len(c) == 3 and k != 'swell' else c[0]; i = int(at * SR); assert x[i:i + SR // 5].max() > .02, (k, c, 'silent'); assert k == 'bed' or x[i - 1500:i - 500].max() < .06, (k, c, 'starts late')
print('list and audio agree')
