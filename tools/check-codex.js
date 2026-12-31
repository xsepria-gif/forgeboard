// Uses OpenAI's own Codex program to reach a running Forgeboard, through the settings Forgeboard wrote. No sign-in needed. Usage: node tools/check-codex.js <codex command> [tool] [json]
const { spawn } = require('child_process'), [cmd, tool = 'list_games', args = '{}'] = process.argv.slice(2);
const p = spawn(`"${cmd}" app-server`, { shell: true, stdio: ['pipe', 'pipe', 'inherit'] }), want = {}; let b = '', n = 0;
p.stdout.on('data', d => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); let m; try { m = JSON.parse(l); } catch (e) { continue; } if (m.method && m.id !== undefined) console.error('Codex asks:', m.method); else want[m.id]?.(m); } });
const say = m => p.stdin.write(JSON.stringify(m) + '\n'), ask = (method, params) => new Promise((ok, no) => { const id = ++n; want[id] = m => m.error ? no(Error(method + ': ' + JSON.stringify(m.error))) : ok(m.result); say({ id, method, params }); });
const end = c => { p.stdin.end(); setTimeout(() => process.exit(c), 1500); };
setTimeout(() => { console.error('No answer from Codex'); process.exit(1); }, 100000);
(async () => {
  await ask('initialize', { clientInfo: { name: 'forgeboard-check', title: 'Check', version: '1' }, capabilities: { experimentalApi: true } }); say({ method: 'initialized' });
  const t = await ask('thread/start', { ephemeral: true }), threadId = t.thread.id;
  const s = await ask('mcpServerStatus/list', { threadId }), f = s.data.find(x => x.name === 'forgeboard'); if (!f) throw Error('Codex does not list Forgeboard');
  const r = await ask('mcpServer/tool/call', { threadId, server: 'forgeboard', tool, arguments: JSON.parse(args) });
  console.log('CHATGPT:', Object.keys(f.tools || {}).length, 'tools,', r.content[0].text); end(!r.isError && Object.keys(f.tools).length > 10 ? 0 : 1);
})().catch(e => { console.error(e.message); end(1); });
