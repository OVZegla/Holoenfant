import { defineConfig } from 'vite';
import { resolve, join, relative } from 'node:path';
import fs from 'node:fs';

// Liste des fichiers livrés, utilisée par le service worker pour tout mettre en cache (jeu hors ligne).
function precacheList() {
  return {
    name: 'nino-precache',
    apply: 'build',
    closeBundle() {
      const out = resolve(import.meta.dirname, 'docs'); const files = [];
      // copie du runtime ONNX émise par le bundler : inutilisée (wasmPaths pointe vers docs/ort/)
      for (const f of fs.readdirSync(join(out, 'assets'))) if (/^ort-wasm.*\.wasm$/.test(f)) fs.rmSync(join(out, 'assets', f));
      const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else { const rel = relative(out, p).split('\\').join('/'); if (!/^(precache\.json|sw\.js|\.nojekyll)$/.test(rel) && !rel.endsWith('.map') && !rel.includes('Kokoro-82M')) files.push({ path: './' + rel, size: st.size }); } } };
      walk(out);
      fs.writeFileSync(join(out, 'precache.json'), JSON.stringify({ files, totalBytes: files.reduce((s, f) => s + f.size, 0) }));
      fs.writeFileSync(join(out, '.nojekyll'), '');
    },
  };
}

// Les gros binaires (modèles ONNX, runtime WebAssembly) vivent uniquement dans docs/ (dossier publié) :
// le serveur de développement les y lit, et le build ne les efface pas.
const BIG = ['models', 'ort'];
function bigStatic() {
  const root = resolve(import.meta.dirname, 'docs');
  return {
    name: 'nino-big-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const u = decodeURIComponent((req.url || '').split('?')[0]);
        const m = u.match(/^\/(models|ort)\/(.+)$/);
        if (!m) return next();
        const f = join(root, m[1], m[2]);
        if (!f.startsWith(root) || !fs.existsSync(f)) return next();
        res.setHeader('Content-Type', f.endsWith('.json') ? 'application/json' : f.endsWith('.mjs') ? 'text/javascript' : f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.setHeader('Content-Length', fs.statSync(f).size);
        if (process.env.COI) { res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp'); res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); }
        fs.createReadStream(f).pipe(res);
      });
    },
    buildStart() {
      if (!fs.existsSync(root)) return;
      for (const f of fs.readdirSync(root)) if (!BIG.includes(f)) fs.rmSync(join(root, f), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  plugins: [bigStatic(), precacheList()],
  base: './',
  publicDir: 'public',
  build: {
    outDir: 'docs',
    emptyOutDir: false, // docs/models et docs/ort sont conservés (voir bigStatic)
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html') } },
  },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@huggingface/transformers', 'phonemizer'] },
  server: { host: '127.0.0.1', port: 5173, headers: process.env.COI ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } : {} },
});
