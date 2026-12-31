// Turns packs.txt into ui/packs.js. Run: node tools/build-packs.js
const fs = require('fs'), path = require('path'), out = [], T = ['code', 'art', 'design', 'ui', 'sound', 'test']; let c;
const L = s => s.split(' | ').map(x => x.trim()).filter(Boolean);
for (const l of fs.readFileSync(path.join(__dirname, 'packs.txt'), 'utf8').split('\n')) {
  if (!l.trim()) continue;
  if (l[0] === '@') { const h = l.slice(1), a = h.split('|'); c = { id: a[0], t: a[1], st: +a[2], c: a[3], ic: a[4], need: a[5] ? a[5].split(',') : [], re: a.slice(6).join('|') }; new RegExp(c.re, 'i'); out.push(c); continue; }
  const k = l[0], v = l.slice(3);
  if (k === 'W') c.what = v; if (k === 'K') c.test = v; if (k === 'A') c.a = L(v); if (k === 'C') c.k = L(v); if (k === 'X') c.x = L(v);
  if (k === 'T') c.todo = L(v).map(x => { const m = x.match(/^(\w+) ([\d.]+) (.+)$/); if (!m || !T.includes(m[1])) throw Error(x); return [m[1], +m[2], m[3]]; });
  if (k === 'R') c.r = L(v).map(x => { const i = x.indexOf(' > '); if (i < 0) throw Error(c.id + ': ' + x); return [x.slice(0, i), x.slice(i + 3)]; });
}
const ids = new Set(out.map(p => p.id));
for (const p of out) { for (const n of p.need) if (!ids.has(n)) throw Error(p.id + ' needs ' + n); for (const k of ['what', 'test', 'a', 'r', 'k', 'x', 'todo']) if (!p[k]?.length) throw Error(p.id + ' has no ' + k); if (p.a.length < 7 || p.r.length < 6) throw Error(p.id + ' is thin: ' + p.a.length + ' ' + p.r.length); }
fs.writeFileSync(path.join(__dirname, '../ui/packs.js'), '// Made by tools/build-packs.js. Edit tools/packs.txt instead.\n(g=>{const P=' + JSON.stringify(out).replace(/},{"id"/g, '},\n{"id"') + ';if(typeof module==="object")module.exports=P;else g.PACKS=P})(globalThis);\n');
console.log(out.length, 'packs,', out.reduce((s, p) => s + p.a.length, 0), 'questions,', out.reduce((s, p) => s + p.r.length, 0), 'risks');
