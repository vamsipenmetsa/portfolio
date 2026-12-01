/* ======================= LIBRARY · characters, the work item, props (same low-poly style as the plant) =======================
   Included by build.py into factory-tour.html. Everything here shares the template's module scope:
   box, cyl, sph, mk, kitOf, tag, plate, board, canvasPlane, glowMat, mat, G, M, rnd, humans, arms, scene, WORLDS. */

/* actor colours: blue is AI, warm is people, steel is systems */
const ACT = {
  human: {c:'#ff8a47', deep:'#e2854a', acc:'#ffb13b', label:'Person', tone:'hum'},
  agent: {c:'#4aa3ff', deep:'#2f7fe6', acc:'#2f7fe6', label:'Agent', tone:'ai'},
  system: {c:'#9aa3ad', deep:'#7d858d', acc:'#5f6f80', label:'System', tone:'sys'}
};
const CREW = ['#ff8a47', '#e2854a', '#f2a65a', '#d9744a', '#ffb13b'];
const HAIR = ['#3a2e28', '#6b4a32', '#1f1b18', '#a8784a', '#4a3b30'];
const POSED = [], AGENT_BOTS = [];

/* ---------- people: arms, poses, a walk cycle. Children: 0 legs, 1 body, 2 head, 3 hat/hair, 4 left arm, 5 right arm ---------- */
/* the <epam> wordmark for shirts: drawn once from the lockup's own paths, white on transparent */
const EPAM_TEE = {mat:null, geo:null};
function epamTee() {
  if (EPAM_TEE.mat) return EPAM_TEE.mat;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  EPAM_TEE.mat = new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, toneMapped:false});
  try {
    const src = ((document.querySelector('.dkhead .brand-lockup') || document.querySelector('.brand-lockup') || {}).outerHTML || '').replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''); if (!src) throw new Error('no lockup');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="74 168 128 48" width="256" height="96" style="color:#ffffff">${src}</svg>`.replace(/currentColor/g, '#ffffff');
    const img = new Image(); img.onload = () => { const c = cv.getContext('2d'); c.clearRect(0, 0, 256, 96); c.drawImage(img, 0, 0, 256, 96); tex.needsUpdate = true; }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } catch (e) { const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.font = '800 40px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('<epam>', 128, 48); tex.needsUpdate = true; }
  return EPAM_TEE.mat;
}
function human(x, z, ry, y = 0, p = scene, vest = '#e2854a', o = {}) {
  const pose = o.pose || 'stand', g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  const sit = pose === 'sit' || pose === 'type', dy = sit ? -.36 : 0, PANTS = ['#3b4352', '#2f3a4a', '#4a4f5a', '#5a4636'][Math.floor(rnd()*4)];
  const legs = new THREE.Group(); g.add(legs);
  const leg = s => {
    const l = new THREE.Group(); l.position.set(s*.12, .75 + dy, 0); legs.add(l);
    if (sit) { box(.2, .2, .52, PANTS, 0, -.1, .22, l); box(.2, .42, .2, PANTS, 0, -.52, .44, l); }
    else box(.2, .75, .26, PANTS, 0, -.75, 0, l);
    return l;
  };
  const lL = leg(-1), lR = leg(1);
  const body = mk(new THREE.CapsuleGeometry(.29, .5, 4, 10), vest, g); body.position.y = 1.08 + dy;
  sph(.23, '#e9c6a5', 0, 1.72 + dy, 0, g);
  { const lg = new THREE.Mesh(EPAM_TEE.geo || (EPAM_TEE.geo = new THREE.PlaneGeometry(.34, .1275)), epamTee()); lg.position.set(0, 1.24 + dy, .296); lg.castShadow = false; g.add(lg); }
  if (o.hat === false) sph(.245, o.hair || HAIR[Math.floor(rnd()*HAIR.length)], 0, 1.79 + dy, -.02, g, .62);
  else sph(.26, '#f4f1ea', 0, 1.8 + dy, 0, g, .55);
  const arm = s => {
    const a = new THREE.Group(); a.position.set(s*.36, 1.44 + dy, 0); g.add(a);
    box(.13, .58, .13, vest, 0, -.58, 0, a); box(.12, .12, .12, '#e9c6a5', 0, -.7, 0, a); return a;
  };
  const aL = arm(-1), aR = arm(1);
  if (pose === 'type') aL.rotation.x = aR.rotation.x = -1.15;
  else if (pose === 'point') { aR.rotation.x = -1.45; aR.rotation.z = .12; aL.rotation.z = -.08; }
  else if (pose === 'tablet') { aL.rotation.x = aR.rotation.x = -1.0; aL.rotation.z = -.28; aR.rotation.z = .28; box(.44, .3, .04, '#1d2024', 0, .98 + dy, .44, g); }
  else { aL.rotation.z = -.08; aR.rotation.z = .08; }
  const P = {g, aL, aR, lL, lR, pose, ph:rnd()*6};
  g.userData.P = P; humans.push(g); if (pose === 'walk' || pose === 'type') POSED.push(P);
  return g;
}

/* ---------- an AI agent: a small robot with an AI-blue visor and a role badge ---------- */
function agentBot(x, z, ry = 0, p = scene, {role = '', work = true} = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  cyl(.42, .22, '#2b3036', 0, 0, 0, g);
  const body = mk(new THREE.CapsuleGeometry(.34, .55, 4, 12), '#f2f0ea', g); body.position.y = .84;
  box(.34, .08, .05, 'glow', 0, .9, .33, g);
  const head = new THREE.Group(); head.position.y = 1.62; g.add(head);
  box(.62, .46, .52, '#f2f0ea', 0, -.23, 0, head);
  box(.54, .24, .06, 'glow', 0, -.14, .27, head);
  cyl(.03, .3, '#8d8f92', 0, .23, 0, head); sph(.07, 'glow', 0, .58, 0, head);
  { const halo = mk(new THREE.TorusGeometry(.3, .028, 8, 36), glowMat('#4aa3ff', .9), head); halo.rotation.x = Math.PI/2; halo.position.y = .46; halo.castShadow = false; }
  const arm = s => {
    const a = new THREE.Group(); a.position.set(s*.44, 1.14, 0); g.add(a);
    box(.12, .5, .12, '#d9dce0', 0, -.5, 0, a); const tip = mk(G.sph, 'glow', a); tip.scale.setScalar(.15); tip.position.y = -.56; return a;
  };
  const aL = arm(-1), aR = arm(1);
  if (role) tag(.8, .32, 0, 1.0, .37, {p:g, bg:'#18233a', fg:'#9fd0ff'})(role);
  AGENT_BOTS.push({g, head, aL, aR, ph:rnd()*6, work});
  return g;
}

/* ---------- the work item: one thing that changes form at every step ----------
   It enters as the team's own ticket, becomes a spec, code, tested code, a reviewed page, a sealed package,
   an approved page, and leaves as what the team really hands over. Each step shows one form; the old one goes. */
const LAYER = {intake:'card', analysis:'sheets', build:'block', test:'ring', review:'lens', check:'band', decision:'stamp', output:'wrap'};
const TRACKERS = [[/\bjira\b/i, 'JIRA', '#2684ff'], [/service\s?now|\bsnow\b/i, 'SERVICENOW', '#293e40'], [/azure devops|\bado\b/i, 'AZURE DEVOPS', '#0078d4'], [/github/i, 'GITHUB', '#24292f'], [/gitlab/i, 'GITLAB', '#e24329'], [/bitbucket/i, 'BITBUCKET', '#0052cc'], [/\bteams\b/i, 'TEAMS', '#5b5fc7'], [/e-?mail|outlook/i, 'EMAIL', '#0f6cbd']];
const OUTPUTS = [[/pull request|merge request|\bPRs?\b|\bMRs?\b/, 'PULL REQUEST'], [/release|deploy/i, 'RELEASE'], [/\bteams\b/i, 'TEAMS CARD'], [/report/i, 'REPORT'], [/design|figma/i, 'DESIGN'], [/test(s| suite)/i, 'TEST SUITE'], [/document|docs?\b/i, 'DOCUMENT']];
function itemWords() {
  /* the incoming thing is named in the team's own words: which system it comes from and what it is (incident, story, ticket) */
  const all = (typeof STEPS_TEXT !== 'undefined' ? STEPS_TEXT : []).map(String), dd = typeof D !== 'undefined' && D ? D : {};
  const unit = String((((dd.production || {}).cases || [])[0] || {}).unit || ''), trig = String((dd.automation || {}).trigger || '');
  const src = [unit, trig, all.slice(0, 2).join(' ')].join(' \n '), NOUN = /\b(incident|user story|story|ticket|issue|bug|epic|task|(?<!pull |merge |change )request)s?\b/i;
  const nm = NOUN.exec(unit) || NOUN.exec(src), noun = nm ? nm[1].toUpperCase() : 'TICKET';
  let tr = null; if (nm) for (const t of TRACKERS) { const re = new RegExp(t[0].source + '.{0,40}' + nm[1] + '|' + nm[1] + '.{0,40}' + t[0].source, 'i'); if (re.test(src)) { tr = t; break; } }
  const last = all.slice(-2).join(' '), o = OUTPUTS.find(x => x[0].test(last));
  return {src:tr ? tr[1] : noun, srcC:tr ? tr[2] : '#5f6369', noun:tr ? noun : '', out:o ? o[1] : 'DELIVERY'};
}
function itemFace(w, h, draw) { const cp = canvasPlane(w, h, draw, {basic:true, res:150}); cp.mesh.rotation.x = -Math.PI/2; return cp.mesh; }
const FORM = {
  card(g, W, ac) { const b = (w, hh, d, c, y = 0) => { const m = mk(G.box, c, g); m.scale.set(w, hh, d); m.position.y = y + hh/2; return m; };
    b(1.5, .08, 1.1, '#f4f1ea'); const f = itemFace(1.46, 1.06, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = W.srcC; c.fillRect(0, 0, w, h*.3);
      c.fillStyle = '#ffffff'; c.textBaseline = 'middle'; c.textAlign = 'left'; fitFill(c, W.src, w*.07, h*.16, w*.86, Math.round(h*.18), 800);
      c.fillStyle = '#1f2328'; if (W.noun) fitFill(c, W.noun, w*.07, h*.47, w*.86, Math.round(h*.13), 800); c.fillStyle = '#c9cdd2'; for (const [y, k] of [[.66, .8], [.78, .62], [.9, .7]]) c.fillRect(w*.07, h*y, w*.86*k, h*.05); });
    f.position.y = .085; g.add(f); return .1; },
  sheets(g, W, ac) { for (let i = 0; i < 3; i++) { const m = mk(G.box, i === 2 ? '#ffffff' : '#eef1f4', g); m.scale.set(1.3, .04, .98); m.position.set((i - 1)*.04, .02 + i*.045, (1 - i)*.03); }
    const f = itemFace(1.26, .94, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f2328'; c.textBaseline = 'middle'; c.textAlign = 'left'; fitFill(c, 'SPEC', w*.08, h*.14, w*.8, Math.round(h*.16), 800);
      for (let k = 0; k < 4; k++) { const y = h*(.34 + k*.16); c.strokeStyle = ac; c.lineWidth = 3; c.strokeRect(w*.08, y - h*.04, h*.08, h*.08); c.fillStyle = '#c9cdd2'; c.fillRect(w*.08 + h*.14, y - h*.025, w*(.55 + (k % 2)*.15), h*.05); } });
    f.position.y = .135; g.add(f); return .15; },
  block(g, W, ac) { const m = mk(G.box, '#1d2024', g); m.scale.set(1.4, .12, 1.0); m.position.y = .06;
    const f = itemFace(1.32, .92, (c, w, h) => codeDraw(c, w, h, 3)); f.position.y = .125; g.add(f); return .14; },
  ring(g, W, ac) { const h0 = FORM.block(g, W, ac), d = mk(new THREE.CylinderGeometry(.3, .3, .08, 28), '#16b096', g); d.position.set(.5, h0 + .04, .32);
    const f = itemFace(.44, .44, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = w*.12; c.lineCap = 'round'; c.beginPath(); c.moveTo(w*.22, h*.52); c.lineTo(w*.42, h*.72); c.lineTo(w*.8, h*.3); c.stroke(); });
    f.material.transparent = true; f.position.set(.5, h0 + .085, .32); g.add(f); return h0 + .1; },
  lens(g, W, ac) { const m = mk(G.box, '#ffffff', g); m.scale.set(1.3, .05, .98); m.position.y = .025;
    const f = itemFace(1.26, .94, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); for (let k = 0; k < 5; k++) { const y = h*(.16 + k*.16); c.fillStyle = k === 1 || k === 3 ? '#ffe27a' : '#e6e9ec'; c.fillRect(w*.08, y, w*(.6 + (k % 2)*.12), h*.07); }
      c.fillStyle = '#e0645a'; for (const y of [.2, .52]) { c.beginPath(); c.arc(w*.88, h*y, h*.06, 0, Math.PI*2); c.fill(); } });
    f.position.y = .055; g.add(f); const r = mk(new THREE.TorusGeometry(.24, .05, 8, 24), '#4a5058', g); r.rotation.x = Math.PI/2; r.position.set(.42, .1, .2); const hd = mk(G.box, '#4a5058', g); hd.scale.set(.32, .06, .07); hd.position.set(.75, .1, .44); hd.rotation.y = -.7; return .14; },
  band(g, W, ac) { const m = mk(G.box, '#cfd5db', g); m.scale.set(1.3, .56, .98); m.position.y = .28; for (const [w, d] of [[1.32, .16], [.18, 1.0]]) { const s = mk(G.box, '#16b096', g); s.scale.set(w, .58, d); s.position.y = .29; }
    const f = itemFace(.5, .5, (c, w, h) => { c.fillStyle = '#16b096'; c.beginPath(); c.arc(w/2, h/2, w*.48, 0, Math.PI*2); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = w*.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(w*.28, h*.52); c.lineTo(w*.44, h*.68); c.lineTo(w*.74, h*.34); c.stroke(); });
    f.material.transparent = true; f.position.y = .59; g.add(f); return .6; },
  stamp(g, W, ac) { const m = mk(G.box, '#ffffff', g); m.scale.set(1.3, .05, .98); m.position.y = .025;
    const f = itemFace(1.26, .94, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e6e9ec'; for (let k = 0; k < 3; k++) c.fillRect(w*.08, h*(.12 + k*.12), w*.7, h*.06);
      c.save(); c.translate(w*.52, h*.68); c.rotate(-.12); c.strokeStyle = '#16b096'; c.lineWidth = h*.05; c.strokeRect(-w*.38, -h*.15, w*.76, h*.3); c.fillStyle = '#16b096'; c.textAlign = 'center'; c.textBaseline = 'middle'; fitFill(c, W.word, 0, h*.01, w*.68, Math.round(h*.2), 800); c.restore(); });
    f.position.y = .055; g.add(f); return .08; },
  wrap(g, W, ac) { if (HOOKS.item && HOOKS.item.tray) { const p = new THREE.Group(); g.add(p); HOOKS.item.tray(p); if (HOOKS.item.wrap) HOOKS.item.wrap(p, .5); const b = new THREE.Box3().setFromObject(p); return Math.max(.4, b.max.y - g.getWorldPosition(new THREE.Vector3()).y); }
    const m = mk(G.box, '#d9b98a', g); m.scale.set(1.4, .62, 1.04); m.position.y = .31; const t = mk(G.box, '#c49a63', g); t.scale.set(1.42, .64, .14); t.position.y = .31;
    const f = itemFace(1.0, .62, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = ac; c.fillRect(0, 0, w*.06, h); c.fillStyle = '#1f2328'; c.textBaseline = 'middle'; c.textAlign = 'left'; fitFill(c, W.out, w*.12, h*.38, w*.82, Math.round(h*.26), 800); c.fillStyle = '#8a8f96'; fitFill(c, 'TO THE CLIENT', w*.12, h*.72, w*.82, Math.round(h*.16), 700); });
    f.position.set(0, .625, -.08); g.add(f); return .64; },
};
function makeItem() {
  /* the item travels on a plain tray so every form shows; the client's own package appears only at the exit (form 'wrap') */
  const root = new THREE.Group(); { const tray = mk(G.box, '#8d7d6c', root); tray.scale.set(1.8, .14, 1.34); tray.position.y = .07; }
  const stack = new THREE.Group(); stack.position.y = .14; root.add(stack);
  const it = {root, stack, n:-1, pop:null, forms:{}, W:null};
  it.set = (layers, animate) => {
    if (layers.length === it.n && !animate) return;
    const grew = layers.length === it.n + 1 && animate; it.n = layers.length;
    if (!it.W) it.W = itemWords();
    for (const g of Object.values(it.forms)) g.visible = false;
    const lastL = layers[layers.length - 1] || {kind:'intake', actor:'system'}; it.top = .3; /* before the first step it is the incoming ticket */
    /* a package is sealed only at the last check: a gate with agent or human work after it marks the code as checked instead */
    const all = typeof LINE !== 'undefined' && LINE.steps ? LINE.steps : [], rest = all.slice(layers.length), sealed = !rest.some(x => !['check', 'output'].includes(x.kind));
    let form = layers.length ? LAYER[lastL.kind] || 'block' : 'card'; if (form === 'band' && !sealed) form = 'ring';
    const ac = (ACT[lastL.actor] || ACT.system).deep, word = form === 'stamp' && /approv|accept|merge|commit|sign/i.test(lastL.text || '') ? 'APPROVED' : 'DECIDED', later = form === 'card' && layers.length > 1, key = form + ':' + ac + ':' + word + (later ? ':task' : '');
    if (!it.forms[key]) { const g = new THREE.Group(); stack.add(g); g.userData.h = FORM[form](g, later ? {...it.W, word, src:'TASK', srcC:ac, noun:''} : {...it.W, word}, ac); it.forms[key] = g; }
    const g = it.forms[key]; g.visible = true; it.top = .14 + g.userData.h;
    if (grew) it.pop = {g, t0:performance.now()};
  };
  return it;
}
function itemTick(it, now) {
  if (!it || !it.pop) return; const k = Math.min(1, (now - it.pop.t0)/420), e = 1 + 2.2*Math.pow(k - 1, 3) + 1.2*Math.pow(k - 1, 2);
  it.pop.g.scale.setScalar(RM ? 1 : Math.max(.001, e)); if (k >= 1) { it.pop.g.scale.setScalar(1); it.pop = null; }
}

/* ---------- props: one kit per cluster, so a yard of props costs a few draw calls ---------- */
const PROP = {
  pallet(K, x, z, n = 3) { K.b(1.6, .16, 1.2, '#a07a4f', x, 0, z); for (let i = 0; i < n; i++) K.b(.7, .58, .52, i % 3 === 2 ? '#d8c39a' : '#e3d3b0', x + (i % 2 ? .38 : -.38), .16 + Math.floor(i/2)*.6, z); },
  rack(K, x, z, bays = 3, turn = false) {
    const L = bays*2.8, at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz);
    for (let i = 0; i <= bays; i++) for (const s of [-.5, .5]) at(.14, 4.2, .14, '#4a6fa8', -L/2 + i*2.8, 0, s);
    for (const y of [.15, 1.55, 2.95]) for (const s of [-.5, .5]) at(L, .12, .1, '#d98a3a', 0, y, s);
    for (let i = 0; i < bays; i++) for (const y of [.27, 1.67, 3.07]) if (rnd() < .85) at(1.1 + rnd()*.6, .7 + rnd()*.45, .9, rnd() < .5 ? '#e3d3b0' : '#d8c39a', -L/2 + 1.4 + i*2.8, y, 0);
  },
  container(K, x, z, c, turn = false, y = 0) {
    const at = (w, h, d, cc, dx, yy, dz) => turn ? K.b(d, h, w, cc, x + dz, y + yy, z + dx) : K.b(w, h, d, cc, x + dx, y + yy, z + dz);
    at(6, 2.5, 2.4, c, 0, 0, 0); for (let u = -2.75; u <= 2.76; u += .5) for (const s of [-1, 1]) at(.12, 2.3, .06, c, u, .1, s*1.23);
    at(.06, 2.3, 2.3, '#2c3036', 3.02, .1, 0); at(6.04, .1, 2.44, '#3a3f46', 0, 2.45, 0);
  },
  forklift(K, x, z, turn = false) {
    const at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz);
    at(1.7, .8, 1.1, '#f2b630', 0, .25, 0); at(.9, .1, 1.0, '#2c3036', -.2, 1.85, 0); for (const s of [-.45, .45]) { at(.08, .8, .08, '#2c3036', -.6, 1.05, s); at(.08, .8, .08, '#2c3036', .2, 1.05, s); }
    at(.12, 2.4, .9, '#3a3f46', .95, .1, 0); for (const s of [-.3, .3]) at(1.0, .06, .12, '#3a3f46', 1.45, .12, s); at(.7, .55, .7, '#e3d3b0', 1.45, .18, 0);
    for (const dx of [-.55, .55]) for (const s of [-.58, .58]) turn ? K.c(.25, .22, '#1d2024', x + s, .14, z + dx, 0, 0, Math.PI/2) : K.c(.25, .22, '#1d2024', x + dx, .14, z + s, Math.PI/2);
  },
  transformer(K, x, z) { K.b(1.6, 1.8, 1.2, '#9aa1a8', x, 0, z); for (let u = -.6; u <= .61; u += .3) K.b(.06, 1.4, 1.5, '#7f8287', x + u, .2, z); for (const u of [-.5, 0, .5]) K.c(.09, .6, '#e8eaec', x + u, 1.8, z); },
  tank(K, x, z, r = 1.6, h = 5, band = '#2f7fe6') { K.c(r, h, '#e8eaec', x, 0, z); K.c(r*1.01, .35, band, x, h*.7, z); K.s(r, '#e8eaec', x, h + r*.35, z, .35); for (let y = .3; y < h; y += .5) K.b(.4, .05, .05, '#7f8287', x + r + .05, y, z); },
  cooler(K, x, z) { K.b(3, .5, 3, '#4a5058', x, 0, z); K.c(1.35, 2.6, '#d6d9dc', x, .5, z); K.c(1.2, .25, '#3a3f46', x, 3.1, z); },
  tray(K, x1, x2, z, y = 2.4) { for (let x = x1; x <= x2 + .01; x += 4) K.b(.12, y, .12, '#7f8287', x, 0, z); K.b(x2 - x1, .12, .7, '#9aa1a8', (x1 + x2)/2, y, z); for (let x = x1 + .5; x < x2; x += 1) K.b(.08, .12, .66, '#c9a64f', x, y + .12, z); },
  bench(K, x, z, turn = false) { const at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz); at(2, .1, .5, '#b98a5c', 0, .45, 0); at(2, .5, .1, '#b98a5c', 0, .55, -.22); for (const dx of [-.8, .8]) at(.08, .45, .4, '#3a3f46', dx, 0, 0); },
  planter(K, x, z) { K.b(1.4, .6, 1.4, '#cfc8bb', x, 0, z); K.s(.75, rnd() < .5 ? '#5f9e55' : '#6aa95c', x, 1.25, z); },
  bikes(K, x, z) { for (let i = 0; i < 4; i++) { K.b(.06, .6, 1.4, '#3a3f46', x + i*.7, 0, z); K.c(.32, .05, '#1d2024', x + i*.7 + .1, .02, z - .4, Math.PI/2, Math.PI/2); K.c(.32, .05, '#1d2024', x + i*.7 + .1, .02, z + .4, Math.PI/2, Math.PI/2); } },
  flag(K, x, z, c) { K.c(.07, 7, '#c9cdd1', x, 0, z); K.b(1.8, 1.1, .05, c, x + .95, 5.7, z); },
  kiosk(K, x, z) { K.b(2.6, 2.4, 2, '#eef0f2', x, 0, z); K.b(2.2, 1.1, .06, 'cw', x, 1, z + 1.02); K.b(3.2, .22, 2.6, DK, x, 2.4, z); K.b(3.22, .08, 2.62, 'led', x, 2.36, z); },
  pole(K, x, z) { K.c(.1, 5.4, '#7f8287', x, 0, z); K.b(.9, .14, .3, '#7f8287', x + .4, 5.3, z); K.b(.5, .12, .3, 'bulb', x + .7, 5.2, z); },
  drum(K, x, z) { K.c(.7, .5, '#a07a4f', x, .7, z, Math.PI/2); K.c(.4, .52, '#2c3036', x, .7, z, Math.PI/2); },
  rail(K, x1, x2, z, wagons = 3) {
    for (const s of [-.72, .72]) K.b(x2 - x1, .12, .12, '#8d8f92', (x1 + x2)/2, .14, z + s);
    for (let x = x1; x < x2; x += 1.1) K.b(.3, .1, 2.2, '#6d4f38', x, .02, z);
    const cs = ['#7a4b3a', '#4a6fa8', '#2f8f83', '#7d858d'];
    for (let i = 0; i < wagons; i++) { const wx = x1 + 6 + i*10.4; K.b(9.6, 2.5, 2.6, cs[i % cs.length], wx, .6, z); K.b(9.7, .12, 2.7, '#2c3036', wx, 3.1, z); for (const dx of [-3.6, 3.6]) for (const s of [-.72, .72]) K.c(.4, .2, '#1d2024', wx + dx, .2, z + s, Math.PI/2); }
  },
  solar(K, x0, z0, cols, rows) { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { K.b(2, .08, 1.5, 'solar', x0 + c*2.3, 1, z0 + r*2.4, 0, -.32); K.b(.1, 1, .1, '#7f8287', x0 + c*2.3, 0, z0 + r*2.4); } },
  /* industry-matched architectural campus pavilions (replace rusty shipping containers for finance/medtech/digital/tech) */
  dataPod(K, x, z, turn = false) {
    const at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz);
    at(5.8, .22, 2.7, '#3a414a', 0, 0, 0); at(5.5, 2.35, 2.45, '#1b2536', 0, .22, 0);
    at(5.56, .14, 2.52, '#16b096', 0, 2.15, 0); at(5.6, .18, 2.54, DK, 0, 2.48, 0);
    for (let u = -2.3; u <= 2.31; u += .92) for (const s of [-1, 1]) at(.1, 2.1, .14, '#c9a64f', u, .26, s*1.25);
    at(2.6, 1.4, .08, 'cw', 0, .55, 1.24);
  },
  cleanPod(K, x, z, turn = false) {
    const at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz);
    at(5.6, .2, 2.6, '#cfd8e3', 0, 0, 0); at(5.2, 2.25, 2.35, '#f4f7fa', 0, .2, 0);
    at(5.28, .12, 2.42, 'led', 0, 2.12, 0); at(4.4, 1.35, .08, 'glassT', 0, .58, 1.2);
    K.c(.75, .28, '#dce7f0', x, 2.45, z); K.s(.55, '#eef5fa', x, 2.85, z, .45);
  },
  studioPod(K, x, z, turn = false) {
    const at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz);
    at(5.6, .2, 2.6, '#2b3038', 0, 0, 0); at(5.4, 2.3, 2.4, '#232832', 0, .2, 0);
    at(5.46, .1, 2.46, 'ledA', 0, 2.38, 0); at(3.8, 1.5, .08, 'cw', -.3, .52, 1.22);
    for (const u of [-2.3, 1.9, 2.3]) at(.14, 2.2, .16, '#ff6b1a', u, .24, 1.22);
  },
  campusPod(K, x, z, turn = false) {
    const at = (w, h, d, c, dx, y, dz) => turn ? K.b(d, h, w, c, x + dz, y, z + dx) : K.b(w, h, d, c, x + dx, y, z + dz);
    at(5.4, .2, 2.5, '#4a5058', 0, 0, 0); at(5.2, 2.2, 2.3, '#eae6df', 0, .2, 0);
    at(4.4, 1.45, .08, 'cw', 0, .5, 1.17); for (let u = -2.2; u <= 2.21; u += 1.1) at(.12, 1.5, .18, WOOD, u, .5, 1.19);
    at(5.4, .18, 2.5, DK, 0, 2.38, 0); at(4.4, .08, 1.8, 'solar', 0, 2.58, 0);
  },
  plazaRing(K, x, z, r = 5.2) {
    K.c(r, .08, '#cfd6de', x, 0, z);
    K.c(r - .45, .1, '#e8e4dc', x, .03, z);
    K.c(r - 1.5, .12, '#d7dfd8', x, .05, z);
  }
};

function detectIndustry() {
  let d = typeof D !== 'undefined' && D && D.team ? D : null;
  if (!d) { try { d = JSON.parse((document.getElementById('team-data') || {}).textContent || '{}'); } catch (e) { d = {}; } }
  const T = (d && d.team) || {}, b = (typeof BRAND !== 'undefined' && BRAND && BRAND.client) || {};
  const txt = [b.industry, b.makes, b.name, T.account, T.name, T.tagline].filter(Boolean).join(' ');
  if (/bank|wealth|financ|trading|exchange|market data|lseg|ubs|capital|asset|insur|actuar/i.test(txt)) return 'finance';
  if (/medtech|medical|pharma|ophthalm|eye|surgical|vision|clinic|health|alcon|patient/i.test(txt)) return 'medtech';
  if (/game|gaming|unreal|fortnite|epic|entertain|media|design system|component library|\bUI\b/i.test(txt)) return 'digital';
  if (/manufactur|industrial|logistics|freight|supply chain|energy|oil|gas|neoris|automotive/i.test(txt)) return 'industrial';
  return 'tech';
}

/* ---------- Forest-style sculpted floating diorama island tailored to the client's industry ---------- */
const DIORAMA_PAL = {
  finance:    {grass:'#5f945d', band:'#558854', lip:'#467346', rim:'#d8d4cc', s1:'#8c857b', s2:'#61656e', s3:'#363d49', trees:['#3d6b47', '#4b7d53', '#5a8e5d', '#345c3f'], walk:'#dfd9ce'},
  medtech:    {grass:'#77ba68', band:'#6db05f', lip:'#58994d', rim:'#e6ecf2', s1:'#967659', s2:'#735640', s3:'#495868', trees:['#5fa558', '#70b667', '#82c574', '#50924b'], walk:'#e8eef4'},
  digital:    {grass:'#68b86a', band:'#5fad61', lip:'#4c964f', rim:'#cfd6e0', s1:'#7a6152', s2:'#52454c', s3:'#31394a', trees:['#49995a', '#5db068', '#74c472', '#3d8252'], walk:'#dce2eb'},
  industrial: {grass:'#78ad58', band:'#6ea24f', lip:'#5a8b40', rim:'#d4d8dc', s1:'#9d6842', s2:'#784b30', s3:'#454e59', trees:['#4e8544', '#5d954e', '#6da658', '#41713b'], walk:'#d8dce0'},
  tech:       {grass:'#75b85c', band:'#6cad53', lip:'#5a9944', rim:'#dce2e8', s1:'#9c6a46', s2:'#774d33', s3:'#465261', trees:['#55944c', '#64a357', '#73b461', '#4a8244'], walk:'#e2e6ec'}
};
function groundDisc(R) {
  const g = new THREE.Group(); R.scene.add(g); R.ground = g;
  const ind = detectIndustry(), P = DIORAMA_PAL[ind] || DIORAMA_PAL.tech;
  const K = kitOf(g), W = 198, D = 172, cz = 14;
  /* 1. Lush meadow grass top slab (y = -1.82 .. -0.22) + subtle mowed bands + overhanging turf lip */
  K.b(W, 1.6, D, P.grass, 0, -1.82, cz);
  for (let z = -66; z <= 92; z += 14) K.b(W - 2, .04, 7, P.band, 0, -.23, z);
  K.b(W + 1.4, .82, D + 1.4, P.lip, 0, -1.94, cz);
  /* 2. Crisp architectural rim bordering the top edge of the island */
  for (const s of [-1, 1]) {
    K.b(W + 1.8, .26, .8, P.rim, 0, -.42, cz + s*(D/2 + .45));
    K.b(.8, .26, D + 1.8, P.rim, s*(W/2 + .45), -.42, cz);
  }
  /* 3. Bold stepped topsoil / granite stratum (5.8 m tall) */
  K.b(W - 4.2, 5.8, D - 4.2, P.s1, 0, -7.62, cz);
  /* 4. Deeper subsoil stratum (4.8 m tall) */
  K.b(W - 11.4, 4.8, D - 11.4, P.s2, 0, -12.42, cz);
  /* 5. Deep slate bedrock foundation plinth (4.4 m tall) */
  K.b(W - 21.0, 4.4, D - 21.0, P.s3, 0, -16.82, cz);
  /* 6. Clean stone curb framing the inner factory compound */
  for (const [w, d, x, z] of [[159.4, .7, 0, -57.7], [159.4, .7, 0, 57.7], [.7, 116.2, -79.4, 0], [.7, 116.2, 79.4, 0]]) K.b(w, .32, d, '#cfd6de', x, -.24, z);
  K.done();
  return g;
}

/* ---------- curated Forest-style campus landscaping tailored to client industry ---------- */
function fillPlant(R) {
  const G0 = new THREE.Group(); R.scene.add(G0); R.fillG = G0; const K = kitOf(G0), placed = [];
  const ind = detectIndustry(), P = DIORAMA_PAL[ind] || DIORAMA_PAL.tech; R.industry = ind;
  const trees = [[4,74],[12,92],[72,92],[80,74],[-60,76],[-46,86],[-30,74],[-12,88],[-76,90],[-68,-47]];
  const keep = [[-98, 98, 56.5, 71.5], [-95, -70, 52, 76], [70, 95, 52, 76], [33, 63.5, 72, 97.5], [14, 37, 76.5, 80.5], [-50, -20, 51, 60], [-69, -40, 45.5, 55]];
  const blocks = () => Object.values(R.obj).filter(o => o.b).map(o => [o.b.x - o.b.w/2 - 2, o.b.x + o.b.w/2 + 2, o.b.z - o.b.d/2 - 2, o.b.z + o.b.d/2 + 2]);
  const B = blocks();
  const free = (x, z, rx, rz) => {
    const box_ = [x - rx, x + rx, z - rz, z + rz], hit = r => box_[0] < r[1] && box_[1] > r[0] && box_[2] < r[3] && box_[3] > r[2];
    if (B.some(hit) || keep.some(hit) || placed.some(hit)) return false;
    if (trees.some(([tx, tz]) => Math.abs(tx - x) < rx + 2.4 && Math.abs(tz - z) < rz + 2.4)) return false;
    placed.push(box_); return true;
  };
  const parkTree = (x, z, s = 1) => {
    const c = P.trees[Math.abs(Math.round(x*3 + z*7)) % P.trees.length];
    const bark = ind === 'medtech' ? '#dcd8d0' : '#7a593f';
    K.c(.24*s, 1.9*s, bark, x, -.22, z);
    if (ind === 'finance') {
      /* stately tall slim cypress trees for financial district */
      K.k(1.05*s, 4.6*s, c, x, 1.0*s, z);
    } else {
      K.s(1.55*s, c, x, 2.0*s, z, .92);
      K.s(1.15*s, c, x + .45*s, 2.65*s, z - .3*s, .9);
    }
  };
  const pineTree = (x, z, s = 1) => {
    const c = P.trees[Math.abs(Math.round(x + z)) % P.trees.length];
    K.c(.22*s, 1.6*s, '#6d4e37', x, -.22, z);
    K.k(1.5*s, 3.0*s, c, x, 1.1*s, z);
    K.k(1.12*s, 2.5*s, c, x, 2.8*s, z);
  };
  /* reserve central courtyard plaza (11.5, 17) so brand/team centerpiece owns the heart of the campus */
  R.courtyardAt = free(11.5, 17, 5.6, 5.6) ? [11.5, 17] : (free(11, 16.5, 5.2, 5.2) ? [11, 16.5] : null);
  if (R.courtyardAt) PROP.plazaRing(K, R.courtyardAt[0], R.courtyardAt[1], 5.1);
  /* places reserved before any prop is set, so the props flow around them */
  for (const f of HOOKS.prefill || []) f(R, K, free, B);

  /* lush Forest-style perimeter park groves framing all four outer edges of the diorama island */
  for (let x = -90; x <= 90; x += 8.5) {
    const z = -64.5 + ((Math.abs(Math.round(x)) % 3) - 1)*1.9;
    if (free(x, z, 2.2, 2.2)) ((Math.abs(Math.round(x)) % 2) ? pineTree : parkTree)(x, z, 1.05 + rnd()*.35);
  }
  for (let z = -52; z <= 50; z += 9.5) {
    const lx = -88 + ((Math.abs(Math.round(z)) % 3) - 1)*2.4;
    const rx = 88 + ((Math.abs(Math.round(z)) % 3) - 1)*2.4;
    if (free(lx, z, 2.2, 2.2)) ((Math.abs(Math.round(z)) % 2) ? parkTree : pineTree)(lx, z, .95 + rnd()*.35);
    if (free(rx, z, 2.2, 2.2)) ((Math.abs(Math.round(z)) % 2) ? pineTree : parkTree)(rx, z, .95 + rnd()*.35);
  }
  /* south park promenade: tailored to industry (reflecting pool for medtech, granite plaza for finance, creative terrace for digital) */
  K.b(106, .08, 3.4, P.walk, -34, -.22, 74.2);
  if (ind === 'medtech') {
    /* tranquil botanical reflecting pool along the south promenade */
    if (free(-54, 83, 12, 3.2)) { K.b(23, .22, 5.6, '#d9e3ec', -54, -.2, 83); K.b(21.6, .16, 4.4, 'glass', -54, -.06, 83); }
  } else if (ind === 'finance') {
    /* sleek granite corporate pavilion in the southwest park quadrant */
    if (free(-64, 83, 7, 5)) PROP.dataPod(K, -64, 83, false);
  } else if (ind === 'digital') {
    /* creative studio showcase pavilion */
    if (free(-64, 83, 7, 5)) PROP.studioPod(K, -64, 83, false);
  } else if (ind === 'industrial') {
    /* clean eco-solar pergola canopy */
    if (free(-64, 83, 9, 4)) PROP.solar(K, -72, 81, 6, 2);
  }
  for (let x = -86; x <= 14; x += 14) {
    if (free(x, 75, 1.4, 1.4)) PROP.planter(K, x, 75);
    if (free(x + 7, 75, 1.2, .7)) PROP.bench(K, x + 7, 75, false);
  }
  for (let x = -90; x <= 88; x += 11) {
    const z = 93 + ((Math.abs(Math.round(x)) % 3) - 1)*1.8;
    if (free(x, z, 2.2, 2.2)) parkTree(x, z, 1.0 + rnd()*.3);
  }
  for (const [x, z] of [[-86, 82], [-74, 86], [-56, 80], [-42, 89], [-24, 82], [6, 84], [86, 80], [92, 88]]) {
    if (free(x, z, 2.2, 2.2)) ((x + z) % 2 ? parkTree : pineTree)(x, z, 1.05 + rnd()*.25);
  }
  /* compact, tidy Client Visitor Parking bay beside Client office */
  K.b(22, .12, 13.5, '#3b4048', 73, -.24, 83);
  for (const s of [-1, 1]) K.b(22.6, .2, .45, '#d5dbe2', 73, -.2, 83 + s*6.95);
  const prev = scene; scene = G0;
  for (const x of [65.5, 70.2, 74.9, 79.6]) for (const z of [79.5, 86.5]) if (rnd() < .78 && free(x, z, 1.9, 1.2)) {
    const c = car(['#7a9cc6', '#e0c06a', '#9a9ea4', '#f4f1ea', '#3a3f46', '#d9787a'][Math.floor(rnd()*6)], false);
    c.position.set(x, -.12, z); c.rotation.y = Math.PI/2;
  }
  scene = prev;
  for (const x of [64, 82]) PROP.pole(K, x, 83);

  /* inside the fence: low landscaped campus courtyard details between the line and the front row */
  if (free(-38, 16, 1.8, 1.5)) PROP.kiosk(K, -38, 16);
  for (const [x, z] of [[-46, 11], [-32, 11], [-44, 21], [-30, 21]]) if (free(x, z, .9, .9)) PROP.planter(K, x, z);
  for (const [x, z] of [[-40, 21.5], [-34, 21.5]]) if (free(x, z, 1.2, .6)) PROP.bench(K, x, z, false);
  for (const [x, z] of [[2, 11], [5.2, 11], [18, 11], [21.2, 11], [4.5, 22.5], [18.5, 22.5]]) if (free(x, z, .9, .9)) PROP.planter(K, x, z);
  for (const [x, z, t] of [[4, 17, true], [19, 17, true]]) if (free(x, z, .6, 1.2)) PROP.bench(K, x, z, t);
  if (free(21, 21, 1.6, 1)) PROP.bikes(K, 19.5, 21);
  for (const [x, z, c] of [[-1, 23, '#ff6b1a'], [1.5, 23, '#2f7fe6'], [4, 23, '#12a58c']]) if (free(x, z, .4, .4)) PROP.flag(K, x, z, c);
  /* tidy cable tray behind the line (inside compound) */
  PROP.tray(K, 10, 30, -24.2, 3);
  for (const f of HOOKS.fill) f(R, K, free, {trees, keep});
  K.done();
}

/* ---------- animation for the library: agents at work, people typing and walking ---------- */
function libTick(now) {
  const t = RM ? 0 : T;
  for (const b of AGENT_BOTS) { b.head.rotation.y = Math.sin(t*.9 + b.ph)*.35; const w = b.work ? Math.sin(t*5 + b.ph) : 0; b.aL.rotation.x = -.9 + w*.28; b.aR.rotation.x = -.9 - w*.28; }
  for (const P of POSED) {
    if (P.pose === 'type') { P.aL.rotation.x = -1.15 + Math.sin(t*11 + P.ph)*.07; P.aR.rotation.x = -1.15 + Math.sin(t*11 + P.ph + 1.7)*.07; }
    else if (P.pose === 'walk') { const s = Math.sin(t*7 + P.ph)*.5; P.lL.rotation.x = s; P.lR.rotation.x = -s; P.aL.rotation.x = -s*.7; P.aR.rotation.x = s*.7; }
  }
}

/* ---------- ?gallery: every library object in one view, with names ---------- */
function makeGallery() {
  const sc = new THREE.Scene(), prevS = scene; scene = sc;
  const hemi = new THREE.HemisphereLight('#ffffff', '#c3cbd6', 1.5), sun = new THREE.DirectionalLight('#fff3e2', 2.3); sun.position.set(-40, 80, 50); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left:-90, right:90, top:90, bottom:-90, near:1, far:300}); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(2048, 2048); sc.add(hemi, sun, sun.target);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({opacity:.16})); sh.rotation.x = -Math.PI/2; sh.position.y = -.4; sh.receiveShadow = true; sc.add(sh);
  box(150, .4, 96, '#dfe5ec', 0, -.4, 0);
  const R = {id:'gallery', scene:sc, pick:[], pins:[], obj:{}, L:{}, hemi, sun, sh, home:{t:[0, 2, 0], a:80, b:52}, parent:'plant', anchor:() => new THREE.Vector3(0, 2, 0), title:'Library'};
  let n = 0; const cell = (name, fn, w = 1) => { const x = -66 + (n % 9)*16.5, z = -40 + Math.floor(n/9)*15; n += w; const g = new THREE.Group(); g.position.set(x, 0, z); sc.add(g); fn(g); R.obj['g' + n] = {name, pos:[x, 6, z], r:5}; };
  for (const kind of ['intake', 'analysis', 'build', 'test', 'review', 'check', 'decision', 'output']) {
    const actor = kind === 'decision' || kind === 'intake' ? 'human' : kind === 'check' || kind === 'output' ? 'system' : 'agent';
    cell(`Station · ${actor} · ${kind}`, g => stationExterior({id:'g' + n, idx:n, kind, actor, steps:[0], num:'1', name:kind.toUpperCase(), x:0, w:STW[actor], h:STH[actor], lane:''}, g, true));
  }
  cell('Station · agent cell · 3 steps', g => stationExterior({id:'gc', idx:2, kind:'build', actor:'agent', steps:[0, 1, 2], num:'4–6', name:'DEV CELL', x:0, w:STW.cell, h:STH.agent, lane:''}, g, true));
  for (const pose of ['stand', 'sit', 'type', 'point', 'tablet', 'walk']) cell(`Person · ${pose}`, g => { human(0, 0, 0, 0, g, CREW[0], {pose, hat:false}); if (pose === 'type' || pose === 'sit') { const K = kitOf(g); K.b(1.6, .75, .8, '#8d7d6c', 0, 0, .9); K.b(.5, .45, .45, '#55595f', 0, 0, -.1); K.done(); } g.scale.setScalar(2.4); });
  for (const role of ['BA', 'DEV', 'QA', 'REVIEW']) cell(`Agent · ${role}`, g => { agentBot(0, 0, 0, g, {role}); g.scale.setScalar(2.4); });
  const steps = ['intake', 'analysis', 'decision', 'build', 'test', 'review', 'decision', 'check', 'output'].map((kind, i) => ({kind, actor:kind === 'decision' || kind === 'intake' ? 'human' : kind === 'check' || kind === 'output' ? 'system' : 'agent'}));
  for (const k of [1, 3, 5, 6, 9]) cell(`Work item · ${k} layer${k > 1 ? 's' : ''}`, g => { const it = makeItem(); it.set(steps.slice(0, k)); it.root.scale.setScalar(2.2); g.add(it.root); });
  const props = [['Pallets', K => PROP.pallet(K, 0, 0, 4)], ['Rack', K => PROP.rack(K, 0, 0, 3)], ['Containers', K => { PROP.container(K, 0, 0, '#c75b5b'); PROP.container(K, 0, 0, '#4a6fa8', false, 2.55); }], ['Forklift', K => PROP.forklift(K, 0, 0)],
    ['Transformer', K => PROP.transformer(K, 0, 0)], ['Tank', K => PROP.tank(K, 0, 0)], ['Cooler', K => PROP.cooler(K, 0, 0)], ['Cable tray', K => PROP.tray(K, -6, 6, 0)], ['Bench, planter', K => { PROP.bench(K, -1.5, 0); PROP.planter(K, 2, 0); }],
    ['Bikes, flags', K => { PROP.bikes(K, -2, 0); PROP.flag(K, 3, 0, '#ff6b1a'); }], ['Kiosk', K => PROP.kiosk(K, 0, 0)], ['Rail wagon', K => PROP.rail(K, -7, 7, 0, 1)], ['Solar', K => PROP.solar(K, -4, -2, 4, 2)],
    ['Finance data pod', K => PROP.dataPod(K, 0, 0)], ['Medtech clean pod', K => PROP.cleanPod(K, 0, 0)], ['Digital studio pod', K => PROP.studioPod(K, 0, 0)], ['Tech campus pod', K => PROP.campusPod(K, 0, 0)]];
  for (const [name, f] of props) cell(name, g => { const K = kitOf(g); f(K); K.done(); });
  for (const [name, f] of HOOKS.gallery) cell(name, f);
  flush(); scene = prevS; WORLDS.gallery = R; return R;
}
