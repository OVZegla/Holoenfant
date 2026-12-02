// Reconnaissance vocale locale : Whisper (ONNX quantifié) dans un Web Worker, via Transformers.js.
// Le son ne quitte jamais l'appareil. Un « prompt » de vocabulaire propre à la question posée
// (ex. nombres pendant l'énigme) oriente le décodage vers les réponses attendues.
import { AutoProcessor, WhisperForConditionalGeneration } from '@huggingface/transformers';
import { configureLocalEnv } from './ml-env.js';

let processor = null, model = null, tok = null, MODEL = 'onnx-community/whisper-tiny';
const ids = {};

async function load(base, modelId) {
  configureLocalEnv(base);
  if (modelId) MODEL = modelId;
  const t0 = performance.now();
  const progress_callback = (p) => { if (p.status === 'progress') self.postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total }); };
  [processor, model] = await Promise.all([
    AutoProcessor.from_pretrained(MODEL, { progress_callback }),
    WhisperForConditionalGeneration.from_pretrained(MODEL, { dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, device: 'wasm', progress_callback }),
  ]);
  tok = processor.tokenizer;
  for (const t of ['<|startofprev|>', '<|startoftranscript|>', '<|fr|>', '<|transcribe|>', '<|notimestamps|>']) ids[t] = tok.convert_tokens_to_ids(t);
  const t1 = performance.now();
  await transcribe(new Float32Array(16000), '');
  self.postMessage({ type: 'ready', model: MODEL, loadMs: Math.round(t1 - t0), warmupMs: Math.round(performance.now() - t1) });
}

async function transcribe(audio, prompt) {
  const { input_features } = await processor(audio);
  const head = [ids['<|startoftranscript|>'], ids['<|fr|>'], ids['<|transcribe|>'], ids['<|notimestamps|>']];
  let init = head;
  if (prompt) {
    const p = tok.encode(' ' + prompt.trim(), { add_special_tokens: false }).slice(-120);
    init = [ids['<|startofprev|>'], ...p, ...head];
  }
  const out = await model.generate({
    inputs: input_features, decoder_input_ids: init,
    max_new_tokens: 40, no_repeat_ngram_size: 3, num_beams: 1, do_sample: false,
  });
  const seq = Array.from(out.tolist()[0]).map(Number).slice(init.length);
  return tok.decode(seq, { skip_special_tokens: true }).trim();
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === 'load') await load(msg.base, msg.model);
    else if (msg.type === 'transcribe') {
      const t0 = performance.now();
      const text = await transcribe(msg.audio, msg.prompt || '');
      self.postMessage({ type: 'result', id: msg.id, text, ms: Math.round(performance.now() - t0), seconds: msg.audio.length / 16000 });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: String((err && err.message) || err) });
  }
};
