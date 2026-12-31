// Started by the Claude or ChatGPT app and passes requests to Forgeboard on this PC. It never goes online and never opens board files itself.
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), local = require('./tools.js');
const home = process.env.FORGEBOARD_DATA || (process.platform === 'win32' ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Forgeboard') : path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Forgeboard'));
const OFF = `Forgeboard is not reachable. Ask the person to open Forgeboard on this PC and check that the ${process.env.FORGEBOARD_CLIENT === 'chatgpt' ? 'ChatGPT' : 'Claude'} switch on its Home screen is on. Then try again.`;
const WHO = process.env.FORGEBOARD_CLIENT === 'chatgpt' ? 'chatgpt' : 'claude';
let known = JSON.stringify(local.tools);
const send = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
function call(route, body, ms) {
  return new Promise((ok, no) => {
    let c; try { c = JSON.parse(fs.readFileSync(path.join(home, 'claude.json'), 'utf8')); } catch (e) { return no(Error(OFF)); }
    const data = Buffer.from(JSON.stringify(body || {})), r = http.request({ socketPath: c.pipe, path: route, method: 'POST', headers: { 'content-type': 'application/json', 'content-length': data.length, authorization: 'Bearer ' + c.token, 'x-forgeboard-client': WHO } }, s => { let t = ''; s.setEncoding('utf8'); s.on('data', x => t += x); s.on('end', () => { let j = {}; try { j = JSON.parse(t); } catch (e) {} s.statusCode === 200 ? ok(j) : no(Error(j.error || OFF)); }); });
    r.setTimeout(ms || 55000, () => r.destroy(Error('Forgeboard took too long to answer. Try again.'))); r.on('error', e => no(/took too long/.test(e.message) ? e : Error(OFF))); r.end(data);
  });
}
async function tools() { try { const r = await call('/tools', {}, 3000); if (Array.isArray(r.tools) && r.tools.length) known = JSON.stringify(r.tools); } catch (e) {} return JSON.parse(known); }
async function handle(m) {
  if (m.id === undefined) return;
  const reply = result => send({ id: m.id, result });
  try {
    if (m.method === 'initialize') { const v = m.params?.protocolVersion; return reply({ protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(v) ? v : '2025-06-18', capabilities: { tools: { listChanged: true } }, serverInfo: { name: 'forgeboard', title: 'Forgeboard', version: '1.0.0' }, instructions: local.instructions }); }
    if (m.method === 'ping') return reply({});
    if (m.method === 'tools/list') return reply({ tools: await tools() });
    if (m.method === 'resources/list') return reply({ resources: [] });
    if (m.method === 'prompts/list') return reply({ prompts: [] });
    if (m.method === 'tools/call') {
      const before = known;
      try { const r = await call('/call', { tool: m.params?.name, args: m.params?.arguments || {} }); reply({ content: [{ type: 'text', text: String(r.text) }], isError: !!r.error }); }
      catch (e) { return reply({ content: [{ type: 'text', text: e.message }], isError: true }); }
      tools().then(() => { if (known !== before) send({ method: 'notifications/tools/list_changed' }); }); return;
    }
    send({ id: m.id, error: { code: -32601, message: 'Method not found' } });
  } catch (e) { send({ id: m.id, error: { code: -32603, message: 'Something went wrong' } }); }
}
let buf = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; let m; try { m = JSON.parse(l); } catch (e) { send({ id: null, error: { code: -32700, message: 'Parse error' } }); continue; } (Array.isArray(m) ? m : [m]).forEach(handle); } });
process.stdin.on('end', () => setTimeout(() => process.exit(0), 200));
process.stdout.on('error', () => process.exit(0));
