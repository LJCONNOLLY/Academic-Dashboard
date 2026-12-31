// Three-way merge of item lists, matched by item ID.
//   base   = the last version this device and the database agreed on
//   local  = what this device has now
//   remote = what the database has now
// Only one side changed: that change wins. Both changed the same item: the
// saved version stays in the list and ours goes to "conflicts" for the person to choose.

export function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  return JSON.stringify(v ?? null);
}

export const same = (a, b) => stable(a) === stable(b);

function sameContent(a, b) {
  if (!a || !b) return a === b;
  const { updatedAt: _a, ...x } = a;
  const { updatedAt: _b, ...y } = b;
  return same(x, y);
}

const newer = (a, b) => ((a.updatedAt || '') >= (b.updatedAt || '') ? a : b);

export function mergeItems(base, local, remote) {
  const map = list => new Map((list || []).map(i => [i.id, i]));
  const B = map(base), L = map(local), R = map(remote);
  const items = [], conflicts = [];

  for (const id of new Set([...R.keys(), ...L.keys()])) {
    const b = B.get(id), l = L.get(id), r = R.get(id);
    if (l && r) {
      if (sameContent(l, r)) items.push(newer(l, r));
      else if (b && same(l, b)) items.push(r);
      else if (b && same(r, b)) items.push(l);
      // Your focus is a simple choice, so the latest one wins.
      else if (r.type === 'focus') items.push(newer(l, r));
      else { items.push(r); conflicts.push({ itemId: id, mine: l }); }
    } else if (l) {
      // Missing from the saved list. New here, or edited here since: keep it.
      if (!b || !same(l, b)) items.push(l);
    } else if (!b || !same(r, b)) {
      // Missing here. New in the saved list, or edited there since: keep it.
      items.push(r);
    }
  }
  return { items, conflicts };
}
