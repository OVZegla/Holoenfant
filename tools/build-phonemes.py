# Précalcule la phonétique française (espeak-ng, via kokoro-onnx) de tout ce que Nino peut dire.
# Sortie : public/assets/phonemes-fr.json = { s: {phrase: phonèmes}, w: {mot: phonèmes}, p: {"mot1 mot2": phonèmes} }
# Usage : python tools/build-phonemes.py corpus.txt public/assets/phonemes-fr.json
import sys, json, re
from kokoro_onnx.tokenizer import Tokenizer
t = Tokenizer()
ph = lambda s: t.phonemize(s, 'fr-fr').strip()
lines = [l.strip() for l in open(sys.argv[1], encoding='utf-8') if l.strip()]
WORD = re.compile(r"[a-zàâçéèêëîïôûùüÿœæ'’-]+", re.I)
sentences = {l: ph(l) for l in lines}
words = sorted({w.lower() for l in lines for w in WORD.findall(l)})
wd = {w: ph(w) for w in words}
pairs = {}
for l in lines:
    ws = [w.lower() for w in WORD.findall(l)]
    for a, b in zip(ws, ws[1:]):
        k = f'{a} {b}'
        if k in pairs: continue
        joint = ph(k)
        strip = lambda s: s.replace('ˈ', '').replace('ˌ', '')
        if strip(joint) != strip(wd[a] + ' ' + wd[b]): pairs[k] = joint
json.dump({'s': sentences, 'w': wd, 'p': pairs}, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(sentences), 'phrases', len(wd), 'mots', len(pairs), 'liaisons')
