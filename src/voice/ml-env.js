// Configuration commune de Transformers.js : tout est servi par l'application, aucun accès distant.
import { env } from '@huggingface/transformers';

export function configureLocalEnv(base) {
  env.allowRemoteModels = false; // aucun téléchargement depuis Hugging Face pendant la partie
  env.allowLocalModels = true;
  // Chemin (et non URL absolue) : Transformers.js v4 ne vérifie l'existence locale que pour un chemin.
  env.localModelPath = new URL('models/', base).pathname;
  env.useBrowserCache = false; // le service worker de l'application gère le cache (évite un double stockage)
  const onnx = env.backends.onnx;
  onnx.wasm.wasmPaths = new URL('ort/', base).href; // runtimes WebAssembly locaux (pas de CDN)
  onnx.wasm.proxy = false;
  // Sans en-têtes COOP/COEP (GitHub Pages), SharedArrayBuffer est absent : un seul fil.
  onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  return env;
}
