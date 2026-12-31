// Saves every board as small JSON files on this PC. No Electron code here, so it can be tested alone.
const fs = require('fs'), path = require('path');
const KEY = /^(games|state|guides|docs)\/[\w-]{1,80}$/, IMG = /^[a-f0-9]{32}\.(png|jpg|webp|gif)$/;
const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

class Store {
  constructor(root) {
    this.root = root; this.data = path.join(root, 'data'); this.images = path.join(root, 'images'); this.backups = path.join(root, 'backups');
    for (const d of [this.data, this.images, this.backups]) fs.mkdirSync(d, { recursive: true });
  }
  file(key) { if (!KEY.test(key)) throw Error('Bad key'); return path.join(this.data, key.replace('/', '__') + '.json'); }
  // Write to a temporary file first, so a crash can never leave half a board behind.
  write(file, text) {
    const tmp = file + '.tmp', fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
  }
  all() {
    const out = {}, broken = [];
    for (const f of fs.readdirSync(this.data)) {
      if (!f.endsWith('.json')) continue;
      const key = f.slice(0, -5).replace('__', '/');
      if (!KEY.test(key)) continue;
      try { out[key] = JSON.parse(fs.readFileSync(path.join(this.data, f), 'utf8')); }
      catch (e) { broken.push(f); try { fs.renameSync(path.join(this.data, f), path.join(this.data, f + '.broken-' + Date.now())); } catch (_) {} }
    }
    return { docs: out, broken };
  }
  set(key, value) { this.write(this.file(key), JSON.stringify(value)); }
  del(key) { fs.rmSync(this.file(key), { force: true }); }
  addImage(bytes, type) {
    const ext = TYPES[type]; if (!ext) throw Error('Use a PNG, JPG, WebP or GIF image.');
    if (bytes.length > 32e6) throw Error('That image is over 32 MB.');
    const id = require('crypto').randomBytes(16).toString('hex') + '.' + ext;
    fs.writeFileSync(path.join(this.images, id), bytes); return id;
  }
  image(id) { if (!IMG.test(id)) return null; const f = path.join(this.images, id); return fs.existsSync(f) ? f : null; }
  backup(label) {
    const files = fs.readdirSync(this.data).filter(f => f.endsWith('.json')); if (!files.length) return null;
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())} ${label}`.replace(/[^\w .-]/g, '');
    const dir = path.join(this.backups, name), tmp = dir + '.tmp'; fs.mkdirSync(tmp, { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(this.data, f), path.join(tmp, f));
    fs.renameSync(tmp, dir);
    for (const old of this.list().slice(20)) fs.rmSync(path.join(this.backups, old), { recursive: true, force: true });
    return name;
  }
  list() { return fs.readdirSync(this.backups).filter(f => !f.endsWith('.tmp')).sort().reverse(); }
  restore(name) {
    if (!this.list().includes(name)) throw Error('That backup is missing.');
    const from = path.join(this.backups, name), files = fs.readdirSync(from).filter(f => f.endsWith('.json'));
    this.backup('before restore');
    for (const f of fs.readdirSync(this.data)) if (f.endsWith('.json')) fs.rmSync(path.join(this.data, f));
    for (const f of files) fs.copyFileSync(path.join(from, f), path.join(this.data, f));
  }
}
module.exports = { Store, IMG };
