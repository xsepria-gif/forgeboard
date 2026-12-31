const test = require('node:test'), A = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { parse } = require('smol-toml'), G = require('../chatgpt');
const o = { exe: 'C:\\My "Töols"\\Forgeboard\\Forgeboard.exe', args: ["C:\\it's\\index.js"], data: 'C:\\Users\\a\\Forgeboard' };
const mix = '# mine\r\nmodel = "gpt-x"\r\n\r\n[mcp_servers.blender]\r\ncommand = "b" # keep\r\nenv = { KEY = "s3" }\r\n\r\n[projects.\'C:\\x\']\r\ntrust_level = "trusted"\r\n';
test('adds and removes only its own entry', () => {
  for (const t of ['', 'a = 1', mix, '\uFEFF' + mix, 'x = """\n[not a table]\n"""\n']) { const y = G.plan(t, o), d = parse(y.replace(/^\uFEFF/, '')); A.equal(d.mcp_servers.forgeboard.command, o.exe); A.deepEqual(d.mcp_servers.forgeboard.args, o.args); A.ok(y.startsWith(t.trimEnd())); A.equal(G.plan(y, o), y); A.equal(G.plan(y, null).trimEnd(), t.trimEnd()); }
});
test('takes out settings ChatGPT added under it, and keeps what follows', () => { const y = G.plan(mix, o) + '\r\n[mcp_servers.forgeboard.tools.list_games]\r\napproval_mode = "approve"\r\n\r\n[tui]\r\nx = 1\r\n', d = parse(G.plan(y, null)); A.deepEqual(d.tui, { x: 1 }); A.deepEqual(Object.keys(d.mcp_servers), ['blender']); });
test('leaves files it does not understand alone', () => { for (const t of ['a = = 1', 'mcp_servers = { b = { command = "x" } }', 'mcp_servers.forgeboard.command = "x"\n']) A.throws(() => G.plan(t, o), /left them alone/); });
test('whole trip on disk', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cx-')); process.env.CODEX_HOME = path.join(d, 'no'); A.equal(G.look(o).found, false); A.throws(() => G.add(o)); process.env.CODEX_HOME = d; const f = path.join(d, 'config.toml');
  A.deepEqual([G.look(o).found, G.look(o).linked], [true, false]); G.remove(); A.ok(!fs.existsSync(f)); fs.writeFileSync(f, mix); G.add(o); A.ok(G.look(o).linked); A.ok(!G.look({ ...o, exe: 'D:\\new.exe' }).linked); A.equal(fs.readFileSync(f + '.before-forgeboard', 'utf8'), mix); G.remove(); A.equal(fs.readFileSync(f, 'utf8').trimEnd(), mix.trimEnd()); A.ok(!G.look(o).linked);
});
