// This browser's own storage. It may be missing or full, so every use is safe.
// It holds unsent changes and small preferences, never the only copy of saved work.
const P = 'acdash.';
const memory = new Map();
export const local = {
  get(k) {
    try { const v = localStorage.getItem(P + k); if (v !== null) return JSON.parse(v); } catch { /* use memory */ }
    return memory.has(k) ? memory.get(k) : null;
  },
  // Returns false if the browser could not keep it.
  set(k, v) {
    memory.set(k, v);
    try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; }
  },
  remove(k) { memory.delete(k); try { localStorage.removeItem(P + k); } catch { /* nothing kept */ } },
  keys(start) {
    const found = new Set([...memory.keys()].filter(k => k.startsWith(start)));
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(P + start)) found.add(k.slice(P.length)); } catch { /* memory only */ }
    return [...found];
  },
};
