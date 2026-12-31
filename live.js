// Watches GitHub for a new published version while the app is open. One tiny request: the "latest release" link answers with the address of the newest version, and nothing is downloaded.
const newer = (a, b) => { const p = s => String(s).replace(/^v/, '').split('.').map(Number), x = p(a), y = p(b); if (x.length !== 3 || x.some(Number.isNaN)) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const tagOf = url => /\/releases\/tag\/v?(\d+\.\d+\.\d+)$/.exec(String(url))?.[1] || '';
function latest(net, feed, ms = 10000) {
  return new Promise((ok, no) => {
    const github = feed.provider === 'github', r = net.request({ method: github ? 'HEAD' : 'GET', url: github ? `https://github.com/${feed.owner}/${feed.repo}/releases/latest` : `${feed.url}/latest.yml`, redirect: 'manual', cache: 'no-store', credentials: 'omit' });
    const t = setTimeout(() => { no(Error('slow')); r.abort(); }, ms), end = (f, v) => { clearTimeout(t); f(v); };
    r.on('redirect', (code, method, url) => { const v = tagOf(url); v ? end(ok, v) : end(no, Error('no version')); r.abort(); });
    r.on('response', s => { let b = ''; s.on('data', d => { if (b.length < 5000) b += d; }); s.on('end', () => { const v = !github && s.statusCode === 200 && /^version: (\d+\.\d+\.\d+)\s*$/m.exec(b)?.[1]; v ? end(ok, v) : end(no, Error('answer ' + s.statusCode)); }); });
    r.on('error', e => end(no, e)); r.end();
  });
}
// look() finds the newest version. found(v) returns true once it is dealt with, false to try again later. Failures wait longer each time, up to 10 minutes.
class Live {
  constructor({ now, look, found, every = 30000, most = 600000 }) { Object.assign(this, { now, look, found, every, most }); this.wait = every; this.last = 0; this.busy = this.off = false; }
  start() { this.plan(); return this; }
  plan() { clearTimeout(this.t); if (!this.off) this.t = setTimeout(() => this.check(), this.wait); }
  // Coming back to the window checks at once, but not more than every 10 seconds and not while GitHub is failing.
  nudge() { if (this.wait === this.every && Date.now() - this.last > 10000) return this.check(); }
  async check() { if (this.busy || this.off) return; this.busy = true; this.last = Date.now(); clearTimeout(this.t); let good = true; try { const v = await this.look(); if (newer(v, this.now)) { if (await this.found(v)) this.off = true; else good = false; } } catch (e) { good = false; } this.busy = false; this.wait = good ? this.every : Math.min(this.wait * 2, this.most); this.plan(); }
  stop() { this.off = true; clearTimeout(this.t); }
}
module.exports = { Live, latest, newer, tagOf };
