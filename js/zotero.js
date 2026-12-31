// Reads a CSV file exported from Zotero. The file never leaves this page.
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const plainText = x => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const sameReading = r => `${plainText(r.title)}|${plainText(r.author).split(' ')[0]}|${r.year || ''}`;

// { readings, repeats, skipped } or an error in plain words.
export function readZotero(text, existing = []) {
  const [head, ...rows] = parseCSV(text), at = Object.fromEntries((head || []).map((x, i) => [x.trim(), i]));
  if (at.Title === undefined || at.Author === undefined) throw new Error('This does not look like a Zotero CSV file. In Zotero, choose Export and pick the CSV format.');
  const keys = new Set(existing.map(r => r.zoteroKey).filter(Boolean)), known = new Set(existing.map(sameReading)), readings = [];
  let repeats = 0, skipped = 0;
  for (const row of rows) {
    const get = k => (row[at[k]] || '').trim();
    if (['attachment', 'note', 'annotation'].includes(get('Item Type')) || !get('Title')) { skipped++; continue; }
    const doi = get('DOI').replace(/^https?:\/\/(dx\.)?doi\.org\//i, ''), url = get('Url');
    const r = { type: 'reading', title: get('Title'), author: get('Author'), year: get('Publication Year') || get('Date').match(/\b\d{4}\b/)?.[0] || '', link: /^https?:\/\//i.test(url) ? url : doi ? `https://doi.org/${doi}` : '', zoteroKey: get('Key') };
    if ((r.zoteroKey && keys.has(r.zoteroKey)) || known.has(sameReading(r))) { repeats++; continue; }
    keys.add(r.zoteroKey); known.add(sameReading(r)); readings.push(r);
  }
  return { readings, repeats, skipped };
}
