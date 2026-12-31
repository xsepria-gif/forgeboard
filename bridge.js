// A private line between the Claude or ChatGPT app and this one. It is a named pipe, not a network port, and needs a secret kept in the app's own folder.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
class Bridge {
  constructor(root, answer, list, allowed = () => true) { this.allowed = allowed; this.file = path.join(root, 'claude.json'); this.root = root; this.answer = answer; this.list = list; this.server = null; }
  start() {
    if (this.server) return Promise.resolve();
    const token = crypto.randomBytes(32).toString('hex'), id = crypto.randomBytes(12).toString('hex'), pipe = process.platform === 'win32' ? '\\\\.\\pipe\\forgeboard-' + id : path.join(this.root, id + '.sock');
    const good = h => { const a = Buffer.from(String(h || '')), b = Buffer.from('Bearer ' + token); return a.length === b.length && crypto.timingSafeEqual(a, b); };
    this.server = http.createServer((q, s) => {
      const out = (c, x) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(x)); };
      if (q.method !== 'POST' || !good(q.headers.authorization)) return out(403, { error: 'Not allowed' });
      const who = q.headers['x-forgeboard-client'] === 'chatgpt' ? 'chatgpt' : 'claude'; if (!this.allowed(who)) return out(403, { error: `Forgeboard is open, but its ${who === 'chatgpt' ? 'ChatGPT' : 'Claude'} switch is off. Ask the person to turn it on in Forgeboard, on the Home screen.` });
      let n = 0; const parts = []; q.on('data', d => { n += d.length; if (n > 4e6) { out(413, { error: 'That is too much at once. Send less.' }); q.destroy(); } else parts.push(d); });
      q.on('end', async () => { if (n > 4e6) return; let b; try { b = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch (e) { return out(400, { error: 'Bad request' }); }
        if (q.url === '/tools') return out(200, { tools: this.list() });
        if (q.url !== '/call' || typeof b.tool !== 'string') return out(404, { error: 'Unknown request' });
        try { out(200, await this.answer(b.tool, b.args && typeof b.args === 'object' ? b.args : {}, who)); } catch (e) { out(200, { error: true, text: String(e.message || e) }); } });
    });
    return new Promise((ok, no) => { this.server.once('error', e => { this.server = null; no(e); }); this.server.listen(pipe, () => { this.pipe = pipe; fs.writeFileSync(this.file, JSON.stringify({ pipe, token }), { mode: 0o600 }); ok(); }); });
  }
  stop() { if (this.server) { this.server.close(); this.server.closeAllConnections?.(); this.server = null; } try { fs.rmSync(this.file, { force: true }); } catch (e) {} if (process.platform !== 'win32' && this.pipe) fs.rmSync(this.pipe, { force: true }); }
}
module.exports = { Bridge };
