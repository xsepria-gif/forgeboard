// Reads a design doc with rules only. No AI and no internet. It matches words, headings, lists and tables.
(g => {
const PACKS = typeof module === 'object' ? require('./packs.js') : g.PACKS;
const STAGES = ['Foundation', 'Core game', 'Content', 'Long-term goals', 'Playing together', 'Finish and launch'];
const clean = s => String(s).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]{1,3}(?=\S)|(?<=\S)[*_`]{1,3}/g, '').replace(/\s+/g, ' ').trim();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1), short = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '');
const noNum = s => s.replace(/^(?:(?:section|chapter|part)\s+)?(?:\d+(?:\.\d+)*[.):]?|[ivx]+[.)]|[a-z][.)])\s+/i, '').replace(/[:.\s]+$/, '').trim();
const title = s => { s = noNum(clean(s)); if (s === s.toUpperCase() && /[A-Z]{3}/.test(s)) s = s.toLowerCase().replace(/(^|[\s(/&-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(And|Or|Of|The|A|An|In|On|To|For|With)\b/g, (m, w, i) => i ? m.toLowerCase() : m).replace(/\b(Ui|Ux|Xp|Hud|Npcs?|Pvp|Ai|Vfx|Sfx|Gdd|Hp)\b/g, m => m.toUpperCase().replace('NPCS', 'NPCs')); return s; };

/* ---------- 1. text to sections ---------- */
const BUL = /^\s*(?:[-*+•▪◦‣●○]|\d{1,3}[.)]|[a-z][.)]|\[[ xX]?\])\s+/;
function parse(text) {
  const L = String(text).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n'), secs = [], hash = L.filter(l => /^#{1,6}\s+\S/.test(l)).length >= 2;
  const nums = L.filter(l => /^\s{0,3}\d+(?:\.\d+)*[.)]?\s+[A-Z][^.!?]{1,70}$/.test(l)), dotted = nums.filter(l => /^\s*\d+\.\d+/.test(l)).length >= 2;
  let s = { level: 0, title: '', paras: [], items: [], tables: [], subs: [], body: [] }, tbl = null, sub = null, fence = false; secs.push(s);
  const open = (level, t) => { t = clean(t).replace(/\s*#+$/, ''); if (!t) return; s = { level, raw: t, title: title(t), paras: [], items: [], tables: [], subs: [], body: [] }; secs.push(s); tbl = null; sub = null; };
  const blank = i => i < 0 || i >= L.length || !L[i].trim();
  for (let i = 0; i < L.length; i++) {
    const l = L[i], t = l.trim(); if (/^(```|~~~)/.test(t)) { fence = !fence; continue; }
    if (!t) { if (tbl) tbl = null; continue; } if (/^([-_*=]\s*){3,}$/.test(t)) continue;
    let m;
    if (!fence && (m = t.match(/^(#{1,6})\s+(.+)/))) { open(m[1].length, m[2]); continue; }
    // Tables: markdown or tab separated
    if (!fence && (/^\|.*\|$/.test(t) || (t.includes(' | ') && t.split('|').length > 1 && !BUL.test(l)) || /\t/.test(t))) {
      const c = (t.includes('|') ? t.replace(/^\||\|$/g, '').split('|') : t.split('\t')).map(clean);
      if (c.every(x => /^:?-{2,}:?$/.test(x) || !x)) continue;
      if (c.filter(Boolean).length > 1) { if (!tbl) { tbl = { rows: [] }; s.tables.push(tbl); } tbl.rows.push(c); continue; }
    }
    tbl = null;
    if (!fence && !hash) {
      const nx = (L[i + 1] || '').trim(); if (/^={3,}$/.test(nx)) { open(1, t); i++; continue; } if (/^-{3,}$/.test(nx) && t.length < 80 && !BUL.test(l)) { open(2, t); i++; continue; }
      if ((m = t.match(/^(?:section|chapter|part)?\s*(\d+(?:\.\d+)*)[.):]?\s+(\S.{1,70})$/i)) && !/[.!?;,]$/.test(m[2]) && /^[A-Z"“]/.test(m[2]) && (dotted ? (m[1].includes('.') || blank(i - 1)) : blank(i - 1) && (blank(i + 1) || !/^\s*\d+[.)]/.test(L[i + 1])))) { open(m[1].split('.').length, t); continue; }
      if (t.length < 60 && t === t.toUpperCase() && /[A-Z]{3}/.test(t) && !BUL.test(l)) { open(1, t); continue; }
      if (t.length < 50 && blank(i - 1) && !BUL.test(l) && (/^[A-Z][^.!?,;]*:$/.test(t) || (/^[A-Z][^.!?,;:]*$/.test(t) && t.split(/\s+/).length <= 6 && !blank(i + 1)))) { open(2, t); continue; }
    }
    if ((m = t.match(/^(?:\*\*|__)(\d+(?:\.\d+)+\.?\s+[^*]{2,70})(?:\*\*|__)$/))) { open(m[1].trim().split(/\s/)[0].split('.').filter(Boolean).length, m[1]); continue; }
    // "**Name**" alone on a line, or "**Name:** text", starts a named thing
    if ((m = t.match(/^(?:[-*+•]\s+|\d+[.)]\s+)?(?:\*\*|__)(.{2,70}?)(?:\*\*|__)\s*(?:[:–—-]\s*)?(.*)$/)) && !/[.!?]$/.test(m[1])) {
      const n = clean(m[1]).replace(/:$/, ''), kv = m[2] && m[2].length < 60 && /^(version|platform|genre|author|date|status|project status|development|target|audience|engine|team|title|name|game title|working title|rating|price)\b/i.test(n);
      if (kv) { s.kv = { ...(s.kv || {}), [n.toLowerCase()]: clean(m[2]) }; s.body.push(clean(t)); continue; }
      sub = { name: n, text: clean(m[2]), items: [] }; s.subs.push(sub); s.body.push(n + (sub.text ? ': ' + sub.text : '')); continue;
    }
    if (BUL.test(l)) { const x = clean(l.replace(BUL, '')); if (!x) continue; if (!sub && !s.items.length && /:$/.test(s.paras.at(-1) || '')) s.lead = s.paras.at(-1).replace(/:$/, ''); const o = /^\s*\d/.test(l); (sub ? sub.items : s.items).push(x); s.body.push(x); if (o) s.ordered = (s.ordered || 0) + 1; continue; }
    const x = clean(t); s.body.push(x); if (sub && !sub.items.length && !sub.text) sub.text = x; else { sub = null; s.paras.push(x); }
  }
  // Several lines like "Name: text" are really a list of named things
  secs.forEach(x => { for (const k of ['paras', 'items']) { const R = /^([A-Z][\w'’ -]{1,32}):\s+(\S.*)$/, m = x[k].filter(t => R.test(t)); if (m.length < 3 || m.length < x[k].length * .6 || x.subs.length) continue; const num = m.filter(t => /:\s*[\d.,]+\s*\S{0,8}$/.test(t)).length; if (num > m.length / 2) continue; x.subs = m.map(t => { const q = t.match(R); return { name: q[1], text: q[2], items: [] }; }); x[k] = x[k].filter(t => !R.test(t)); } });
  // Give each section its parents, so "Trade Safety" knows it sits inside "Trading"
  const st = []; secs.forEach((x, i) => { x.i = i; if (!i) return; while (st.length && st.at(-1).level >= x.level) st.pop(); x.up = st.map(y => y.i); st.push(x); });
  return secs;
}

/* ---------- 2. what kind of section is it? ---------- */
const META = /\b(overview|introduction|summary|vision|concept|pitch|audience|genre|inspiration|references?|roadmap|timeline|schedule|milestones? plan|team|budget|appendix|glossary|version|changelog|table of contents|contents|objective|conclusion|notes|technical|architecture|project structure|art style|visual (?:style|direction|identity)|unique selling|platforms?|risks?|marketing plan|core (?:gameplay )?loop|game(?:play)? loop|identity)\b/i;
const OPEN = /\b(open (?:design )?(?:questions?|decisions?|issues?|items?)|undecided|unresolved|tbd|to be (?:decided|determined)|questions? to answer|unknowns?)\b/i;
const RULE = /\b(pillars?|principles?|rules?|guidelines|philosophy|must[- ]haves?|constraints?|requirements)\b/i;
const TBD = /\b(tbd|tba|to be (?:decided|determined|designed|confirmed|finali[sz]ed|announced)|undecided|not (?:yet )?(?:been )?(?:final(?:i[sz]ed)?|decided|confirmed|determined|finalized)|remains? (?:to be|undecided|open)|still (?:need|have) to decide|should be confirmed|haven'?t decided|idk|i don'?t know|maybe|not sure (?:if|yet|about|how))\b|\?\?+/i;
const NOPE = /\b(?:no|not|won'?t|will not|never|without|isn'?t|aren'?t)\b[^.]{0,50}\b(?:included?|planned?|required|part of|added?|support(?:ed)?|have|feature[ds]?)\b|\b(?:out of scope|not planned|cut from|no plans?)\b|\bno\s+\w+(?:[- ]\w+)?\s+(?:in|at all|anywhere|for now)\b|^no\s+\w/i;
const OUT = /\b(not planned|out of scope|won'?t (?:have|include)|not included|excluded|cut (?:features|content)|non[- ]?goals?)\b/i;
const sentences = b => b.flatMap(x => x.split(/(?<=[.!?])(?<!\b(?:e\.g|i\.e|vs|etc|st|mr|mrs|ms|dr)\.)\s+(?=[\p{L}\d"“(])/iu)).map(x => x.trim()).filter(x => x.length > 2);

/* ---------- 3. the plan ---------- */
function plan(text, opt = {}) {
  const secs = parse(text), words0 = String(text).split(/\s+/).length, ease = words0 < 300 ? .07 : words0 < 700 ? .16 : words0 < 1500 ? .45 : 1, full = secs.map(s => s.body.join('\n')).join('\n'), kv = Object.assign({}, ...secs.map(s => s.kv || {}));
  // name
  const generic = /^(?:the\s+)?(?:(?:complete|full|master|initial)\s+)*(?:game design (?:document|doc)|gdd|design (?:document|doc)|game (?:document|overview|concept|title)|overview|introduction|table of contents|contents|untitled)(?:\s*\(?gdd\)?)?$/i;
  let name = kv.title || kv.name || kv['game title'] || kv['working title'] || (full.match(/^(?:game |working )?(?:title|name)\s*[:–-]\s*(.{2,50})$/im) || [])[1];
  if (!name) for (const s of secs.slice(1, 4)) { const c = s.title.replace(/\s*[:–—|-]\s*(?:game design (?:document|doc)|gdd|design doc(?:ument)?).*$/i, '').replace(/\s+(?:game design (?:document|doc)|gdd|design doc(?:ument)?)$/i, '').replace(/^(?:game design (?:document|doc)|gdd)\s*[:–—|-]\s*/i, '').trim(); if (c && !generic.test(c) && c.length < 50 && !/^\d/.test(s.raw)) { name = c; break; } if (/^\d/.test(s.raw)) break; }
  if (!name) { const p = secs[0].paras[0]; if (p && p.length < 45 && !/[.!?]$/.test(p)) name = title(p); }
  if (!name && opt.file) name = title(opt.file.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').replace(/\b(?:gdd|design|document|doc|final|v\d+)\b/gi, '')); name = short(name || 'Untitled game', 60);
  // one-sentence summary
  const about = secs.filter(s => /\b(concept|overview|summary|pitch|introduction|about|vision|objective)\b/i.test(s.title)).concat(secs), first = about.flatMap(s => sentences(s.paras)).find(p => p.length > 30 && !TBD.test(p)) || '';
  const sum = short(cap(first.replace(/^(?:ok(?:ay)?|so|um|basically)[ ,]+(?:so )?/i, '')), 280), mp = /\b(multi ?player|co-?op|online|other players|player-to-player|pvp|servers?)\b/i.test(sentences(full.split('\n')).filter(l => !NOPE.test(l)).join('\n')) && !/\bsingle[- ]player only\b/i.test(full);
  // which sections are about which packs
  const RX = PACKS.map(p => new RegExp('\\b(?:' + p.re + ')\\b', 'gi')), hits = (i, t) => (t.match(RX[i]) || []).length;
  // everyday words that prove little on their own, such as "run a hotel" or "a room"
  const WEAK = /^(?:runs?|running|walk\w*|climb\w*|rolls?|rooms?|rewards?|combos?|attacks?|block\w*|part(?:y|ies)|drops?|turns?|energy|powers?|host\w*|places?|worlds?|characters?|acts?|slow\w*|index|controls?|ui|load\w*|environments?|exp|skills?|abilit\w+|seeds?|queues?|rounds?|items?|levels?|locations?|areas?|social|season\w*|voice|materials?|animals?|plants?|farm\w*|discover\w*|stores?|energy|damage|tasks?|sound design|effects?|titles?|events?|cards?|packs?)$/i, firm = (i, t) => (t.match(RX[i]) || []).reduce((n, w) => n + (WEAK.test(w) ? .5 : 1), 0);
  const deep = s => s.i && !META.test(s.title) && !OPEN.test(s.title) && !OUT.test(s.title), info = PACKS.map(() => ({ score: 0, heads: [], no: [], names: new Set() })), planned = secs.map(s => [s.i, ...(s.up || [])].some(i => /\b(roadmap|milestones?|schedule|current confirmed|confirmed (?:design )?decisions|open (?:design )?(?:questions|decisions)|project structure|table of contents)\b/i.test(secs[i].title)));
  secs.forEach(s => { const lines = sentences(s.body);
    PACKS.forEach((p, i) => { const I = info[i]; if (s.i && !planned[s.i]) { const h = hits(i, s.title); if (h && deep(s)) { const w = s.title.split(/\s+/).length; I.score += 6; I.heads.push([s, h / w]); } }
      const own = I.heads.some(x => x[0] === s); s.subs.forEach(b => { if (!planned[s.i] && deep(s) && hits(i, b.name) && b.name.split(/\s+/).length <= 4) { I.score += 1.5; I.names.add(b.name); } });
      for (const l of lines) { const n = hits(i, l); if (!n) continue; if ((NOPE.test(l) || OUT.test(s.title)) && l.length < 160) { I.no.push(l); continue; } I.score += (planned[s.i] ? .1 : own ? .3 : l.split(/\s+/).length <= 4 ? .7 : .4) * Math.min(2, n); (I.words ??= new Set()); for (const w of l.match(RX[i])) I.words.add(w.toLowerCase()); } }); });
  // a heading names only the pack it fits best
  const best = {}; PACKS.forEach((p, i) => info[i].heads.forEach(([s, f]) => { const v = f - Math.min(info[i].score, 400) / 2000; if (!best[s.i] || v > best[s.i][1]) best[s.i] = [i, v]; }));
  const NEED = { setup: 0, saving: 0, testing: 0, launch: 0 }, BROAD = { health: 5, levels: 4, camera: 4, input: 4, hud: 5, menu: 5, farming: 5, world: 5, equipment: 6, events: 5, idle: 5, cards: 6, turns: 5, status: 5, puzzle: 5, npc: 5, story: 6, fear: 5, racing: 6, vehicles: 5, daynight: 5, social: 5, lobby: 6, building: 4.5, waves: 6, multiplayer: 3.5, effects: 5, audio: 4, movement: 5, cosmetics: 5, survival: 5, stealth: 5, ranged: 5, melee: 5, tutorial: 4, access: 5, performance: 5, monetization: 5, procgen: 5, rhythm: 6, platforming: 5, collection: 5, loot: 4.5, enemies: 5, testing: 0, prestige: 4, variants: 4.5, daily: 4, shop: 5, gates: 4.5, gathering: 5, events_: 5 };
  const use = PACKS.map((p, i) => { const I = info[i], own = Object.values(best).some(b => b[0] === i), wide = (I.words?.size || 0) >= 2; return p.id in NEED || own || (I.score >= (BROAD[p.id] || 4.5) * ease * (wide || ease < 1 ? 1 : 1.6) && (ease === 1 || [...I.words || []].some(w => !WEAK.test(w)) || (I.words?.size || 0) >= 3) && I.no.length < I.score); });
  // docs about several worlds or phases must not lose a pack only because its heading went to a neighbour
  const idx = PACKS.map((p, i) => i).filter(i => use[i]), on = new Set(idx.map(i => PACKS[i].id));
  // a heading with an invented name, such as "The Warden", goes to the pack its text is clearly about
  secs.forEach(s => { if (!s.i || !deep(s) || planned[s.i] || best[s.i] || RULE.test(s.title) || s.body.length < 2) return; const t = s.body.join('\n'); let b = -1, v = ease === 1 ? 3.9 : 1.9; for (const i of idx) { if (Object.values(best).some(x => x[0] === i) || NEED[PACKS[i].id] === 0) continue; const w = new Set((t.match(RX[i]) || []).map(x => x.toLowerCase())).size; if (w > v) { v = w; b = i; } } if (b >= 0) best[s.i] = [b, .01]; });
  const own = {}; for (const k in best) if (use[best[k][0]]) (own[best[k][0]] ??= []).push(secs[k]);
  const sys = [], guide = {}, used = new Set(), names = new Set(), uid = (() => { let n = 0; return p => p + (++n).toString(36); })();
  const factsOf = (i, list) => { const out = [], addL = t => { t = short(t, 460); if (!out.includes(t)) out.push(t); }, add = t => { t = short(cap(t.replace(/^[-•]\s*/, '')), 240).replace(/[:;,]$/, ''); if (t.length > 8 && !TBD.test(t) && !out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t); };
    for (const s of list) { const P = s.title; s.paras.filter(p => !/:$/.test(p)).flatMap(p => sentences([p])).forEach(t => { if (!/^(?:these|they|this|it|the following|examples?|possible|potential|rules?|such as)\b.{0,60}:$/i.test(t)) add(t); }); if (s.items.length) if (s.items.length > 1 && s.items.every(x => x.length < 60)) addL(`${P}: ${s.lead ? s.lead + ': ' : ''}${s.items.slice(0, 16).map(x => x.replace(/[.;]$/, '')).join(', ')}`); if (s.items.some(x => x.length >= 60)) s.items.forEach(add); s.subs.forEach(b => add(b.name + (b.text ? ': ' + b.text : '') + (b.items.length ? ': ' + b.items.slice(0, 8).map(x => x.replace(/[.;]$/, '')).join(', ') : ''))); s.tables.forEach(t => add(`${P} table: ${t.rows.slice(1, 9).map(r => r.join(' = ')).join('; ')}`)); }
    if (out.length < 14 && i >= 0) secs.forEach(s => { if (list.includes(s) || planned[s.i]) return; sentences(s.body).forEach(l => { if (out.length < 14 && l.split(/\s+/).length > 4 && hits(i, l) && !NOPE.test(l)) add(l); }); });
    return out.slice(0, 16); };
  for (const i of idx) { const p = PACKS[i], I = info[i], list = (own[i] || []).slice(); 
    // sub-headings with no better home belong to their parent
    for (const s of secs) if (s.i && !best[s.i] && deep(s) && !planned[s.i] && (s.up || []).some(u => list.some(x => x.i === u) && secs[u].i === s.up.at(-1))) list.push(s);
    list.sort((a, b) => a.i - b.i); list.forEach(s => used.add(s.i));
    const h = (own[i] || []).filter(s => { const n = s.title.replace(/\b(the|a|an|system|systems|mechanics?|features?|design)\b/gi, '').trim().split(/\s+/); return n.length <= 4 && s.title.length <= 34 && !/\b(rules?|types?|requirements?|features?|principles|categories|resources|stat(?:s|istics)?|methods|capacity|safety|animations?|and)\b/i.test(s.title); }).sort((a, b) => best[b.i][1] - best[a.i][1] || a.level - b.level)[0];
    let t = h ? h.title : p.t; if (names.has(t.toLowerCase())) t = p.t; names.add(t.toLowerCase());
    const no = I.no.filter(l => l.length < 140).slice(0, 3), miss = !(I.score > 0);
    sys.push({ id: p.id, t, st: p.st, c: p.c, ic: p.ic, what: p.what, need: p.need.filter(n => on.has(n)), ai: miss, todo: p.todo.map(x => ({ id: uid('t'), c: x[0], h: x[1], t: x[2] })), test: p.test, o: i });
    const F = miss ? [] : factsOf(i, list); if (F.length > 2) sys.at(-1).todo.push({ id: uid('t'), c: 'test', h: .5, t: `Compare it with everything your doc says about ${short(t.toLowerCase(), 40)}` });
    guide[p.id] = { f: F, a: p.a.map((q, k) => ({ id: 'a' + k, q })), r: p.r.map(x => ({ r: x[0], t: x[1] })), c: p.k.slice(), x: [...p.x, ...no] };
  }
  // technical sections belong to project setup, and tables of settled decisions go to the system each row is about
  const words = {}; idx.forEach(i => (own[i] || []).forEach(s => s.title.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 4 && !/^(?:world|system|design|player|level|other|exact|rules|stage)/.test(w)).forEach(w => (words[w] ??= new Set()).add(i))));
  const fit = t => { let b = -1, v = 0; const w = new Set(t.toLowerCase().split(/[^a-z]+/)); for (const i of idx) { const k = firm(i, t) + [...w].reduce((n, x) => n + (words[x]?.has(i) ? .7 : 0), 0) - info[i].score / 5000; if (k > v) { v = k; b = i; } } return b < 0 ? '' : PACKS[b].id; };
  const tech = s => /\b(technical|architecture|server authority|configuration|project structure|code structure|tech stack)\b/i.test(s.title), G0 = guide.setup;
  secs.forEach(s => { if (!s.i || used.has(s.i)) return; if (tech(s) || (s.up || []).some(u => tech(secs[u]))) { if (/structure/i.test(s.title) && s.body.length > 14) G0.f.push(`Your doc suggests this layout: ${short(s.body.join(', '), 420)}`); else G0.f.push(...factsOf(-1, [s])); G0.f = [...new Set(G0.f)].slice(0, 20); used.add(s.i); return; }
    if (/\b(confirmed|settled|final|current) (?:design )?decisions\b/i.test(s.title) || /\bdecisions made\b/i.test(s.title)) { s.tables.forEach(t => t.rows.slice(1).forEach(r => { const id = fit(r[0]) || fit(r.join(' ')), x = guide[id]; if (x && r[1] && x.f.length < 20) x.f.push(`Already settled: ${r.filter(Boolean).join(': ')}`); })); s.items.forEach(t => { const x = guide[fit(t)]; if (x && x.f.length < 20) x.f.push('Already settled: ' + t); }); used.add(s.i); } });
  // 4. sections that no pack knows become their own simple cards
  const isRule = s => RULE.test(s.title), pid = s => s.up?.at(-1);
  for (const s of secs) { if (!s.i || used.has(s.i) || !deep(s) || planned[s.i] || isRule(s) || best[s.i] && use[best[s.i][0]] || OUT.test(s.title)) continue; if (s.level === 1 && s.i === 1 || generic.test(s.title.replace(/^.*?:\s*/, ''))) continue;
    const size = s.items.length + s.subs.length * 2 + s.paras.length; if (size < 2 || s.title.length > 60 || (s.up || []).some(u => META.test(secs[u].title) && secs[u].level > 0 && u !== 1 || isRule(secs[u]))) continue; if ((s.up || []).some(u => used.has(u) && u !== 1)) { used.add(s.i); continue; }
    const id = 'doc-' + uid(''), things = s.subs.length ? s.subs.map(b => b.name) : s.items, todo = [{ id: uid('t'), c: 'design', h: 1, t: `Write down exactly how ${short(s.title, 40)} works` }, ...things.slice(0, 7).map(x => ({ id: uid('t'), c: /\b(art|model|animat|visual|look|effect|icon)/i.test(x) ? 'art' : /\b(sound|music|audio)/i.test(x) ? 'sound' : /\b(screen|menu|ui|show|display|button)/i.test(x) ? 'ui' : 'code', h: 1.5, t: short(cap(x.replace(/[.;:]$/, '')), 120) }))];
    used.add(s.i); sys.push({ id, t: short(s.title, 60), st: 2, c: 'design', ic: 'idea', what: short(sentences(s.paras)[0] || `From your doc: ${s.title}.`, 260), need: [], ai: false, own: true, todo, test: `Try every part of ${short(s.title, 40)} your doc lists. Each one works, and nothing else broke.`, o: 50 + s.i });
    guide[id] = { f: factsOf(-1, [s]), a: [`What should the player feel or do because of ${s.title}?`, 'How does it start, and how does it end?', 'What are the exact numbers, limits and times?', 'What does it look and sound like?', 'What happens when it goes wrong?', 'Which other systems does it change?', 'What must be saved?', 'What is the smallest version worth building first?'].map((q, k) => ({ id: 'a' + k, q })), r: [['It can be started twice at once', 'trigger it quickly'], ['It stays half finished when the player leaves', 'quit in the middle'], ['It gives a reward or effect more than once', 'repeat it and reload'], ['Players do not understand it', 'ask someone new to explain it'], ['It breaks something that already works', 'play the earlier systems again'], ['It slows weak devices', 'use it at the busiest moment']].map(x => ({ r: x[0], t: x[1] })), c: ['Whether the engine already has something for this'], x: ['Anything your doc does not mention for this part'] };
  }
  sys.sort((a, b) => a.st - b.st || a.o - b.o);
  // every system must come after what it needs
  for (let n = 0; n < 5; n++) sys.forEach(s => { s.need.forEach(k => { const d = sys.find(x => x.id === k); if (d && d.st > s.st) s.st = d.st; }); }); sys.sort((a, b) => a.st - b.st || a.o - b.o);
  const pos = {}; for (let n = 0; n < 200; n++) { sys.forEach((s, k) => pos[s.id] = k); const bad = sys.findIndex((s, k) => s.need.some(q => pos[q] > k)); if (bad < 0) break; const s = sys.splice(bad, 1)[0]; const at = Math.max(...s.need.map(q => sys.findIndex(x => x.id === q))); sys.splice(at + 1, 0, s); }
  const stage = STAGES.map((t, i) => sys.some(s => s.st === i) ? t : null), map = {}; let n = 0; stage.forEach((t, i) => { if (t) map[i] = n++; }); sys.forEach(s => { s.st = map[s.st]; delete s.o; });
  // 5. decisions
  const dec = [], seen = new Set();
  const ask = (t, sec) => { t = cap(noNum(t.replace(/^(?:tbd|todo|open|question)\s*[:–-]\s*/i, ''))).replace(/[;,]$/, ''); const k = t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (k.length < 6 || seen.has(k) || dec.length >= 40 || t.length > 220) return; for (const x of seen) if (x.includes(k) || k.includes(x)) return; seen.add(k); dec.push({ id: uid('d'), s: fit(t) || fit(sec?.title || ''), q: /[.?!]$/.test(t) ? t : t + (/^(?:how|what|which|who|when|where|why|should|does|do|is|are|can|will)\b/i.test(t) ? '?' : ''), a: '', k: 'gap' }); };
  secs.filter(s => OPEN.test(s.title)).forEach(s => [...s.items, ...s.subs.map(b => b.name)].forEach(t => ask(t, s)));
  const listed = dec.length >= 6;
  secs.forEach(s => { if (OPEN.test(s.title)) return; sentences(s.body).forEach(l => { if (listed && /^(?:the exact|their exact|exact|these|the proposed|this)\b/i.test(l)) return; if (l.length < 220 && (TBD.test(l) || (/\?$/.test(l) && !/^["“]/.test(l) && !/^(?:why|who said)/i.test(l)))) ask(/^(?:\w+\s+){0,2}(?:these|this|it|its|they|their)\b/i.test(l) && s.title ? `${s.title}: ${l}` : l, s); }); s.tables.forEach(t => t.rows.slice(1).forEach(r => r.forEach((c, k) => { if (/^(?:tbd|tba|\?+|undecided)$/i.test(c)) ask(`${s.title || 'Table'}: ${r[0]}, ${t.rows[0][k] || 'missing value'}?`, s); }))); });
  // 6. rules
  const rules = [], rule = t => { t = short(cap(t.replace(/^[-•]\s*/, '')), 220); if (t.length > 14 && t.length < 220 && rules.length < 14 && !TBD.test(t) && !rules.some(r => r.toLowerCase().includes(t.toLowerCase().replace(/[.!?]$/, '')))) rules.push(/[.!?]$/.test(t) ? t : t + '.'); };
  secs.filter(s => RULE.test(s.title) && !planned[s.i] && !used.has(s.i)).forEach(s => { s.subs.forEach(b => rule(b.name + (b.text ? ': ' + b.text : ''))); s.items.forEach(rule); });
  secs.forEach(s => { if (!planned[s.i]) sentences(s.paras).forEach(l => { if (/\b(must (?:be|not|never|have|always|make|match|include|support)|should (?:never|always)|no pay[- ]to[- ]win)\b/i.test(l) && l.length < 160 && !/:$/.test(l)) rule(l); }); });
  secs.filter(s => OUT.test(s.title)).forEach(s => sentences(s.body).forEach(l => rule('Not in this game: ' + l)));
  // 7. tabs from tables, named things, ordered steps and chapters
  const tabs = [], top = s => { let t = s; for (const u of s.up || []) if (secs[u].i > 1 || secs[u].level > 1) { t = secs[u]; break; } return t; }, G = {};
  const icon = t => { let b = 'cards', v = 0; PACKS.forEach((p, i) => { const k = hits(i, t); if (k > v) { v = k; b = p.ic; } }); return b; };
  secs.forEach(s => { if (!s.i || planned[s.i] || OPEN.test(s.title) || /\b(roadmap|technical|architecture|version|contents|structure)\b/i.test(s.title)) return; const B = [];
    s.tables.forEach((t, k) => { if (t.rows.length < 2) return; const w = Math.min(10, Math.max(...t.rows.map(r => r.length))), pad = r => Array.from({ length: w }, (_, i) => r[i] || ''); B.push({ type: 'table', title: s.title + (k ? ' ' + (k + 1) : ''), cols: pad(t.rows[0]).map((c, i) => c || 'Column ' + (i + 1)), rows: t.rows.slice(1, 101).map(pad) }); });
    if (s.subs.length >= 2 && !isRule(s)) { const chapters = s.subs.filter(b => /^(?:day|night|act|chapter|phase|stage|wave|level|week|year|season|part|episode)\s+(?:\d+|[ivx]+|one|two|three|four|five)\b/i.test(b.name)).length >= 2;
      if (chapters) B.push({ type: 'timeline', title: s.title, items: s.subs.map(b => ({ when: (b.name.match(/^\w+\s+\w+/) || [''])[0], name: b.name.replace(/^\w+\s+\w+\s*[:–—-]?\s*/, '') || b.name, text: [b.text, ...b.items].filter(Boolean).join(' ') })) });
      else B.push({ type: 'cards', title: s.title, items: s.subs.map(b => { const stats = {}, rest = []; b.items.forEach(x => { const m = x.match(/^([A-Z][\w /%-]{1,24})\s*[:=]\s*(.{1,40})$/); if (m) stats[m[1]] = /^-?\d+(?:\.\d+)?$/.test(m[2]) ? +m[2] : m[2]; else rest.push(x.replace(/[.;]$/, '')); }); return { name: b.name.replace(/\s+[—–-]\s+.*$/, ''), tag: (b.name.match(/\s+[—–-]\s+(.*)$/) || [])[1] || '', text: short([b.text, rest.join(', ')].filter(Boolean).join(' '), 380), icon: icon(b.name + ' ' + s.title), stats }; }) }); }
    if ((s.ordered || 0) >= 4 && s.items.length >= 4 && s.items.length <= 14 && /\b(loop|flow|cycle|steps?|sequence|process|how it works|progression|gameplay)\b/i.test(s.title)) { const it = s.items, loop = /\b(repeat|again|loop|start over|back to)\b/i.test(it.at(-1)) || /\bloop|cycle\b/i.test(s.title), N = (loop && /\b(repeat|again)\b/i.test(it.at(-1)) ? it.slice(0, -1) : it).map((x, k) => ({ id: 'n' + k, name: short(cap(x.replace(/[.;]$/, '')), 44), text: x.length > 44 ? x : '' })); B.push({ type: 'flow', title: s.title, nodes: N, links: N.map((_, k) => k < N.length - 1 ? { from: 'n' + k, to: 'n' + (k + 1) } : loop ? { from: 'n' + k, to: 'n0', label: 'repeat' } : null).filter(Boolean) }); }
    if (/\bstages?\b/i.test(s.title + s.items.join()) || /\bevolution\b/i.test(s.title)) { /* short ordered lists of stages */ const it = s.items; if ((s.ordered || 0) >= 2 && it.length <= 7 && it.every(x => x.length < 40) && !B.some(b => b.type === 'flow')) B.push({ type: 'flow', title: s.title, nodes: it.map((x, k) => ({ id: 'n' + k, name: x.replace(/[.;]$/, ''), text: '' })), links: it.slice(1).map((_, k) => ({ from: 'n' + k, to: 'n' + (k + 1) })) }); }
    if (B.length) { const t = top(s); (G[t.i] ??= { t, B: [], from: [] }).B.push(...B); G[t.i].from.push(s.i); } });
  // the places in a doc, linked in the order they appear
  const tabName = t => { let n = t.title.replace(/^(?:the\s+)/i, '').replace(/\s*(?:system|systems|design|mechanics?)$/i, '').replace(/^(world \d+)\s*[—–:-].*$/i, '$1'); return short(n.replace(/\s+(?:and|&)\s+.*$/i, m => n.length > 22 ? '' : m), 22) || 'Details'; };
  Object.values(G).sort((a, b) => b.B.length - a.B.length || a.t.i - b.t.i).slice(0, 8).sort((a, b) => a.t.i - b.t.i).forEach(x => { let n = tabName(x.t), k = 2; const base = n; while (tabs.some(t => t.t === n)) n = short(base, 19) + ' ' + k++; tabs.push({ id: 'tab' + tabs.length, t: n, ic: icon(x.t.title), about: x.B.map(b => b.title).join(', '), want: [], blocks: x.B.slice(0, 30), from: x.from }); });
  // an adjustable starting simulator, only when the game has an economy
  if (on.has('economy') && !tabs.some(t => /econom/i.test(t.t)) || on.has('economy') && tabs.length < 9) { const eco = tabs.find(t => /econom|currenc/i.test(t.t)), B = [{ type: 'sim', title: 'Economy starter', text: 'Example numbers, not from your doc. Change them to match your game.', params: [{ key: 'gain', name: 'Money earned each second', value: 2, min: 0, max: 100, step: .5 }, { key: 'price', name: 'First upgrade price', value: 50, min: 1, max: 5000, step: 1 }, { key: 'grow', name: 'Price increase per upgrade, %', value: 15, min: 0, max: 100, step: 1 }, { key: 'boost', name: 'Earning boost per upgrade, %', value: 10, min: 0, max: 100, step: 1 }], vars: [{ key: 'income', name: 'Money per second', start: 2, next: 'gain * (1 + boost / 100) ^ upgrades' }, { key: 'cost', name: 'Next price', start: 50, next: 'price * (1 + grow / 100) ^ upgrades' }, { key: 'upgrades', name: 'Upgrades bought', start: 0, next: 'upgrades + (money + income >= cost ? 1 : 0)' }, { key: 'money', name: 'Money', start: 0, next: 'money + income - (money + income >= cost ? cost : 0)' }], chart: 'income' }]; if (eco) eco.blocks.push(...B); else tabs.push({ id: 'tab' + tabs.length, t: 'Economy', ic: 'flow', about: 'A simulator to tune earning and prices', want: [], blocks: B, from: [] }); }
  // 8. where every heading went
  const cov = secs.slice(1).map(s => { const t = tabs.find(t => t.from.includes(s.i)), kids = secs.filter(x => (x.up || []).includes(s.i)); let to = '';
    if (OPEN.test(s.title)) to = 'Decisions'; else if (OUT.test(s.title)) to = 'Rules'; else if (RULE.test(s.title) && !used.has(s.i) && (s.items.length || s.subs.length)) to = 'Rules'; else if (planned[s.i] && !used.has(s.i) && /\b(roadmap|milestones?|schedule|stage|phase|sprint|week|month)\b/i.test(s.title + ' ' + (s.up || []).map(u => secs[u].title).join(' '))) to = 'Build order'; else if (used.has(s.i)) to = t && !own[best[s.i]?.[0]]?.includes(s) ? t.t : 'Board'; else if (t) to = t.t; else if (s.i === 1 || about.slice(0, 6).includes(s) && /\b(concept|overview|summary|pitch|introduction|about|vision|objective)\b/i.test(s.title) || generic.test(s.title)) to = 'Summary'; else if (kids.length && !s.body.length) to = 'Heading only'; else if ((s.up || []).some(u => used.has(u) && u !== 1)) to = 'Board'; return { h: short(s.title, 100), to, i: s.i }; }).filter(c => c.h);
  cov.forEach(c => { if (!c.to) { const k = cov.filter(x => (secs[x.i].up || []).includes(c.i)); if (k.length && k.every(x => x.to) && secs[c.i].body.length < 3) c.to = 'Heading only'; } });
  tabs.forEach(t => delete t.from);
  return { game: { t: name, sum, eng: opt.eng || 'none', det: opt.det || '', mp, rules, stages: stage.filter(Boolean), status: 'draft', made: Date.now(), file: opt.file || '', tabs, dec, sys, cov: cov.map(({ h, to }) => ({ h, to })), rd: 1 }, guide: { s: guide } };
}
// One pack as a ready card, for adding by hand
function fromPack(id, stages) { const p = PACKS.find(x => x.id === id), n = () => Math.random().toString(36).slice(2, 8); return { card: { id: p.id, t: p.t, c: p.c, ic: p.ic, what: p.what, need: p.need, todo: p.todo.map(x => ({ id: n(), c: x[0], h: x[1], t: x[2] })), test: p.test, st: Math.max(0, stages.indexOf(STAGES[p.st])) }, guide: { f: [], a: p.a.map((q, k) => ({ id: 'a' + k, q })), r: p.r.map(x => ({ r: x[0], t: x[1] })), c: p.k, x: p.x } }; }
const api = { parse, plan, fromPack, PACKS, STAGES }; if (typeof module === 'object') module.exports = api; else g.Reader = api;
})(globalThis);
