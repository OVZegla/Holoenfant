// Synthèse vocale locale : Kokoro-82M (Apache-2.0, ONNX quantifié) + voix française « ff_siwis ».
// La phonétique vient d'un dictionnaire précalculé (espeak-ng hors ligne) couvrant tout ce que Nino peut dire.
import { StyleTextToSpeech2Model, AutoTokenizer, Tensor } from '@huggingface/transformers';
import { configureLocalEnv } from './ml-env.js';
import { FrenchPhonemizer } from './phonemes.js';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const STYLE_DIM = 256;
let model = null, tokenizer = null, voice = null, phonemizer = null;

async function load(base) {
  configureLocalEnv(base);
  const t0 = performance.now();
  [model, tokenizer] = await Promise.all([
    StyleTextToSpeech2Model.from_pretrained(MODEL, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => { if (p.status === 'progress') self.postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total }); },
    }),
    AutoTokenizer.from_pretrained(MODEL),
  ]);
  const [res, dict] = await Promise.all([fetch(new URL(`models/${MODEL}/voices/ff_siwis.bin`, base)), fetch(new URL('assets/phonemes-fr.json', base)).then((r) => r.json())]);
  voice = new Float32Array(await res.arrayBuffer());
  phonemizer = new FrenchPhonemizer(dict);
  const t1 = performance.now();
  await synth('Bonjour.', 1);
  self.postMessage({ type: 'ready', loadMs: Math.round(t1 - t0), warmupMs: Math.round(performance.now() - t1) });
}

async function toPhonemes(text) { return phonemizer.phonemize(text); }

async function synth(text, speed) {
  const phonemes = await toPhonemes(text);
  const { input_ids } = tokenizer(phonemes, { truncation: true });
  const n = Math.min(Math.max(input_ids.dims.at(-1) - 2, 0), 509);
  const style = new Tensor('float32', voice.slice(n * STYLE_DIM, (n + 1) * STYLE_DIM), [1, STYLE_DIM]);
  const { waveform } = await model({ input_ids, style, speed: new Tensor('float32', [speed], [1]) });
  return { audio: waveform.data, phonemes };
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === 'load') await load(msg.base);
    else if (msg.type === 'synth') {
      const t0 = performance.now();
      const { audio, phonemes } = await synth(msg.text, msg.speed ?? 1);
      self.postMessage({ type: 'audio', id: msg.id, audio, sampleRate: 24000, phonemes, misses: [...phonemizer.misses], ms: Math.round(performance.now() - t0) }, [audio.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: String(err && err.message || err) });
  }
};
