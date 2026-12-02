// Convertit ASSETS.md en page HTML simple (titres, tableaux, gras, liens, listes) pour l'espace adulte.
import fs from 'node:fs';
const [src, dst] = process.argv.slice(2);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/(https?:\/\/[^\s)<|]+)/g, '<a href="$1" rel="noopener noreferrer">$1</a>');
const lines = fs.readFileSync(src, 'utf8').split('\n'); let html = ''; let i = 0;
while (i < lines.length) {
  const l = lines[i];
  if (/^#{1,3} /.test(l)) { const n = l.match(/^#+/)[0].length; html += `<h${n}>${inline(l.slice(n + 1))}</h${n}>\n`; i++; continue; }
  if (l.startsWith('|')) { const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]); const cells = (r) => r.split('|').slice(1, -1).map((c) => c.trim());
    html += '<table><tr>' + cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr>' + rows.slice(2).map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</table>\n'; continue; }
  if (l.trim()) html += `<p>${inline(l)}</p>\n`; i++;
}
fs.writeFileSync(dst, `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fiche des assets — Nino</title><style>body{font:15px/1.45 -apple-system,system-ui,sans-serif;margin:16px;background:#0b1026;color:#eef1ff}a{color:#ffcc55;word-break:break-all}table{border-collapse:collapse;width:100%;margin:8px 0 18px;font-size:13px}td,th{border:1px solid #333c70;padding:6px;vertical-align:top;text-align:left}th{background:#141a38}code{background:#141a38;padding:1px 4px;border-radius:4px}</style><body>${html}</body></html>`);
