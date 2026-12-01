/* ======================= BRAND · the client's look (included by build.py; shares the template's module scope) =======================
   BRAND (the tour-brand slot) and SKIN are read before the plant is built; without a brand this file does nothing.
   It adds the client's mark (beside the AI/RUN lockup, on every sign that names the client, in the card corner),
   the UI variants, the work item's package, and the client's objects in named slots: landmark and yard (outside the
   camera corridor: the south yard beyond the front road, then north of the line), boards (low, along the front road),
   dock (cargo, flags, truck decals) and the gallery. A card that the brand's type makes overflow is zoomed a little.
   objects.js runs through brandApi only: primitives, palette refs, the logo, the motif and defObject. */
let BRAND_REPORT = null;
const BRAND_LIB = {};
(() => {
  if (!BRAND) return;
  const B = BRAND, P = B.palette || {}, root = document.documentElement;
  const rep = BRAND_REPORT = {name:B.client.name, slug:B.client.slug, status:B.client.status, faces:SKIN.faces, marks:0, signs:0, objects:[], placed:{}, errors:[], warnings:[]};
  root.dataset.brand = B.client.slug;
  for (const [k, v] of Object.entries(B.ui || {})) if (v && v !== 'default' && v !== 'none') root.dataset['ui' + k[0].toUpperCase() + k.slice(1)] = v === true ? 'on' : v;

  /* ---------- the mark: one mono SVG, tinted per colour for canvas signs and decals ---------- */
  const IMG = new Map(); let redrawT = 0;
  const redraw = () => { clearTimeout(redrawT); redrawT = setTimeout(() => signs.forEach(s => s.redraw()), 40); };
  const svgImg = (svg, color) => { const img = new Image(); img.onload = () => { rep.marks++; redraw(); }; img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg.replace(/currentColor/g, color)))); return img; };
  const LOGO = B.logo || {};
  if (LOGO.mark) {
    SKIN.mark = color => { const k = 'm' + color; if (!IMG.has(k)) IMG.set(k, {img:svgImg(LOGO.mark, color), aspect:LOGO.markAspect || 1}); return IMG.get(k); };
    const names = (B.client.names || [B.client.name]).filter(Boolean).map(n => String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${names.join('|')})(?=$|[^\\p{L}\\p{N}])`, 'iu');
    SKIN.markIf = text => re.test(String(text));
  }
  const lockImg = color => { const k = 'l' + color; if (!IMG.has(k)) IMG.set(k, {img:svgImg(LOGO.lockup || LOGO.mark, color), aspect:LOGO.lockupAspect || LOGO.markAspect || 1}); return IMG.get(k); };
  if (LOGO.lockup || LOGO.mark) {
    const LK = () => `<span class="client-x" aria-hidden="true">×</span><span class="client-mark" role="img" aria-label="${esc(B.client.name)}"></span>${LOGO.word ? `<span class="client-word" aria-hidden="true">${esc(LOGO.word)}</span>` : ''}`;
    HOOKS.lockup = LK;
    const svg = $('.dkhead .brand-lockup'); if (svg) svg.insertAdjacentHTML('afterend', LK());
  }

  /* ---------- materials in brand colours (never remapped), palette refs or hex ---------- */
  const RAW = new Map();
  const col = ref => (ref === 'focus' ? SKIN.focus : P[ref] || ref);
  const bm = (ref, o = {}) => { const c = col(ref), k = c + JSON.stringify(o); if (!RAW.has(k)) RAW.set(k, new THREE.MeshStandardMaterial(Object.assign({color:c, roughness:.82, metalness:0}, o))); return RAW.get(k); };

  /* ---------- the motif as a canvas pattern (stripes, diagonal, dots, grid, waves, chevron, arcs) ---------- */
  const MO = B.motif || {kind:'none'};
  function motifDraw(c, W, H, bg, fg) {
    c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.strokeStyle = fg; const n = Math.max(1, Math.min(8, MO.count || 3)), k = MO.kind || 'stripes';
    if (k === 'stripes' || k === 'diagonal') { const sl = Math.tan((MO.angle == null ? -20 : MO.angle)*Math.PI/180)*H, bw = W*(k === 'stripes' ? .07 : .045), gap = bw*.9, x0 = W*.5 - (n*bw + (n - 1)*gap)/2; for (let i = 0; i < (k === 'stripes' ? n : 14); i++) { const x = k === 'stripes' ? x0 + i*(bw + gap) : i*(bw + gap)*1.4 - H; c.beginPath(); c.moveTo(x, H); c.lineTo(x + bw, H); c.lineTo(x + bw - sl, 0); c.lineTo(x - sl, 0); c.closePath(); c.fill(); } }
    else if (k === 'dots') { const r = H*.08; for (let y = r*2; y < H; y += r*4) for (let x = r*2 + (Math.round(y/(r*4)) % 2)*r*2; x < W; x += r*4) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
    else if (k === 'grid') { c.lineWidth = Math.max(2, H*.03); for (let x = 0; x < W; x += H/4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += H/4) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } }
    else if (k === 'waves' || k === 'arcs') { c.lineWidth = Math.max(3, H*.06); for (let i = 0; i < n; i++) { const y = H*(.3 + i*.4/Math.max(1, n - 1)); c.beginPath(); for (let x = 0; x <= W; x += 6) { const yy = k === 'waves' ? y + Math.sin(x/W*Math.PI*4)*H*.08 : y + (1 - Math.cos(x/W*Math.PI*2))*H*.12; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); } }
    else if (k === 'chevron') { c.lineWidth = Math.max(4, H*.1); for (let i = 0; i < n; i++) { const x = W*.3 + i*H*.45; c.beginPath(); c.moveTo(x, H*.15); c.lineTo(x + H*.35, H*.5); c.lineTo(x, H*.85); c.stroke(); } }
  }
  function logoDraw(c, W, H, bg, fg, img = 'mark') {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); } else c.clearRect(0, 0, W, H);
    const m = img === 'lockup' ? lockImg(fg) : SKIN.mark ? SKIN.mark(fg) : lockImg(fg); if (!m || !m.img.complete || !m.img.naturalWidth) return;
    const pad = Math.min(W, H)*.14, bw = W - pad*2, bh = H - pad*2, w = Math.min(bw, bh*m.aspect), h = w/m.aspect; c.drawImage(m.img, (W - w)/2, (H - h)/2, w, h);
  }
  const plane = (g, w, h, draw, {x = 0, y = 0, z = 0, ry = 0, res = 128} = {}) => { const cp = canvasPlane(w, h, draw, {res}); cp.mesh.position.set(x, y, z); cp.mesh.rotation.y = ry; g.add(cp.mesh); return cp.mesh; };

  /* ---------- brandApi: what objects.js may use ---------- */
  const OBJ = new Map(); let BOXES = null;
  const track = (o, w, h, d, ref) => { if (BOXES && !o.rotation.y) BOXES.push({x:o.position.x, y:o.position.y - h/2, z:o.position.z, w, h, d, c:col(ref)}); };
  const api = {
    THREE, palette:P, focus:SKIN.focus,
    mat:(ref, o) => bm(ref, o),
    group:parent => { const g = new THREE.Group(); parent.add(g); return g; },
    box:(g, w, h, d, ref, x = 0, y = 0, z = 0, ry = 0) => { const o = mk(G.box, bm(ref), g); o.scale.set(w, h, d); o.position.set(x, y + h/2, z); o.rotation.y = ry; track(o, w, h, d, ref); return o; },
    cyl:(g, r, h, ref, x = 0, y = 0, z = 0, rTop = null, seg = 18) => { const o = mk(new THREE.CylinderGeometry(rTop ?? r, r, h, seg), bm(ref), g); o.position.set(x, y + h/2, z); return o; },
    sph:(g, r, ref, x = 0, y = 0, z = 0, sy = 1) => { const o = mk(G.sph, bm(ref), g); o.scale.set(2*r, 2*r*sy, 2*r); o.position.set(x, y, z); return o; },
    cone:(g, r, h, ref, x = 0, y = 0, z = 0, seg = 12) => { const o = mk(new THREE.ConeGeometry(r, h, seg), bm(ref), g); o.position.set(x, y + h/2, z); return o; },
    torus:(g, R, t, ref, x = 0, y = 0, z = 0, rx = Math.PI/2) => { const o = mk(new THREE.TorusGeometry(R, t, 8, 32), bm(ref), g); o.position.set(x, y, z); o.rotation.x = rx; return o; },
    extrude:(g, pts, depth, ref, {x = 0, y = 0, z = 0, ry = 0, rx = 0, bevel = 0, curve = 10} = {}) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const geo = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled:bevel > 0, bevelSize:bevel, bevelThickness:bevel, bevelSegments:1, curveSegments:curve}); geo.translate(0, 0, -depth/2); const o = mk(geo, bm(ref), g); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); return o; },
    mesh:(g, geo, ref, {x = 0, y = 0, z = 0, ry = 0} = {}) => { const o = mk(geo, bm(ref), g); o.position.set(x, y, z); o.rotation.y = ry; return o; },
    lathe:(g, pts, ref, {x = 0, y = 0, z = 0, seg = 18} = {}) => { const o = mk(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), bm(ref), g); o.position.set(x, y, z); return o; },
    logo:(g, w, h, {color = P.ink, bg = P.paper, x = 0, y = 0, z = 0, ry = 0, lockup = false} = {}) => { const m = plane(g, w, h, (c, W, H) => logoDraw(c, W, H, col(bg), col(color), lockup ? 'lockup' : 'mark'), {x, y, z, ry}); m.userData.logo = true; return m; },
    motif:(g, w, h, {color = P.ink, bg = P.paper, x = 0, y = 0, z = 0, ry = 0} = {}) => plane(g, w, h, (c, W, H) => motifDraw(c, W, H, col(bg), col(color)), {x, y, z, ry}),
    defObject:(id, spec) => { if (!spec || typeof spec.build !== 'function') throw new Error(`defObject('${id}') needs a build(g, api, opts) function.`); OBJ.set(id, spec); }
  };
  if (B.code) { try { new Function('api', B.code)(api); } catch (e) { rep.errors.push('objects.js: ' + e.message); } }

  /* ---------- library builders the brand book can name as lib:<id> (low-poly, the engine's style) ---------- */
  const LIB = Object.assign(BRAND_LIB, {
    crate:{name:'Branded crate', size:[1.8, .9, 1.34], build:(g, a) => { a.box(g, 1.8, .14, 1.34, 'action'); for (const [w, d, x, z] of [[1.8, .08, 0, .63], [1.8, .08, 0, -.63], [.08, 1.18, .86, 0], [.08, 1.18, -.86, 0]]) a.box(g, w, .76, d, 'action', x, .14, z); a.logo(g, 1.1, .5, {x:0, y:.55, z:.675, color:'paper', bg:'action'}); }},
    pitch:{name:'Football pitch', size:[26, .6, 16], build:(g, a) => { a.box(g, 26, .06, 16, '#5f9e55'); for (let i = 0; i < 6; i++) a.box(g, 26/6 - .02, .012, 15.98, i % 2 ? '#6aa95c' : '#5f9e55', -13 + 26/12 + i*26/6, .06, 0); const L = '#f4f6f7'; for (const z of [-7.6, 7.6]) a.box(g, 25.2, .02, .12, L, 0, .075, z); for (const x of [-12.6, 12.6, 0]) a.box(g, .12, .02, 15.2, L, x, .075, 0); a.torus(g, 2.2, .06, L, 0, .08, 0); for (const s of [-1, 1]) { a.box(g, .1, 1.6, .1, L, s*12.6, .06, -1.8); a.box(g, .1, 1.6, .1, L, s*12.6, .06, 1.8); a.box(g, .1, .1, 3.7, L, s*12.6, 1.61, 0); } }},
    track:{name:'Running track', size:[30, .2, 14], build:(g, a) => { a.box(g, 30, .05, 14, '#c0563b'); a.box(g, 22, .06, 8, '#5f9e55', 0, .01, 0); for (let i = 1; i < 6; i++) { a.box(g, 30, .012, .06, '#f4f6f7', 0, .06, -7 + i*.5); a.box(g, 30, .012, .06, '#f4f6f7', 0, .06, 7 - i*.5); } }},
    floodlight:{name:'Floodlight', size:[2, 14, 2], build:(g, a) => { a.cyl(g, .18, 13, '#8d949b'); a.box(g, 2.2, 1.2, .3, '#3a3f46', 0, 12.6, 0); a.box(g, 2, 1, .06, 'paper', 0, 12.7, .18); }},
    stadium:{name:'Stadium', size:[31, 14, 21], build:(g, a) => { LIB.pitch.build(a.group(g), a); for (const [x, z] of [[-14.6, -9.6], [14.6, -9.6], [-14.6, 9.6], [14.6, 9.6]]) { const f = a.group(g); f.position.set(x, 0, z); f.rotation.y = Math.atan2(-x, -z); LIB.floodlight.build(f, a); } }},
    gasSphere:{name:'Gas sphere', size:[6, 8, 6], build:(g, a) => { for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) a.cyl(g, .16, 4.4, '#8d949b', x, 0, z); a.sph(g, 3, 'paper', 0, 5.4, 0); a.torus(g, 3.02, .08, 'action', 0, 5.4, 0); }},
    flareStack:{name:'Flare stack', size:[2, 16, 2], build:(g, a) => { a.cyl(g, .4, 15, '#9aa1a8', 0, 0, 0, .3); a.cyl(g, .5, .5, 'action', 0, 15, 0); const f = mk(G.cone, glowMat('#ff9a3c', 1.2), g); f.scale.set(.8, 1.8, .8); f.position.y = 16.4; }},
    pipeRack:{name:'Pipe rack', size:[14, 4, 2], build:(g, a) => { for (let x = -6; x <= 6; x += 3) { a.box(g, .2, 3.6, .2, '#7f8287', x, 0, -.8); a.box(g, .2, 3.6, .2, '#7f8287', x, 0, .8); a.box(g, .2, .2, 1.8, '#7f8287', x, 3.4, 0); } for (const [z, r, c] of [[-.5, .22, 'paper'], [0, .18, 'action'], [.5, .22, 'paper']]) { const o = mk(new THREE.CylinderGeometry(r, r, 14, 12), bm(c), g); o.rotation.z = Math.PI/2; o.position.set(0, 3.8, z); } }},
    flag:{name:'Brand flag', size:[2, 7, .2], build:(g, a) => { a.cyl(g, .07, 7, '#c9cdd1'); a.logo(g, 1.9, 1.15, {x:1, y:6.1, z:.03, color:'paper', bg:'action'}); a.box(g, 1.9, 1.15, .02, 'action', 1, 5.525, -.02); }},
    board:{name:'Perimeter board', size:[6, 1, .2], build:(g, a, o = {}) => { a.box(g, 6, .9, .14, '#3a3f46'); if (o.k % 2 && MO.kind !== 'none') a.motif(g, 5.9, .8, {y:.45, z:.08, color:'paper', bg:'ink'}); else a.logo(g, 5.9, .8, {y:.45, z:.08, color:o.k % 2 ? 'paper' : 'ink', bg:o.k % 2 ? 'ink' : 'paper', lockup:true}); }}
  });
  Object.assign(LIB, {
    miniPitch:{name:'Five-a-side pitch', size:[16, 2.4, 10], build:(g, a) => { a.box(g, 16, .06, 10, '#5f9e55'); for (let i = 0; i < 4; i++) a.box(g, 4 - .02, .012, 9.98, i % 2 ? '#6aa95c' : '#5f9e55', -6 + i*4, .06, 0); for (const z of [-4.7, 4.7]) a.box(g, 15.4, .02, .1, '#f4f6f7', 0, .075, z); a.box(g, .1, .02, 9.4, '#f4f6f7', 0, .075, 0); a.torus(g, 1.3, .05, '#f4f6f7', 0, .09, 0); for (const s of [-1, 1]) { a.box(g, .12, 1.4, .12, '#f4f6f7', s*7.8, 0, -1.4); a.box(g, .12, 1.4, .12, '#f4f6f7', s*7.8, 0, 1.4); a.box(g, .12, .12, 2.9, '#f4f6f7', s*7.8, 1.34, 0); } }},
    court:{name:'Basketball court', size:[10, 3.6, 7], build:(g, a) => { a.box(g, 10, .06, 7, '#c0563b'); a.box(g, 9.4, .012, 6.4, '#d9774f', 0, .06, 0); a.torus(g, 1.6, .05, '#f4f6f7', 0, .08, 0); for (const s of [-1, 1]) { a.cyl(g, .1, 3.1, '#3a3f46', s*4.7, 0, 0); a.box(g, .08, 1.1, 1.8, 'paper', s*4.55, 2.7, 0); a.torus(g, .3, .04, 'action', s*4.15, 2.9, 0); } }},
    hurdles:{name:'Sprint lanes', size:[13, 1.2, 4], build:(g, a) => { a.box(g, 13, .05, 4, '#c0563b'); for (let i = 1; i < 4; i++) a.box(g, 12.9, .012, .06, '#f4f6f7', 0, .053, -2 + i); for (let k = 0; k < 4; k++) for (let l = 0; l < 4; l++) { const x = -4.5 + k*3, z = -1.5 + l; a.box(g, .06, .76, .06, '#f4f6f7', x, .055, z - .37); a.box(g, .06, .76, .06, '#f4f6f7', x, .055, z + .37); a.box(g, .05, .14, .9, k % 2 ? 'paper' : 'action', x + .06, .7, z); } }},
    podium:{name:'Winners podium', size:[5, 2.4, 2], build:(g, a) => { a.box(g, 1.6, 1.6, 1.6, 'paper', 0, 0, 0); a.box(g, 1.6, 1.1, 1.6, 'line', -1.62, 0, 0); a.box(g, 1.6, .7, 1.6, 'line', 1.62, 0, 0); a.box(g, 1.62, .1, 1.62, 'action', 0, 1.6, 0); a.cyl(g, .32, .5, '#e2b13c', 0, 1.7, 0, .2, 10); }},
    pumpJack:{name:'Pump jack', size:[7, 4, 2], build:(g, a) => { a.box(g, 6, .3, 1.6, '#55595f'); a.box(g, .3, 2.8, .3, '#3a3f46', 0, .3, 0); const b = a.box(g, 6, .35, .4, 'action', 0, 3.1, 0); b.rotation.z = -.18; a.box(g, 1.2, 1.4, .6, 'ink', -3, 2.2, 0); a.cyl(g, .5, 1, '#8d949b', 2.6, .3, 0); }},
    windTurbine:{name:'Wind turbine', size:[6, 18, 1], build:(g, a) => { a.cyl(g, .3, 15, 'paper', 0, 0, 0, .18); a.box(g, 1.4, .7, .7, 'paper', 0, 15, 0); const blade = G.box.clone().translate(0, .5, 0); for (let k = 0; k < 3; k++) { const bl = a.box(g, .3, 5.6, .1, 'paper', 0, 0, .4); bl.geometry = blade; bl.position.set(0, 15.35, .4); bl.rotation.z = k*2.094; } }},
    solarArray:{name:'Solar array', size:[10, 1.6, 5], build:(g, a) => { for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const p = a.box(g, 2.2, .08, 2, '#1d3a5e', -3.6 + c*2.4, .9, -1.2 + r*2.4); p.rotation.x = -.35; a.box(g, .1, .9, .1, '#8d949b', -3.6 + c*2.4, 0, -1.2 + r*2.4); } }},
    containerStack:{name:'Shipping containers', size:[7, 5, 3], build:(g, a) => { const cs = ['action', 'ink', 'line', 'action']; [[0, 0], [0, 2.5], [-.3, 0, 2.7]].forEach(([x, y, z = 0], i) => { a.box(g, 6, 2.45, 2.4, cs[i], x, y, z); for (let u = -2.6; u <= 2.6; u += .5) a.box(g, .06, 2.2, 2.46, '#00000022', x + u, y + .12, z); }); }},
    forklift:{name:'Forklift', size:[3, 2.6, 1.6], build:(g, a) => { a.box(g, 1.8, .9, 1.3, 'action', 0, .3, 0); a.box(g, 1.2, 1.3, 1.2, '#2c3036', -.2, 1.2, 0); for (const [x, z] of [[-.6, .7], [.6, .7], [-.6, -.7], [.6, -.7]]) a.cyl(g, .3, .25, '#1d2024', x, .05, z); a.box(g, .12, 2.2, 1, '#55595f', 1.05, 0, 0); a.box(g, 1, .08, .9, '#8d949b', 1.6, .2, 0); a.box(g, .9, .5, .9, '#d9b98a', 1.6, .28, 0); }},
    kiosk:{name:'Store kiosk', size:[4, 3.4, 3], build:(g, a) => { a.box(g, 3.6, 2.4, 2.6, 'paper'); a.box(g, 3.9, .3, 2.9, 'action', 0, 2.4, 0); a.box(g, 3, 1.1, .1, '#9fc1e6', 0, 1, 1.32); a.box(g, 3.6, .6, .5, 'ink', 0, 2.75, 1.2); }},
    cartRow:{name:'Shopping carts', size:[5, 1.2, 1], build:(g, a) => { for (let k = 0; k < 5; k++) { const x = -2 + k*.9; a.box(g, .7, .5, .55, '#c9cdd1', x, .45, 0); a.box(g, .05, .4, .55, 'action', x - .35, .95, 0); for (const z of [-.22, .22]) a.cyl(g, .07, .06, '#1d2024', x, 0, z); } }},
    vault:{name:'Vault door', size:[4, 4, 1], build:(g, a) => { a.box(g, 3.8, 3.8, .7, '#55595f'); a.cyl(g, 1.5, .35, '#c9cdd1', 0, 1.9, .3).rotation.x = Math.PI/2; a.torus(g, 1.2, .08, 'action', 0, 1.9, .5, 0); for (let k = 0; k < 4; k++) { const s = a.box(g, .14, 1.3, .14, '#8d949b', 0, 1.25, .62); s.rotation.z = k*Math.PI/4; } }},
    coinStack:{name:'Coin stacks', size:[3, 2, 2], build:(g, a) => { [[-.9, 0, 6], [0, .4, 9], [.9, -.2, 4]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) a.cyl(g, .42, .16, '#e2b13c', x, i*.17, z, null, 16); }); }},
    ambulance:{name:'Ambulance', size:[5, 2.6, 2.2], build:(g, a) => { a.box(g, 4.6, 2, 2, 'paper', 0, .4, 0); a.box(g, 4.62, .3, 2.02, 'action', 0, 1, 0); a.box(g, 1.1, .2, .4, '#e0645a', -1.2, 2.4, 0); for (const [x, z] of [[-1.5, 1], [1.5, 1], [-1.5, -1], [1.5, -1]]) a.cyl(g, .38, .3, '#1d2024', x, .05, z); }},
    crossSign:{name:'Medical cross', size:[2, 5, .4], build:(g, a) => { a.cyl(g, .1, 3, '#8d949b'); a.box(g, 1.6, .5, .25, 'action', 0, 3.4, 0); a.box(g, .5, 1.6, .25, 'action', 0, 2.85, 0); }},
    carTurntable:{name:'Car on a turntable', size:[6, 2, 6], build:(g, a) => { a.cyl(g, 3, .2, '#3a3f46', 0, 0, 0, null, 32); a.torus(g, 3, .05, 'action', 0, .21, 0); a.box(g, 4.2, .8, 1.8, 'action', 0, .5, 0); a.box(g, 2.2, .6, 1.6, '#9fc1e6', -.2, 1.3, 0); for (const [x, z] of [[-1.4, .9], [1.4, .9], [-1.4, -.9], [1.4, -.9]]) a.cyl(g, .36, .3, '#1d2024', x, .25, z); }},
    charger:{name:'Charging posts', size:[4, 2, 1], build:(g, a) => { for (const x of [-1.4, 0, 1.4]) { a.box(g, .6, 1.8, .4, 'paper', x, 0, 0); a.box(g, .4, .4, .05, '#16b096', x, 1.2, .21); } }},
    antennaMast:{name:'Antenna mast', size:[3, 16, 3], build:(g, a) => { for (const [x, z] of [[-1, -1], [1, -1], [0, 1]]) { const l = a.box(g, .14, 15, .14, '#8d949b', x*.5, 0, z*.5); } a.box(g, 1.4, .3, 1.4, '#8d949b', 0, 15, 0); for (let k = 0; k < 3; k++) { const p = a.box(g, .3, 1.4, .1, 'paper', Math.cos(k*2.1)*.6, 13.4, Math.sin(k*2.1)*.6); p.rotation.y = -k*2.1; } }},
    dish:{name:'Satellite dish', size:[4, 4, 4], build:(g, a) => { a.cyl(g, .25, 1.6, '#8d949b'); const d = a.cyl(g, 1.8, .3, 'paper', 0, 2, 0, .6, 24); d.rotation.x = -.7; a.cyl(g, .08, 1.2, '#55595f', 0, 2.3, .6); }},
    silo:{name:'Grain silos', size:[6, 9, 3], build:(g, a) => { for (const x of [-1.6, 1.6]) { a.cyl(g, 1.4, 7, '#d9dde1', x, 0, 0); a.cone(g, 1.5, 1.4, 'action', x, 7, 0, 16); } }},
    tractor:{name:'Tractor', size:[4, 2.8, 2.2], build:(g, a) => { a.box(g, 2.6, 1, 1.4, 'action', 0, .8, 0); a.box(g, 1.2, 1.2, 1.3, '#9fc1e6', -.6, 1.8, 0); for (const s of [-1, 1]) { a.cyl(g, .8, .5, '#1d2024', -.8, .02, s*.95).rotation.x = Math.PI/2; a.cyl(g, .45, .35, '#1d2024', 1, .02, s*.85).rotation.x = Math.PI/2; } }}
  });
  const WORLD = {sport:['miniPitch', 'court', 'hurdles', 'podium'], energy:['gasSphere', 'pumpJack', 'flareStack', 'windTurbine', 'pipeRack'], logistics:['containerStack', 'forklift', 'crate', 'crate'], retail:['kiosk', 'cartRow', 'containerStack'], finance:['vault', 'coinStack'], health:['ambulance', 'crossSign'], automotive:['carTurntable', 'charger'], telecom:['antennaMast', 'dish'], agri:['silo', 'tractor'], tech:['solarArray', 'antennaMast'], generic:[]};
  /* the client's domain picks a world when the brand book names none (or names "generic") */
  const DOMAIN = [[/sport|athlet|footwear|apparel|football|fitness/i, 'sport'], [/oil|gas|energy|petro|power|utility|nuclear|renewable/i, 'energy'], [/logistic|shipping|freight|courier|transport|port\b/i, 'logistics'], [/retail|grocery|store|e-?commerce|fashion|consumer/i, 'retail'], [/bank|insur|financ|payment|fintech|invest|capital/i, 'finance'], [/health|pharma|medic|hospital|clinic|bio/i, 'health'], [/auto|car\b|vehicle|motor|mobility/i, 'automotive'], [/telecom|mobile|network|wireless/i, 'telecom'], [/agri|farm|food|beverage|dairy/i, 'agri'], [/software|tech|cloud|saas|digital|platform/i, 'tech']];
  const worldOf = () => { const p = B.world && B.world.preset; if (p && WORLD[p] && p !== 'generic') return p; const t = [B.client && B.client.industry, B.client && B.client.makes, B.client && B.client.name].filter(Boolean).join(' '); const hit = DOMAIN.find(([rx]) => rx.test(t)); return hit ? hit[1] : 'generic'; };

  /* ---------- build one object, measured and linted ---------- */
  function spec(id) { const s = String(id || ''); if (s.startsWith('lib:')) return LIB[s.slice(4)]; if (s.startsWith('objects.js:')) return OBJ.get(s.slice(11)); return OBJ.get(s) || LIB[s]; }
  function buildObj(id, parent, opts = {}) {
    const S = spec(id), out = {id, tris:0, bbox:null, error:null, zfight:0};
    if (!S) { out.error = `no builder for ${id}`; return {g:null, out}; }
    const g = new THREE.Group(); BOXES = [];
    try { S.build(g, api, opts); } catch (e) { out.error = e.message; }
    const bx = BOXES; BOXES = null;
    for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i], b = bx[j]; if (a.c === b.c) continue;
      const ext = q => [[q.x - q.w/2, q.x + q.w/2], [q.y, q.y + q.h], [q.z - q.d/2, q.z + q.d/2]], A = ext(a), Bq = ext(b);
      for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) if (!(ax === 1 && s === 0) && Math.abs(A[ax][s] - Bq[ax][s]) < 1e-3) { const o1 = (ax + 1) % 3, o2 = (ax + 2) % 3; if (Math.min(A[o1][1], Bq[o1][1]) - Math.max(A[o1][0], Bq[o1][0]) > 1e-3 && Math.min(A[o2][1], Bq[o2][1]) - Math.max(A[o2][0], Bq[o2][0]) > 1e-3) out.zfight++; } }
    g.traverse(o => { if (o.isMesh && o.geometry) out.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count)/3; });
    const bb = new THREE.Box3().setFromObject(g); out.bbox = bb.isEmpty() ? null : [bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z].map(v => +v.toFixed(2));
    if (parent) parent.add(g); return {g, out};
  }
  const fitTo = (g, size) => { const bb = new THREE.Box3().setFromObject(g), s = bb.getSize(new THREE.Vector3()); const k = size / Math.max(s.x, s.y, s.z, 1e-3); g.scale.setScalar(k); return k; };
  const note = (out, slot, placed) => { out.slot = slot; out.placed = placed; rep.objects.push(out); if (out.error) rep.errors.push(`${out.id}: ${out.error}`); if (out.tris > 3000) rep.warnings.push(`${out.id}: ${Math.round(out.tris)} triangles (budget 3000)`); if (out.zfight) rep.warnings.push(`${out.id}: ${out.zfight} coplanar faces (z-fight)`); rep.placed[slot] = (rep.placed[slot] || 0) + (placed ? 1 : 0); };
  const objs = (B.objects || []).filter(o => o && o.id);
  const bySlot = slot => objs.filter(o => (o.slots || []).includes(slot));
  const builderOf = o => o.builder || o.id;

  /* ---------- the work item rides in the client's package ---------- */
  const itemO = bySlot('item')[0], itemB = itemO ? builderOf(itemO) : 'lib:crate', itemS = spec(itemB);
  if (itemS && itemS.parts) {
    HOOKS.item = {tray:rootG => { const {g, out} = buildObj(itemB, rootG, {part:'tray'}); if (out.error) rep.errors.push(`${itemB}: ${out.error}`); },
      wrap:(g, y) => { const {g:lid} = buildObj(itemB, g, {part:'lid', h:y + .12}); if (lid) lid.position.y = -y + .14; }};
  } else {
    HOOKS.item = {
      tray:rootG => { const a = api; a.box(rootG, 1.8, .14, 1.34, 'action'); for (const [w, d, x, z] of [[1.8, .06, 0, .64], [1.8, .06, 0, -.64], [.06, 1.22, .87, 0], [.06, 1.22, -.87, 0]]) a.box(rootG, w, .3, d, 'action', x, .14, z); a.box(rootG, 1.83, .05, 1.37, 'focus', 0, .3, 0); a.logo(rootG, .9, .26, {x:0, y:.27, z:.676, color:'paper', bg:'action'}); },
      wrap:(g, y) => { const H = y + .12, m = new THREE.MeshStandardMaterial({color:col('action'), roughness:.7, transparent:true, opacity:.94}), lid = mk(G.box, m, g); lid.scale.set(1.86, H, 1.4); lid.position.y = H/2 - y + .14; const band = mk(G.box, glowMat(SKIN.focus, .35), g); band.scale.set(1.9, .08, 1.44); band.position.y = -y + .14 + H*.62; for (const s of [-1, 1]) api.logo(g, 1.1, Math.min(.5, H*.5), {x:0, y:-y + .14 + H*.32, z:s*.705, ry:s > 0 ? 0 : Math.PI, color:'paper', bg:'action'}); }
    };
  }

  /* ---------- slots: yard and landmark outside the camera corridor, boards along the front road ---------- */
  HOOKS.fill.push((R, K, free) => { /* free is narrowed to the site below */
    const pick = (cands, rx, rz) => { for (const [x, z] of cands) if (free(x, z, rx, rz)) return [x, z]; return null; };
    const grid = (x0, x1, z0, z1, st) => { const out = []; for (let z = z0; z <= z1; z += st) for (let x = x0; x <= x1; x += st) out.push([x, z]); return out; };
    // the south yard lies beyond the front road: wide shots see it, station shots look the other way (the corridor stays clear)
    const south = grid(-86, 86, 74, 90, 2).sort((a, b) => Math.abs(a[0] + 18) - Math.abs(b[0] + 18) || a[1] - b[1]);
    /* wide shots see the front and the sides of the site best: low objects try there first, then behind the line */
    const near = [...grid(-72, 72, 18, 52, 2), ...grid(-72, -60, -16, 16, 2), ...grid(60, 72, -16, 16, 2)].sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]) || b[1] - a[1]);
    const north = [...near, ...grid(-72, 72, -52, -18, 2).sort((a, b) => Math.hypot(a[0], a[1]*.6) - Math.hypot(b[0], b[1]*.6))];
    /* inside the fence (x ±77, z ±56) or the south island (z 72–92); never on the line and its belt */
    const inZone = (x, z, rx, rz) => ((x - rx > -76 && x + rx < 76 && z - rz > -55 && z + rz < 55) || (x - rx > -90 && x + rx < 90 && z - rz > 72 && z + rz < 93)) && !(x + rx > -72 && x - rx < 78 && z + rz > -17 && z - rz < 11);
    const free0 = free; free = (x, z, rx, rz) => inZone(x, z, rx, rz) && free0(x, z, rx, rz);
    // place g on free ground: full size first, then turned a quarter, then a little smaller (never below 60 %)
    const settle = (g, cands, pad) => { const s = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()), k0 = g.scale.x;
      for (const k of [1, .8, .65, .5]) for (const turn of [0, 1]) { const rx = (turn ? s.z : s.x)*k/2 + pad, rz = (turn ? s.x : s.z)*k/2 + pad, at = pick(cands, rx, rz); if (at) { g.scale.setScalar(k0*k); g.rotation.y = turn ? Math.PI/2 : 0; g.position.set(at[0], 0, at[1]); return at; } }
      return null; };
    // the landmark: one sculpture of the client's best object on a plinth, in the south yard where every wide shot sees it
    const lm = bySlot('landmark')[0];
    for (const o of (lm ? [lm] : [])) { const {g, out} = buildObj(builderOf(o), null); let ok = false; if (g) { fitTo(g, o.size && o.size[0] ? Math.max(...o.size) : 15); const at = pick(south, 7, 7) || pick(north, 7, 7); if (at) { const base = new THREE.Group(); base.position.set(at[0], 0, at[1]); api.box(base, 11, .8, 11, 'ink'); api.box(base, 11.3, .1, 11.3, 'hero', 0, .02, 0); g.position.y = .8; g.rotation.y = -.75; base.add(g); R.scene.add(base); ok = true; out.at = at; } } note(out, 'landmark', ok); }
    // central courtyard brand centerpiece (< 3.8 m tall, right in the open plaza at R.courtyardAt so every plant shot feels bespoke!)
    const plazaObj = lm || bySlot('yard')[0] || objs[0];
    if (R.courtyardAt && plazaObj) {
      const {g:cg} = buildObj(builderOf(plazaObj), null);
      if (cg) {
        fitTo(cg, 3.3);
        const hub = new THREE.Group(); hub.position.set(R.courtyardAt[0], 0, R.courtyardAt[1]);
        api.cyl(hub, 2.9, .26, 'ink', 0, 0, 0, 2.75, 32);
        api.cyl(hub, 2.96, .06, 'hero', 0, .2, 0, 2.96, 32);
        cg.position.y = .28; cg.rotation.y = -.55; hub.add(cg);
        if (LOGO.mark || LOGO.lockup) {
          api.box(hub, 2.6, .66, .16, 'ink', 0, .16, 3.05);
          api.logo(hub, 2.35, .52, {x:0, y:.5, z:3.14, color:'paper', bg:'ink', lockup:true});
        }
        R.scene.add(hub); R.courtyardG = hub; R.hasCourtyardBrand = true;
        rep.placed.courtyard = 1;
      }
    }
    // the world and yard objects: outside the camera corridor, in free yard space
    const wl = WORLD[worldOf()] || [], world = [...wl, ...wl.slice(0, 2)].map(id => ({id, builder:'lib:' + id})).concat(bySlot('yard'));
    for (const o of world.slice(0, 9)) { const {g, out} = buildObj(builderOf(o), null); let ok = false; const lib = !!LIB[String(builderOf(o)).replace('lib:', '')];
      if (g) { if (!lib) fitTo(g, 3.2); const tall = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).y > 6, back = north.filter(p => p[1] < -18); const at = tall ? settle(g, back, .8) : lib ? settle(g, north, .8) || settle(g, south, .8) : settle(g, south, .8) || settle(g, north, .8); if (at) { R.scene.add(g); ok = true; out.at = at; } } note(out, 'yard', ok); }
    // perimeter boards: low (0.9 m), along the road in front of the plant, logo and motif in turn
    let k = 0; for (let x = -74; x <= 74; x += 7) if (free0(x, 55.2, 3.1, .3)) { const {g} = buildObj('lib:board', null, {k:k++}); if (g) { g.position.set(x, 0, 55.2); R.scene.add(g); } }
    rep.placed.boards = k;
  });
  // cargo and flags at the dock: the client's products stacked beside the truck, two brand flags
  HOOKS.dock.push((R, ship, g) => {
    const cargo = bySlot('cargo')[0]; let n = 0;
    if (cargo) for (const [dx, dz, y] of [[5.2, 6.4, 0], [6.6, 6.4, 0], [5.9, 6.4, .62], [5.2, 7.7, 0]]) { const {g:o, out} = buildObj(builderOf(cargo), null); if (!o) { note(out, 'cargo', false); break; } fitTo(o, .9); o.position.set(dx, y, CHZ + dz); g.add(o); if (!n++) note(out, 'cargo', true); }
    for (const dx of [-7.4, -5.4]) { const {g:f} = buildObj('lib:flag', null); if (f) { f.position.set(dx, 0, CHZ + 8.6); g.add(f); } }
    if (ship.truck && (LOGO.mark || LOGO.lockup)) api.logo(ship.truck, 3.4, 1.2, {x:-1.5, y:1.75, z:1.262, ry:0, color:'paper', bg:'action', lockup:true});
  });
  HOOKS.plant.push((R, LN) => {
    if (!SKIN.markIf) return;
    const roots = new Set([...Object.values(R.B || {}), LN && LN.ship && LN.ship.truck].filter(Boolean)), rootOf = m => { for (let o = m; o; o = o.parent) if (roots.has(o)) return o; return null; }, seen = new Set();
    R.scene.traverse(o => { if (o.userData && o.userData.logo) { const r = rootOf(o); if (r) seen.add(r); } });
    for (const s of signs) { if (!s.mesh || !s.text || s.noMark) continue; const t = s.text(); if (!t || !SKIN.markIf(t)) continue; const r = rootOf(s.mesh); if (!r) continue; if (!seen.has(r)) { seen.add(r); continue; }
      const r0 = s.redraw; s.noMark = true; s.redraw = (...a) => { const f = SKIN.markIf; SKIN.markIf = () => false; try { r0(...a); } finally { SKIN.markIf = f; } }; s.redraw(); }
  });
  HOOKS.plant.push(() => { rep.signs = SKIN.markIf ? signs.filter(s => s.text && !s.noMark && SKIN.markIf(s.text())).length : 0; });
  // the brand's type can run longer than the default: the deck's fitCard zooms an overflowing card for every tour
  // the gallery shows the package and every object of the brand
  HOOKS.gallery.push([`Brand · package (${itemO ? itemO.name || itemO.id : 'crate'})`, g => { const it = makeItem(); it.set([{kind:'intake', actor:'human'}, {kind:'build', actor:'agent'}, {kind:'test', actor:'agent'}, {kind:'output', actor:'system'}]); it.root.scale.setScalar(2.2); g.add(it.root); }]);
  for (const o of objs.filter(o => !(o.slots || []).every(s => s === 'item'))) HOOKS.gallery.push([`Brand · ${o.name || o.id}`, g => { const {g:x, out} = buildObj(builderOf(o), g); if (x) fitTo(x, 5); if (!rep.objects.some(r => r.id === out.id && r.slot === 'gallery')) note(out, 'gallery', !!x); }]);
})();
