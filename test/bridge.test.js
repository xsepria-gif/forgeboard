const test = require('node:test'), A = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { Bridge } = require('../bridge'), T = require('../claude/tools');
test('the private line needs the secret', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'br-')), b = new Bridge(d, async (t, a, w) => ({ text: t + a.x + w }), () => T.tools, w => on[w]), on = { claude: true }; await b.start(); const c = JSON.parse(fs.readFileSync(path.join(d, 'claude.json')));
  const go = (h, body, p = '/call') => new Promise(ok => { const r = http.request({ socketPath: c.pipe, path: p, method: 'POST', headers: h }, s => { let t = ''; s.on('data', x => t += x); s.on('end', () => ok([s.statusCode, t])); }); r.end(body); });
  A.equal((await go({}, '{}'))[0], 403); A.equal((await go({ authorization: 'Bearer x' }, '{}'))[0], 403); const k = { authorization: 'Bearer ' + c.token };
  A.deepEqual(await go(k, '{"tool":"a","args":{"x":1}}'), [200, '{"text":"a1claude"}']); A.equal((await go(k, 'junk'))[0], 400); A.equal((await go(k, '{}', '/x'))[0], 404); A.ok(JSON.parse((await go(k, '{}', '/tools'))[1]).tools.length > 10);
  const g = { ...k, 'x-forgeboard-client': 'chatgpt' }; A.equal((await go(g, '{"tool":"a","args":{"x":1}}'))[0], 403); on.chatgpt = true; A.deepEqual(await go(g, '{"tool":"a","args":{"x":1}}'), [200, '{"text":"a1chatgpt"}']);
  b.stop(); A.ok(!fs.existsSync(path.join(d, 'claude.json')));
});
test('tool list is valid', () => { const n = new Set(); for (const t of T.tools) { A.match(t.name, /^[a-z_]{1,64}$/); A.ok(!n.has(t.name)); n.add(t.name); A.ok(t.description && t.inputSchema.type === 'object'); (t.inputSchema.required || []).forEach(k => A.ok(k in t.inputSchema.properties, t.name + ' ' + k)); } });
