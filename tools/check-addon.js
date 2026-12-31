// Talks to a running Forgeboard the way Claude does. Used by the release check on Windows.
const { spawn } = require('child_process'), path = require('path');
const p = spawn(process.execPath, [path.resolve(process.argv[2] || 'claude/server/index.js')], { stdio: ['pipe', 'pipe', 'inherit'] }), want = {}; let b = '';
p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const m = JSON.parse(b.slice(0, i)); b = b.slice(i + 1); want[m.id]?.(m.result); } });
const ask = (id, method, params) => new Promise(ok => { want[id] = ok; p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
setTimeout(() => { console.error('No answer'); process.exit(1); }, 30000);
(async () => {
  await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1' } });
  const t = await ask(2, 'tools/list', {}), r = await ask(3, 'tools/call', { name: 'list_games', arguments: {} });
  console.log('CLAUDE:', t.tools.length, 'tools,', r.content[0].text);
  p.kill(); process.exit(!r.isError && t.tools.length > 10 ? 0 : 1);
})();
