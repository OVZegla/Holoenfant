# Génère les répliques préenregistrées de Nino avec Kokoro-82M (Apache-2.0), voix « ff_siwis »,
# puis applique l'effet « cartoon » (hauteur +4 demi-tons, tempo compensé) et encode en AAC.
# Usage : python tools/build-voice.py tools/.clips.txt public/assets/voice  (modèle : $KOKORO_DIR/model.onnx + ff_siwis.bin)
import sys, os, json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
KD = os.environ.get('KOKORO_DIR', '.')
v = np.fromfile(os.path.join(KD, 'ff_siwis.bin'), dtype=np.float32).reshape(-1, 1, 256)
np.savez(os.path.join(KD, 'voices.npz'), ff_siwis=v)
k = Kokoro(os.path.join(KD, 'model.onnx'), os.path.join(KD, 'voices.npz'))
PITCH = float(os.environ.get('PITCH', '1.26')); TEMPO = float(os.environ.get('TEMPO', '1.05'))
def fnv(s):
    h = 0x811c9dc5
    for b in s.encode('utf-8'): h = ((h ^ b) * 0x01000193) & 0xffffffff
    return f'{h:08x}'
lines = [l.rstrip('\n') for l in open(sys.argv[1], encoding='utf-8') if l.strip()]
out = sys.argv[2]; os.makedirs(out, exist_ok=True)
index = {}
for i, text in enumerate(lines):
    name = fnv(text) + '.m4a'; dst = os.path.join(out, name)
    if not os.path.exists(dst):
        s, sr = k.create(text, voice='ff_siwis', speed=1.0, lang='fr-fr')
        sf.write('/tmp/_nino.wav', s, sr)
        af = f'asetrate={sr}*{PITCH},aresample=24000,atempo={1/PITCH*TEMPO:.4f},afade=t=out:st=0:d=0'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/tmp/_nino.wav', '-af', af, '-ac', '1', '-ar', '24000', '-c:a', 'aac', '-b:a', '40k', dst], check=True)
    index[text] = name
    if i % 20 == 0: print(i, '/', len(lines), flush=True)
json.dump({'pitch': PITCH, 'tempo': TEMPO, 'clips': index}, open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('ok', len(index))
