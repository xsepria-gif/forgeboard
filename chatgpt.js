// Adds Forgeboard to the settings file the ChatGPT app and Codex share on this PC, and takes it out again. Everything else in that file stays exactly as it was.
const fs = require('fs'), path = require('path'), os = require('os'), { isDeepStrictEqual: same } = require('util'), { parse } = require('smol-toml');
const dir = () => process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), file = () => path.join(dir(), 'config.toml');
const q = s => JSON.stringify(String(s)), HEAD = /^\s*\[\s*mcp_servers\s*\.\s*(?:forgeboard|"forgeboard"|'forgeboard')\s*(?:\.[^\]]*)?\]\s*(?:#.*)?$/;
const BY_HAND = 'Forgeboard could not change ChatGPT’s settings safely, so it left them alone. ';
const read = () => { try { return fs.readFileSync(file(), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return ''; throw e; } };
const data = t => parse(t.replace(/^\uFEFF/, ''));
const block = o => ['[mcp_servers.forgeboard]', `command = ${q(o.exe)}`, `args = [${o.args.map(q).join(', ')}]`, `env = { ELECTRON_RUN_AS_NODE = "1", FORGEBOARD_CLIENT = "chatgpt", FORGEBOARD_DATA = ${q(o.data)} }`, 'startup_timeout_sec = 30', 'tool_timeout_sec = 90'].join('\n');
const without = t => { const nl = t.includes('\r\n') ? '\r\n' : '\n', out = []; let mine = false; for (const l of t.split(/\r?\n/)) { if (/^\s*\[/.test(l)) mine = HEAD.test(l); if (!mine) out.push(l); } return out.join(nl); };
const rest = d => { const c = structuredClone(d); if (c.mcp_servers) { delete c.mcp_servers.forgeboard; if (!Object.keys(c.mcp_servers).length) delete c.mcp_servers; } return c; };
// Works out the new text and checks it: the only difference may be Forgeboard's own entry.
function plan(t, o) {
  let old, next, now; try { old = data(t); } catch (e) { throw Error(BY_HAND + 'The file already has a mistake in it.'); }
  next = old.mcp_servers?.forgeboard ? without(t) : t;
  if (o) { const nl = t.includes('\r\n') ? '\r\n' : '\n', a = next.trimEnd(); next = (a ? a + nl + nl : '') + block(o).replace(/\n/g, nl) + nl; }
  try { now = data(next); } catch (e) { throw Error(BY_HAND + 'They are written in an unusual way.'); }
  if (!same(rest(old), rest(now)) || !!now.mcp_servers?.forgeboard !== !!o) throw Error(BY_HAND + 'They are written in an unusual way.');
  return next;
}
function save(t) { const f = fs.existsSync(file()) ? fs.realpathSync(file()) : file(); if (fs.existsSync(f)) fs.copyFileSync(f, f + '.before-forgeboard'); const tmp = f + '.forgeboard-tmp'; fs.writeFileSync(tmp, t, { mode: 0o600 }); try { fs.renameSync(tmp, f); } catch (e) { fs.rmSync(tmp, { force: true }); throw Error('Windows would not let Forgeboard save ChatGPT’s settings. Close ChatGPT and try again.'); } }
module.exports = {
  // found: ChatGPT or Codex has been used here. linked: our entry is there and points at this copy of Forgeboard.
  look(o) { const found = fs.existsSync(dir()); let linked = false; try { const m = data(read()).mcp_servers?.forgeboard; linked = !!m && m.command === o.exe && same(m.args, o.args) && m.env?.FORGEBOARD_DATA === o.data && m.enabled !== false; } catch (e) {} return { found, linked, file: file(), text: block(o) }; },
  add(o) { if (!fs.existsSync(dir())) throw Error('ChatGPT’s settings are not on this PC yet.'); save(plan(read(), o)); },
  remove() { const t = read(); let has; try { has = !!data(t).mcp_servers?.forgeboard; } catch (e) { throw Error(BY_HAND + 'The file already has a mistake in it.'); } if (has) save(plan(t, null)); },
  plan
};
