// Gives the page the same small storage interface it has online, but backed by files on this PC.
(() => {
  const H = window.host, copy = x => JSON.parse(JSON.stringify(x)), subs = []; let st = {};
  const ready = H.all().then(r => { st = r.docs; if (r.broken.length) window.brokenFiles = r.broken; });
  const snap = n => ({ metadata: { fromCache: false }, docs: Object.keys(st).filter(k => k.startsWith(n + '/')).map(k => ({ id: k.split('/')[1], data: () => copy(st[k]) })) });
  const fire = k => { const n = k.split('/')[0]; for (const s of subs) if (s[0] === n) setTimeout(() => s[1](snap(n))); };
  const db = {
    collection: n => ({ onSnapshot(f) { subs.push([n, f]); ready.then(() => f(snap(n))); } }),
    doc: k => ({ get: async () => { await ready; return { exists: k in st, data: () => copy(st[k]) }; }, set: async v => { v = copy(v); await H.set(k, v); st[k] = v; fire(k); }, delete: async () => { await H.del(k); delete st[k]; fire(k); } })
  };
  const assets = { upload: async f => { try { return { id: await H.imageAdd(new Uint8Array(await f.arrayBuffer()), f.type) }; } catch (e) { throw Error(String(e.message).replace(/^.*Error: /, '')); } } };
  window.claude = { use: async n => n === 'db' ? db : n === 'assets' ? assets : null };
})();
