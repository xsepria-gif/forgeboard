// Watches GitHub for a new published version while the app is open. One tiny request: the "latest release" link answers with the address of the newest version, and nothing is downloaded.
const newer = (a, b) => { const p = s => String(s).replace(/^v/, '').split('.').map(Number), x = p(a), y = p(b); if (x.length !== 3 || x.some(Number.isNaN)) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const tagOf = url => /\/releases\/tag\/v?(\d+\.\d+\.\d+)$/.exec(String(url))?.[1] || '';
function latest(net, feed, ms = 10000) {
  return new Promise((ok, no) => {
    const github = feed.provider === 'github', r = net.request({ method: github ? 'HEAD' : 'GET', url: github ? `https://github.com/${feed.owner}/${feed.repo}/releases/latest` : `${feed.url}/latest.yml`, redirect: 'manual', cache: 'no-store', credentials: 'omit' });
    const t = setTimeout(() => { no(Error('slow')); r.abort(); }, ms), end = (f, v) => { clearTimeout(t); f(v); };
    r.on('redirect', (code, method, url) => { const v = tagOf(url); v ? end(ok, v) : end(no, Error('no version')); r.abort(); });
    r.on('response', s => { let b = ''; s.on('data', d => { if (b.length < 5000) b += d; }); s.on('end', () => { const v = !github && s.statusCode === 200 && /^version: (\d+\.\d+\.\d+)\s*$/m.exec(b)?.[1]; v ? end(ok, v) : end(no, Object.assign(Error('answer ' + s.statusCode), { rest: s.statusCode === 429 ? Math.min(600, +[s.headers['retry-after']].flat()[0] || 120) * 1000 : 0 })); }); });
    r.on('error', e => end(no, e)); r.end();
  });
}
// look() finds the newest version. found(v) returns true once it is dealt with, 'skip' to ignore only that version, false to try again. Failures wait longer each time, up to a minute, or as long as GitHub asks.
class Live {
  constructor({ now, look, found, every = 3000, most = 60000 }) { Object.assign(this, { now, look, found, every, most }); this.wait = every; this.last = 0; this.busy = this.off = false; this.pass = ''; }
  start() { this.plan(); return this; }
  plan() { clearTimeout(this.t); if (!this.off) this.t = setTimeout(() => this.check(), this.wait); }
  // Coming back to the window checks at once, unless GitHub asked for a pause.
  nudge() { if (this.wait === this.every && Date.now() - this.last > 1000) return this.check(); }
  async check() { if (this.busy || this.off) return; this.busy = true; this.last = Date.now(); clearTimeout(this.t); let good = true, rest = 0; try { const v = await this.look(); if (v !== this.pass && newer(v, this.now)) { const r = await this.found(v); if (r === 'skip') this.pass = v; else if (r) this.off = true; else good = false; } } catch (e) { good = false; rest = e.rest || 0; } this.busy = false; this.wait = good ? this.every : Math.max(rest, Math.min(this.wait * 2, this.most)); this.plan(); }
  stop() { this.off = true; clearTimeout(this.t); }
}
module.exports = { Live, latest, newer, tagOf };
