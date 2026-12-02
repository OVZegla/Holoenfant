// Phonémisation française pour Kokoro, sans espeak à l'exécution :
// dictionnaire précalculé (tools/build-phonemes.py) sur tout ce que Nino peut dire.
// 1) phrase entière connue → phonèmes exacts ; 2) sinon mot à mot avec les liaisons connues.
const WORD = /[a-zàâçéèêëîïôûùüÿœæ'’-]+/gi;

export class FrenchPhonemizer {
  constructor(dict) { this.d = dict; this.misses = new Set(); }

  phonemize(text) {
    const t = text.trim();
    if (this.d.s[t]) return this.d.s[t];
    // découpe en phrases et réessaie
    const parts = t.split(/(?<=[.!?…])\s+/);
    if (parts.length > 1 && parts.every((p) => this.d.s[p])) return parts.map((p) => this.d.s[p]).join(' ');
    return this.byWords(t);
  }

  byWords(t) {
    const out = []; let last = 0; const tokens = [];
    for (const m of t.matchAll(WORD)) {
      if (m.index > last) tokens.push({ punct: t.slice(last, m.index) });
      tokens.push({ w: m[0].toLowerCase().replace(/’/g, "'") }); last = m.index + m[0].length;
    }
    if (last < t.length) tokens.push({ punct: t.slice(last) });
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.punct !== undefined) { const p = tk.punct.replace(/[«»"“”]/g, '').trim(); if (p) out.push(p); continue; }
      const next = tokens[i + 1]?.punct === ' ' ? tokens[i + 2] : null;
      if (next?.w && this.d.p[`${tk.w} ${next.w}`]) { out.push(this.d.p[`${tk.w} ${next.w}`]); i += 2; continue; }
      const ph = this.d.w[tk.w];
      if (ph) out.push(ph); else this.misses.add(tk.w);
    }
    return out.join(' ').replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim();
  }
}
