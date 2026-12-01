/* ======================= THE DECK · the line as the story, short cards, presenter view, checks API =======================
   Slides: cover → factory → the line (every step, outside then inside) → shipping → results, controls, client, scale,
   plans → thank you → appendix (programme material). The card shows at most a sentence or two, a schema and a few
   numbers; the full source text goes to the presenter view (`more`) with its M2 path (`src`). */

/* ---------- copy: verbatim prefixes only, cut at a sentence or clause, never inside a number ---------- */
const norm = t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
const sentencesOf = t => norm(t).split(/(?<=[.!?])\s+(?=[A-Z0-9“"‘(])/).filter(Boolean).reduce((a, x) => { if (a.length && /(^|\s)\d{1,2}\.$/.test(a[a.length - 1])) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []);
// The card keeps the team's words: the first sentence, and when that sentence runs long (past about 1.6 × n words)
// it is cut at a clause, or at a word but never after a number, and marked "…". The full text stays in the presenter view.
const CLIPSTOP = /^(a|an|and|or|but|the|of|to|in|on|for|with|by|from|at|as|is|are|was|were|be|that|which|into|per|its|their|our|via|so|than|then)$/i;
function clip(t, max) {
  const s = norm(t), w = s.split(' ');
  if (!max || w.length <= Math.ceil(max * 1.2)) return s; /* a sentence that ends just past the budget stays whole */
  let cut = -1, strong = -1;
  for (const m of s.matchAll(/[;:,–—](?=\s)/g)) { const k = s.slice(0, m.index).split(' ').length; if (k > max) break; if (k >= Math.ceil(max * .45)) { cut = m.index; if (m[0] !== ',') strong = m.index; } }
  if (strong > 0) cut = strong; /* a semicolon, colon or dash ends a thought; a comma is the fallback */
  const ws = (cut > 0 ? s.slice(0, cut) : w.slice(0, max).join(' ')).split(' ');
  while (ws.length > 3 && (CLIPSTOP.test(ws[ws.length - 1].replace(/[^\w]/g, '')) || (cut <= 0 && /\d/.test(ws[ws.length - 1])))) ws.pop();
  return ws.join(' ').replace(/[\s,;:–—-]+$/, '') + '…';
}
function brief(t, n = 28) { return clip(sentencesOf(t)[0] || '', Math.max(Math.round(n * 1.6), n + 8)); }
// M2 template prompts that teams sometimes leave in their answers ("One sentence: Our team …")
const TEMPLATE_PREFIX = /^(?:in\s+)?one[\s-](?:sentence|line)\s*[:–—-]\s*/i;
function tidyM2(d) {
  const walk = v => typeof v === 'string' ? v.replace(TEMPLATE_PREFIX, '') : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
  const out = walk(d), T = out.team || {};
  // "3 people in the core factory team (names …). GDS …" → "3 people in the core factory team" on the cover
  if (typeof T.size === 'string' && T.size.split(' ').length > 6) { const m = /^\s*(\d+[^(.;,]{0,48}?)\s*(?=[(.;,]|$)/.exec(T.size); if (m) T.size = m[1]; }
  return out;
}
/* a card that runs long is zoomed down in two steps; if it still does not fit it scrolls, and says so */
function fitCard() {
  const dk = $('#dk'); if (!dk) return; const inn = dk.querySelector('.in'); if (!inn) return;
  const over = () => inn.scrollHeight - inn.clientHeight > 2;
  dk.classList.remove('fit1', 'fit2', 'fit3', 'scrolls');
  for (const c of ['fit1', 'fit2', 'fit3']) { if (!over()) return; dk.classList.remove('fit1', 'fit2', 'fit3'); dk.classList.add(c); }
  if (over()) { dk.classList.add('scrolls'); inn.onscroll = () => dk.classList.toggle('scrolls', inn.scrollTop + inn.clientHeight < inn.scrollHeight - 4); }
}
const lede = (t, n) => has(t) ? `<p class="lede">${E(brief(t, n))}</p>` : '';
const tagsHTML = arr => arr.length ? `<div class="tags">${arr.map(x => `<span>${E(x)}</span>`).join('')}</div>` : '';
const srcName = s => { const h = String(s).split(/[:(–—]/)[0].trim(); return h.length <= 28 ? h : brief(h, 4); };
const plain = html => { const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('[data-ui]').forEach(x => x.remove()); return norm(d.textContent); };

function numUnit(t) { const m = /(-?\d[\d,]*(?:\.\d+)?)\s*(%|[A-Za-z$€£]+(?:\s[a-z]+)?)?/.exec(String(t || '')); return m ? { v: parseFloat(m[1].replace(/,/g, '')), u: (m[2] || '').toLowerCase().trim() } : null; }
function countUp(root) {
  if (RM) return;
  for (const k of root.querySelectorAll('.kpi.ba')) {
    const b = k.querySelector('.kv b'), s = k.querySelector('.was s'); if (!b || !s) continue;
    const to = b.textContent, m1 = /-?\d[\d,]*(?:\.\d+)?/.exec(to), m0 = /-?\d[\d,]*(?:\.\d+)?/.exec(s.textContent); if (!m1 || !m0) continue;
    const v0 = parseFloat(m0[0].replace(/,/g, '')), v1 = parseFloat(m1[0].replace(/,/g, '')); if (!isFinite(v0) || !isFinite(v1) || v0 === v1) continue;
    const dec = (m1[0].split('.')[1] || '').length, sep = m1[0].includes(','), pre = to.slice(0, m1.index), suf = to.slice(m1.index + m1[0].length), t0 = performance.now();
    const tick = now => {
      const u = Math.min(1, (now - t0) / 650), e = 1 - Math.pow(1 - u, 3), v = v0 + (v1 - v0) * e;
      const str = dec ? v.toFixed(dec) : String(Math.round(v));
      b.textContent = u >= 1 ? to : pre + (sep ? str.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : str) + suf;
      if (u < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
/* bars only when both values share a unit: orange = now, grey = before, one scale, values verbatim (no computed deltas) */
function kpiBars(m) {
  const a = numUnit(m.before), b = numUnit(m.after); if (!(has(m.before) && has(m.after) && a && b && a.u === b.u && Math.max(a.v, b.v) > 0)) return '';
  const mx = Math.max(a.v, b.v), pc = v => Math.max(1.5, v / mx * 100).toFixed(1);
  return `<div class="kb" data-ui aria-hidden="true"><i class="a" style="--w:${pc(b.v)}%"></i><i class="b" style="--w:${pc(a.v)}%"></i></div>`;
}
function kpiHTML(m, cls = '') {
  const ba = has(m.before) && has(m.after);
  const lv = headNum(ba ? m.after : (m.value || m.after || '')).length > 10 ? ' lv' : '';
  return `<div class="kpi${ba ? ' ba' : ''}${cls ? ' ' + cls : ''}${lv}"><p class="kl">${E(brief(m.label, 9))}</p>${ba ? `<div class="kv">${numHTML(m.after)}</div>${kpiBars(m)}<p class="was">was <s>${E(headNum(m.before))}</s>${splitNum(m.before)[1] ? ` <small class="kx">${E(clip(splitNum(m.before)[1], 4))}</small>` : ''}</p>` : `<div class="kv">${numHTML(m.value || m.after || '—')}</div>`}<p class="km">${ck(STAT, m.status)}${has(m.period) ? `<span>${E(clip(m.period, 6))}</span>` : ''}</p></div>`;
}
// a big number shows its head ("33 closed features"); the rest of the team's sentence goes under it in small type, never cut
function splitNum(t) {
  const s = norm(t), w = s.split(' '); if (w.length <= 5) return [s, ''];
  const cuts = [' (', ', ', '; ', ' – ', ' — ', ': '].map(x => s.indexOf(x)).filter(i => i > 0).sort((a, b) => a - b);
  for (const i of cuts) { const h = s.slice(0, i); if (/\d/.test(h) && h.split(' ').length <= 6) return [h, s.slice(i).replace(/^[,;:–—]?\s*/, '')]; if (h.split(' ').length > 6) break; }
  const k = w.findIndex(x => /\d/.test(x)); if (k < 0 || k > 3) return [s, ''];
  const n = Math.min(w.length, k + 3); return [w.slice(0, n).join(' '), w.slice(n).join(' ')];
}
const headNum = t => splitNum(t)[0];
const numHTML = (t, tag = 'b') => { const [h, r] = splitNum(t); return `<${tag}>${E(h)}</${tag}>${r ? `<small class="kx">${E(clip(r, 7))}</small>` : ''}`; };
const kpis = (ms, n = 3) => { const L = ms.filter(m => m && has(m.label) && (has(m.after) || has(m.value))).slice(0, n); return L.length ? `<div class="kpis">${L.map(m => kpiHTML(m)).join('')}</div>` : ''; };
/* a compact row: the label, the new value and the old one, the two bars under them */
function kpiRowHTML(m) {
  const ba = has(m.before) && has(m.after);
  return `<div class="kr"><p class="kl">${E(brief(m.label, 8))}</p><p class="kvw">${ba ? `<b>${E(headNum(m.after))}</b><span>was ${E(headNum(m.before))}</span>` : `<b>${E(headNum(m.value || m.after))}</b>`}</p>${ba ? kpiBars(m) : ''}</div>`;
}
function pickKPIs(n = 3) {
  const c = [...(D.stages || []).flatMap(s => s.metrics || []), ...(D.quality || [])].filter(m => m.status !== 'untracked' && has(m.label) && has(m.before) && has(m.after));
  const seen = new Set(), out = []; for (const m of [...c.filter(m => m.status === 'measured'), ...c]) if (!seen.has(m.label)) { seen.add(m.label); out.push(m); }
  return out.slice(0, n);
}
let STORY_MODE = false, BEFORE_AI = false, FULL_SL = [], STORY_SL = [];

const proofName = p => { const w = norm(p.what || ''), n = w.split(' ').filter(Boolean).length; if (w && n <= 5) return w; if (PK[p.kind] && !/^(file|message|data)$/.test(p.kind)) return PK[p.kind]; return w ? w.split(' ').slice(0, 4).join(' ').replace(/[,;:.]+$/, '') + '…' : (PK[p.kind] || 'Proof'); };
let PROOF_ACC = [];
function proofLine(arr, label = 'Sources', withPics = true) {
  const ps = (arr || []).filter(p => p && (has(p.what) || has(p.where) || has(p.image))); if (!ps.length) return ''; PROOF_ACC.push(...ps);
  const items = ps.slice(0, 6).map(p => ({ p, u: safeUrl(p.where), im: has(p.image) && /^data:image\//.test(p.image) ? IMGS.push(p.image) - 1 : -1, k: E(proofName(p)), t: E(p.what || '') }));
  const pics = withPics ? items.filter(x => x.im >= 0).slice(0, 2) : [];
  const strip = pics.length ? `<div class="ev-strip" data-ui>${pics.map(x => `<button class="ev-card thumb" data-img="${x.im}" title="${x.t}"><img src="${E(x.p.image)}" alt=""><span><b>${x.k}</b>${x.p.what ? `<br>${E(brief(x.p.what, 5))}` : ''}</span></button>`).join('')}</div>` : '';
  return `${strip}<p class="srcs" data-ui><span>${E(label)}</span>${items.map(x => x.im >= 0 ? `<button class="thumb" data-img="${x.im}" title="${x.t}">${x.k}</button>` : x.u ? `<a href="${E(x.u)}" target="_blank" rel="noopener" title="${x.t}">${x.k} ${IC.out}</a>` : `<i title="${x.t}">${x.k}</i>`).join('')}</p>`;
}


/* ---------- structured views built only from verbatim fragments ---------- */
const WHERE = [/\blocal env\w*/i, /\bdev\b/, /\bSIT\b/, /\bUAT\b/, /\bpre-?prod\w*/i, /\bstaging\b/i, /\bproduction\b/i, /\btest data\b/i, /\bJira\b/, /\bGitLab\b/, /\bGitHub\b/, /\bConfluence\b/, /\bKubernetes\b/, /\bMySQL\b/, /\bMCP\b/, /\bAzure DevOps\b/, /\bSonarQube\b/, /\bJenkins\b/, /\bBrowserStack\b/];
function whereList() {
  const names = [...(D.stages || []).flatMap(s => s.tools || []), ...((D.coverage || {}).sources || []).map(srcName)]
    .flatMap(t => String(t).split(/\s*(?:[,;/]|\band\b)\s*/)).map(t => t.replace(/\(.*?\)/g, '').trim()).filter(t => t.length >= 3 && t.length <= 24 && /^[A-Z]/.test(t));
  return [...WHERE, ...[...new Set(names)].map(n => new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'))];
}
function accessMatrix(text, max = 4) {
  const rows = [];
  for (const c of sentencesOf(text).flatMap(x => x.split(/;\s+/))) {
    const hits = whereList().map(rx => { const m = rx.exec(c); return m ? [m.index, m[0]] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(h => h[1]);
    const where = [...new Set(hits)]; if (where.length) rows.push({ where, c });
  }
  if (rows.length < 2) return '';
  return `<table class="amx"><thead data-ui><tr><th>Where</th><th>What the source says</th></tr></thead><tbody>${rows.slice(0, max).map(r => `<tr><th>${E(r.where.join(', '))}</th><td>${E(brief(r.c, 11))}${/read[- ]only/i.test(r.c) ? ' <span class="chip info" data-ui>read-only</span>' : ''}</td></tr>`).join('')}</tbody></table>`;
}
function evalMeter(n, tot, marks) {
  if (!(tot > 0) || n > tot) return '';
  const tick = marks.map(([v, w], k) => `<u class="${k % 2 ? 'up' : ''}" style="left:${(v / tot * 100).toFixed(2)}%" data-l="${v}" title="${v} · ${E(w)}"></u>`).join('');
  if (tot > 60) return `<div class="scale${marks.length ? ' marks' : ''}" data-ui><i style="width:${Math.min(100, n / tot * 100)}%"></i>${tick}</div>`;
  return `<div class="emeter${marks.length ? ' marks' : ''}" data-ui role="img" aria-label="${n} of ${tot}"><div class="cells" style="--n:${tot}">${Array.from({ length: tot }, (_, i) => `<i class="${i < n ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div>${tick ? `<div class="ticks2">${tick}</div>` : ''}</div>`;
}
/* the demo's recording: one large link to watch it, the rest of the proof as small chips */
function watchHTML(arr) {
  const ps = (arr || []).filter(p => p && (has(p.what) || has(p.where) || has(p.image))); if (!ps.length) return '';
  const v = ps.find(p => safeUrl(p.where) && (p.kind === 'video' || /video|youtu|vimeo|stream|record|\.mp4/i.test(`${p.where} ${p.what || ''}`))) || ps.find(p => safeUrl(p.where)), rest = ps.filter(p => p !== v);
  if (v) PROOF_ACC.push(v);
  return `${v ? `<a class="watch" href="${E(safeUrl(v.where))}" target="_blank" rel="noopener" data-ui><span class="wi">${IC.play}</span><span class="wt"><b>Watch the recording</b>${has(v.what) ? `<small>${E(proofName(v))}</small>` : ''}</span><span class="out">${IC.out}</span></a>` : ''}${rest.length ? proofLine(rest, v ? 'More' : 'The recording') : ''}`;
}
/* the security board: where the agents can reach (names only) and which of them are read-only */
function accessRows(text) {
  const rows = [];
  for (const c of sentencesOf(text || '').flatMap(x => x.split(/;\s+/))) {
    const hits = whereList().map(rx => { const m = rx.exec(c); return m ? [m.index, m[0]] : null; }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(h => h[1]);
    const where = [...new Set(hits)]; if (where.length) rows.push({ where, c: norm(c).replace(/[.;]+$/, ''), ro: /read[- ]only/i.test(c) });
  }
  return rows;
}
const PERSON = '<svg viewBox="0 0 16 20" aria-hidden="true"><circle cx="8" cy="4.5" r="3.6"/><path d="M1.5 19.5v-4.2A5.3 5.3 0 0 1 6.8 10h2.4a5.3 5.3 0 0 1 5.3 5.3v4.2z"/></svg>';
function peopleIcons(text) {
  const m = /(\d+)\s+of\s+(\d+)/.exec(text || ''); if (!m) return ''; const n = +m[1], t = +m[2]; if (!t || n > t || t > 60) return '';
  return `<div class="pplx" data-ui role="img" aria-label="${n} of ${t}">${Array.from({ length: t }, (_, i) => `<i class="${i < n ? 'on' : ''}">${PERSON}</i>`).join('')}</div>`;
}
const WHEN = /(next (?:two|three|four|six|\d+) (?:weeks|months|quarters|sprints)|next (?:week|month|quarter|sprint|year)|by (?:the )?end of \w+(?: \d{4})?|(?:in |by )?Q[1-4](?: \d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{4})?|\b20\d\d\b)/i;
function plansTrack(PL) {
  const items = [['Scaling', PL.scaling], ['Adoption', PL.adoption], ['Commercial', PL.commercial]].filter(x => has(x[1]) && !/^(na|n\/a|none|tbd|-|—)$/i.test(norm(x[1])));
  if (!items.length) return '';
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  return `<ol class="tline" style="--n:${items.length}">${items.map(([k, t]) => { const w = (WHEN.exec(t) || [])[1], rest = w ? norm(t).replace(new RegExp('^\\s*' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:,–—-]?\\s*', 'i'), '') : norm(t); return `<li>${w ? `<p class="tw">${E(cap(w))}</p>` : `<p class="tw none" data-ui></p>`}<span class="dot" data-ui></span><p class="lbl">${k}</p><p>${E(brief(cap(rest), 9))}</p></li>`; }).join('')}</ol>`;
}

/* ---------- the line as a schema: lanes Person / Agent / System, one node per step ---------- */
function schemaSVG(cur = -1, live = false) {
  const steps = LINE.steps || [], n = steps.length; if (!n) return '';
  const rows = ['human', 'agent', 'system'].filter(a => steps.some(s => s.actor === a));
  const W = 520, L = 60, R = 12, cw = (W - L - R) / n, top = steps.some(s => s.lane) ? 24 : 8, rh = 27, laneB = top + rows.length * rh;
  const cx = i => L + i * cw + cw / 2, cy = a => top + rows.indexOf(a) * rh + rh / 2, r = Math.max(2.6, Math.min(11, cw * .36));
  const on = i => Array.isArray(cur) ? i >= cur[0] && i <= cur[1] : i === cur, done = i => Array.isArray(cur) ? i < cur[0] : i < cur, last = Array.isArray(cur) ? cur[1] : cur;
  /* station names: one row, two staggered rows, or (when nothing fits) only the current station, or the first and the last */
  const CW = 6.9, sts = LINE.st.map(st => ({ st, a: st.steps[0], b: st.steps[st.steps.length - 1] })).map(o => ({ ...o, m: (cx(o.a) + cx(o.b)) / 2, cur: o.st.steps.some(on), past: o.st.steps.every(done) }));
  const lab = (o, max) => { const t = norm(o.st.name || ''); return t.length <= max ? t : t.slice(0, Math.max(1, max - 1)).trimEnd() + '…'; };
  const fits = list => list.every((o, k) => k === 0 || o.m - list[k - 1].m >= (o.w + list[k - 1].w) / 2 + 8);
  sts.forEach(o => { o.t = lab(o, 24); o.w = o.t.length * CW; });
  let mode = 0;
  if (!fits(sts)) {
    mode = 1; const ev = sts.filter((o, k) => k % 2 === 0), od = sts.filter((o, k) => k % 2 === 1);
    if (!fits(ev) || !fits(od)) { const span = sts.length > 1 ? (sts[sts.length - 1].m - sts[0].m) / (sts.length - 1) : W, max = Math.floor((span * 2 - 10) / CW); if (max >= 6) sts.forEach(o => { o.t = lab(o, max); o.w = o.t.length * CW; }); else mode = 2; }
  }
  if (mode === 2 && !sts.some(o => o.cur)) { sts[0].show = true; sts[sts.length - 1].show = true; }
  const ly = k => laneB + 17 + (mode === 1 && k % 2 ? 17 : 0), H = laneB + (mode === 1 ? 42 : 25);
  let s = `<svg class="schema${live ? ' live' : ''}" viewBox="0 0 ${W} ${H}" data-ui role="img" aria-label="The line, ${n} step${n === 1 ? '' : 's'}">`;
  rows.forEach((a, k) => { const y = top + k * rh + rh / 2; s += `<text class="sr" x="0" y="${y + 4.5}">${ACT[a].label}</text><line class="sg" x1="${L - 6}" x2="${W - 2}" y1="${y}" y2="${y}"/>`; });
  if (top > 8) for (let i = 0; i < n;) { const ln = steps[i].lane; let j = i; while (j + 1 < n && steps[j + 1].lane === ln) j++; if (ln) s += `<text class="ln" x="${(cx(i) - cw / 2 + 2).toFixed(1)}" y="12">${E(ln)}</text><line class="lnl" x1="${(cx(i) - cw / 2 + 2).toFixed(1)}" x2="${(cx(j) + cw / 2 - 2).toFixed(1)}" y1="17" y2="17"/>`; i = j + 1; }
  for (const o of sts) if (o.st.steps.length > 1) { const y0 = o.st.mixed ? top + 1 : cy(o.st.actor) - r - 3, hh = o.st.mixed ? rows.length * rh - 2 : 2 * r + 6; s += `<rect class="cell" x="${(cx(o.a) - r - 3).toFixed(1)}" y="${y0.toFixed(1)}" width="${(cx(o.b) - cx(o.a) + 2 * r + 6).toFixed(1)}" height="${hh.toFixed(1)}" rx="${Math.min(hh / 2, r + 3).toFixed(1)}"/>`; }
  const pts = steps.map((x, i) => `${cx(i).toFixed(1)},${cy(x.actor)}`);
  s += `<polyline class="sp" points="${pts.join(' ')}"/>`;
  if (last > 0) s += `<polyline class="sp done" points="${pts.slice(0, last + 1).join(' ')}"/>`;
  sts.forEach((o, k) => {
    if (mode === 2 && !o.cur && !o.show) return;
    const yb = Math.max(...o.st.steps.map(i => cy(steps[i].actor))) + r + 2, x = Math.max(o.w / 2 + 1, Math.min(W - o.w / 2 - 1, o.m));
    s += `<line class="dr" x1="${o.m.toFixed(1)}" x2="${o.m.toFixed(1)}" y1="${yb.toFixed(1)}" y2="${(ly(k) - 12).toFixed(1)}"/><text class="nm${o.cur ? ' cur' : o.past ? ' past' : ''}" x="${x.toFixed(1)}" y="${ly(k)}"><title>${E(o.st.name || '')}</title>${E(o.t)}</text>`;
  });
  steps.forEach((x, i) => { const c = on(i); s += `<g class="sn ${x.actor}${done(i) ? ' done' : c ? ' on' : ''}" data-i="${i}"><title>Step ${i + 1} · ${E(ACT[x.actor].label)}: ${E(brief(x.text, 10))}</title>${c ? `<circle class="halo" cx="${cx(i).toFixed(1)}" cy="${cy(x.actor)}" r="${(r + 5).toFixed(1)}"/>` : ''}<circle class="nd" cx="${cx(i).toFixed(1)}" cy="${cy(x.actor)}" r="${r.toFixed(1)}"/>${r >= 8 ? `<text x="${cx(i).toFixed(1)}" y="${(cy(x.actor) + 4).toFixed(1)}">${i + 1}</text>` : ''}</g>`; });
  return s + '</svg>';
}
function liveSchema(i) { $$('#dk svg.schema.live g.sn').forEach((g, k) => g.setAttribute('class', `sn ${LINE.steps[k].actor}${k < i ? ' done' : k === i ? ' on' : ''}`)); }
const AIC = {
  human: '<svg class="aic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5.2" r="2.6"/><path d="M3 14c.5-2.8 2.5-4.3 5-4.3s4.5 1.5 5 4.3"/></svg>',
  agent: '<svg class="aic" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="5.5" width="10" height="7.5" rx="2"/><path d="M8 5.5V3"/><path class="e" d="M6.2 9.3h.01M9.8 9.3h.01"/></svg>',
  system: '<svg class="aic" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.3"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M3.6 12.4 5 11M11 5l1.4-1.4"/></svg>'
};
const actorChip = a => { const A = ACT[a] || ACT.system; return `<span class="chip act ${A.tone}">${AIC[a] || AIC.system}${A.label}</span>`; };
const legend = () => `<p class="legend" data-ui>${['human', 'agent', 'system'].filter(a => (LINE.steps || []).some(s => s.actor === a)).map(actorChip).join('')}</p>`;

/* ---------- small model helpers ---------- */
/* at the shipping dock the item is packed for the client: in the client's own package when there is a brand */
const shipLay = () => { const L = layersUpTo(LINE.steps.length); return L.length && L[L.length - 1].kind === 'output' ? L : [...L, { kind: 'output', actor: 'system', text: '' }]; };
const layersUpTo = n => (LINE.steps || []).slice(0, Math.max(0, n)).map(s => ({ kind: s.kind, actor: s.actor, text: s.text }));
function unitNoun() {
  const u = norm((((D.production || {}).cases || [])[0] || {}).unit).replace(/^(an?|the)\s+/i, '');
  if (u && u.split(' ').length <= 3 && !/\d/.test(u)) return u[0].toUpperCase() + u.slice(1);
  const t = ((LINE.steps || [])[0] || {}).text || '', m = /\b((?:jira\s+)?(?:[a-z-]+\s+)?(?:case|ticket|story|issue|change request|work item|request|task))\b/i.exec(t);
  return m ? m[1][0].toUpperCase() + m[1].slice(1) : 'Work item';
}
const stageOf = id => (D.stages || []).find(s => s.stage === id) || null;
function toolsFor(step) {
  if (step.actor !== 'agent') return null;
  const phase = phaseOf(step.text) || step.lane;
  let stage = { analysis: 'requirements', build: 'engineering', test: 'quality', review: 'engineering' }[step.kind];
  if (/^(qa|quality)$/i.test(phase)) stage = 'quality';
  if (/^(dev|development|engineering)$/i.test(phase)) stage = 'engineering';
  const st = stageOf(stage);
  return st ? { label: `${STY[st.stage] ? STY[st.stage][0] : st.stage} tools`, tools: (st.tools || []).filter(has).map(t => brief(t, 6)), path: `stages[${(D.stages || []).indexOf(st)}].tools` } : null;
}
const roles = t => [...String(t).matchAll(/\[([A-Z]{2,6})\]/g)].map(m => m[1]);
const stepTitle = t => { const s = norm(t); return s.length <= 74 ? s : brief(stripPhase(s), 11); };

/* ---------- crisp stroke SVG icons (zero emojis anywhere in the UI) ---------- */
const UI_IC = {
  bolt:ICO('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),
  clock:ICO('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>'),
  layers:ICO('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>'),
  inside:ICO('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/>'),
  facade:ICO('<path d="M3 21h18"/><path d="M5 21V8l7-5 7 5v13"/><path d="M9 21v-5h6v5"/>'),
  cpu:ICO('<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'),
  user:ICO('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  shield:ICO('<path d="M12 2.5 19 5.5v5.5c0 4.8-3.1 7.9-7 9.5-3.9-1.6-7-4.7-7-9.5V5.5z"/><path d="m9 12 2 2 4-4"/>'),
  inbox:ICO('<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'),
  check:ICO('<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.3 2.3 4.8-4.8"/>'),
  restart:ICO('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  arrowR:ICO('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
  arrowL:ICO('<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>'),
  truck:ICO('<rect x="1" y="5" width="14" height="11" rx="1.5"/><path d="M15 9h4l3 3.5V16h-7z"/><circle cx="5.5" cy="17.5" r="2"/><circle cx="18.5" cy="17.5" r="2"/>'),
  activity:ICO('<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>'),
  eyeOff:ICO('<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>'),
  sun:ICO('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'),
  moon:ICO('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>')
};

/* ---------- visual artifact transformation strip (`Enters -> AI/Person/Gate -> Produces`) ---------- */
const XF_IC = {
  ticket: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M7 8h6M7 12h4"/></svg>',
  spec: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 3h7l4 4v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M12 3v4h4M7 10h6M7 13.5h6"/></svg>',
  code: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><polyline points="7 6 3 10 7 14"/><polyline points="13 6 17 10 13 14"/><line x1="11" y1="4" x2="9" y2="16"/></svg>',
  test: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7"/><path d="m7 10.2 2.1 2.1 4.2-4.4"/></svg>',
  review: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="9" r="5.2"/><path d="m13 13 4 4"/><path d="M7 9h4"/></svg>',
  stamp: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="14" height="10" rx="2"/><path d="m6.8 10.2 2.1 2.1 4.4-4.4"/></svg>',
  gate: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 2.5 16 5v4.8c0 4-2.6 6.5-6 7.7-3.4-1.2-6-3.7-6-7.7V5z"/><path d="m7.5 10 1.8 1.8 3.4-3.5"/></svg>',
  pkg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m10 2.5 6.5 3.6v7.8L10 17.5l-6.5-3.6V6.1z"/><path d="M3.5 6.1 10 9.8l6.5-3.7M10 9.8v7.7"/></svg>'
};
function stepArtifact(i) {
  const W = itemWords();
  if (i < 0 || !LINE.steps || !LINE.steps[i]) {
    const raw = [W.src, W.noun].filter(Boolean).join(' ');
    return { icon: 'ticket', label: raw ? raw[0] + raw.slice(1).toLowerCase() : unitNoun(), tone: 'mute' };
  }
  const s = LINE.steps[i], t = stripPhase(s.text || ''), kd = s.kind || 'build';
  if (has(s.out)) {
    const ic = { intake: 'ticket', analysis: 'spec', build: 'code', test: 'test', review: 'review', decision: 'stamp', check: 'gate', output: 'pkg' }[kd] || 'code';
    return { icon: ic, label: brief(s.out, 4), tone: kd === 'decision' || kd === 'check' || kd === 'output' || kd === 'test' ? 'ok' : 'info' };
  }
  if (kd === 'intake') return { icon: 'ticket', label: /brief/i.test(t) ? 'Scoped brief' : 'Triaged ' + unitNoun().toLowerCase(), tone: 'warn' };
  if (kd === 'analysis') {
    if (/architect|design/i.test(t)) return { icon: 'spec', label: 'Architecture plan', tone: 'info' };
    if (/criteria|story|stories/i.test(t)) return { icon: 'spec', label: 'Spec & criteria', tone: 'info' };
    return { icon: 'spec', label: 'Structured spec', tone: 'info' };
  }
  if (kd === 'build') {
    if (/design|ui|figma|screen/i.test(t)) return { icon: 'code', label: 'UI & design build', tone: 'info' };
    if (/release|plan|doc/i.test(t)) return { icon: 'spec', label: 'Release package draft', tone: 'info' };
    return { icon: 'code', label: 'Generated code & diff', tone: 'info' };
  }
  if (kd === 'review') return { icon: 'review', label: /security/i.test(t) ? 'Security critique' : 'AI review & fixes', tone: 'info' };
  if (kd === 'test') return { icon: 'test', label: /report/i.test(t) ? 'QA verification report' : 'Verified test suite', tone: 'ok' };
  if (kd === 'decision') {
    if (/merge|release|ship|deploy/i.test(t)) return { icon: 'stamp', label: 'Signed release', tone: 'ok' };
    return { icon: 'stamp', label: 'Human sign-off', tone: 'ok' };
  }
  if (kd === 'check') return { icon: 'gate', label: /security|sonar|sast/i.test(t) ? 'Security gate pass' : 'Quality gate pass', tone: 'ok' };
  return { icon: 'pkg', label: W.out ? W.out[0] + W.out.slice(1).toLowerCase() : 'Client delivery', tone: 'ok' };
}
function xformHTML(i, step, tl, rl) {
  const aIn = stepArtifact(i - 1), aOut = stepArtifact(i);
  const roleStr = rl && rl[0] ? rl[0] : (step.actor === 'agent' ? ({ analysis: 'SPEC', build: 'CODE', test: 'QA', review: 'REVIEW' }[step.kind] || 'AI') : '');
  const toolHint = step.actor === 'agent' && tl && tl.tools && tl.tools[0] ? ` · ${tl.tools[0]}` : '';
  const midLbl = step.actor === 'agent' ? `AI ${roleStr}${toolHint}` : step.actor === 'human' ? 'Human review' : 'Auto gate';
  const midIc = step.actor === 'agent' ? UI_IC.cpu : step.actor === 'human' ? UI_IC.user : UI_IC.shield;
  return `<div class="xform" data-ui><div class="xf-node in"><i class="xf-ic">${XF_IC[aIn.icon]}</i><div><small>Enters</small><b>${E(aIn.label)}</b></div></div><i class="xf-arr">${UI_IC.arrowR}</i><div class="xf-node mid ${step.actor}"><i class="xf-ic">${midIc}</i><div><small>${E((ACT[step.actor] || ACT.system).label)}</small><b>${E(midLbl)}</b></div></div><i class="xf-arr">${UI_IC.arrowR}</i><div class="xf-node out ${aOut.tone}"><i class="xf-ic">${XF_IC[aOut.icon]}</i><div><small>Produces</small><b>${E(aOut.label)}</b></div></div></div>`;
}

/* ---------- slides ---------- */
function buildSlides() {
  IMGS = []; PROOF_ACC = []; const T = D.team || {}, sl = [], add = o => { if (PROOF_ACC.length) { o.more = [...(o.more || []), ...PROOF_ACC.filter(p => has(p.what)).map(p => [PK[p.kind] || 'Proof', [p.what, has(p.confirmedBy) ? `confirmed by ${p.confirmedBy}` : ''].filter(has).join(' · '), ''])]; PROOF_ACC = []; } sl.push(o); return o; };
  const NS = D.northStar || {}, PR = D.production || {}, IM = D.impact || {}, AR = D.architecture || {}, AU = D.automation || {};
  const DM = D.demo || {}, AD = D.adoption || {}, CV = D.coverage || {}, CO = D.costs || {}, AT = D.autonomy || {}, SE = D.security || {};
  const CL = D.claims || [], CU = D.customer || {}, PL = D.plan || {};
  const sourceFlow = (AU.flow || []).map((entry, index) => ({ entry, index })).filter(f => has(f.entry.step));
  const flow = sourceFlow.map(f => f.entry);
  const flowPath = i => 'automation.flow[' + sourceFlow[i].index + ']';
  FP = flowPlan(flow); plantPlan(flow);
  const ms = 'Milestone ' + (T.milestone || 2), pin = k => 'r:plant:' + k, ZM = { maturity: .17, gate_main: .17, dispatch: .2, qa: .2, proving: .25, library: .24, power: .25, score: .22, client: .25, trophies: .19, annex: .2, build: .23, training: .19, visitors: .19 }, at = (k, z, y = 4) => ({ obj: k, z: z || ZM[k] || .2, y });
  const stop = (k, o) => add({ w: 'plant', stop: k, ring: k, pins: [pin(k)], hot: [pin(k)], focus: [k], ...o });
  const N = flow.length, unit = unitNoun(), stIds = LINE.st.map(s => s.id), allPins = [...stIds, 'ship2'].map(pin);
  const ix = (arr, p) => (arr || []).map((_, i) => `${p}[${i}]`);

  add({ w: 'plant', stop: 'hq', k: `${EYEBROW} · ${ms}`, hero: 'cover', t: T.name || 'Team', cam: 'home', rotate: true, pins: [], hot: [], body: '', src: ['team'], more: [['Tagline', T.tagline, 'team.tagline']] });
  add({
    n: '02', s: 'The factory', t: 'The factory', w: 'plant', cam: { line: 'wide' }, pins: allPins, hot: [], focus: stIds, crate: null, cls: 'factory',
    body: `${has(PR.summary) ? `<p class="lede">${E(clip(sentencesOf(PR.summary)[0] || '', 16))}</p>` : ''}${schemaSVG()}${kpis(pickKPIs())}`,
    src: ['production.summary', 'production.cases', 'stages[].metrics', 'quality'], more: [['Production summary', PR.summary, 'production.summary'], ['The shift', NS.shiftFrom, 'northStar.shiftFrom'], ...(PR.cases || []).map((c, i) => [`Case: ${c.name || ''}`, [c.since, c.frequency, c.unit].filter(has).join(' · '), `production.cases[${i}]`])]
  });
  if (has(NS.goal) || has(NS.shiftFrom)) stop('hq', {
    n: '01', s: 'The factory', t: 'The shift', cam: at('hq', .2, 7),
    body: `<div class="shift">${has(NS.shiftFrom) ? `<div class="from"><p class="lbl">Before</p><p>${E(clip(sentencesOf(NS.shiftFrom)[0] || '', 18))}</p></div>` : ''}${has(NS.shiftFrom) && has(NS.goal) ? `<i class="sarr" data-ui>${UI_IC.arrowR}</i>` : ''}${has(NS.goal) ? `<div class="to"><p class="lbl">The goal</p><p>${E(clip(sentencesOf(NS.goal)[0] || '', 18))}</p></div>` : ''}</div>`,
    src: ['northStar.shiftFrom', 'northStar.goal'], more: [['Before', NS.shiftFrom, 'northStar.shiftFrom'], ['The goal', NS.goal, 'northStar.goal'], ['Current level', NS.currentLevel, 'northStar.currentLevel'], ['Target level', NS.targetLevel, 'northStar.targetLevel']]
  });
  if (has(PR.unblocked)) stop('gate_main', { n: '02', s: 'The factory', t: 'What it took to reach production', cam: at('gate_main', 0, 4), body: lede(PR.unblocked, 22), src: ['production.unblocked'], more: [['What it took', PR.unblocked, 'production.unblocked']] });
  if (has(AU.trigger) || has(AU.home) || has(AU.whoElse)) stop('dispatch', {
    n: '06', s: 'The line', t: 'How a run starts', cam: at('dispatch', 0, 3),
    body: `<dl class="runcard">${[['Starts', AU.trigger, 10, UI_IC.bolt], ['Lives in', AU.home, 8, UI_IC.layers], ['Runs without the author', AU.whoElse, 10, UI_IC.user]].filter(x => has(x[1])).map(x => `<div><dt><i data-ui>${x[3]}</i>${x[0]}</dt><dd>${/^https?:\/\//.test(norm(x[1])) ? `<a href="${E(norm(x[1]))}" target="_blank" rel="noopener">${E(norm(x[1]).replace(/^https?:\/\/(www\.)?/, '').split('/').slice(0, 2).join('/'))} ${IC.out}</a>` : E(brief(x[1], x[2]))}</dd></div>`).join('')}</dl>`,
    src: ['automation.trigger', 'automation.home', 'automation.whoElse'], more: [['How a run starts', AU.trigger, 'automation.trigger'], ['Where it lives', AU.home, 'automation.home'], ['Who runs it without the author', AU.whoElse, 'automation.whoElse']]
  });
  if (N) add({
    n: '05', s: 'The line', t: `Follow one ${/^(Jira|GitHub|GitLab|Azure|ADO|Confluence)\b/.test(unit) ? unit : unit[0].toLowerCase() + unit.slice(1)} through ${N === 1 ? 'its step' : 'every step'}`, w: 'plant', cam: { line: 1 }, pins: [...allPins, 'crate:plant'], hot: [], focus: stIds, crate: 'start', lay: 0, lay0: 0,
    body: `${lede(AR.summary, 18)}${schemaSVG()}${legend()}${proofLine(AR.assets, 'Architecture')}<p class="next" data-ui>Next: step 1 · ${E(LINE.st[0].name)}</p>`, src: ['architecture.summary', 'automation.flow'], more: [['How it is built', AR.summary, 'architecture.summary'], ...((AU.artifacts || []).map((a, i) => ['Artifact', a.what, `automation.artifacts[${i}]`]))]
  });

  /* unified two-beat step slides: every step arrives at its bespoke workshop facade and smoothly opens inside! */
  LINE.st.forEach((st, si) => {
    const cell = st.steps.length > 1, a0 = st.steps[0], a1 = st.steps[st.steps.length - 1], aIn = stepArtifact(a0 - 1), aOut = stepArtifact(a1), acts = [...new Set(st.steps.map(i => LINE.steps[i].actor))];
    const tlS = toolsFor(LINE.steps[a0]), who = acts.length > 1 ? acts.map(a => (ACT[a] || ACT.system).label).join(' + ') : st.actor === 'agent' ? `${cell ? st.steps.length + ' agents' : 'AI ' + (roles(LINE.steps[a0].text)[0] || { analysis: 'SPEC', build: 'CODE', test: 'QA', review: 'REVIEW' }[LINE.steps[a0].kind] || 'agent')}${tlS && tlS.tools[0] ? ' · ' + tlS.tools[0] : ''}` : st.actor === 'human' ? (cell ? 'People decide' : 'A person decides') : 'Automated gate';
    const ico = st.actor === 'agent' ? UI_IC.cpu : st.actor === 'human' ? UI_IC.user : UI_IC.shield;
    add({
      n: '05', s: 'The line', w: 'plant', stop: st.id, ring: st.id, focus: [st.id], crateFocus: true, crate: 'inside', inside: 0, kind: 'step-out', step: a0, st: si, actor: st.actor, sub: `Station ${si + 1} of ${LINE.st.length}`, t: st.name, lay0: a0, lay: a0,
      cam: { st: si }, pins: [pin(st.id), 'crate:plant'], hot: [pin(st.id)],
      body: `<div class="xform" data-ui><div class="xf-node in"><i class="xf-ic">${XF_IC[aIn.icon]}</i><div><small>Takes in</small><b>${E(aIn.label)}</b></div></div><i class="xf-arr">${UI_IC.arrowR}</i><div class="xf-node mid ${st.actor}"><i class="xf-ic">${ico}</i><div><small>${E((ACT[st.actor] || ACT.system).label)}</small><b>${E(who)}</b></div></div><i class="xf-arr">${UI_IC.arrowR}</i><div class="xf-node out ${aOut.tone}"><i class="xf-ic">${XF_IC[aOut.icon]}</i><div><small>Hands on</small><b>${E(aOut.label)}</b></div></div></div>${cell ? `<ol class="stl">${st.steps.map(i => `<li class="${LINE.steps[i].actor}"><b>${i + 1}</b>${AIC[LINE.steps[i].actor] || ''}<span>${E(clip(stripPhase(LINE.steps[i].text), 9))}</span></li>`).join('')}</ol>` : ''}${schemaSVG(cell ? [a0, a1] : a0)}<p class="next" data-ui>Next: inside · step ${a0 + 1}</p>`,
      src: st.steps.map(i => flowPath(i)), more: st.steps.map(i => [`Step ${i + 1}`, LINE.steps[i].text, flowPath(i)])
    });
    st.steps.forEach((i, k) => {
      const step = LINE.steps[i], tl = toolsFor(step), rl = roles(step.text), srcs = (CV.sources || []).filter(has).map(srcName).slice(0, 5);
      const after = i + 1 < N ? `Next: step ${i + 2}${LINE.steps[i + 1] && (LINE.st.find(x => x.steps.includes(i + 1)) || {}).name ? ' · ' + (LINE.st.find(x => x.steps.includes(i + 1)) || {}).name : ''}` : 'Next: the shipping dock';
      const ss = sentencesOf(step.text), more = ss.length > 1 && !/^(\(|\[)/.test(ss[1]) ? `<p class="lede sm">${E(clip(ss[1], 20))}</p>` : '';
      const tools = tl && tl.tools.length ? tl.tools.slice(0, 3) : [], runContext = step.actor === 'agent' ? srcs.slice(0, 3) : [];
      const rt = tools.length || runContext.length ? `<div class="rt">${tools.length ? `<p><span>Tools</span>${tools.map(t => `<em>${E(t)}</em>`).join('')}</p>` : ''}${runContext.length ? `<p><span>Run context</span>${runContext.map(t => `<em>${E(t)}</em>`).join('')}</p>` : ''}</div>` : '';
      add({
        n: '05', s: 'The line', w: 'plant', stop: st.id, cutaway: st.id, focus: [st.id], crateFocus: true, crate: 'inside', kind: 'step-in', step: i, st: si, inside: k, actor: step.actor, sub: `step ${i + 1} of ${N}`, t: stepTitle(step.text), lay0: i, lay: i + 1,
        cam: { stIn: si, inside: k }, pins: [pin(st.id), 'crate:plant'], hot: [pin(st.id)],
        body: `${xformHTML(i, step, tl, rl)}${schemaSVG(i)}${more}${rt}<p class="next" data-ui>${E(after)}</p>`,
        src: [flowPath(i), ...(tl ? [tl.path] : []), ...(step.actor === 'agent' && srcs.length ? ['coverage.sources'] : []), ...step.src],
        more: [['Step', step.text, flowPath(i)], ...(tl ? [[tl.label, tl.tools.join(' · '), tl.path]] : []), ...(step.actor === 'agent' ? (CV.sources || []).map((x, j) => ['Context source', x, `coverage.sources[${j}]`]) : [])]
      });
    });
  });

  /* the item reaches the client */
  const Q = (D.quality || []).filter(q => has(q.label));
  add({
    n: '03', s: 'Impact', t: 'The business value', w: 'plant', stop: 'ship2', ring: 'ship2', focus: ['ship2'], crateFocus: true, cam: { ship: 1 }, pins: [pin('ship2'), 'crate:plant'], hot: [pin('ship2')], crate: 'ship', lay0: N, lay: N,
    body: (() => { const lead = pickKPIs(1)[0], seen = new Set(lead ? [lead.label] : []), rows = [...Q, ...pickKPIs(3)].filter(m => m && has(m.label) && (has(m.after) || has(m.value)) && !seen.has(m.label) && seen.add(m.label)).slice(0, 2);
      return `${has(NS.clientOutcome) ? `<p class="stmt">${E(brief(NS.clientOutcome, 24))}</p>` : ''}${lead ? kpiHTML(lead, 'hero') : ''}${rows.length ? `<div class="krows">${rows.map(kpiRowHTML).join('')}</div>` : ''}<div class="ship-live" id="shipLive" data-ui hidden><span id="shipLiveTxt"></span></div>${proofLine(IM.proof, 'Sources', false)}`; })(),
    src: ['northStar.clientOutcome', 'quality', 'impact.path'], more: [['Client outcome', NS.clientOutcome, 'northStar.clientOutcome'], ['Measurement path', (PATH[IM.path] || [])[0], 'impact.path'], ['The honest limit of the numbers', IM.limit, 'impact.limit'], ...Q.map((q, i) => [q.label, [q.before, q.after, q.period, q.method, q.note].filter(has).join(' · '), `quality[${i}]`])]
  });
  add({
    n: '07', s: 'Demo', t: 'Demo', w: 'plant', cam: { line: 1 }, focus: stIds, pins: ['crate:plant'], hot: [], crate: 'loop', dur: Math.max(28000, 2600 * LINE.st.length + 8000),
    body: `<p data-ui>${ck(ENV, DM.environment)}${has(DM.recordedOn) ? ` <span class="when">Recorded ${E(DM.recordedOn)}</span>` : ''}</p>${has(DM.environmentNote) ? `<p>${E(brief(DM.environmentNote, 14))}</p>` : ''}<div class="demo-live" id="demoLive" data-ui><div class="dl-top"><span class="dl-step">${UI_IC.activity}<b class="dl-step-txt">Live run</b></span><span class="dl-station">Intake</span></div><p class="dl-txt">Watch one ${E(unit.toLowerCase())} transform step by step along the line.</p></div>${schemaSVG(-1, true)}${watchHTML(AD.proof)}`,
    src: ['demo', 'adoption.proof'], more: [['Environment note', DM.environmentNote, 'demo.environmentNote'], ...((AD.proof || []).map((p, i) => ['Recording', p.what, `adoption.proof[${i}]`]))]
  });

  /* ---------- SMOOTH CLOCKWISE CAMPUS LOOP (zero camera ping-pong!) ----------
     Act 2 (Back Support Row, West -> Center -> East along z=-38): AI compute (Cost) -> Context library -> Evals court
     Act 3 (Controls & Stage Impact, Mid-Row): Security & Autonomy -> What changed, stage by stage
     Act 4 (Front Campus Row, West -> East along z=16..38): What we learned -> Plans -> Adoption -> Anything else -> Client office -> Thank you */
  const lines = (arr, n = 2) => (arr || []).filter(x => has(x.what) || has(x.amount)).slice(0, n).map(x => `<div class="ln"><span>${E(clip(sentencesOf(x.what)[0] || '', 6))}</span><b>${E(headNum(x.amount))}${splitNum(x.amount)[1] ? `<small class="kx">${E(clip(splitNum(x.amount)[1], 5))}</small>` : ''}</b>${ck(STAT, x.status)}</div>`).join('');
  const pu = (CO.perUnit || []).filter(x => has(x.amount)), cpr = (CO.proof || []).filter(p => has(p.what) || has(p.where));
  stop('power', {
    n: '10', wide: true, s: 'Cost', t: 'What it costs', cam: at('power', 0, 5),
    body: `${pu.slice(0, 1).map(x => `<div class="kpi hero"><p class="kl">AI cost per work unit · ${E(brief(x.unit, 10))}</p><div class="kv">${numHTML(x.amount)}</div><p class="km">${ck(STAT, x.status)}</p></div>`).join('')}${(CO.build || []).length ? lbl('Building it') + lines(CO.build, (CO.run || []).length ? 1 : 2) : ''}${(CO.run || []).length ? lbl('Running it') + lines(CO.run) : ''}${proofLine(cpr)}`,
    src: ['costs.perUnit', 'costs.build', 'costs.run'], more: [...pu.map((x, i) => ['Per unit', `${x.amount} · ${x.unit || ''}`, `costs.perUnit[${i}]`]), ...(CO.build || []).map((x, i) => ['Building it', `${x.what} · ${x.amount}`, `costs.build[${i}]`]), ...(CO.run || []).map((x, i) => ['Running it', `${x.what} · ${x.amount}`, `costs.run[${i}]`])]
  });
  const srcs = (CV.sources || []).filter(has);
  if (has(CV.contextFeed) || srcs.length) stop('library', {
    n: '08', s: 'Context', t: 'The context the agents read', cam: at('library', 0, 4),
    body: `${tagsHTML(srcs.map(srcName))}${lede(CV.contextFeed, 16)}`, src: ['coverage.sources', 'coverage.contextFeed'], more: [['Context feed', CV.contextFeed, 'coverage.contextFeed'], ...srcs.map((x, i) => ['Source', x, `coverage.sources[${i}]`])]
  });
  if (has(CV.contextProblems) || has(CV.feedback)) stop('library', {
    n: '08', s: 'Context', t: 'Context problems and fixes', cam: { obj: 'library', dir: [-.78, .66, .62], z: .21, y: 3 },
    body: `${has(CV.contextProblems) ? lbl('What went wrong and the fix') + `<p class="lede">${E(clip(sentencesOf(CV.contextProblems)[0] || '', 16))}</p>` : ''}${has(CV.feedback) ? lbl('Feedback loop') + `<p>${E(clip(sentencesOf(CV.feedback)[0] || '', 11))}</p>` : ''}`,
    src: ['coverage.contextProblems', 'coverage.feedback'], more: [['What went wrong and the fix', CV.contextProblems, 'coverage.contextProblems'], ['Feedback loop', CV.feedback, 'coverage.feedback']]
  });
  if (has(CV.evals) || has(CV.thresholds)) {
    const m = /(\d+)\s*of\s*(\d+)/.exec(CV.evals || ''); stop('proving', {
      n: '08', s: 'Controls', t: 'Evals', cam: at('proving', 0, 2.5),
      body: `${lede(CV.evals, 16)}${m ? `<div class="lvl"><b>${m[1]}</b><span>of ${m[2]}</span></div>${evalMeter(+m[1], +m[2], evMarks(m))}` : ''}${has(CV.thresholds) ? lbl('Thresholds') + `<p>${E(brief(CV.thresholds, 12))}</p>` : ''}${proofLine(CV.proof)}`,
      src: ['coverage.evals', 'coverage.thresholds'], more: [['Evals', CV.evals, 'coverage.evals'], ['Thresholds', CV.thresholds, 'coverage.thresholds']]
    });
  }

  const ctl = LINE.st.find(x => x.actor === 'system' && x.kind === 'check') || LINE.st.find(x => x.actor === 'system') || LINE.st.find(x => x.kind === 'decision');
  const ctlKey = ctl ? ctl.id : 'gate_main';
  const acc = ctl ? accessRows(SE.agentAccess) : [];
  add({
    n: '11', wide: true, s: 'Controls', t: 'Security', w: 'plant', stop: ctlKey, ring: ctlKey, focus: [ctlKey], st: ctl ? LINE.st.indexOf(ctl) : null, cam: ctl ? { st: LINE.st.indexOf(ctl) } : at('gate_main', .2, 4), pins: [pin(ctlKey)], hot: [pin(ctlKey)], board: ctl && acc.length ? { args: ['Agent access', '', '', { lines: acc.slice(0, 3).map(r => ({ t: clip(r.c, 9), lock: r.ro })) }] } : null,
    body: (() => { const mx = accessMatrix(SE.agentAccess, 3); return `<div class="trio">${[['Review', SE.review], ...(mx ? [] : [['Scheduled review', SE.scheduledReview], ['What the agents can reach', SE.agentAccess]])].filter(x => has(x[1])).map(x => `<div>${lbl(x[0])}<p>${E(brief(x[1], mx ? 12 : 16))}</p></div>`).join('')}</div>${mx ? lbl('Where the agents can reach') + mx : ''}${proofLine(SE.proof)}`; })(),
    src: ['security.review', 'security.scheduledReview', 'security.agentAccess'], more: [['Review process', SE.review, 'security.review'], ['Scheduled review', SE.scheduledReview, 'security.scheduledReview'], ['What the agents can reach', SE.agentAccess, 'security.agentAccess'], ['Dependencies', SE.dependencies, 'security.dependencies'], ['A challenge and what changed', SE.challenges, 'security.challenges']]
  });
  if (has(AT.unattended) || has(AT.limits)) {
    const autSt = LINE.st.find(x => x.actor === 'agent') || ctl, autKey = autSt ? autSt.id : 'power';
    add({
      n: '10', s: 'Controls', t: 'Autonomy', w: 'plant', stop: autKey, ring: autKey, focus: [autKey], st: autSt ? LINE.st.indexOf(autSt) : null, cam: autSt ? { st: LINE.st.indexOf(autSt) } : at('power', .24, 5), pins: [pin(autKey)], hot: [pin(autKey)], board: (() => { const u = (NUMPH.exec(AT.unattended || '') || [])[0], l = (NUMPH.exec(AT.limits || '') || [])[0]; return autSt && (u || l) ? { args: [u ? 'Runs unattended' : 'Limit', norm(u || l), u && l ? `Limit: ${norm(l)}` : ''] } : null; })(),
      body: `${has(AT.unattended) ? `<p class="lede">${E(clip(sentencesOf(AT.unattended)[0] || '', 16))}</p>` : ''}${[['Limits', AT.limits, 11], ['Supervisor', AT.supervisor, 8]].filter(x => has(x[1])).map(x => lbl(x[0]) + `<p>${E(clip(sentencesOf(x[1])[0] || '', x[2]))}</p>`).join('')}`,
      src: ['autonomy.unattended', 'autonomy.limits', 'autonomy.supervisor'], more: [['Unattended', AT.unattended, 'autonomy.unattended'], ['Limits', AT.limits, 'autonomy.limits'], ['Supervisor', AT.supervisor, 'autonomy.supervisor']]
    });
  }
  const engSt = LINE.st.find(x => x.kind === 'build' && x.actor === 'agent') || LINE.st.find(x => x.actor === 'agent') || LINE.st[0];
  (D.stages || []).filter(s => STY[s.stage]).forEach((s, i) => {
    const mets = (s.metrics || []).filter(m => has(m.label)); if (!mets.length) return; const [lab] = STY[s.stage], p = `stages[${(D.stages || []).indexOf(s)}]`;
    const base = { n: '04', wide: true, s: 'What changed, stage by stage', t: `${lab}: what changed`, body: `${has(s.description) ? `<p class="lede">${E(clip(sentencesOf(s.description)[0] || '', 11))}</p>` : ''}${kpis(mets)}`, src: [p + '.metrics', p + '.description'], more: [['Stage', s.description, p + '.description'], ...mets.map((m, j) => [m.label, [m.before, m.after, m.value, m.period, m.method, m.note].filter(has).join(' · '), `${p}.metrics[${j}]`])] };
    if (s.stage === 'engineering' && engSt) add({ ...base, w: 'plant', stop: engSt.id, cutaway: engSt.id, focus: [engSt.id], cam: { stIn: LINE.st.indexOf(engSt), inside: 0 }, pins: [pin(engSt.id)], hot: [pin(engSt.id)] });
    else if (s.stage === 'quality' && WORLDS.plant.B.qa) { WORLDS.plant.B.qa.visible = true; add({ ...base, w: 'plant', stop: 'qa', ring: 'qa', focus: ['qa'], cam: at('qa', .22, 3.6), pins: [pin('qa')], hot: [pin('qa')] }); }
    else stop('score', { ...base, cam: at('score', .22, 5) });
  });

  const LN = (D.learnings || []).filter(l => has(l.title) || has(l.text));
  if (LN.length || has(D.advice)) stop('training', {
    n: '14', s: 'What we learned', t: 'What we learned', cam: at('training', 0, 3),
    body: `<div class="notes">${LN.slice(0, 3).map(l => `<div class="note"><b>${E(clip(sentencesOf(l.title)[0] || '', 6))}</b><p>${E(clip(sentencesOf(l.text)[0] || '', 9))}</p></div>`).join('')}</div>`,
    src: ['learnings', 'advice'], more: [...LN.map((l, i) => [l.title, l.text, `learnings[${i}]`]), ['Advice to other teams', D.advice, 'advice']]
  });
  if (has(PL.scaling) || has(PL.adoption) || has(PL.commercial)) stop('build', {
    n: '15', s: 'Plans', t: 'Plans', cam: at('build', 0, 4),
    body: plansTrack(PL),
    src: ['plan.scaling', 'plan.adoption', 'plan.commercial'], more: [['Scaling', PL.scaling, 'plan.scaling'], ['Adoption', PL.adoption, 'plan.adoption'], ['Commercial', PL.commercial, 'plan.commercial']]
  });
  const IS = (D.issues || []).filter(x => x && (has(x.what) || has(x.fix) || has(x.needs)));
  if (IS.length) stop('build', {
    n: '16', s: 'Plans', t: 'Open issues and what we need', cam: { obj: 'build', dir: [-.72, .62, .72], z: .17, y: 4 },
    body: `<div class="issues">${IS.slice(0, 2).map(x => `<div class="iss">${[['Issue', x.what, 14], ['Fix', x.fix, 12], ['Needs', x.needs, 10]].filter(c => has(c[1])).map((c, k, arr) => `<div class="ic ${c[0].toLowerCase()}"><p class="lbl">${c[0]}</p><p>${E(clip(sentencesOf(c[1])[0] || '', c[2]))}</p></div>${k < arr.length - 1 ? `<i class="sarr" data-ui>${UI_IC.arrowR}</i>` : ''}`).join('')}</div>`).join('')}</div>`,
    src: ['issues'], more: IS.flatMap((x, i) => [['Issue', x.what, `issues[${i}].what`], ['Fix', x.fix, `issues[${i}].fix`], ['Needs', x.needs, `issues[${i}].needs`]])
  });
  const BE = (AD.beyond || []).filter(b => has(b.who));
  stop('annex', {
    n: '09', s: 'Adoption and scale', t: ttl(AD.users, 'Adoption and scale'), cam: at('annex', 0, 3),
    body: `${peopleIcons(AD.users)}${has(AD.users) && !ttl(AD.users, '') ? lede(AD.users, 14) : ''}${has(AD.outputs) ? lbl('What it produces') + `<p>${E(brief(AD.outputs, 12))}</p>` : ''}${BE.length ? lbl('Beyond the team') + tagsHTML(BE.slice(0, 5).map(b => brief(b.who, 6))) : ''}`,
    src: ['adoption.users', 'adoption.outputs', 'adoption.beyond'], more: [['Users', AD.users, 'adoption.users'], ['What it produces', AD.outputs, 'adoption.outputs'], ...BE.map((b, i) => [`Beyond the team · ${b.who}`, [b.what, b.since, has(b.confirmedBy) ? `confirmed by ${b.confirmedBy}` : ''].filter(has).join(' · '), `adoption.beyond[${i}]`])]
  });
  const XB = (D.extra || []).filter(x => has(x.text) || has(x.url)), OP = (D.other || {}).proof;
  if (XB.length || (OP || []).some(p => has(p.what))) {
    const head = XB[0] && XB[0].type === 'heading' && ttl(XB[0].text, '') ? XB.shift().text : 'Anything else to show', tx = XB.find(x => x.type === 'text');
    stop('visitors', {
      n: '17', s: 'Anything else to show', t: head, cam: at('visitors', 0, 5), body: `${tx ? lede(tx.text, 16) : ''}${XB.filter(x => x.type === 'link' && safeUrl(x.url)).slice(0, 3).map(x => `<a class="lnk" href="${E(x.url)}" target="_blank" rel="noopener" data-ui><span class="ic">${/video|youtu|vimeo/i.test(x.url) ? IC.video : IC.link}</span><span><b>${E(x.text || 'Link')}</b></span><span class="out">${IC.out}</span></a>`).join('')}${proofLine(OP)}`,
      src: ['extra', 'other.proof'], more: XB.map((x, i) => [x.type, [x.text, x.who].filter(has).join(' · '), `extra[${i}]`])
    });
  }
  const FB = (CU.feedback || []).filter(f => has(f.quote));
  stop('client', {
    n: '13', s: 'The client', t: 'The client', cam: { at: [40, 12, 82], z: .4 },
    body: `${FB.slice(0, 1).map(f => { const q = sentencesOf(f.quote), a = clip(q[0] || '', 20), shown = a.endsWith('…') || !q[1] || a.split(' ').length > 12 ? a : `${a} ${clip(q[1], 20 - a.split(' ').length)}`; return `<blockquote class="q big">${E(shown)}<cite>${[f.who, f.when].filter(has).map(E).join(' · ')}</cite></blockquote>`; }).join('')}${!FB.length && has(CU.reaction) ? lede(CU.reaction, 26) : ''}${has(CU.shown) ? `<p data-ui>${ck(SHOWN, CU.shown)}</p>` : ''}${has(CU.support) ? lbl('How the client takes part') + `<p>${E(clip(sentencesOf(CU.support)[0] || '', 10))}</p>` : ''}`,
    src: ['customer.feedback', 'customer.support'], more: [...FB.map((f, i) => [`Quote · ${f.who || ''}`, [f.quote, has(f.confirmedBy) ? `confirmed by ${f.confirmedBy}` : ''].filter(has).join(' · '), `customer.feedback[${i}].quote`]), ['Reaction', CU.reaction, 'customer.reaction'], ['How the client takes part', CU.support, 'customer.support']]
  });
  add({ k: `${EYEBROW} · ${ms}`, hero: 'end', t: 'Thank you', w: 'plant', cam: 'home', rotate: true, pins: [], hot: [], body: '', src: ['team'] });

  /* appendix: programme material for questions */
  const apx0 = sl.length;
  const apx = o => add({ ...o, appendix: true });
  const cur = parseFloat(NS.currentLevel), tgt = NS.targetLevel;
  apx({
    w: 'plant', stop: 'maturity', ring: 'maturity', focus: ['maturity'], pins: [pin('maturity')], hot: [pin('maturity')], n: '01', s: 'Maturity level', t: isNaN(cur) ? (has(tgt) ? `AI maturity not set, target ${tgt}` : 'AI maturity not assessed') : `AI maturity ${cur} of 3`, cam: at('maturity', 0, 5.5),
    body: `<div class="lvl"><b>${isNaN(cur) ? '—' : cur}</b><span>of 3${has(tgt) ? ` · target ${E(tgt)}` : ''}</span></div><div class="scale" data-ui><i style="width:${isNaN(cur) ? 0 : Math.min(100, cur / 3 * 100)}%"></i>${has(tgt) ? `<u style="left:calc(${Math.min(100, tgt / 3 * 100)}% - 2px)"></u>` : ''}</div><div class="ticks" data-ui><span>0</span><span>1</span><span>2</span><span>3</span></div>${D.maturity && has(D.maturity.formal) ? `<p data-ui>${ck(MLV, D.maturity.formal)}</p>` : ''}${proofLine(D.maturity && D.maturity.evidence)}`,
    src: ['northStar.currentLevel', 'northStar.targetLevel', 'maturity'], more: []
  });
  const kv = id => (D.keyNumbers || []).find(k => k.id === id) || {};
  apx({
    w: 'plant', stop: 'score', ring: 'score', focus: ['score'], pins: [pin('score')], hot: [pin('score')], n: '03', wide: true, s: 'Programme numbers', t: 'The five programme numbers', cam: at('score', 0, 5.5),
    body: `<div class="tiles5">${KN.map(([id, l]) => { const k = kv(id), ok = has(k.value) && k.status !== 'untracked'; return `<div class="t5${ok ? '' : ' off'}"><p class="lbl">${l}</p><p class="v">${ok ? E(headNum(k.value)) : 'Not tracked'}</p>${ok && splitNum(k.value)[1] ? `<p class="kx">${E(splitNum(k.value)[1])}</p>` : ''}${ck(STAT, k.status || 'untracked')}</div>`; }).join('')}</div>${has((D.context || {}).baseline) ? lbl('Baseline') + `<p>${E(brief(D.context.baseline, 18))}</p>` : ''}`,
    src: ['keyNumbers', 'context.baseline'], more: [...(D.keyNumbers || []).map((k, i) => [(KN.find(x => x[0] === k.id) || [0, k.id])[1], [k.value, k.note].filter(has).join(' · '), `keyNumbers[${i}]`]), ['Baseline', (D.context || {}).baseline, 'context.baseline']]
  });
  const imgs = proofTally()[2].filter(p => has(p.image) && /^data:image\//.test(p.image)).slice(0, 2);
  if (imgs.length || cpr.length > 1) apx({ w: 'plant', stop: 'score', ring: 'score', focus: ['score'], pins: [pin('score')], hot: [pin('score')], n: '10', s: 'Proof', t: 'The dashboards behind the numbers', cam: at('score', .22, 5.2), body: `${imgs.map(p => `<p>${E(brief(p.what, 14))}</p>`).join('')}${proofLine(imgs, 'On the screens')}${cpr.length > 1 ? proofLine(cpr.filter(p => !imgs.includes(p)), 'More proof behind the cost') : ''}`, src: ['costs.proof'], more: [...imgs.map(p => ['Dashboard', p.what, '']), ...cpr.map(p => ['Cost proof', p.what, 'costs.proof'])] });
  const nc = CL.filter(c => c.claimed === 'yes').length;
  apx({
    w: 'plant', stop: 'trophies', ring: 'trophies', focus: ['trophies'], pins: [pin('trophies')], hot: [pin('trophies')], n: '12', wide: true, s: 'Points claimed', t: nc ? `${nc} of ${CLM.length} additional points claimed` : 'No additional points claimed', cam: at('trophies', 0, 3),
    body: `<ul class="claims">${CLM.map(([id, name, pts]) => { const c = CL.find(x => x.id === id) || {}, y = c.claimed === 'yes'; return `<li class="${y ? 'yes' : ''}"><span>${name}${y && has(c.value) ? `<b class="cv">${E(brief(c.value, 6))}</b>` : ''}</span><span class="pts">${pts}</span>${y ? '<span class="chip ok">Claimed</span>' : '<span class="chip mute">Not claimed</span>'}</li>`; }).join('')}</ul>`,
    src: ['claims'], more: CL.filter(c => c.claimed === 'yes').map((c, i) => ['Claim', c.value, `claims[${CL.indexOf(c)}].value`])
  });
  if (sl.length > apx0) { const items = sl.slice(apx0); sl.splice(apx0, 0, { w: 'plant', cam: 'home', rotate: true, appendix: true, divider: true, kind: 'divider', s: 'Appendix', t: 'Appendix · for questions', pins: [], hot: [], src: [], more: [], body: `<ol class="apxl">${items.map((x, k) => `<li><b>A${k + 1}</b><span>${E(x.t)}</span></li>`).join('')}</ol>` }); }
  return sl;
}

/* ---------- the plant's work item and its forward-only travel ---------- */
let PLANT_ITEM = null;
function ensurePlantItem() {
  if (PLANT_ITEM) return PLANT_ITEM; const R = WORLDS.plant;
  while (R.crate.children.length) R.crate.remove(R.crate.children[0]);
  PLANT_ITEM = makeItem(); R.crate.add(PLANT_ITEM.root); return PLANT_ITEM;
}
function crateFor(s) {
  const R = WORLDS.plant, it = ensurePlantItem();
  if (!s.crate || !LINE.st.length) { dkP.on = false; R.crate.visible = false; dkP.q = []; dkP.loop = null; return; }
  R.crate.visible = true; dkP.on = true; dkP.loop = null; dkP.wait = 0; dkP.arr = 0;
  if (s.crate === 'loop') {
    const N = LINE.steps.length, q = [{ x: LINE.x0 + 1, jump: true, lay0: [], hold: 600, fi: -1 }, ...LINE.st.map(st => ({ x: st.x, slot: st.id, scanSt: st.id, scanIdx: 0, lay: layersUpTo(st.steps[st.steps.length - 1] + 1), fi: st.steps[st.steps.length - 1], hold: 1300 })), { x: LINE.ship.x - 3, slot: 'ship2', lay: shipLay(), fi: N, hold: 5200 }];
    if (RM) { dkP.x = LINE.ship.x - 3; it.set(shipLay()); dkP.q = []; return; }
    dkP.q = q.map(o => ({ ...o })); dkP.loop = q; return;
  }
  const st = s.st != null ? LINE.st[s.st] : null;
  const wsX = s.crate === 'inside' && st && st.ex && st.ex.xs ? (st.ex.xs[s.inside || 0] || 0) : 0;
  const tx = s.crate === 'start' ? LINE.x0 + 1 : s.crate === 'ship' ? LINE.ship.x - 3 : st ? st.x + wsX : LINE.x0 + 1;
  const slot = s.crate === 'ship' ? 'ship2' : s.crate === 'start' ? null : st ? st.id : null;
  if (RM) { dkP.x = tx; dkP.q = []; it.set(s.crate === 'ship' ? shipLay() : layersUpTo(s.lay)); R.act = slot; return; }
  if (s.crate === 'inside') {
    const prevX = (s.inside || 0) > 0 && st && st.ex && st.ex.xs ? st.x + st.ex.xs[s.inside - 1] : tx - 2.6;
    if (!dkP.placed || Math.abs(tx - dkP.x) > 16 || tx < dkP.x - .2) { dkP.x = Math.max(LINE.x0, prevX); dkP.placed = true; }
  } else if (!dkP.placed || tx < dkP.x - .05 || tx - dkP.x > 44) { dkP.x = Math.max(LINE.x0, tx - 8); dkP.placed = true; }
  it.set(layersUpTo(s.lay0));
  dkP.q = [{ x: tx, slot, scanSt: st ? st.id : null, scanIdx: s.inside || 0, lay: s.crate === 'ship' ? shipLay() : s.lay > s.lay0 ? layersUpTo(s.lay) : null, hold: 600 }];
}
function liveDemoTicker(fi) {
  const el = $('#demoLive'); if (!el || !LINE.steps) return;
  const N = LINE.steps.length, stEl = el.querySelector('.dl-step-txt') || el.querySelector('.dl-step'), snEl = el.querySelector('.dl-station'), txEl = el.querySelector('.dl-txt');
  if (!stEl || !snEl || !txEl) return;
  if (fi == null || fi < 0) {
    const w = itemWords(); stEl.textContent = `Incoming · ${w.src}`; snEl.textContent = LINE.st[0] ? `Next: ${LINE.st[0].name}` : 'Start';
    txEl.textContent = LINE.steps[0] ? brief(LINE.steps[0].text, 16) : 'Entering the line.'; return;
  }
  if (fi >= N) {
    const w = itemWords(), acc = (D.team || {}).account;
    stEl.textContent = `Delivery truck · ${w.out}`; snEl.textContent = 'Shipping dock → Client office';
    txEl.textContent = acc ? `Loaded on the ${acc} truck — driving to Client office.` : 'Loaded on the delivery truck — driving to Client office.'; return;
  }
  const step = LINE.steps[fi], st = LINE.st.find(x => x.steps.includes(fi));
  stEl.textContent = `Step ${fi + 1} of ${N} · ${(ACT[step.actor] || ACT.system).label}`;
  snEl.textContent = st ? st.name : '';
  txEl.textContent = brief(step.text, 18);
}
function syncShipStatus(phase) {
  const el = $('#shipLive'), tx = $('#shipLiveTxt'); if (!el || !tx) return;
  if (el.dataset.phase === phase) return;
  el.dataset.phase = phase;
  const acc = (D.team || {}).account;
  if (phase === 'loading') tx.textContent = 'Loading packaged delivery onto client truck...';
  else if (phase === 'transit') tx.textContent = acc ? `In transit to ${acc} · Shipping dock → Client office` : 'In transit · Shipping dock → Client office';
  else if (phase === 'delivered') tx.textContent = acc ? `Delivered to ${acc} at Client office` : 'Delivered to Client office';
  else tx.textContent = 'Ready at Shipping dock · delivery to Client office';
}
SHIP_RUN.onStatus = syncShipStatus;
function plantCrateTick(now, dt) {
  const R = WORLDS.plant, it = ensurePlantItem(), kSpd = BEFORE_AI ? .32 : 1;
  if (now >= dkP.wait && dkP.q.length) {
    const o = dkP.q[0];
    if (o.jump) { dkP.x = o.x; o.jump = false; if (o.lay0) it.set(o.lay0); if (o.fi === -1) { liveSchema(-1); liveDemoTicker(-1); setTruckState('dock', { now }); } }
    const dx = o.x - dkP.x;
    if (Math.abs(dx) > .01) { R.act = null; dkP.x += Math.sign(dx) * Math.min(Math.abs(dx), Math.min(dt, .1) * 14 * kSpd); }
    else {
      dkP.q.shift(); R.act = o.slot || null; if (!dkP.q.length) dkP.arr = now;
      if (o.lay) {
        const n0 = it.n; it.set(o.lay, true); if (o.lay.length > Math.max(0, n0)) itemPop(o.lay.length - 1);
        if (o.scanSt) { const st = LINE.st.find(x => x.id === o.scanSt); if (st && st.ex) { st.ex.scanT0 = now; st.ex.scanIdx = o.scanIdx || 0; } }
      }
      if (o.slot === 'ship2' && !RM && SL[tIdx]) {
        if (SL[tIdx].crate === 'ship' && !SHIP_RUN.instantArrival) setTruckState('drive', { now, dur: 4800, followCam: true, loop: false });
        else if (SL[tIdx].crate === 'loop') setTruckState('drive', { now, dur: 3900, followCam: false, loop: true });
      }
      if (o.fi != null && o.fi >= 0) { liveSchema(o.fi); liveDemoTicker(o.fi); }
      dkP.wait = now + (o.hold || 1900) * (BEFORE_AI ? 1.45 : 1);
      if (!dkP.q.length && dkP.loop) { dkP.q = dkP.loop.map(x => ({ ...x })); dkP.wait = now + 2400; }
    }
  }
  /* Keep crate visible & animated by shipRunTick during ACT 1 loading */
  if (!(SHIP_RUN.mode === 'drive' && SL[tIdx] && SL[tIdx].crate === 'ship')) {
    R.crate.position.set(dkP.x, 1.5 + (R.act && !RM ? (.5 - .5 * Math.cos(now / 170)) * .16 : 0), PBZ);
    R.crate.scale.setScalar(SL[tIdx] && SL[tIdx].cam && SL[tIdx].cam.line ? 1.35 : 1.12);
  }
  itemTick(it, now);
}

/* ---------- B2 + C4: the line lights up: a glow fills the belt from step 1 to the dock on the cover, a light pulse runs along it on overview shots ---------- */
const LGLOW = { mesh: null, head: null, mode: null, t0: 0, len: 0 };
function ensureLineGlow() {
  const R = WORLDS.plant; if (!R || !R.lineG || !LINE.ship || !LINE.st.length) return null;
  if (LGLOW.mesh && LGLOW.mesh.parent === R.lineG) return LGLOW;
  const geo = new THREE.BoxGeometry(1, .05, 1.25); geo.translate(.5, 0, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: SKIN.focus || '#ff6b1a', transparent: true, opacity: 0, depthWrite: false }));
  mesh.position.set(LINE.x0, 1.53, PBZ); mesh.scale.set(.001, 1, 1); mesh.renderOrder = 3; mesh.visible = false; R.lineG.add(mesh);
  const head = glowSprite(SKIN.focus || '#ff6b1a', 3.4); head.position.set(LINE.x0, 1.9, PBZ); head.visible = false; R.lineG.add(head);
  /* a light over every station roof, lit as the glow reaches it: the line reads from far even where buildings hide the belt */
  const dots = [...LINE.st.map(st => ({ x: st.x, y: (st.h || 6) + 2.4 })), { x: LINE.ship.x, y: 12.4 }].map(d => { const s = glowSprite(SKIN.focus || '#ff6b1a', 4.6); s.position.set(d.x, d.y, CHZ); s.visible = false; R.lineG.add(s); return { s, x: d.x }; });
  Object.assign(LGLOW, { mesh, head, dots, len: LINE.ship.x - LINE.x0, mode: null }); return LGLOW;
}
function lineGlow(mode, delay = 0) { const L = ensureLineGlow(); if (!L) return; L.mode = mode; L.t0 = performance.now() + delay; }
function lineGlowTick(now) {
  const L = LGLOW; if (!L.mesh) return; const m = L.mesh.material;
  if (!L.mode || world !== 'plant') { m.opacity = Math.max(0, m.opacity - .06); L.head.visible = false; L.dots.forEach(d => d.s.visible = false); if (m.opacity <= 0) L.mesh.visible = false; return; }
  L.mesh.visible = true;
  if (L.mode === 'fill') { const k = RM ? 1 : Math.max(0, Math.min(1, (now - L.t0) / 2600)), e = 1 - Math.pow(1 - k, 3); L.mesh.position.x = LINE.x0; L.mesh.scale.x = Math.max(.001, L.len * e); m.opacity = k > 0 ? .8 : 0; L.head.visible = !RM && k > 0 && k < 1; L.head.position.x = LINE.x0 + L.len * e; const hx = LINE.x0 + L.len * e; L.dots.forEach(d => { d.s.visible = k > 0 && hx >= d.x - .5; if (d.s.visible) { const a = Math.min(1, (hx - d.x + .5) / 6); d.s.material.opacity = .45 + .55 * (1 - a) + (RM ? 0 : .12 * Math.sin(now / 420 + d.x)); } }); return; }
  L.dots.forEach(d => d.s.visible = false);
  if (RM) { m.opacity = 0; L.head.visible = false; return; }
  const p = ((now - L.t0) / 3400) % 1.4, seg = Math.min(16, L.len * .16), x = LINE.x0 - seg + (L.len + seg) * Math.min(1, Math.max(0, p)), x0 = Math.max(LINE.x0, x), x1 = Math.min(LINE.ship.x, x + seg);
  L.mesh.position.x = x0; L.mesh.scale.x = Math.max(.001, x1 - x0); m.opacity = p > 0 && p < 1 ? .85 : 0; L.head.visible = p > 0 && p < 1; L.head.position.x = x1;
}
/* E7: each new layer of the work item says what it is, for a moment, above the item */
const IPOP = { el: null, t0: 0, txt: '' };
function itemPop(fi) { if (fi == null || fi < 0 || RM) return; const a = stepArtifact(fi); if (!a || !a.label) return; IPOP.t0 = performance.now(); IPOP.txt = '+ ' + a.label; if (!IPOP.el && $('#standUI')) { IPOP.el = document.createElement('div'); IPOP.el.className = 'ipop'; IPOP.el.setAttribute('data-ui', ''); $('#standUI').appendChild(IPOP.el); } if (IPOP.el) IPOP.el.textContent = IPOP.txt; }
function itemPopTick(now) {
  const el = IPOP.el; if (!el) return; const k = (now - IPOP.t0) / 1800, R = WORLDS.plant;
  if (k < 0 || k >= 1 || world !== 'plant' || !R.crate.visible || document.body.classList.contains('free') || fly) { el.style.opacity = 0; return; }
  const pt = project(new THREE.Vector3(dkP.x, 4.6 + k * 1.2, PBZ)); el.style.transform = `translate(${pt[0].toFixed(1)}px,${pt[1].toFixed(1)}px) translate(-50%,-100%)`; el.style.opacity = String(Math.min(1, k * 6, (1 - k) * 3));
}
/* the pin over the item names its layers so far: "Story · spec · code" (the last few on a long line) */
const LAYW = { intake: '', analysis: 'spec', build: 'code', test: 'tests', review: 'review', check: 'gate', decision: 'sign-off', output: 'package' };
function cratePinText(n) { const ks = (LINE.steps || []).slice(0, Math.max(0, n)).map(s => s.kind in LAYW ? LAYW[s.kind] : s.kind).filter((w, i, a) => w && a.indexOf(w) === i), show = ks.length > 3 ? ['…', ...ks.slice(-3)] : ks; return [unitNoun(), ...show].join(' · '); }
/* G2 + G5: data boards that belong to one slide, on the station the slide shows (autonomy, security) */
const SBOARD = [];
function slideBoards() {
  for (const b of SBOARD.splice(0)) if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
  for (const s of FULL_SL) {
    if (!s.board || s.st == null || !LINE.st[s.st]) continue;
    const st = LINE.st[s.st], g = st.g; if (!g) continue;
    const w = Math.max(6, Math.min(9.5, st.w * .9)), h = w * .4, rd = ledBoard(w, h, 0, (st.h || 6) + 1.6 + h / 2, (st.ex && st.ex.zf != null ? st.ex.zf : ZF) - .4, { p: g });
    rd(...s.board.args); rd.mesh.visible = false; SBOARD.push({ s, mesh: rd.mesh });
  }
}
const NUMPH = /(?:about |around |under |up to |~)?(?:[$€£]\s?)?\d[\d,.]*(?:\s*%|\s*-?\s*(?!per\b|a\b|an\b)[a-z]+)?(?:\s(?:per|a)\s[a-z]+)?/i;
/* G2: the shipping dock carries the first measured change on a lit board on its roof */
let DOCKB = null;
function dockBoard() {
  if (DOCKB && DOCKB.mesh.parent) DOCKB.mesh.parent.remove(DOCKB.mesh); DOCKB = null;
  const k = pickKPIs(1)[0], g = LINE.ship && LINE.ship.g; if (!k || !g) return;
  const a = numUnit(k.before), b = numUnit(k.after), bars = a && b && a.u === b.u && Math.max(a.v, b.v) > 0 ? [b.v / Math.max(a.v, b.v), a.v / Math.max(a.v, b.v)] : null;
  const rd = ledBoard(11, 4.4, -1.5, 9.25 + 2.2 + .5, 6.2, { p: g }); rd(brief(k.label, 7), headNum(k.after), `was ${headNum(k.before)}${STAT[k.status] ? ' · ' + STAT[k.status][0] : ''}`, bars ? { bars } : null);
  for (const s of [-1, 1]) { const post = mk(G.box, '#3a3f46', g); post.scale.set(.22, 1.2, .22); post.position.set(-1.5 + s * 4.6, 9.25 + .6, 6.2); }
  DOCKB = rd;
}
/* ---------- camera and focus ---------- */
function camFor(s) {
  const c = s.cam; FIT = null;
  const cutSt = s.cutaway ? LINE.st.find(x => x.id === s.cutaway) : null, roofWas = cutSt && cutSt.ex && cutSt.ex.roof ? cutSt.ex.roof.visible : false;
  if (cutSt && cutSt.ex && cutSt.ex.roof) cutSt.ex.roof.visible = false;
  if (s.w === 'plant' && c !== 'home' && !(c && c.line)) { const t = (s.focus || s.stop) ? targetFor(s) : null; const bx = t ? t.groups.map(visBox).filter(b => !b.isEmpty()) : []; if (bx.length) FIT = bx; else if (t && t.boxes.length) FIT = t.boxes.map(b => b.clone()); }
  if (cutSt && cutSt.ex && cutSt.ex.roof) cutSt.ex.roof.visible = roofWas;
  if (c === 'home') {
    if ((s.hero === 'cover' || s.hero === 'end') && s.w === 'plant') { const t = new THREE.Vector3(6, -1, 14); flyTo(t, t.clone().addScaledVector(DIR_HERO, homeDist() * .82)); userMoved = false; }
    else goHome();
  }
  else if (c.line) shotLine(c.line === 'wide' ? 1.22 : 1);
  else if (c.stIn != null) shotStationCutaway(LINE.st[c.stIn], c.inside || 0);
  else if (c.st != null) shotStation(LINE.st[c.st]);
  else if (c.ship) shotShip();
  else if (c.obj) { const o = WORLDS[s.w].obj[c.obj]; if (!o) { goHome(); return; } if (c.dir) { const tg = new THREE.Vector3(o.pos[0], c.y || 2.6, o.pos[2]), dv = new THREE.Vector3(...c.dir).normalize(); flyTo(tg, tg.clone().addScaledVector(dv, homeDist() * (c.z || .5))); userMoved = true; } else focusAt(o.pos[0], c.y || 2, o.pos[2], c.z || .5, c.steep); }
  else if (c.at) focusAt(c.at[0], c.at[1], c.at[2], c.z || .5, c.steep);
}
const HL = { list: [], t0: 0, mats: new Map() };
function hlMat(m) { if (!m || !m.isMeshStandardMaterial || m.transparent || m.emissiveIntensity > 0) return null; if (!HL.mats.has(m)) { const c = m.clone(); c.emissive = new THREE.Color(SKIN.focus || '#ff6b1a'); c.emissiveIntensity = 0; c.userData.hl = true; HL.mats.set(m, c); } return HL.mats.get(m); }
function hlClear() { for (const o of HL.list) if (o.userData.hm0) { o.material = o.userData.hm0; delete o.userData.hm0; } HL.list = []; }
function hlSet(groups) {
  hlClear(); for (const g of groups) g.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && !Array.isArray(o.material) && !o.userData.fm0 && !o.userData.hm0) { const c = hlMat(o.material); if (c) { o.userData.hm0 = o.material; o.material = c; HL.list.push(o); } } });
  HL.t0 = performance.now();
}
function hlTick(now) { if (!HL.list.length) return; const t = (now - HL.t0) / 1000, v = RM || t > 1.6 ? 0 : .42 * Math.pow(Math.sin(Math.PI * t / .8), 2); for (const c of HL.mats.values()) c.emissiveIntensity = v; if (t > 1.7) hlClear(); }
function stageFx(s) {
  dkFx = -1; Object.values(WORLDS).forEach(R => { if (R.ring) R.ring.visible = false; }); hlClear(); HL.pend = null;
  if (s.w === 'plant') {
    const R = WORLDS.plant; R.act = null;
    if (s.ring && R.obj[s.ring] && !s.cutaway) HL.pend = R.B[s.ring] ? [R.B[s.ring]] : targetFor(s).groups;
    crateFor(s); FADE.pend = s.focus ? s : null; if (!s.focus) fadeApply(new Set());
    return;
  }
  fadeClear();
}
let FACADE_VIEW = false;
function ensureWorkBubble() {
  let el = $('#workBubble');
  if (!el && $('#standUI')) {
    el = document.createElement('div'); el.className = 'work-bub'; el.id = 'workBubble'; el.setAttribute('data-ui', ''); el.hidden = true;
    el.innerHTML = '<i class="wb-ic"></i><span class="wb-txt"></span>';
    $('#standUI').appendChild(el);
  }
  return el;
}
function updateWorkBubble(now) {
  const el = ensureWorkBubble(); if (!el) return;
  const s = SL[tIdx];
  /* 3D-tracked live delivery bubble above the branded truck during Shipping dock -> Client office delivery */
  if (world === 'plant' && SHIP_RUN.mode === 'drive' && LINE.ship && LINE.ship.truck && !OV.mode && !document.body.classList.contains('free')) {
    const tr = LINE.ship.truck, pt = project(new THREE.Vector3(tr.position.x, 4.7, tr.position.z));
    const dkR = ($('#dk') || { getBoundingClientRect: () => ({ right: 0 }) }).getBoundingClientRect();
    if (pt[0] > dkR.right + 14 && pt[0] < sceneEl.clientWidth - 20 && pt[1] > 56 && pt[1] < sceneEl.clientHeight - 88) {
      el.hidden = false;
      el.style.transform = `translate(${pt[0].toFixed(1)}px,${pt[1].toFixed(1)}px) translate(-50%,-100%)`;
      const phase = ($('#shipLive') && $('#shipLive').dataset.phase) || 'transit', key = 'ship:' + phase;
      if (el.dataset.k !== key) {
        el.dataset.k = key;
        const acc = (D.team || {}).account || 'Client office';
        el.className = 'work-bub ' + (phase === 'delivered' ? 'delivered' : 'agent');
        el.querySelector('.wb-ic').innerHTML = phase === 'delivered' ? UI_IC.check : UI_IC.truck;
        el.querySelector('.wb-txt').textContent = phase === 'loading' ? 'Loading delivery onto truck' : phase === 'delivered' ? `Delivered to ${acc}` : `Delivering to ${acc}`;
      }
      return;
    }
  }
  const ok = world === 'plant' && s && s.kind === 'step-in' && s.st != null && !FACADE_VIEW && CUT.id === s.cutaway && !fly && !OV.mode && !document.body.classList.contains('free');
  if (!ok) { el.hidden = true; return; }
  const st = LINE.st[s.st], step = LINE.steps[s.step];
  if (!st || !step || !st.ex || (st.cutK || 0) < .7) { el.hidden = true; return; }
  const wsX = (st.ex.xs && st.ex.xs[s.inside || 0]) || 0;
  const pt = project(new THREE.Vector3(st.x + wsX, 3.15, st.ex.zc + .35));
  const dkR = ($('#dk') || { getBoundingClientRect: () => ({ right: 0 }) }).getBoundingClientRect();
  if (pt[0] < dkR.right + 14 || pt[0] > sceneEl.clientWidth - 20 || pt[1] < 60 || pt[1] > sceneEl.clientHeight - 90) { el.hidden = true; return; }
  el.hidden = false;
  el.style.transform = `translate(${pt[0].toFixed(1)}px,${pt[1].toFixed(1)}px) translate(-50%,-100%)`;
  const moving = dkP.on && dkP.q.length > 0, beat = RM ? 2 : moving ? 0 : now - (dkP.arr || 0) < 2400 ? 1 : 2, key = `${s.step}:${BEFORE_AI ? 'b' : beat}`;
  if (el.dataset.k !== key) {
    el.dataset.k = key;
    const srcs = ((D.coverage || {}).sources || []).filter(has).map(srcName).slice(0, 2);
    const tl = toolsFor(step), rl = roles(step.text), aOut = stepArtifact(s.step);
    const roleStr = rl[0] || (step.actor === 'agent' ? ({ analysis: 'SPEC', build: 'CODE', test: 'QA', review: 'REVIEW' }[step.kind] || 'AI') : '');
    let ic = UI_IC.cpu, txt = '';
    if (BEFORE_AI) {
      el.className = 'work-bub before'; ic = UI_IC.clock;
      txt = step.actor === 'agent' ? 'Manual work · no AI feed' : 'Manual handoff queue';
    } else {
      el.className = 'work-bub ' + step.actor;
      if (beat === 0) {
        ic = UI_IC.inbox;
        txt = step.actor === 'agent' ? `Reading ${srcs.length ? srcs.join(' · ') : (tl && tl.tools[0] ? tl.tools[0] : 'context')}` : step.actor === 'human' ? `Reviewing ${stepArtifact(s.step - 1).label}` : `Checking ${stepArtifact(s.step - 1).label}`;
      } else if (beat === 1) {
        ic = step.actor === 'agent' ? UI_IC.cpu : step.actor === 'human' ? UI_IC.user : UI_IC.shield;
        txt = step.actor === 'agent' ? `AI ${roleStr}${tl && tl.tools[0] ? ' · ' + tl.tools[0] : ''}` : step.actor === 'human' ? 'Human decision & sign-off' : 'Automated policy & quality gate';
      } else {
        ic = UI_IC.check;
        txt = `Produces: ${aOut.label}`;
      }
    }
    el.querySelector('.wb-ic').innerHTML = ic;
    el.querySelector('.wb-txt').textContent = txt;
  }
}
function deckLineTick(now, dt) {
  libTick(now); cutawayTick(now, dt); fadeTick(now); hlTick(now); updateWorkBubble(now); lineGlowTick(now); itemPopTick(now);
  if (WORLDS.plant.essPulse && !RM) WORLDS.plant.essPulse.emissiveIntensity = .7 + .5 * Math.sin(now / 300);
  if (HL.pend && !fly && !OV.mode) { hlSet(HL.pend); HL.pend = null; }
  if (FADE.pend && !fly && !OV.mode && world === 'plant') { runFade(FADE.pend); FADE.pend = null; }
  if (now - (deckLineTick.t || 0) > 200) { deckLineTick.t = now; for (const st of LINE.st) if (st.ex && st.ex.screens && world === 'plant') st.ex.screens.forEach((r, i) => r(now / 200 + i * 3 + st.idx)); for (const st of LINE.st) if (st.ex && st.ex.scan) st.ex.scan.opacity = .14 + .2 * (.5 + .5 * Math.sin(now / 220 + st.idx)); }
  for (const st of LINE.st) if (st.ex && st.ex.ok) st.ex.ok.emissiveIntensity = .6 + .5 * Math.sin(now / 280 + st.idx);
  const R = WORLDS[world];
  if (R && R.cratePin && world === 'plant') { const it = ensurePlantItem(); R.cratePin.it.pos = [dkP.x, 1.5 + (it.top || .3) * 1.3 + 1.3, PBZ]; R.cratePin.el.style.display = WORLDS.plant.crate.visible ? '' : 'none'; const nl = Math.max(0, it.n); if (R.cratePin.n !== nl) { R.cratePin.n = nl; const sp = R.cratePin.el.querySelector('span'); if (sp) sp.textContent = cratePinText(nl); } }
}

/* ---------- cards & clear end-of-tour boundaries ---------- */
const mainEndIdx = () => { const k = SL.findIndex(s => s.hero === 'end'); return k >= 0 ? k : SL.length - 1; };
const firstApxIdx = () => SL.findIndex(s => s.appendix);
const NEXT_SVG = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

function beforeBannerHTML(s) {
  if (!BEFORE_AI || !s || s.hero) return '';
  const k = pickKPIs(1)[0], sh = (D.northStar || {}).shiftFrom, bl = ((D.context || {}).baseline);
  const msg = k ? `<b>${E(brief(k.label, 6))}:</b> ${E(headNum(k.before))} manually → <b>${E(headNum(k.after))}</b> with AI`
    : has(sh) ? E(brief(sh, 15)) : has(bl) ? E(brief(bl, 15)) : 'Manual queues pile up at handoffs · AI feeds paused (0.3× speed)';
  return `<div class="ba-banner" data-ui><span class="ba-pill">${UI_IC.clock}<b>Before AI</b></span><span>${msg}</span></div>`;
}
function heroKpi() {
  const k = pickKPIs(1)[0]; if (!k) return '';
  return `<div class="hkpi" data-ui><small>${E(brief(k.label, 9))}</small><span class="kv"><b>${E(headNum(k.after))}</b></span>${kpiBars(k)}<span class="was">was ${E(headNum(k.before))}</span><span class="hkm">${ck(STAT, k.status)}${has(k.period) ? `<em>${E(brief(k.period, 6))}</em>` : ''}</span></div>`;
}
/* the tour's chapters: the card's eyebrow, the header, the cover's agenda and the presenter's list all name them */
const CHAPTERS = [['The factory', /^The factory$/], ['The line', /^The line$/], ['Results', /^(Impact|Demo|What changed)/], ['Controls & cost', /^(Controls|Context|Cost)$/], ["What's next", /^(The client|Adoption|Plans|What we learned|Anything else)/]];
const HERO_ACTS = CHAPTERS;
const chapterOf = s => !s || s.hero ? '' : s.appendix ? 'Appendix' : ((CHAPTERS.find(([, rx]) => rx.test(s.s || '')) || [s.s || ''])[0]);
function heroTeam(T, ppl) {
  const who = [has(T.size) ? norm(T.size) : ppl.length ? `${ppl.length} people` : '', T.account, has(T.coach) ? `AI coach ${T.coach}` : ''].filter(has);
  if (!ppl.length && !who.length) return '';
  return `<div class="hteam">${ppl.length ? `<span class="avs">${ppl.slice(0, 4).map((p, k) => { const c = AVC[k % AVC.length]; return `<span class="av" style="--c1:${c[0]};--c2:${c[1]}" title="${E(p.name)}">${E(initials(p.name))}</span>`; }).join('')}${ppl.length > 4 ? `<span class="av more" data-ui>+${ppl.length - 4}</span>` : ''}</span>` : ''}<span class="hwho">${who.map(E).join(' · ')}</span></div>`;
}
function heroAgenda() {
  const secs = SL.filter(x => !x.hero && !x.appendix).map(x => x.s || ''), N = (LINE.steps || []).length;
  const acts = HERO_ACTS.filter(([, rx]) => secs.some(x => rx.test(x))).map(([name]) => name === 'The line' ? `The line · ${N} step${N === 1 ? '' : 's'}` : name);
  return acts.length > 1 ? `<ol class="hagenda" data-ui>${acts.map(a => `<li><span>${E(a)}</span></li>`).join('')}</ol>` : '';
}
function heroRecap() {
  const ks = pickKPIs(3);
  return ks.length ? `<div class="hrecap" data-ui>${ks.map(k => `<div><span class="kv"><b>${E(headNum(k.after))}</b></span><small>${E(brief(k.label, 9))} · was ${E(headNum(k.before))}</small></div>`).join('')}</div>` : '';
}
function heroNextSteps() {
  const PL = D.plan || {};
  const pts = [['Scale', PL.scaling], ['Adopt', PL.adoption], ['Pilot', PL.commercial]].filter(x => has(x[1]) && !/^(na|n\/a|none|tbd|-|—)$/i.test(norm(x[1]))).slice(0, 2);
  const rows = pts.length ? pts.map(([k, t]) => `<span><b>${k}:</b> ${E(brief(t, 12))}</span>`).join('') : `<span><b>Next 2–4 weeks:</b> Select 1 high-impact backlog stream, run a measured pilot, review results together</span>`;
  return `<div class="hnext" data-ui><small>Recommended next step</small><div class="hnext-rows">${rows}</div></div>`;
}
function renderCard(s) {
  const dk = $('#dk'); dk.classList.toggle('hero', !!s.hero); dk.classList.toggle('end', s.hero === 'end'); dk.classList.toggle('wide', !!s.wide); dk.classList.toggle('apx', !!s.appendix); dk.classList.toggle('factory', s.cls === 'factory'); dk.classList.toggle('divider', !!s.divider);
  document.body.classList.toggle('hero-slide', !!s.hero);
  { const he = $('#dkEyebrow'); if (he && !s.hero) { const bn = typeof BRAND !== 'undefined' && BRAND && BRAND.client && BRAND.client.name; he.innerHTML = `${bn ? E(bn) + ' · ' : ''}<em>${E(chapterOf(s))}</em>`; } }
  const mEnd = mainEndIdx(), fApx = firstApxIdx(), nApx = fApx >= 0 ? SL.slice(fApx).filter(x => !x.divider).length : 0;
  if (s.hero) {
    dk.innerHTML = heroHTML(s);
    const mid = dk.querySelector('.hmid'), inn = dk.querySelector('.in');
    if (s.hero === 'cover' && mid) {
      const kpi = heroKpi(), ag = heroAgenda();
      if (kpi || ag) mid.insertAdjacentHTML('beforeend', `${kpi}${ag}`);
    }
    if (s.hero === 'end') {
      if (mid) { const rc = heroRecap(), nx = heroNextSteps(); mid.insertAdjacentHTML('beforeend', `${rc}${nx}`); }
      if (inn) inn.insertAdjacentHTML('beforeend', `<div class="end-cta" data-ui><span class="end-badge">${UI_IC.check}<span>End of tour · ${mEnd + 1} of ${mEnd + 1}</span></span><div class="end-btns"><button class="pri" data-end-act="restart">${UI_IC.restart}<span>Restart tour</span></button>${nApx > 0 ? `<button data-end-act="apx"><span>Q&amp;A Appendix (${nApx})</span>${UI_IC.arrowR}</button>` : ''}</div></div>`);
    }
    return;
  }
  const ch = chapterOf(s), pn = s.w === 'plant' && s.stop && WORLDS.plant.obj[s.stop] ? WORLDS.plant.obj[s.stop].name : '', sub = s.sub ? s.sub[0].toUpperCase() + s.sub.slice(1) : '';
  const eb = [s.actor ? actorChip(s.actor) : '', ch ? `<span class="ch">${E(ch)}</span>` : '', sub ? `<span>${E(sub)}</span>` : '', pn && pn !== ch && pn !== s.t ? `<span>${E(pn)}</span>` : ''].filter(Boolean).join('');
  const apxEnd = s.appendix && tIdx === SL.length - 1 ? `<div class="end-apx" data-ui><span>${UI_IC.check}<b>End of Q&amp;A Appendix</b></span><div class="end-btns"><button data-end-act="thankyou">${UI_IC.arrowL}<span>Back to Thank you</span></button><button class="pri" data-end-act="restart">${UI_IC.restart}<span>Restart tour</span></button></div></div>` : '';
  dk.innerHTML = `<div class="in"><header class="hd"><p class="section-title eyebrow" data-ui>${eb}</p><h2${String(s.t || '').split(/\s+/).length > 4 ? ' class="long"' : ''}>${E(s.t)}</h2></header>${beforeBannerHTML(s)}${s.body}${apxEnd}</div>`;
  countUp(dk);
}
/* on every stop the plant around the subject softens so the subject leads the eye; the subject keeps its colours */
const QUIET = { on: false, list: null, kk: '' };
function quietReset() { fadeClear(); if (QUIET.list) for (const [o, m] of QUIET.list) o.material = m; QUIET.list = null; QUIET.on = false; }
function quietPlant(on, keepG = []) {
  const kk = on ? keepG.filter(Boolean).map(g => g.uuid).join(',') : '';
  if (on === QUIET.on && kk === QUIET.kk) return; QUIET.on = on; QUIET.kk = kk; const R = WORLDS.plant; if (!R || !R.scene) return; fadeClear();
  if (!QUIET.list) {
    QUIET.list = []; const keep = new Set(); const mark = o => o && o.traverse(x => keep.add(x)); mark(R.lineG); mark(R.crate); mark(R.ring); if (R.item) mark(R.item.root); if (R.courtyardG) mark(R.courtyardG);
    const pale = new THREE.Color('#e6ebf2'), cache = new Map(), mix = .32;
    R.scene.traverse(o => {
      if (!o.isMesh || keep.has(o) || Array.isArray(o.material) || !o.material || !o.material.color) return;
      let q = cache.get(o.material); if (!q) { q = o.material.clone(); const c = q.color, l = c.r * .3 + c.g * .59 + c.b * .11; c.setRGB(c.r * (1 - mix) + l * mix, c.g * (1 - mix) + l * mix, c.b * (1 - mix) + l * mix).lerp(pale, .24); if (q.emissive) q.emissiveIntensity = (q.emissiveIntensity || 0) * .55; if (q.map) { q.transparent = true; q.opacity = (o.material.opacity ?? 1) * .4; q.depthWrite = false; if (q.emissiveMap) q.emissiveIntensity = 0; } cache.set(o.material, q); }
      QUIET.list.push([o, o.material, q]);
    });
  }
  const ks = new Set(); for (const g of keepG) if (g) g.traverse(x => ks.add(x));
  for (const [o, m, q] of QUIET.list) o.material = on && !ks.has(o) ? q : m;
}
let SKIPPED = new Set();
const slideKey = s => !s ? '' : (s.hero || (s.step != null ? 'st:' + s.step : `${s.stop || ''}:${s.t || ''}`));
const skipStoreKey = () => `airun-skip:${((D.team || {}).code || (D.team || {}).name || 'team')}`;
function loadSkipped() {
  SKIPPED = new Set();
  try { const raw = localStorage.getItem(skipStoreKey()); if (raw) JSON.parse(raw).forEach(k => SKIPPED.add(k)); } catch (e) { }
}
function saveSkipped() { try { localStorage.setItem(skipStoreKey(), JSON.stringify([...SKIPPED])); } catch (e) { } }
const isSkipped = i => { const s = SL[i]; return !!(s && !s.hero && SKIPPED.has(slideKey(s))); };
function nextActiveIdx(from, dir = 1) {
  let k = from + dir;
  while (k >= 0 && k < SL.length && isSkipped(k)) k += dir;
  return k >= 0 && k < SL.length ? k : -1;
}
function counterText(i = tIdx) {
  const mEnd = mainEndIdx(), fApx = firstApxIdx(), s = SL[i];
  if (s && s.appendix && fApx >= 0) { let pos = 0, tot = 0; for (let k = fApx; k < SL.length; k++) { if (SL[k].divider) continue; if (!isSkipped(k) || k === i) { tot++; if (k <= i) pos++; } } return s.divider ? `Appendix · ${tot}` : `Appendix ${pos} / ${tot}`; }
  let pos = 0, tot = 0; for (let k = 0; k <= mEnd; k++) if (!isSkipped(k) || k === i) { tot++; if (k <= i) pos++; }
  return `${pos} / ${tot}`;
}
function syncTransportUI(s) {
  const mEnd = mainEndIdx(), fApx = firstApxIdx(), inApx = !!s.appendix;
  document.body.classList.toggle('in-apx', inApx);
  bars.forEach((b, k) => b.style.width = k < tIdx || (k === tIdx && !auto) ? '100%' : '0');
  $$('#sBar span').forEach((b, k) => { b.classList.toggle('cur', k === tIdx); b.classList.toggle('sk', isSkipped(k)); });
  $('#sCount').textContent = counterText();
  const prevB = $('#sPrev'), nextB = $('#sNext');
  if (prevB) prevB.disabled = nextActiveIdx(tIdx, -1) < 0;
  if (nextB) {
    const atMainEnd = tIdx === mEnd && !inApx, atApxEnd = inApx && nextActiveIdx(tIdx, 1) < 0;
    nextB.classList.toggle('is-end', atMainEnd || atApxEnd);
    if (atMainEnd) { nextB.innerHTML = `${UI_IC.restart}<span>Restart</span>`; nextB.title = 'End of tour · Restart from slide 1'; nextB.setAttribute('aria-label', 'Restart tour'); }
    else if (atApxEnd) { nextB.innerHTML = `${UI_IC.check}<span>Finish</span>`; nextB.title = 'Back to Thank you'; nextB.setAttribute('aria-label', 'Back to Thank you'); }
    else { nextB.innerHTML = NEXT_SVG; nextB.title = 'Next slide (→)'; nextB.setAttribute('aria-label', 'Next slide'); }
  }
}
function go(i, instant) {
  if (!SL.length) return;
  tIdx = Math.max(0, Math.min(SL.length - 1, i)); tStart = performance.now();
  const s = SL[tIdx], tok = ++trTok;
  FACADE_VIEW = false;
  SHIP_RUN.userDragged = false;
  SHIP_RUN.instantArrival = !!instant;
  document.body.classList.remove('tr');
  const wb = $('#workBubble'); if (wb) { wb.hidden = true; wb.dataset.k = ''; }
  if (OV.mode) { OV.mode = null; OV.el.style.display = 'none'; }
  if (auto && s.hero === 'end') setAuto(false);
  renderCard(s); $('#dkPick').hidden = true;
  syncTransportUI(s);
  camSpin = !RM && !document.body.classList.contains('free'); controls.autoRotateSpeed = s.rotate ? .45 : .12; mapSel();
  try { history.replaceState(null, '', '#' + (tIdx + 1)); } catch (e) { }
  presenterSync();
  const intro = introPending && s.w === 'plant' && !RM; if (intro) introPending = false;
  deckArrived = false;
  const arrive = () => {
    if (tok !== trTok) return;
    const wideLine = s.w === 'plant' && !!(s.cam && s.cam.line);
    document.body.classList.toggle('wide-line', wideLine && LINE.st.length >= 9);
    if (WORLDS.plant.phaseG) WORLDS.plant.phaseG.visible = wideLine;
    setCutaway(s.cutaway || null, !!instant || RM, (!instant && !RM && s.kind === 'step-in') ? 680 : 0);
    setTruckState(s.stop === 'client' ? 'client' : 'dock');
    dkPins = new Set(s.pins || []);
    quietPlant(s.w === 'plant' && !s.hero, (s.focus || (s.stop ? [s.stop] : [])).map(k => WORLDS.plant.B[k]).filter(Boolean));
    if (s.hero === 'cover') lineGlow('fill', intro ? 1700 : 250); else if (s.w === 'plant' && s.cam && s.cam.line) lineGlow('pulse', 600); else lineGlow(null);
    for (const b of SBOARD) b.mesh.visible = b.s === s;
    sizeView(); if (intro && s.cam === 'home') plantSwoopFly(); else camFor(s); stageFx(s); deckArrived = true; ARF = RF;
  };
  if (instant) { if (world !== s.w) { fadeClear(); enterWorld(s.w); } if (intro) { plantIntroStart(); gateStart(); } requestAnimationFrame(arrive); }
  else { if (world !== s.w) fadeClear(); transitionTo(s.w, () => { if (intro) { plantIntroStart(); gateStart(); } requestAnimationFrame(arrive); }, tok); }
}
/* B2: the opening shot starts low at the main gate, looking down the line, and rises to the cover's view */
function gateStart() { const g = (WORLDS.plant.obj || {}).gate_main; if (!g || !LINE.st.length) return; camera.position.set(g.pos[0] + 6, 9, g.pos[2] + 30); controls.target.set(LINE.x0 + 14, 1.5, PBZ); controls.update(); }
let deckArrived = false;
/* frames drawn, and the frame of the last arrival (var: the render loop may count before this file has run) */
var RF = 0, ARF = 0;
function numberStops() { const R = WORLDS.plant; for (const [k, o] of Object.entries(R.obj)) if (!o.st) delete o.n; }


/* ---------- the team's own central image: one sculpture of what the team is about, in the south yard every wide shot sees ----------
   The kind is read from the team's tagline and work unit; the plate under it quotes the team. */
const ESSENCE = [
  ['incident', /incident|escalat|on-call|outage/i], ['migration', /migrat|moved .{0,40} to |legacy|upgrad/i], ['design', /design system|component library|\bUI\b|screens?\b/i],
  ['qa', /\bQA\b|regression|testing of|test automation/i], ['stories', /user stor|definition of ready|backlog|business requirement/i], ['tender', /tender|\bRFP\b|proposal/i],
  ['nav', /navigation|glasses|\btrip|travel|\bmaps?\b/i], ['civic', /citizen|government|public service/i], ['bank', /\bbank|trading|investment|financ/i], ['idea', /\bidea\b|pull request/i]];
function essenceKind() { const T = D.team || {}, u = String((((D.production || {}).cases || [])[0] || {}).unit || ''), t = [T.tagline, u].filter(has).join(' '); const e = ESSENCE.find(x => x[1].test(t)); return e ? e[0] : 'monument'; }
/* a square of its own in the south yard, reserved before the props and kept clear of every building by a wide margin */
function essenceSpot(R, K, free, B) {
  const c = [], far = (x, z) => B.every(r => x + 9 + 6 < r[0] || x - 9 - 6 > r[1] || z + 9 + 6 < r[2] || z - 9 - 6 > r[3]);
  for (let z = 74; z <= 92; z += 2) for (let x = -70; x <= 30; x += 2) c.push([x, z]); c.sort((a, b) => Math.abs(a[0] + 10) + Math.abs(a[1] - 84) - Math.abs(b[0] + 10) - Math.abs(b[1] - 84));
  R.essAt = c.find(([x, z]) => far(x, z) && free(x, z, 9, 9)) || c.find(([x, z]) => free(x, z, 9, 9)) || null;
}
HOOKS.prefill.push(essenceSpot);
function buildEssence() {
  const R = WORLDS.plant; if (R.essG) { R.scene.remove(R.essG); R.essG = null; } R.essPulse = null; if (!R.essAt) return;
  const g = new THREE.Group(); g.position.set(R.essAt[0], 0, R.essAt[1]); R.scene.add(g); R.essG = g; const kind = essenceKind(); g.userData.kind = kind;
  const B = (w, h, d, c, x = 0, y = 0, z = 0) => { const m = mk(G.box, c, g); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z); return m; };
  const C = (r, h, c, x = 0, y = 0, z = 0) => { const m = mk(G.cyl, c, g); m.scale.set(r, h, r); m.position.set(x, y + h / 2, z); return m; };
  const face = (w, h, draw, x, y, z) => { const cp = canvasPlane(w, h, draw, { basic: true, res: 70 }); cp.mesh.position.set(x, y, z); g.add(cp.mesh); return cp; };
  const T = D.team || {}, name = String(T.name || 'Team').toUpperCase(), quote = brief(String(T.tagline || '').replace(/^one sentence:\s*/i, ''), 12);
  /* the team's own building: the same hall as every shop of the plant, square to the grid, with one feature that says what the team does */
  B(15, .14, 13, '#c9ced4'); B(14.2, .18, 12.2, '#e6e9ec', 0, .02, 0);
  const K = kitOf(g), tall = kind === 'bank', b = tall ? { x: 0, z: -1, w: 7, d: 7 } : { x: 0, z: -1, w: 11, d: 8 }, h = tall ? 17 : 7.5, zf = b.z + b.d / 2, ACC = { incident: '#e0645a', tender: '#cf2a4f', design: '#ff6b1a', qa: '#16b096', nav: '#cf2a4f', idea: '#e8b931' }[kind] || '#2f7fe6';
  if (kind === 'migration') {
    hall(K, { x: -3.4, z: -1, w: 5, d: 7 }, 5.5, { wall: '#c9b79c', rib: '#a8977e', acc: '#7d6a55', door: false, ribbon: false }); hall(K, { x: 3.4, z: -1, w: 5, d: 7 }, 8, { acc: '#2f7fe6', door: false, ribbon: false });
    K.b(2, .5, 1.6, '#8d939a', 0, 3, -1); K.b(2, .1, 1.7, 'led', 0, 3.5, -1);['#a0896f', '#c9b79c', '#9cc4ee'].forEach((c, i) => B(.45, .4, .45, c, -.6 + i * .6, 3.6, -1));
    face(4, .9, (c, w, hh) => { c.fillStyle = '#1f2a3d'; c.fillRect(0, 0, w, hh); c.fillStyle = '#c9b79c'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFill(c, 'LEGACY', w / 2, hh / 2, w * .9, Math.round(hh * .5), 800); }, -3.4, 4.2, 2.72);
    face(4, .9, (c, w, hh) => { c.fillStyle = '#1f2a3d'; c.fillRect(0, 0, w, hh); c.fillStyle = '#9fd0ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFill(c, 'NEW', w / 2, hh / 2, w * .9, Math.round(hh * .5), 800); }, 3.4, 6.7, 2.72);
  } else hall(K, b, h, { acc: ACC, door: false, ribbon: !tall, hvac: tall ? 0 : 1, corner: kind === 'monument' ? 4 : 0 });
  if (kind !== 'migration') face(b.w * .8, 1.3, (c, w, hh) => { c.fillStyle = '#1f2a3d'; c.fillRect(0, 0, w, hh); c.fillStyle = '#ff9a5c'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFill(c, name, w / 2, hh / 2, w * .94, Math.round(hh * .52), 800); }, b.x, h - 1.1, zf + .22);
  /* the feature: on the facade (a panel where a dock door would be) or on the roof */
  const panel = (w, hh, draw) => { K.b(w + .3, hh + .3, .2, '#1f2a3d', 0, 1, zf + .1); face(w, hh, draw, 0, 1.15 + hh / 2, zf + .22); };
  const txt = (c, t, x, y, mw, sz, col, al = 'left') => { c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; fitFill(c, t, x, y, mw, sz, 800); };
  if (kind === 'incident') {
    K.b(1.4, 2.6, 1.4, '#d6dade', 0, h + .15, b.z); K.b(4, 1.9, 4, '#2c3540', 0, h + 2.75, b.z); K.b(4.1, .1, 4.1, 'led', 0, h + 2.7, b.z); K.b(4.3, .25, 4.3, '#1f2a3d', 0, h + 4.65, b.z);
    const bc = mk(G.sph, glowMat('#e0645a', 1.2), g); bc.scale.setScalar(.55); bc.position.set(0, h + 5.3, b.z); R.essPulse = bc.material;
    panel(6.4, 3.4, (c, w, hh) => {
      c.fillStyle = '#0b1324'; c.fillRect(0, 0, w, hh); txt(c, 'INCIDENT QUEUE', w * .05, hh * .12, w * .9, Math.round(hh * .1), '#ffffff');
      [['#e0645a', 'P1'], ['#e8a93a', 'P2'], ['#16b096', 'P3'], ['#16b096', 'P3']].forEach(([col, p], i) => { const y = hh * (.26 + i * .18); c.fillStyle = '#1d2a40'; c.fillRect(w * .05, y, w * .9, hh * .14); c.fillStyle = col; c.fillRect(w * .05, y, w * .03, hh * .14); txt(c, `INC-${4812 + i * 37}   ${p}`, w * .12, y + hh * .07, w * .8, Math.round(hh * .08), '#9fb3d9'); });
    });
  }
  else if (kind === 'tender') panel(7.4, 3.4, (c, w, hh) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, hh); const doc = (x, t, col) => { c.fillStyle = '#eef1f4'; c.fillRect(x, hh * .12, w * .22, hh * .76); c.fillStyle = col; c.fillRect(x, hh * .12, w * .22, hh * .16); txt(c, t, x + w * .11, hh * .2, w * .2, Math.round(hh * .1), '#ffffff', 'center'); c.fillStyle = '#c9cdd2'; for (let k = 0; k < 4; k++) c.fillRect(x + w * .02, hh * (.38 + k * .11), w * .17, hh * .04); };
    doc(w * .06, 'RFP', '#5f6369'); doc(w * .39, 'MATRIX', '#2f7fe6'); doc(w * .72, 'PROPOSAL', '#cf2a4f'); c.fillStyle = '#8a8f96'; for (const x of [.31, .64]) { c.beginPath(); c.moveTo(w * x, hh * .44); c.lineTo(w * (x + .05), hh * .5); c.lineTo(w * x, hh * .56); c.fill(); }
  });
  else if (kind === 'design') {
    panel(7.4, 3.4, (c, w, hh) => {
      c.fillStyle = '#f4f6f8'; c.fillRect(0, 0, w, hh); c.fillStyle = '#ffffff'; c.fillRect(w * .05, hh * .1, w * .5, hh * .8); c.fillStyle = '#2f7fe6'; c.fillRect(w * .05, hh * .1, w * .5, hh * .2); c.fillStyle = '#d5d9de'; for (let k = 0; k < 3; k++) c.fillRect(w * .09, hh * (.4 + k * .13), w * (.38 - k * .07), hh * .06);
      c.fillStyle = '#ff6b1a'; c.beginPath(); c.roundRect ? c.roundRect(w * .62, hh * .18, w * .32, hh * .2, hh * .1) : c.rect(w * .62, hh * .18, w * .32, hh * .2); c.fill(); txt(c, 'BUTTON', w * .78, hh * .28, w * .28, Math.round(hh * .09), '#ffffff', 'center');
      c.fillStyle = '#16b096'; c.beginPath(); c.roundRect ? c.roundRect(w * .62, hh * .52, w * .16, hh * .14, hh * .07) : c.rect(w * .62, hh * .52, w * .16, hh * .14); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w * .74, hh * .59, hh * .05, 0, Math.PI * 2); c.fill();
    });
  }
  else if (kind === 'qa') {
    const dm = mk(new THREE.SphereGeometry(3.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfe9ff', transparent: true, opacity: .45, roughness: .1 }), g); dm.position.set(0, h + .15, b.z);
    const k1 = B(.7, 1.6, .7, '#16b096', -.6, h + .4, b.z); k1.rotation.z = .7; const k2 = B(.7, 3, .7, '#16b096', .7, h + .6, b.z); k2.rotation.z = -.55;
  }
  else if (kind === 'stories') panel(8, 3.6, (c, w, hh) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, hh);['TO DO', 'READY', 'SPLIT'].forEach((t, i) => {
      const x = w * (.03 + i * .33); txt(c, t, x, hh * .1, w * .28, Math.round(hh * .09), '#1f2328');
      for (let k = 0; k < 3 - (i === 2 ? 1 : 0); k++) { c.fillStyle = ['#ffe27a', '#bfe7d9', '#ffd0b8'][i]; c.fillRect(x, hh * (.22 + k * .25), w * .29, hh * .2); c.fillStyle = '#8a8f96'; c.fillRect(x + w * .02, hh * (.28 + k * .25), w * .2, hh * .04); }
    });
  });
  else if (kind === 'nav') { const cn = mk(new THREE.ConeGeometry(1.1, 3, 24), '#cf2a4f', g); cn.rotation.x = Math.PI; cn.position.set(0, h + 1.8, b.z); const hd = mk(G.sph, '#cf2a4f', g); hd.scale.setScalar(1.4); hd.position.set(0, h + 3.6, b.z); const dt = mk(G.sph, '#ffffff', g); dt.scale.setScalar(.55); dt.position.set(0, h + 3.75, b.z + 1.05); }
  else if (kind === 'civic') { for (let i = 0; i < 6; i++) C(.32, 5.2, '#f4f1ea', -4.2 + i * 1.68, .2, zf + 2.2); K.b(11, .5, 2.4, '#e6e1d6', 0, 5.4, zf + 1.6); K.b(11.4, .2, 3.4, '#e6e1d6', 0, 0, zf + 1.6); }
  else if (kind === 'bank') face(7, 1, (c, w, hh) => { c.fillStyle = '#0b1324'; c.fillRect(0, 0, w, hh); txt(c, '▲ 1.24   ▼ 0.31   ▲ 2.10', w * .03, hh / 2, w * .94, Math.round(hh * .55), '#16b096'); }, 0, h - 3.2, zf + .22);
  else if (kind === 'idea') { const gl = mk(G.sph, new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffd27a', emissiveIntensity: .35, transparent: true, opacity: .85, roughness: .2 }), g); gl.scale.setScalar(3); gl.position.set(0, h + 4.3, b.z); const core = mk(G.sph, glowMat('#ffd27a', 1), g); core.scale.setScalar(1.2); core.position.set(0, h + 4.3, b.z); R.essPulse = core.material; K.c(.9, 1.4, '#8d939a', 0, h + .15, b.z); for (const y of [h + .5, h + .9]) K.c(.95, .18, '#55595f', 0, y, b.z); }
  K.done();
  /* the team's own words on a low sign at the edge of the square, like every sign on the site */
  B(9, 1.5, .2, '#1f2a3d', 0, .2, 5.6); face(8.8, 1.3, (c, w, hh) => { c.fillStyle = '#1f2a3d'; c.fillRect(0, 0, w, hh); txt(c, name, w * .03, hh * .3, w * .94, Math.round(hh * .24), '#ff9a5c'); txt(c, quote, w * .03, hh * .7, w * .94, Math.round(hh * .22), '#ffffff'); }, 0, .95, 5.72);
  /* when unbranded, place a low-profile (< 3.6 m) Courtyard Team Sculpture at R.courtyardAt so wide shots celebrate the team */
  if (!R.hasCourtyardBrand && R.courtyardAt) {
    if (R.courtyardG) R.scene.remove(R.courtyardG);
    const hub = new THREE.Group(); hub.position.set(R.courtyardAt[0], 0, R.courtyardAt[1]); R.scene.add(hub); R.courtyardG = hub;
    const KH = kitOf(hub);
    KH.c(2.5, .26, DK, 0, 0, 0); KH.c(2.56, .06, 'led', 0, .2, 0);
    if (kind === 'qa') {
      const dm = mk(new THREE.SphereGeometry(1.65, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.glassT, hub); dm.position.y = .26;
      const k1 = mk(G.box, '#16b096', hub); k1.scale.set(.38, .95, .38); k1.position.set(-.35, .95, 0); k1.rotation.z = .68;
      const k2 = mk(G.box, '#16b096', hub); k2.scale.set(.38, 1.75, .38); k2.position.set(.42, 1.25, 0); k2.rotation.z = -.52;
    } else if (kind === 'incident') {
      KH.c(.65, 1.8, '#2c3540', 0, .26, 0); KH.c(.72, .08, 'ledA', 0, 1.98, 0);
      const bc2 = mk(G.sph, glowMat('#e0645a', 1.1), hub); bc2.scale.setScalar(.72); bc2.position.y = 2.55;
    } else if (kind === 'design') {
      KH.b(1.9, 1.9, .18, '#2f7fe6', -.35, .36, -.2, .25); KH.b(1.5, 1.4, .18, '#ff6b1a', .48, .55, .28, -.28);
      KH.s(.42, '#16b096', .55, 2.25, .28);
    } else if (kind === 'migration') {
      KH.b(.95, 1.4, .95, '#c9b79c', -.95, .26, 0); KH.b(.95, 2.2, .95, '#2f7fe6', .95, .26, 0);
      KH.b(1.6, .22, .55, 'led', 0, 1.35, 0);
    } else if (kind === 'bank') {
      KH.b(1.3, 2.6, 1.3, '#18233a', 0, .26, 0, .4); KH.b(1.38, .12, 1.38, '#16b096', 0, 2.2, 0, .4);
    } else {
      const tr = mk(new THREE.TorusGeometry(1.15, .18, 12, 32), ACC, hub); tr.position.y = 1.65; tr.rotation.y = .45;
      const cr = mk(G.sph, glowMat('#4aa3ff', .85), hub); cr.scale.setScalar(.62); cr.position.y = 1.65;
      KH.c(.24, 1.1, STEEL, 0, .26, 0);
    }
    KH.b(2.9, .62, .16, DK, 0, .18, 2.75);
    KH.done();
    const pl = canvasPlane(2.7, .48, (c, w, hh) => { c.fillStyle = '#1f2a3d'; c.fillRect(0, 0, w, hh); txt(c, name, w / 2, hh / 2, w * .92, Math.round(hh * .56), '#ff9a5c', 'center'); }, { basic: true, res: 80 });
    pl.mesh.position.set(0, .49, 2.84); hub.add(pl.mesh);
  }
}
/* ---------- the model follows the team ---------- */
function afterLine() {
  const R = WORLDS.plant, T = D.team || {}, flow = LINE.steps || [], lastOut = [...flow].reverse().find(s => s.kind === 'output') || flow[flow.length - 1];
  if (R.flagCP) R.flagCP.mesh.visible = false;
  const AU = D.automation || {}; R.L.dispatch('HOW A RUN STARTS', has(AU.trigger) ? brief(AU.trigger, 7) : '—', has(AU.home) ? 'Lives in ' + brief(AU.home, 6) : '');
  if (LINE.ship.plate) LINE.ship.plate('SHIPPING DOCK', lastOut ? shortStep(lastOut.text, 34) : 'Output', has(T.account) ? 'To ' + T.account : '');
  (LINE.ship.truckTags || []).forEach(r => r(has(T.account) ? 'FOR ' + String(T.account).toUpperCase() : 'TO THE CLIENT'));
}
function addCratePins() {
  const R = WORLDS.plant;
  if (R.cratePin && R.cratePin.el) R.cratePin.el.remove();
  const el = document.createElement('button'); el.className = 'pin zn crate'; el.dataset.id = 'crate:plant'; el.innerHTML = `<b class="pin-ic">${XF_IC.pkg}</b><span>${E(unitNoun())}</span>`; el.style.visibility = 'hidden'; pinsEl.appendChild(el);
  const p = { el, it: { id: 'crate:plant', pos: [0, 0, 0] } }; R.pins.push(p); R.cratePin = p;
}
function tagStationPins() {
  const R = WORLDS.plant;
  for (const p of R.pins) {
    const m = /^r:plant:(s\d+)$/.exec(p.it.id || '');
    if (!m) continue;
    const o = R.obj[m[1]]; if (!o || !o.st) continue;
    p.el.classList.add('st-pin', 'act-' + o.st.actor);
    p.el.addEventListener('pointerenter', () => { if (world === 'plant' && !fly && o.st.g) hlSet([o.st.g]); });
  }
}
function buildStoryDeck(full) {
  if (full.length <= 12) return full.slice();
  const out = [], push = s => { if (s && !out.includes(s)) out.push(s); };
  push(full.find(s => s.hero === 'cover') || full[0]);
  push(full.find(s => s.t === 'The factory'));
  push(full.find(s => s.stop === 'dispatch'));
  push(full.find(s => s.crate === 'start'));
  const ins = full.filter(s => s.kind === 'step-in');
  if (ins.length <= 4) ins.forEach(push);
  else {
    const chosen = [], seenSig = new Set();
    for (const s of ins) {
      const stObj = (LINE.steps || [])[s.step] || {}, sig = `${s.actor}:${stObj.kind || ''}`;
      if (!seenSig.has(sig) && chosen.length < 4) { seenSig.add(sig); chosen.push(s); }
    }
    if (!chosen.includes(ins[ins.length - 1]) && chosen.length >= 4) chosen[chosen.length - 1] = ins[ins.length - 1];
    chosen.sort((a, b) => full.indexOf(a) - full.indexOf(b)).forEach(push);
  }
  push(full.find(s => s.stop === 'ship2'));
  push(full.find(s => s.crate === 'loop'));
  push(full.find(s => s.stop === 'client'));
  push(full.find(s => s.hero === 'end') || full[full.length - 1]);
  return out;
}
function syncSlideUI() {
  $('#sBar').innerHTML = SL.map((s, i) => `<span data-k="${i}" class="${s.appendix ? 'apx' : ''}${isSkipped(i) ? ' sk' : ''}" title="${E((s.n ? s.n + ' · ' : '') + s.t)}"><i></i></span>`).join('');
  bars = [...$$('#sBar i')];
  const firstApx = SL.findIndex(s => s.appendix), nSkip = SL.filter((s, i) => isSkipped(i)).length;
  const hdr = `<div class="dkp-hd"><span>Click eye to skip a slide</span>${nSkip ? `<button type="button" data-skip-reset>Show all (${nSkip} skipped)</button>` : ''}</div>`;
  $('#dkPick').innerHTML = hdr + SL.map((s, i) => {
    const sk = isSkipped(i);
    return `${i === firstApx ? '<p class="grp">Q&amp;A Appendix · optional reference</p>' : ''}<div class="dkp-row${sk ? ' skipped' : ''}"><button class="dkp-go" data-k="${i}" aria-current="${i === tIdx}"><b>${s.divider ? '·' : s.appendix && firstApx >= 0 ? 'A' + SL.slice(firstApx, i + 1).filter(x => !x.divider).length : i + 1}</b><span>${E(s.t)}<small>${E(s.w === 'plant' && s.stop && WORLDS.plant.obj[s.stop] ? WORLDS.plant.obj[s.stop].name : WORLDS[s.w].title)} · ${E(s.k || s.s)}${s.sub ? ' · ' + E(s.sub) : ''}</small></span></button>${!s.hero ? `<button type="button" class="dkp-eye" data-skip-k="${i}" aria-pressed="${sk}" title="${sk ? 'Include slide in tour' : 'Skip slide in tour'}">${sk ? UI_IC.eyeOff : UI_IC.inside}</button>` : ''}</div>`;
  }).join('');
  const mainFull = FULL_SL.filter(s => !s.appendix && !SKIPPED.has(slideKey(s))).length || FULL_SL.length;
  const bFull = $('#hudFull'), bStory = $('#hudStory');
  if (bFull) { bFull.innerHTML = `${UI_IC.layers}<span>Full Tour (${mainFull})</span>`; bFull.setAttribute('aria-pressed', String(!STORY_MODE)); }
  if (bStory) { bStory.innerHTML = `${UI_IC.bolt}<span>Story Pitch (${STORY_SL.length})</span>`; bStory.setAttribute('aria-pressed', String(STORY_MODE)); bStory.hidden = FULL_SL.filter(s => !s.appendix).length <= 12; }
}
function setStoryMode(on, silent = false) {
  if (!FULL_SL.length) return;
  const cur = SL[tIdx];
  STORY_MODE = !!on && FULL_SL.length > 12;
  SL = STORY_MODE ? STORY_SL : FULL_SL; TOUR = SL;
  syncSlideUI();
  let ni = cur ? SL.indexOf(cur) : 0;
  if (ni < 0 && cur) ni = SL.findIndex(s => (cur.step != null && s.step === cur.step) || (cur.stop && s.stop === cur.stop));
  go(ni >= 0 ? ni : 0, silent);
  if (!silent) toast(STORY_MODE ? `Short tour · ${SL.length} slides` : `Full tour · ${SL.length} slides`); presenterSync();
}
/* Before AI, a person with papers stands where each robot agent works (made once, on first use) */
function manFor(b) {
  if (b.userData.man) return b.userData.man;
  const p = b.parent || WORLDS.plant.scene, h = human(b.position.x, b.position.z, b.rotation.y, b.position.y, p, CREW[(p.children.length + 1) % CREW.length], { pose: 'tablet', hat: false });
  h.scale.copy(b.scale).multiplyScalar(.95); h.visible = false; b.userData.man = h; return h;
}
function setBeforeAI(on, silent = false) {
  BEFORE_AI = !!on;
  document.body.classList.toggle('before-ai', BEFORE_AI); const bb = $('#baBadge'); if (bb) { bb.hidden = !BEFORE_AI; const k = pickKPIs(1)[0]; bb.innerHTML = `${UI_IC.clock}<b>Before AI</b><span>${k ? `${E(brief(k.label, 7))} · ${E(headNum(k.before))}` : 'the same line, worked by hand'}</span>`; }
  const R = WORLDS.plant;
  if (R && R.manualStacks) R.manualStacks.forEach(m => m.visible = BEFORE_AI);
  if (R && R.pulses) R.pulses.visible = !BEFORE_AI;
  if (R && R.packets) R.packets.visible = !BEFORE_AI;
  if (R && R.drone) R.drone.visible = !BEFORE_AI;
  for (const st of LINE.st || []) {
    const ex = st.ex; if (!ex) continue;
    if (ex.bots) ex.bots.forEach(b => { b.visible = !BEFORE_AI; manFor(b).visible = BEFORE_AI; });
    if (ex.inBots) ex.inBots.forEach(b => { b.visible = !BEFORE_AI; manFor(b).visible = BEFORE_AI; });
    if (ex.holos) ex.holos.forEach(h => h.visible = !BEFORE_AI);
    if (ex.streams) ex.streams.forEach(s => { if (s.aiOnly) { s.tube.visible = !BEFORE_AI; s.dots.forEach(d => d.visible = !BEFORE_AI); } });
  }
  const bBefore = $('#hudBefore'), bWith = $('#hudWith');
  if (bBefore) bBefore.setAttribute('aria-pressed', String(BEFORE_AI));
  if (bWith) bWith.setAttribute('aria-pressed', String(!BEFORE_AI));
  if (SL[tIdx]) renderCard(SL[tIdx]);
  if (!silent) toast(BEFORE_AI ? 'Before AI · the line worked by hand' : 'With AI · the agents are back on the line'); presenterSync();
}
function mountTourHud() {
  /* the audience sees no mode switches: M and C, and the presenter view, change the mode; a badge says when Before AI is on */
  if (!$('#baBadge') && $('#standUI')) { const b = document.createElement('div'); b.id = 'baBadge'; b.className = 'ba-badge'; b.setAttribute('data-ui', ''); b.hidden = true; b.innerHTML = `${UI_IC.clock}<b>Before AI</b><span>the same line, worked by hand</span>`; $('#standUI').appendChild(b); }
  return;
  if ($('#tourHud') || !$('#standUI')) return;
  const hud = document.createElement('div'); hud.className = 'tour-hud'; hud.id = 'tourHud'; hud.setAttribute('data-ui', '');
  hud.innerHTML = `<div class="hud-seg" role="group" aria-label="Tour depth"><button id="hudFull" aria-pressed="true" title="Complete slide-by-slide tour (M)">${UI_IC.layers}<span>Full Tour</span></button><button id="hudStory" aria-pressed="false" title="Executive highlights pitch (M)">${UI_IC.bolt}<span>Story Pitch</span></button></div><div class="hud-seg" role="group" aria-label="AI comparison"><button id="hudBefore" class="warn-mode" aria-pressed="false" title="Show manual bottlenecks before AI (C)">${UI_IC.clock}<span>Before AI</span></button><button id="hudWith" aria-pressed="true" title="Show AI-powered factory flow (C)">${UI_IC.bolt}<span>With AI</span></button></div>`;
  $('#standUI').appendChild(hud);
  $('#hudFull').onclick = () => setStoryMode(false);
  $('#hudStory').onclick = () => setStoryMode(true);
  $('#hudBefore').onclick = () => setBeforeAI(true);
  $('#hudWith').onclick = () => setBeforeAI(false);
}
function setTeam(d, route = null) {
  D = d; let spec = null; PLAN_M = route && !Array.isArray(route) && +route.minutes > 0 ? +route.minutes : 0; if (route && !Array.isArray(route)) { spec = route.line || null; route = route.slides || null; }
  const flow = ((D.automation || {}).flow || []).filter(f => has(f.step));
  buildLine(flow, spec); LINE.spec = spec;
  const tools = [...new Set((D.stages || []).flatMap(s => (s.tools || []).filter(has)))];
  for (const st of LINE.st) makeStationRoom(st, tools);
  applyTheme();
  PLANT_ITEM = null; dkP.placed = false; setCutaway(null, true);
  FULL_SL = selectRoute(buildSlides(), route); STORY_SL = buildStoryDeck(FULL_SL); slideBoards(); dockBoard();
  STORY_MODE = false; SL = FULL_SL; TOUR = SL; loadSkipped();
  applyTeam(); afterLine(); buildEssence(); quietReset();
  for (const f of HOOKS.plant) f(WORLDS.plant, LINE); numberStops(); makeRoomPins(); tagStationPins(); addCratePins(); introPending = true; WORLDS.plant.drawMap();
  mountTourHud(); setBeforeAI(false, true);
  const T = D.team || {}, isBrand = !!(typeof BRAND !== 'undefined' && BRAND && BRAND.client && BRAND.client.name);
  $('#dkTeam').textContent = T.name || 'Team';
  $('#dkEyebrow').innerHTML = isBrand ? `${E(BRAND.client.name)} · <em>AI Delivery Factory</em>` : `Mission 2026 · Milestone ${E(T.milestone || 2)}${has(T.code) ? ` · <em>${E(T.code)}</em>` : ''}`;
  document.title = `${T.name || 'Team'} · AI factory tour`;
  syncSlideUI();
  const qs = new URLSearchParams(location.search), h = parseInt(location.hash.slice(1), 10);
  const wantStory = qs.get('story') === '1' || (isBrand && !route && qs.get('full') !== '1' && qs.get('story') !== '0' && !(h > STORY_SL.length));
  if (wantStory && FULL_SL.length > 12) setStoryMode(true, true);
  if (qs.get('before') === '1') setBeforeAI(true, true);
  go(h >= 1 && h <= SL.length ? h - 1 : 0, true);
}
function selectRoute(slides, route) {
  if (route === null || route === undefined) return slides;
  return route.map(entry => {
    const { slide, nativeTitle, title, lead, body, say, note, src } = typeof entry === 'number' ? { slide: entry } : entry;
    if (!slides[slide - 1]) throw new Error(`Route slide ${slide} is outside this team's range of 1 to ${slides.length}.`);
    const native = slides[slide - 1];
    if (nativeTitle !== undefined && native.t !== nativeTitle) {
      throw new Error(`Route slide ${slide} expects "${nativeTitle}", but the native slide is "${native.t}".`);
    }
    const card = { ...native };
    if (title !== undefined) card.t = title;
    if (lead !== undefined) { card.lead = lead; if (!card.hero) card.body = `<p class="lede lead-in">${E(lead)}</p>${card.body}`; }
    if (body !== undefined) { card.lead = body; card.body = `<p class="lede">${E(body)}</p>`; }
    card.say = say; card.note = note; if (src) card.src = [...new Set([...(card.src || []), ...src])];
    return card;
  });
}

/* ---------- presenter view: a second window the audience never sees ---------- */
let PW = null, PT0 = performance.now(), PCLK = null, PLAN_M = 0;
const PV_CSS = `body{margin:0;font:15px/1.5 Inter,system-ui,sans-serif;background:#0e1420;color:#e6ebf3}header{display:flex;align-items:center;gap:16px;padding:12px 20px;background:#151d2c;border-bottom:1px solid #26324a}header b{font-size:15px}header .sp{flex:1}.clk{font-variant-numeric:tabular-nums;font-size:22px;font-weight:700}.clk small{font-size:12px;color:#8fa0bb;font-weight:500;margin-left:6px}main{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:18px;padding:18px 20px}h1{font-size:26px;line-height:1.2;margin:4px 0 10px}.sec{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8fa0bb}.say{font-size:26px;line-height:1.45;margin:10px 0 14px;color:#fff}.say.auto{font-size:19px;color:#c9d3e3}.note{border-left:3px solid #ffb13b;background:#231c12;padding:10px 14px;border-radius:6px;color:#ffd9a8;margin:10px 0}.note b{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#ffb13b}.more{margin-top:14px;font-size:13.5px;color:#a8b6cc}.more p{margin:6px 0}.more b{color:#dbe3ef}.srcp{font-family:ui-monospace,monospace;font-size:11.5px;color:#7f8fa8}aside{display:flex;flex-direction:column;gap:12px}.box{background:#151d2c;border:1px solid #26324a;border-radius:10px;padding:12px 14px}.nx b{font-size:17px}.nx p{color:#a8b6cc;margin:6px 0 0}.list{max-height:46vh;overflow:auto}.list button{display:block;width:100%;text-align:left;border:0;background:none;color:#c9d3e3;padding:5px 8px;border-radius:6px;font:13px Inter,system-ui,sans-serif;cursor:pointer}.list button.cur{background:#ff6b1a33;color:#fff}.thumbs{display:grid;grid-template-columns:1fr 1fr;gap:10px}.thumbs figure{margin:0}.thumbs img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#151d2c;border:1px solid #26324a}.thumbs img:not([src]){visibility:hidden}.thumbs figure:first-child img{box-shadow:0 0 0 2px #ff6b1a}.thumbs figcaption{font-size:11.5px;color:#8fa0bb;margin-top:4px}.pts{margin:6px 0 10px;padding-left:20px;font-size:19px;line-height:1.5;color:#dbe3ef}.pts li{margin:0 0 6px}.pat{font-size:14px;color:#ffb37f;margin:4px 0 10px}.pat b{color:#ffd9a8}.plan .row{display:flex;justify-content:space-between;font-size:13px;color:#a8b6cc}.plan .row b{color:#fff;font-variant-numeric:tabular-nums}.plan .bar{height:6px;border-radius:4px;background:#26324a;margin:8px 0 4px;overflow:hidden}.plan .bar i{display:block;height:100%;background:#ff6b1a}.plan .st{font-size:12.5px;font-weight:600}.plan .st.ok{color:#7ddcb9}.plan .st.late{color:#ffb37f}.list .c{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#7f8fa8;margin:10px 8px 2px}.list button.b2{padding:1px 8px 5px 26px;color:#8fa0bb;font-size:12px}.list .g{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7f8fa8;margin:8px 8px 2px}.btns{display:flex;flex-wrap:wrap;gap:8px}.btns button{border:0;border-radius:999px;padding:8px 14px;background:#26324a;color:#fff;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}.btns button.pri{background:#ff6b1a}kbd{background:#26324a;border-radius:4px;padding:1px 5px;font-size:12px}.modes .grp{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.seg{display:inline-flex;border-radius:999px;background:#0e1420;box-shadow:inset 0 0 0 1px #26324a;overflow:hidden}.seg button{border:0;background:none;color:#a8b6cc;padding:7px 12px;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer}.seg button.on{background:#ff6b1a;color:#fff}.seg button:disabled{opacity:.4;cursor:default}.modes .one{border:0;border-radius:999px;padding:7px 12px;background:#26324a;color:#fff;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer}.list .row{display:flex;align-items:center;gap:4px}.list .row button.go{flex:1;min-width:0}.list .row .eye{flex:none;width:auto;padding:4px 8px;color:#7f8fa8;font-size:11.5px}.list .row.sk button.go{color:#5d6b82;text-decoration:line-through}.list .row.sk .eye{color:#ff8a80}.keys{font-size:12px;color:#8fa0bb;line-height:1.7}html,body{height:100%}body{display:flex;flex-direction:column;overflow:hidden}main{flex:1;min-height:0}main>section{overflow:auto}aside{min-height:0;overflow:auto}`;
function presenterDoc() {
  const T = D.team || {};
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Presenter · ${E(T.name || 'Team')}</title><style>${PV_CSS}</style></head><body><header><b>${E(T.name || 'Team')}</b><span class="sec">Presenter view · the audience sees the other window</span><span class="sp"></span><span class="clk" id="pc">0:00<small>total</small></span><span class="clk" id="ps">0:00<small>this slide</small></span></header><main><section><p class="sec" id="psec"></p><h1 id="pt"></h1><div id="psay"></div><div id="ppts"></div><p class="pat" id="pat"></p><div id="pnote"></div><div class="more" id="pmore"></div></section><aside><div class="thumbs"><figure><img id="tcur" alt=""><figcaption>Now</figcaption></figure><figure id="tnf"><img id="tnx" alt=""><figcaption id="tnc">Next</figcaption></figure></div><div class="box plan" id="pplan"></div><div class="box nx" id="pnext"></div><div class="box modes" id="pmodes"></div><div class="box btns"><button data-act="prev">← Previous</button><button class="pri" data-act="next">Next →</button><button data-act="blank">Black screen (B)</button><button data-act="reset">Reset timer</button><button data-act="print">Print the script</button></div><div class="box list" id="plist"></div><p class="keys">Keys work here as in the tour: <kbd>←</kbd> <kbd>→</kbd> slides · <kbd>B</kbd> black screen · <kbd>M</kbd> short / full · <kbd>C</kbd> before / with AI · <kbd>V</kbd> inside / facade · <kbd>R</kbd> replay the drive · a number then <kbd>Enter</kbd> jumps.</p></aside></main></body></html>`;
}
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function moreHTML(s) { const M = (s.more || []).filter(m => has(m[1])); return (M.length ? `<p class="sec">From the source</p>${M.map(m => `<p><b>${E(m[0])}.</b> ${E(m[1])}${m[2] ? ` <span class="srcp">${E(m[2])}</span>` : ''}</p>`).join('')}` : '') + ((s.src || []).length ? `<p class="srcp">Sources: ${(s.src || []).map(E).join(' · ')}</p>` : ''); }
/* talking points straight from the card: its numbers first, then its sentences; nothing that is not on the card */
function talkingPoints(s) {
  if (s.hero) return [s.hero === 'end' ? 'Questions and discussion' : (D.team || {}).tagline || ''].filter(has);
  const d = document.createElement('div'); d.innerHTML = s.body || ''; const out = [];
  const xf = d.querySelector('.xform'); if (xf) { const g = q => norm((xf.querySelector(q) || {}).textContent || '').replace(/^(Enters|Produces|Person|Agent|System)\s*/, ''); out.push(`In: ${g('.xf-node.in b')} → ${g('.xf-node.mid b')} → out: ${g('.xf-node.out b')}`); }
  d.querySelectorAll('.rt p').forEach(p => { const lab = p.querySelector('span'), its = [...p.querySelectorAll('em')].map(e => norm(e.textContent)); p.textContent = `${lab ? norm(lab.textContent) + ': ' : ''}${its.join(', ')}`; });
  d.querySelectorAll('[data-ui], svg').forEach(x => x.remove());
  for (const k of d.querySelectorAll('.kpi, .kr')) { const g = q => norm((k.querySelector(q) || {}).textContent || ''), lab = g('.kl'), v = g('.kv') || g('.kvw b'), w = g('.was') || g('.kvw span'), st = g('.km'); out.push(`${lab ? lab + ': ' : ''}${v}${w ? ` (${w})` : ''}${st ? ` · ${st}` : ''}`); k.remove(); }
  d.querySelectorAll('.lbl').forEach(x => x.remove());
  for (const el of d.querySelectorAll('.lede, .stmt, p, li, blockquote, td, dd')) { if (el.querySelector('p, li, td, dd')) continue; const t = norm(el.textContent); if (t.length > 2 && !out.includes(t)) out.push(t); }
  return out.slice(0, 5);
}
/* the presenter's frames: a small picture of each view, taken from the canvas right after it is drawn */
const THUMB = { want: -1, img: {} };
function thumbGrab() { if (THUMB.want < 0 || THUMB.want !== tIdx || !window.__tour.settled()) return; const c = document.createElement('canvas'); c.width = 384; c.height = 216; try { c.getContext('2d').drawImage(renderer.domElement, 0, 0, 384, 216); THUMB.img[tIdx] = c.toDataURL('image/jpeg', .6); } catch (e) { } THUMB.want = -1; presenterThumbs(); }
function presenterThumbs() { if (!PW || PW.closed) return; const d = PW.document, a = d.getElementById('tcur'), b = d.getElementById('tnx'); if (a) { if (THUMB.img[tIdx]) a.src = THUMB.img[tIdx]; else a.removeAttribute('src'); } if (b) { const n = nextActiveIdx(tIdx, 1); if (n >= 0 && THUMB.img[n]) b.src = THUMB.img[n]; else b.removeAttribute('src'); } }
/* the plan: the route's minutes (or 40 s a slide) shared out over the main slides; the presenter sees whether they are ahead */
function planHTML() {
  const mEnd = mainEndIdx(), main = SL.slice(0, mEnd + 1).filter((x, k) => !isSkipped(k)).length || 1, per = PLAN_M ? PLAN_M * 60 / main : 40;
  const pos = Math.max(1, SL.slice(0, Math.min(tIdx, mEnd) + 1).filter((x, k) => !isSkipped(k)).length), due = (pos - 1) * per, used = (performance.now() - PT0) / 1000, late = used - due;
  return `<div class="row"><span>Plan · ${PLAN_M ? `${PLAN_M} min` : `${fmt(per * 1000)} a slide`}</span><b>${fmt(used * 1000)} / ${fmt(main * per * 1000)}</b></div><div class="bar"><i style="width:${Math.min(100, used / (main * per) * 100).toFixed(1)}%"></i></div><p class="st ${late > per ? 'late' : 'ok'}">${late > per ? `Behind by ${fmt((late - per) * 1000)}` : late < -per ? `Ahead by ${fmt((-late - per) * 1000)}` : 'On time'}</p>`;
}
function modesHTML(s) {
  const mainFull = FULL_SL.filter(x => !x.appendix).length, can = FULL_SL.length > 12;
  return `<p class="sec">Modes</p><div class="grp"><span class="seg"><button data-act="short" class="${STORY_MODE ? 'on' : ''}"${can ? '' : ' disabled'}>Short ${STORY_SL.filter(x => !x.appendix).length}</button><button data-act="full" class="${STORY_MODE ? '' : 'on'}">Full ${mainFull}</button></span><span class="seg"><button data-act="with" class="${BEFORE_AI ? '' : 'on'}">With AI</button><button data-act="before" class="${BEFORE_AI ? 'on' : ''}">Before AI</button></span>${s && s.kind === 'step-in' ? `<span class="seg"><button data-act="inside" class="${FACADE_VIEW ? '' : 'on'}">Inside</button><button data-act="facade" class="${FACADE_VIEW ? 'on' : ''}">Facade</button></span>` : ''}${s && s.crate === 'ship' ? '<button class="one" data-act="replay">Replay the drive</button>' : ''}</div>`;
}
function presenterList() {
  const fa = SL.findIndex(x => x.appendix); let last = '';
  return SL.map((x, i) => { const ch = chapterOf(x), head = i === fa ? '<p class="g">Appendix</p>' : !x.appendix && ch && ch !== last ? `<p class="c">${E(ch)}</p>` : ''; if (!x.appendix) last = ch || last; const sk = isSkipped(i);
    return `${head}<div class="row${sk ? ' sk' : ''}"><button class="go${i === tIdx ? ' cur' : ''}" data-k="${i}">${x.divider ? '' : `${E(counterText(i).replace(/ \/ \d+$/, '').replace(/^Appendix /, 'A'))}. `}${E(x.t)}</button>${x.hero ? '' : `<button class="eye" data-skip="${i}">${sk ? 'skipped' : 'skip'}</button>`}</div>`; }).join('');
}
function presenterSync() {
  if (!PW || PW.closed || !SL.length) return; const d = PW.document, s = SL[tIdx], ni = nextActiveIdx(tIdx, 1), nx = ni >= 0 ? SL[ni] : null;
  d.getElementById('psec').textContent = [counterText(), chapterOf(s), s.sub ? s.sub[0].toUpperCase() + s.sub.slice(1) : ''].filter(Boolean).join(' · ');
  d.getElementById('pt').textContent = s.t;
  d.getElementById('psay').innerHTML = s.say ? `<p class="say">${E(s.say)}</p>` : s.hero && has(s.lead) ? `<p class="say auto">${E(s.lead)}</p>` : '';
  const pts = s.say ? [] : talkingPoints(s); d.getElementById('ppts').innerHTML = pts.length ? `<ul class="pts">${pts.map(t => `<li>${E(t)}</li>`).join('')}</ul>` : '';
  const at = s.w === 'plant' && s.stop && WORLDS.plant.obj[s.stop] ? WORLDS.plant.obj[s.stop].name : ''; d.getElementById('pat').innerHTML = at ? `Point at · <b>${E(at)}</b>` : '';
  d.getElementById('pplan').innerHTML = planHTML(); THUMB.want = tIdx; presenterThumbs(); const tc = d.getElementById('tnc'); if (tc) tc.textContent = nx ? `Next · ${counterText(ni).replace(/ \/ \d+$/, '')}` : 'Last slide';
  d.getElementById('pnote').innerHTML = s.note ? `<div class="note"><b>Note · not for reading out</b>${E(s.note)}</div>` : '';
  d.getElementById('pmore').innerHTML = moreHTML(s);
  d.getElementById('pnext').innerHTML = nx ? `<p class="sec">Next</p><b>${E(nx.t)}</b>${nx.say ? `<p>${E(brief(nx.say, 22))}</p>` : ''}` : '<p class="sec">Last slide</p>';
  d.getElementById('pmodes').innerHTML = modesHTML(s);
  d.getElementById('plist').innerHTML = presenterList();
  const c = d.querySelector('#plist .cur'), L = d.getElementById('plist'); if (c && L) L.scrollTop = Math.max(0, c.getBoundingClientRect().top - L.getBoundingClientRect().top + L.scrollTop - L.clientHeight / 2);
}
function openPresenter() {
  if (PW && !PW.closed) { PW.focus(); return; }
  const w = window.open('', 'airun-presenter', 'width=1200,height=820'); if (!w) { toast('Allow pop-ups for this file to open the presenter view.'); return; }
  PW = w; w.document.open(); w.document.write(presenterDoc()); w.document.close(); PT0 = performance.now();
  w.addEventListener('keydown', e => { if (deckKey(e)) return; const k = e.key; if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { e.preventDefault(); go(tIdx + 1); } else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); go(tIdx - 1); } else if (k === 'Home') go(0); else if (k === 'End') go(SL.length - 1); });
  w.document.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-k],[data-skip]'); if (!b) return;
    if (b.dataset.skip) { const i = +b.dataset.skip, x = SL[i]; if (x && !x.hero) { const key = slideKey(x); if (SKIPPED.has(key)) SKIPPED.delete(key); else SKIPPED.add(key); saveSkipped(); syncSlideUI(); if (SL[tIdx]) syncTransportUI(SL[tIdx]); presenterSync(); } return; }
    if (b.dataset.k) return go(+b.dataset.k);
    const a = b.dataset.act;
    if (a === 'next') go(tIdx + 1); else if (a === 'prev') go(tIdx - 1); else if (a === 'blank') blackout(); else if (a === 'reset') PT0 = performance.now(); else if (a === 'print') printScript(w);
    else if (a === 'short' || a === 'full') setStoryMode(a === 'short'); else if (a === 'before' || a === 'with') setBeforeAI(a === 'before');
    else if (a === 'inside' || a === 'facade') setFacade(a === 'facade'); else if (a === 'replay') replayDrive();
  });
  clearInterval(PCLK); PCLK = setInterval(() => { if (!PW || PW.closed) { clearInterval(PCLK); return; } const d = PW.document, pc = d.getElementById('pc'), ps = d.getElementById('ps'); if (pc) pc.firstChild.nodeValue = fmt(performance.now() - PT0); if (ps) ps.firstChild.nodeValue = fmt(performance.now() - tStart); const pp = d.getElementById('pplan'); if (pp) pp.innerHTML = planHTML(); }, 500);
  presenterSync();
}
function scriptHTML() {
  const T = D.team || {};
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Script · ${E(T.name || 'Team')}</title><style>body{font:13px/1.5 Inter,system-ui,sans-serif;color:#1f2328;margin:28px}h1{font-size:22px}article{break-inside:avoid;border-top:1px solid #d5dbe2;padding:10px 0}h2{font-size:15px;margin:0}.k{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#5f6369}.say{font-size:14px}.note{border-left:3px solid #ffb13b;padding-left:8px;color:#5f4a1a}.src{font-family:ui-monospace,monospace;font-size:11px;color:#5f6369}</style></head><body><h1>${E(T.name || 'Team')} · presenter script</h1>${SL.map((s, i) => `<article><p class="k">${i + 1}${s.appendix ? ' · appendix' : ''} · ${E(s.s || s.k || '')}${s.sub ? ' · ' + E(s.sub) : ''}</p><h2>${E(s.t)}</h2>${s.say ? `<p class="say">${E(s.say)}</p>` : `<p>${E(s.hero ? (s.lead || T.tagline || '') : plain(s.body))}</p>`}${s.note ? `<p class="note">${E(s.note)}</p>` : ''}${(s.src || []).length ? `<p class="src">${(s.src || []).map(E).join(' · ')}</p>` : ''}</article>`).join('')}</body></html>`;
}
function printScript(from = window) { const w = from.open('', '_blank'); if (!w) { toast('Allow pop-ups to print the script.'); return; } w.document.open(); w.document.write(scriptHTML()); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) { } }, 300); }

/* the presenter's switches: inside or facade of a station (V), replay the delivery drive (R) */
function setFacade(on) {
  const s = SL[tIdx]; if (!s || s.kind !== 'step-in' || s.st == null) return;
  FACADE_VIEW = !!on; const st = LINE.st[s.st];
  setCutaway(FACADE_VIEW ? null : s.cutaway, false, 0);
  if (FACADE_VIEW) shotStation(st); else shotStationCutaway(st, s.inside || 0);
  presenterSync();
}
function replayDrive() {
  const s = SL[tIdx]; if (!s || s.crate !== 'ship' || !LINE.ship) return;
  SHIP_RUN.userDragged = false; SHIP_RUN.instantArrival = false; setTruckState('dock');
  WORLDS.plant.crate.visible = true; WORLDS.plant.crate.scale.setScalar(1);
  dkP.x = Math.max(LINE.x0, LINE.ship.x - 10); dkP.q = [{ x: LINE.ship.x - 3, slot: 'ship2', lay: shipLay(), hold: 600 }];
  shotShip();
}

/* ---------- keys: S presenter, B black screen, a number then Enter jumps ---------- */
let JMP = '', JMPT = 0;
function blackout(on) { let el = $('#blk'); if (!el) { el = document.createElement('div'); el.id = 'blk'; el.hidden = true; el.addEventListener('click', () => blackout(false)); document.body.appendChild(el); } el.hidden = on === undefined ? !el.hidden : !on; }
function stepForward() {
  if (!SL.length) return;
  const mEnd = mainEndIdx(), cur = SL[tIdx];
  if (tIdx === mEnd && !(cur && cur.appendix)) { go(0); toast('Restarted tour from slide 1'); return; }
  const nx = nextActiveIdx(tIdx, 1);
  if (cur && cur.appendix && nx < 0) { go(mEnd); return; }
  if (nx >= 0) go(nx);
}
function stepBackward() {
  if (!SL.length) return;
  const pv = nextActiveIdx(tIdx, -1);
  if (pv >= 0) go(pv);
}
function deckKey(e) {
  const k = e.key;
  if (k === 's' || k === 'S') { openPresenter(); return true; }
  if (k === 'b' || k === 'B' || k === '.') { blackout(); return true; }
  if (k === 'm' || k === 'M') { setStoryMode(!STORY_MODE); return true; }
  if (k === 'c' || k === 'C') { setBeforeAI(!BEFORE_AI); return true; }
  if (k === 't' || k === 'T') { toggleThemeMode(); return true; }
  if (k === 'v' || k === 'V') { setFacade(!FACADE_VIEW); return true; }
  if (k === 'r' || k === 'R') { replayDrive(); return true; }
  if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') {
    const mEnd = mainEndIdx(), cur = SL[tIdx];
    if (tIdx === mEnd && !(cur && cur.appendix)) {
      e.preventDefault();
      toast(firstApxIdx() >= 0 ? 'End of tour · Click Restart or open Q&A Appendix' : 'End of tour · Click Restart to replay');
      return true;
    }
    const nx = nextActiveIdx(tIdx, 1);
    if (cur && cur.appendix && nx < 0) {
      e.preventDefault();
      toast('End of Q&A Appendix · Click Back to Thank you');
      return true;
    }
    if (nx >= 0) { e.preventDefault(); go(nx); return true; }
  }
  if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); stepBackward(); return true; }
  if (k === 'End' && SL[tIdx] && !SL[tIdx].appendix) { e.preventDefault(); go(mainEndIdx()); return true; }
  if (/^[0-9]$/.test(k)) { JMP = (performance.now() - JMPT < 1600 ? JMP : '') + k; JMPT = performance.now(); toast(`Go to slide ${JMP} · Enter`); return true; }
  if (k === 'Enter' && JMP && performance.now() - JMPT < 4000) { const n = parseInt(JMP, 10); JMP = ''; $('#toast').hidden = true; if (n >= 1) go(n - 1); return true; }
  return false;
}

/* ---------- the page contract for check.py and factcheck.py ---------- */
function onScreen(el) { for (let o = el; o; o = o.parent) if (o.visible === false) return false; return true; }
window.__tour = {
  slides: () => SL.map((s, i) => ({ i: i + 1, t: s.t, kind: s.kind || '', step: s.step ?? null, st: s.st ?? null, w: s.w, appendix: !!s.appendix, hero: s.hero || '', actor: s.actor || '', say: s.say || '', note: s.note || '', lead: s.lead || '', src: s.src || [], more: (s.more || []).filter(m => has(m[1])).map(m => ({ label: m[0], text: norm(m[1]), path: m[2] || '' })) })),
  line: () => LINE.st.map(s => ({ id: s.id, x: s.x, w: s.w, steps: s.steps, kind: s.kind, actor: s.actor, name: s.name, mixed: !!s.mixed })),
  bounds: () => ({ x0: LINE.st.length ? Math.min(...LINE.st.map(s => s.x - s.w / 2)) : null, x1: LINE.ship ? LINE.ship.x + (LINE.ship.truckRight ? 18.7 : 8.5) : null, scale: LINE.scale, fence: 77 }),
  flow: () => (LINE.steps || []).map(s => ({ i: s.i, actor: s.actor, kind: s.kind, text: s.text })),
  go: i => go(i, true),
  setStoryMode: (on, silent = true) => setStoryMode(on, silent),
  setBeforeAI: (on, silent = true) => setBeforeAI(on, silent),
  modes: () => ({ story: STORY_MODE, beforeAI: BEFORE_AI, fullCount: FULL_SL.length, storyCount: STORY_SL.length, industry: WORLDS.plant.industry || 'tech' }),
  essence: () => ({ kind: WORLDS.plant.essG ? WORLDS.plant.essG.userData.kind : null, at: WORLDS.plant.essAt }),
  item: () => ({ ...itemWords(), forms: (LINE.steps || []).map(st => LAYER[st.kind] || 'block') }),
  fits: () => { FITLOG = []; signs.forEach(x => { try { x.redraw(); } catch (e) { } }); const r = FITLOG.filter(f => f.t.trim() && f.t !== '—'); FITLOG = null; return r; },
  settled: () => deckArrived && RF > ARF + 1 && !fly && !OV.mode && !document.body.classList.contains('tr') && !FADE.pend && !(dkP.on && dkP.q.length && !dkP.loop),
  state: () => ({ i: tIdx, world, faded: FADE.groups.size, crate: { on: dkP.on, x: dkP.x, layers: PLANT_ITEM ? PLANT_ITEM.n : 0 } }),
  view: () => {
    const s = SL[tIdx], out = { vis: 1, under: 0, rect: null }; if (!s) return out;
    if (s.cam && s.cam.obj && !(WORLDS[world].obj || {})[s.cam.obj]) out.missing = s.cam.obj;
    const card = $('#dk .in') || $('#dk'), cr = card.getBoundingClientRect(), W = sceneEl.clientWidth, H = sceneEl.clientHeight;
    let pts = [];
    if (world === 'plant' && s.focus) { const t = targetFor(s); out.vis = rayBlockers(t, true).vis; for (const b of t.boxes) for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z)); }
    else if (s.cam && s.cam.obj && WORLDS[world].obj[s.cam.obj]) { const o = WORLDS[world].obj[s.cam.obj]; for (const dx of [-2.5, 2.5]) for (const dz of [-2, 2]) for (const y of [0, 3.5]) pts.push(new THREE.Vector3(o.pos[0] + dx, y, o.pos[2] + dz)); }
    if (pts.length) {
      const P = pts.map(p => project(p)), x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1]));
      out.rect = [x0, y0, x1, y1]; const ix = Math.max(0, Math.min(x1, cr.right) - Math.max(x0, cr.left)), iy = Math.max(0, Math.min(y1, cr.bottom) - Math.max(y0, cr.top)), A = Math.max(1, (Math.min(x1, W) - Math.max(x0, 0)) * (Math.min(y1, H) - Math.max(y0, 0)));
      out.under = s.hero || document.body.classList.contains('free') ? 0 : ix * iy / A; out.offscreen = x1 < 0 || x0 > W || y1 < 0 || y0 > H;
    }
    return out;
  },
  text: () => {
    const dk = $('#dk').cloneNode(true); dk.querySelectorAll('[data-ui], .hrule, .htop').forEach(x => x.remove()); const q = [...dk.querySelectorAll('blockquote')].map(b => { const c = b.querySelector('cite'), who = c ? norm(c.textContent) : ''; if (c) c.remove(); return { text: norm(b.textContent), who }; });
    const parts = [...dk.querySelectorAll('h2, .hlead, dd, p:not(.lbl):not(.kl), ul:not(.claims) > li:not(.hp), ol > li, .kv b, .kv s, .tags span, .ln span, .ln b, .t5 .v, .note b, .cv, .hpt b, .hpt small')].filter(el => !el.querySelector('p, li, dd')).map(el => norm(el.textContent)).filter(Boolean);
    return { title: norm(($('#dk h2') || {}).textContent), parts: [...new Set(parts)], text: norm(dk.textContent), quotes: q, notesInCard: !!$('#dk .speaker-notes'), overflow: (() => { const i = $('#dk .in') || $('#dk'); return i.scrollHeight - i.clientHeight; })(), words: norm(dk.textContent).split(' ').filter(Boolean).length };
  },
  signs: () => { const sc = WORLDS[world].scene, out = []; for (const s of signs) { if (!s.mesh || !s.text) continue; let o = s.mesh, root = null; while (o) { root = o; o = o.parent; } if (root !== sc || !onScreen(s.mesh)) continue; const t = s.text(); if (t) out.push(t); } return [...new Set(out)]; },
  pins: () => $$('#pins .pin').filter(p => p.style.visibility !== 'hidden' && p.offsetWidth).map(p => norm(p.textContent)),
  brand: () => BRAND_REPORT
};

/* ---------- buildings answer the pointer: a hover names them, a click opens their slide (a station opens the step under the pointer) ---------- */
function slideForHit(id, pt) {
  if (!id || !id.startsWith('r:plant:')) return -1;
  const key = id.slice(8), st = LINE.st.find(x => x.id === key);
  if (st) { let k = 0; if (pt && st.ex && st.ex.xs && st.steps.length > 1) { let best = 1e9; st.ex.xs.forEach((xx, j) => { const d = Math.abs(pt.x - (st.x + xx)); if (d < best) { best = d; k = j; } }); }
    const step = st.steps[Math.min(k, st.steps.length - 1)], i = SL.findIndex(s => s.kind === 'step-in' && s.step === step); if (i >= 0) return i; }
  return SL.findIndex(s => (s.hot || []).includes(id));
}
let HOVT = 0;
function hoverBuildings(e) {
  const now = performance.now(); if (now - HOVT < 90 || fly) return; HOVT = now;
  const tip = $('#ptip') || (() => { const t = document.createElement('div'); t.id = 'ptip'; t.className = 'ptip'; t.hidden = true; $('#standUI').appendChild(t); return t; })();
  const id = pick(e), k = slideForHit(id, LASTHIT), el = renderer.domElement;
  if (k < 0 || k === tIdx) { el.style.cursor = ''; tip.hidden = true; return; }
  const s = SL[k], key = id.slice(8), st = LINE.st.find(x => x.id === key);
  el.style.cursor = 'pointer'; tip.textContent = st ? `${st.name} · step ${s.step + 1}${s.t ? ' · ' + clip(s.t, 7) : ''}` : s.t; tip.hidden = false;
  tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
}
/* ---------- boot additions: soft ground, filler, presenter button, gallery ---------- */
function jumpToStep(stepIdx) {
  if (!SL.length || stepIdx < 0) return;
  const cur = SL[tIdx];
  // On the live Demo slide, clicking a step node jumps the crate right to that station on the belt!
  if (cur && cur.crate === 'loop' && world === 'plant') {
    const st = LINE.st.find(x => x.steps.includes(stepIdx));
    if (st) {
      const it = ensurePlantItem();
      dkP.x = st.x; WORLDS.plant.act = st.id; it.set(layersUpTo(stepIdx + 1), true);
      liveSchema(stepIdx); liveDemoTicker(stepIdx); if (st.g) hlSet([st.g]);
      const rest = LINE.st.slice(LINE.st.indexOf(st) + 1).map(s => ({ x: s.x, slot: s.id, lay: layersUpTo(s.steps[s.steps.length - 1] + 1), fi: s.steps[s.steps.length - 1], hold: 1400 }));
      dkP.q = [...rest, { x: LINE.ship.x - 3, slot: 'ship2', lay: shipLay(), fi: LINE.steps.length, hold: 1800 }];
      dkP.wait = performance.now() + 2000;
      return;
    }
  }
  let k = SL.findIndex(s => s.step === stepIdx && s.kind === 'step-in');
  if (k < 0) k = SL.findIndex(s => s.step === stepIdx);
  if (k < 0) k = SL.findIndex(s => s.st != null && LINE.st[s.st] && LINE.st[s.st].steps.includes(stepIdx));
  if (k < 0 && STORY_MODE) { setStoryMode(false, true); k = SL.findIndex(s => s.step === stepIdx); }
  if (k >= 0) go(k);
}
function syncThemeBtn() {
  const b = $('#sTheme'); if (!b) return;
  const dark = isDark();
  b.innerHTML = dark ? UI_IC.sun : UI_IC.moon;
  b.title = dark ? 'Switch to light theme (T)' : 'Switch to dark theme (T)';
  b.setAttribute('aria-label', b.title);
  b.setAttribute('aria-pressed', String(dark));
}
function toggleThemeMode() {
  const next = isDark() ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  syncThemeBtn();
  toast(next === 'dark' ? 'Dark theme' : 'Light theme');
}
function deckLineInit() {
  const R = WORLDS.plant; clearCorridor(R); groundDisc(R); fillPlant(R);
  renderer.domElement.addEventListener('pointermove', hoverBuildings); renderer.domElement.addEventListener('pointerleave', () => { renderer.domElement.style.cursor = ''; const t = $('#ptip'); if (t) t.hidden = true; });
  controls.addEventListener('start', () => { SHIP_RUN.userDragged = true; });
  if (!$('#sPres')) { const b = document.createElement('button'); b.id = 'sPres'; b.title = 'Presenter view (S)'; b.innerHTML = ICO('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>') + '<span>Presenter</span>'; b.onclick = openPresenter; ($('#sLoad') || $('#sTheme') || $('#sFull')).before(b); }
  if ($('#sLoad') && !new URLSearchParams(location.search).has('dev')) $('#sLoad').remove();
  if (!$('#sTheme') && $('#sFull')) { const t = document.createElement('button'); t.id = 'sTheme'; t.className = 'ti'; t.onclick = toggleThemeMode; $('#sFull').before(t); syncThemeBtn(); }
  const nextB = $('#sNext'), prevB = $('#sPrev');
  if (nextB) nextB.onclick = stepForward;
  if (prevB) prevB.onclick = stepBackward;
  const pick = $('#dkPick');
  if (pick && !pick._skipBound) {
    pick._skipBound = true;
    pick.addEventListener('click', e => {
      const rst = e.target.closest('[data-skip-reset]');
      if (rst) { e.stopPropagation(); SKIPPED.clear(); saveSkipped(); syncSlideUI(); if (SL[tIdx]) syncTransportUI(SL[tIdx]); toast('All slides restored'); return; }
      const sk = e.target.closest('[data-skip-k]');
      if (sk) {
        e.stopPropagation();
        const idx = +sk.dataset.skipK, s = SL[idx]; if (!s || s.hero) return;
        const key = slideKey(s);
        if (SKIPPED.has(key)) SKIPPED.delete(key); else SKIPPED.add(key);
        saveSkipped();
        const st = pick.scrollTop; syncSlideUI(); pick.scrollTop = st;
        if (SL[tIdx]) syncTransportUI(SL[tIdx]);
      }
    }, true);
  }
  const dk = $('#dk');
  if (dk && !dk._schemaBound) {
    dk._schemaBound = true;
    dk.addEventListener('click', e => {
      const vw = e.target.closest('[data-st-view]');
      if (vw && SL[tIdx] && SL[tIdx].st != null) {
        FACADE_VIEW = vw.dataset.stView === 'facade';
        $$('#dk [data-st-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stView === (FACADE_VIEW ? 'facade' : 'inside'))));
        const pb = $('#dk .place b:last-of-type'); if (pb) pb.textContent = FACADE_VIEW ? 'Facade' : 'Inside';
        const st = LINE.st[SL[tIdx].st];
        setCutaway(FACADE_VIEW ? null : SL[tIdx].cutaway, false, 0);
        if (FACADE_VIEW) shotStation(st); else shotStationCutaway(st, SL[tIdx].inside || 0);
        return;
      }
      const sr = e.target.closest('[data-ship-replay]');
      if (sr && SL[tIdx] && SL[tIdx].crate === 'ship') {
        SHIP_RUN.userDragged = false; SHIP_RUN.instantArrival = false;
        setTruckState('dock');
        WORLDS.plant.crate.visible = true; WORLDS.plant.crate.scale.setScalar(1);
        dkP.x = Math.max(LINE.x0, LINE.ship.x - 10);
        dkP.q = [{ x: LINE.ship.x - 3, slot: 'ship2', lay: shipLay(), hold: 600 }];
        shotShip();
        return;
      }
      const act = e.target.closest('[data-end-act]');
      if (act) {
        const a = act.dataset.endAct;
        if (a === 'restart') { go(0); toast('Restarted tour from slide 1'); }
        else if (a === 'apx' && firstApxIdx() >= 0) go(firstApxIdx());
        else if (a === 'thankyou') go(mainEndIdx());
        return;
      }
      const sn = e.target.closest('.schema .sn[data-i]'); if (sn) jumpToStep(+sn.dataset.i);
    });
    dk.addEventListener('pointerover', e => {
      const sn = e.target.closest('.schema .sn[data-i]'); if (!sn || world !== 'plant' || fly) return;
      const st = LINE.st.find(x => x.steps.includes(+sn.dataset.i));
      if (st && st.g && deckLineInit._hov !== st.id) { deckLineInit._hov = st.id; hlSet([st.g]); }
    });
    dk.addEventListener('pointerleave', () => { deckLineInit._hov = null; });
  }
  if (new URLSearchParams(location.search).has('gallery')) { makeGallery(); setTimeout(() => { setFree(true); enterWorld('gallery'); WORLDS.gallery.pins.forEach(p => p.el.style.visibility = ''); }, 400); }
}

/* fit every card, plain or branded, whenever its content, the window or the fonts change */
{
  const dk = $('#dk'); if (dk) {
    let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitCard); };
    new MutationObserver(later).observe(dk, { childList: true, subtree: true }); addEventListener('resize', later); document.fonts.ready.then(later);
  }
}
