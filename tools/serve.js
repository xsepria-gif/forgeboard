// Serves one folder on this PC only. Used by the release check to pretend a new version came out.
const http = require('http'), fs = require('fs'), path = require('path'), [dir, port] = process.argv.slice(2);
http.createServer((q, s) => { const f = path.join(dir, path.basename(decodeURIComponent(q.url.split('?')[0]))); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-length': fs.statSync(f).size }); fs.createReadStream(f).pipe(s); }).listen(+port, '127.0.0.1');
