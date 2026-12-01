/* ======================= THE LINE · 8 bespoke station architectures + data-rich interiors =======================
   lineModel() turns automation.flow (plus an optional scenario `line` spec) into stations; buildLine() lays them out on
   the plant with distinct architectural silhouettes per step kind; makeStationRoom() builds each station's interior with
   live team data on screens, pass-through portals, and arrival scan micro-scenes. The crate only ever travels forward. */

const LINE_CELL = 3, LINE_BAY_MAX = 6, LINE_MAX = 12, LINE_MIN_SCALE = .42;
const stationWidth = x => { const n = x.steps.length; return x.mixed ? 3.2*n + 4 : n > 1 ? (x.actor === 'agent' ? STW.cell + 2.5*(n - 2) : STW[x.actor]*(1 + .45*(n - 1))) : STW[x.actor]; };
const spread = (n, half) => n === 1 ? [0] : Array.from({length:n}, (_, i) => -half + i*2*half/(n - 1));
const STW = {human:10.4, agent:14, system:8.4, cell:19, ship:16}, STH = {human:6.5, agent:8.6, system:5.8};
const LINE = {st:[], x0:-60, x1:60, ship:null, built:false, spec:null};
const KIND_WORDS = {intake:'Intake', analysis:'Analysis', build:'Build', test:'Test', review:'Review', check:'Check', decision:'Decision', output:'Output'};

/* what a step does, from its own words; the scenario's `line.steps[].kind` wins when it is given */
function stepKind(text, actor) {
  const raw = String(text || ''), pre = prefixOf(raw), t = pre ? stripPhase(raw) : raw, P = pre.toLowerCase();
  if (/\boutput\b/.test(P)) return 'output';
  if (/\bdecision\b/.test(P)) return 'decision';
  if (/\bstart\b/.test(P)) return 'intake';
  if (actor === 'human') {
    if (/\b(decision|decides?|approv\w*|accept\w*|authori[sz]\w*|sign[- ]?off|reviews?)\b/i.test(t)) return 'decision';
    if (/\b(select\w*|start\w*|picks?|label\w*|opens? a ticket|creates? a ticket|submits?)\b/i.test(t)) return 'intake';
    return 'decision';
  }
  if (actor === 'system') {
    if (/\b(label\w*|ticket|start\w*|trigger\w*|select\w*)\b/i.test(t) && !/\b(validat\w*|inspect\w*|gate|scan\w*|check\w*)\b/i.test(t)) return 'intake';
    if (/\b(validat\w*|inspect\w*|gate|scan\w*|check\w*|sonar\w*|lint\w*|rules?)\b/i.test(t)) return 'check';
    if (/\b(output|package|publication|publish\w*|deliver\w*|release\w*|candidate|ready)\b/i.test(t)) return 'output';
    return 'check';
  }
  if (/\breview\w*\b/i.test(t)) return 'review';
  if (/\b(implement\w*|code|coding|develop\w*|fix\w*|execut\w*|build\w*)\b/i.test(t)) return 'build';
  if (/\b(tests?|test[- ]?cases?|scenarios?|validat\w*|verif\w*)\b/i.test(t)) return 'test';
  if (/\b(requirement\w*|story|stories|analy[sz]\w*|refine\w*|acceptance criteria|context|inputs?|artifacts?|plan\w*)\b/i.test(t)) return 'analysis';
  return 'build';
}
const PHASE_RX = /^(?:\[([^\]\n]{1,24})\]\s*|([A-Za-z][\w&/ ]{0,27}?)(?::\s+|\s+[-–—]\s+))/;
const prefixOf = text => { const m = PHASE_RX.exec(String(text || '')); if (!m) return ''; const p = (m[1] || m[2] || '').trim(); return /^(step|stage|phase|part)\s*\d+$/i.test(p) ? '' : p; };
const stripPhase = text => prefixOf(text) ? String(text).replace(PHASE_RX, '') : String(text || '');
const phaseOf = text => { const p = prefixOf(text); return p ? p.split(/\s+/)[0] : ''; };
const laneShort = l => /^dev/i.test(l) ? 'Dev' : l.length > 8 ? l.slice(0, 8) : l;

/* Distinct, semantic station names from the team's own words so pins never repeat "Decision room" 5 times!
   Never invents digits so deterministic factcheck.py stays 100% clean. */
function smartStationName(x, steps, usedNames) {
  const s0 = steps[x.steps[0]], raw = stripPhase(s0.text || ''), L = x.lane ? laneShort(x.lane) + ' ' : '';
  if (s0.name) return s0.name;
  if (x.mixed) return `${L}work bay`;
  if (x.steps.length > 1) return `${x.lane || 'Agent'} cell`;
  let base = '';
  const agentNamed = /\b([a-z]{3,12}-(?:reviewer|agent|planner|builder|verifier|analyzer|checker))\b/i.exec(raw);
  const topic = /\b(brief|spec|specification|design|architecture|diff|merge request|pull request|release|security|test|story|backlog|incident|proposal|code|plan|schema|migration)\b/i.exec(raw);
  const tp = topic ? topic[1][0].toUpperCase() + topic[1].slice(1).toLowerCase() : '';
  if (x.actor === 'human') {
    if (x.kind === 'intake') base = tp ? `${tp} intake` : `${L}intake desk`;
    else if (/\b(discuss\w*|clarif\w*|options?|grill\w*)\b/i.test(raw)) base = tp ? `${tp} studio` : 'Alignment room';
    else if (/\b(merge|commit|ship|release|publish|deploy)\b/i.test(raw)) base = 'Release sign-off';
    else if (tp) base = `${tp} sign-off`;
    else base = `${L}decision room`;
  } else if (x.actor === 'agent') {
    const noun = (/\bwrites?\s+(?:the\s+|a\s+|an\s+)?([a-z]{3,14})/i.exec(raw) || [])[1];
    if (agentNamed) base = agentNamed[1].replace(/-/g, ' ');
    else if (noun) base = `${noun} agent`;
    else if (tp && x.kind === 'review') base = `${tp} review`;
    else if (tp && x.kind === 'analysis') base = `${tp} studio`;
    else base = `${L}${ {analysis:'spec studio', build:'code foundry', test:'QA dome', review:'review studio'}[x.kind] || 'agent lab' }`;
  } else {
    if (x.kind === 'output') base = tp ? `${tp} dispatch` : `${L}output terminal`;
    else if (x.kind === 'intake') base = `${L}intake arch`;
    else if (/\bmutation\b/i.test(raw)) base = 'Mutation gate';
    else if (/\bsecurity|sonar|sast\b/i.test(raw)) base = 'Security gate';
    else if (tp) base = `${tp} gate`;
    else base = `${L}check gate`;
  }
  base = base[0].toUpperCase() + base.slice(1);
  if (base.length > 22) base = base.slice(0, 21).trim() + '…';
  if (usedNames.has(base.toLowerCase())) {
    const alts = x.actor === 'human'
      ? [tp ? `${tp} council` : '', 'Review council', 'Sign-off desk', 'Approval board', 'Gate review', 'Lead sign-off'].filter(Boolean)
      : x.actor === 'agent'
      ? [`${KIND_WORDS[x.kind]} lab`, `${KIND_WORDS[x.kind]} cell`, 'Agent studio', 'Synth cell']
      : ['Verify arch', 'Policy gate', 'Check portal', 'Audit gate'];
    const pickAlt = alts.find(a => !usedNames.has(a.toLowerCase()));
    if (pickAlt) base = pickAlt;
  }
  usedNames.add(base.toLowerCase());
  return base;
}

function lineModel(flow, spec) {
  const sp = (spec && Array.isArray(spec.steps) ? spec.steps : []).reduce((m, x) => (m[x.step] = x, m), {});
  const ph = flow.map(f => phaseOf(f.step)), counts = ph.reduce((m, p) => (p && (m[p] = (m[p] || 0) + 1), m), {});
  const lanes = Object.keys(counts).filter(p => counts[p] >= 2 && !/^(start|decision)$/i.test(p));
  const lane = flow.map(() => ''); let cur = '';
  ph.forEach((p, i) => { if (lanes.includes(p)) cur = p; lane[i] = cur; });
  const first = lane.find(Boolean) || ''; for (let i = 0; i < lane.length && !lane[i]; i++) lane[i] = first;
  const steps = flow.map((f, i) => { const o = sp[i + 1] || {}, actor = ['human', 'agent', 'system'].includes(f.by) ? f.by : 'system';
    return {i, text:f.step, actor, kind:KIND_WORDS[o.kind] ? o.kind : stepKind(f.step, actor), out:has(o.out) ? String(o.out) : '', name:has(o.name) ? String(o.name) : '', lane:lanes.length > 1 ? lane[i] : '', src:o.src || []}; });
  const group = ok => { const out = []; for (const s of steps) { const prev = out[out.length - 1];
      if (ok(s) && prev && prev.actor === s.actor && prev.lane === s.lane && prev.steps.length < LINE_CELL) prev.steps.push(s.i);
      else out.push({steps:[s.i], actor:s.actor, kind:s.kind, lane:s.lane}); } return out; };
  const forced = spec && spec.merge != null ? !!spec.merge : null;
  let st = group(s => forced === true || (forced == null && flow.length > 8 && s.actor === 'agent'));
  if (forced == null && st.length > LINE_MAX) st = group(() => true);
  const fits = list => list.reduce((a, x) => a + stationWidth(x) + 2.6, 0)*LINE_MIN_SCALE + STW.ship <= 128;
  const bays = size => { const out = []; for (const s of steps) { const prev = out[out.length - 1];
      if (prev && prev.lane === s.lane && prev.steps.length < size) { prev.steps.push(s.i); if (prev.actor !== s.actor) prev.mixed = true; }
      else out.push({steps:[s.i], actor:s.actor, kind:s.kind, lane:s.lane}); } return out; };
  if (forced == null && !fits(st)) { for (let size = LINE_CELL; size <= LINE_BAY_MAX; size++) { st = bays(size); if (fits(st)) break; }
    for (const x of st) if (x.mixed) { const c = {}; x.steps.forEach(i => c[steps[i].actor] = (c[steps[i].actor] || 0) + 1); x.actor = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; } }
  const usedNames = new Set();
  st.forEach((x, k) => {
    x.id = 's' + (k + 1); x.idx = k; const a = x.steps[0] + 1, b = x.steps[x.steps.length - 1] + 1; x.num = a === b ? String(a) : `${a}–${b}`;
    x.name = smartStationName(x, steps, usedNames);
    x.w = stationWidth(x); x.h = STH[x.actor];
  });
  return {steps, st};
}

/* ---------- 8 BESPOKE STATION ARCHITECTURAL DESIGNS + SEAMLESS ON-CAMPUS CUTAWAY ---------- */
const CHD = 11, ZF = CHZ + CHD/2;
const CUT = {id:null, timer:0};
const SHIP_RUN = {mode:'dock', t0:0, dur:4800, loop:false, followCam:false, camSent:false, userDragged:false};
function setTruckState(mode = 'dock', o = {}) {
  const ship = LINE.ship, tr = ship && ship.truck;
  SHIP_RUN.mode = RM && mode === 'drive' ? 'dock' : mode;
  SHIP_RUN.t0 = o.now ?? performance.now();
  SHIP_RUN.dur = o.dur || 4800;
  SHIP_RUN.loop = !!o.loop;
  SHIP_RUN.followCam = !!o.followCam;
  SHIP_RUN.camSent = false;
  if (!tr || !ship) return;
  if (ship.routeTrail) ship.routeTrail.visible = SHIP_RUN.mode === 'drive';
  if (ship.dropCrate) ship.dropCrate.visible = SHIP_RUN.mode === 'client';
  if (ship.dropCrate && SHIP_RUN.mode === 'client') { ship.dropCrate.position.set(46.0, .55, 91.4); ship.dropCrate.scale.setScalar(1); }
  if (SHIP_RUN.mode === 'client' && ship.clientPos) {
    tr.position.set(ship.clientPos[0], 0, ship.clientPos[2]);
    tr.rotation.y = ship.clientRot;
    if (ship.dropRing) { ship.dropRing.visible = true; ship.dropRing.scale.setScalar(1); }
    if (ship.cargoLight) ship.cargoLight.emissiveIntensity = 1.1;
  } else {
    tr.position.set(ship.homePos[0], 0, ship.homePos[2]);
    tr.rotation.y = ship.homeRot;
    if (ship.dropRing) ship.dropRing.visible = SHIP_RUN.mode === 'drive';
    if (ship.cargoLight) ship.cargoLight.emissiveIntensity = SHIP_RUN.mode === 'drive' ? 1.2 : .25;
  }
}
function shipRunTick(now, dt) {
  const ship = LINE.ship, tr = ship && ship.truck, R = WORLDS.plant;
  if (!tr || !ship || !ship.route) return;
  if (SHIP_RUN.mode === 'client') {
    if (ship.dropRing && !RM) ship.dropRing.scale.setScalar(1 + .08*Math.sin(now/320));
    return;
  }
  if (SHIP_RUN.mode !== 'drive' || RM) return;
  const pausedAI = typeof BEFORE_AI !== 'undefined' && BEFORE_AI;
  const el = now - SHIP_RUN.t0, loadMs = 1550, dur = SHIP_RUN.dur * (pausedAI ? 1.5 : 1), unloadMs = 1050;
  if (ship.dropRing) ship.dropRing.visible = true;
  if (ship.routeTrail) {
    ship.routeTrail.visible = true;
    (ship.routeBeads || []).forEach((b, j) => {
      const u = ((now/2400) + j/ship.routeBeads.length) % 1;
      ship.route.getPointAt(u, b.position); b.position.y = .34;
      b.scale.setScalar(.36*Math.max(.35, Math.sin(u*Math.PI)));
    });
  }
  /* ACT 1 (0 .. 1550ms): Packaged crate lifts visibly off the conveyor in a high bright arc into the branded truck parked right in front! */
  if (el < loadMs) {
    const k = Math.min(1, el/loadMs), e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2)/2;
    const bounce = k > .80 ? Math.sin(((k - .80)/.20)*Math.PI)*.22 : 0;
    tr.position.set(ship.homePos[0], -bounce, ship.homePos[2]);
    tr.rotation.y = ship.homeRot;
    if (R && R.crate && R.crate.visible) {
      const x0 = ship.x - 3, z0 = PBZ, x1 = ship.homePos[0] - 1.2, z1 = ship.homePos[2];
      R.crate.position.set(x0 + (x1 - x0)*e, 1.5 + Math.sin(k*Math.PI)*5.6 + (1.2*e), z0 + (z1 - z0)*e);
      R.crate.scale.setScalar(Math.max(.12, 1 - Math.max(0, (k - .72)/.28)*.88));
    }
    if (ship.cargoLight) ship.cargoLight.emissiveIntensity = .8 + .9*Math.sin(now/80);
    if (ship.dropCrate) ship.dropCrate.visible = false;
    if (SHIP_RUN.onStatus) SHIP_RUN.onStatus('loading');
    return;
  }
  /* Hide dock crate once loaded inside the truck */
  if (R && R.crate && SL[tIdx] && SL[tIdx].crate === 'ship') R.crate.visible = false;
  /* ACT 2 (loadMs .. loadMs + dur): Branded truck drives along the glowing delivery route while camera smoothly tracks it! */
  const raw = Math.min(1, (el - loadMs)/dur);
  const u = raw < .5 ? 2*raw*raw : 1 - Math.pow(-2*raw + 2, 2)/2;
  const p = ship.route.getPointAt(u), tg = ship.route.getTangentAt(u);
  tr.position.set(p.x, raw < 1 ? Math.abs(Math.sin(now/55))*.035 : 0, p.z);
  tr.rotation.y = Math.atan2(-tg.z, tg.x);
  if (SHIP_RUN.followCam && !SHIP_RUN.userDragged && !document.body.classList.contains('free') && world === 'plant') {
    fly = null;
    const desiredT = new THREE.Vector3(p.x*(1 - u*.35) + 46*(u*.35), 3.5 + 11.5*u, p.z*(1 - u*.22) + 85*(u*.22));
    const desiredP = desiredT.clone().addScaledVector(DIR_ST, fitDist(46 + 8*u, 28 + 20*u));
    const a = Math.min(1, Math.max(.016, dt)*3.4);
    controls.target.lerp(desiredT, a);
    camera.position.lerp(desiredP, a);
  }
  if (ship.cargoLight) ship.cargoLight.emissiveIntensity = raw < 1 ? 1.25 : .9 + .35*Math.sin(now/200);
  if (raw < 1) {
    if (ship.dropRing) ship.dropRing.scale.setScalar(.85 + .1*Math.sin(now/240));
    if (ship.dropCrate) ship.dropCrate.visible = false;
    if (SHIP_RUN.onStatus) SHIP_RUN.onStatus('transit');
    return;
  }
  /* ACT 3 (after arrival): Packaged delivery pops out of the truck onto the emerald Client office FRONT entrance pad (z=91.4, in full view!) */
  const uk = Math.min(1, (el - loadMs - dur)/unloadMs);
  const ue = 1 - Math.pow(1 - uk, 3);
  if (ship.dropCrate) {
    ship.dropCrate.visible = true;
    ship.dropCrate.position.set(46.0, 1.2 + Math.sin(uk*Math.PI)*3.4 - .6*ue, 93.6 - 2.2*ue);
    ship.dropCrate.scale.setScalar(.4 + .75*ue);
  }
  if (ship.dropRing) ship.dropRing.scale.setScalar(1 + .2*Math.sin(now/180));
  if (SHIP_RUN.onStatus) SHIP_RUN.onStatus('delivered');
  if (SHIP_RUN.loop && el > loadMs + dur + unloadMs + 1500) {
    if (R && R.crate) R.crate.scale.setScalar(1);
    setTruckState('dock', {now});
  }
}
function setCutaway(id, instant = false, delayMs = 0) {
  clearTimeout(CUT.timer);
  const apply = () => {
    CUT.id = id || null;
    if (instant || RM) for (const st of LINE.st) {
      st.cutK = CUT.id === st.id ? 1 : 0;
      if (st.ex && st.ex.roof) { st.ex.roof.visible = st.cutK < .98; st.ex.roof.position.y = st.cutK*3.2; }
    }
  };
  if (delayMs > 0 && !instant && !RM && id && CUT.id !== id) {
    CUT.id = null;
    CUT.timer = setTimeout(apply, delayMs);
  } else apply();
}
function roofFadeMats(roof) {
  if (!roof || roof.userData._fm) return roof ? roof.userData._fm : [];
  const list = [];
  roof.traverse(o => {
    if ((o.isMesh || o.isInstancedMesh) && o.material && !Array.isArray(o.material)) {
      const m = o.material.clone();
      m.transparent = true;
      m.userData.baseOp = o.material.transparent ? o.material.opacity : 1;
      o.material = m;
      list.push({o, m});
    }
  });
  roof.userData._fm = list;
  return list;
}
function cutawayTick(now, dt) {
  shipRunTick(now, dt);
  const pausedAI = typeof BEFORE_AI !== 'undefined' && BEFORE_AI;
  for (const st of LINE.st) {
    const ex = st.ex; if (!ex) continue;
    const tgt = CUT.id === st.id ? 1 : 0;
    if (st.cutK == null) st.cutK = tgt;
    /* Smooth, graceful architectural lift (~0.95s) instead of an abrupt snap */
    st.cutK = RM ? tgt : st.cutK + (tgt - st.cutK)*Math.min(1, Math.max(.016, dt)*3.6);
    if (Math.abs(tgt - st.cutK) < .004) st.cutK = tgt;
    if (ex.roof) {
      const k = st.cutK, e = k*k*(3 - 2*k);
      ex.roof.visible = k < .985;
      ex.roof.position.y = e*5.4;
      ex.roof.scale.set(1, 1, 1);
      if (k > .005 || ex.roof.userData._fm) {
        const op = Math.max(0, 1 - e*1.08);
        for (const {o, m} of roofFadeMats(ex.roof)) {
          m.opacity = m.userData.baseOp * op;
          m.depthWrite = op > .85;
          o.castShadow = op > .65;
        }
      }
    }
    if (ex.gateSign) ex.gateSign.visible = st.cutK < .3;
    if (ex.scanRings && ex.scanRings.length) {
      const el = (now - (ex.scanT0 || 0))/1250;
      ex.scanRings.forEach((sr, idx) => {
        if (!RM && idx === ex.scanIdx && el >= 0 && el <= 1) {
          sr.mat.opacity = Math.sin(el*Math.PI)*.78;
          sr.mesh.position.y = 1.58 + (1 - Math.abs(2*el - 1))*1.2;
          sr.mesh.scale.setScalar(.85 + .3*Math.sin(el*Math.PI));
        } else sr.mat.opacity = 0;
      });
    }
    /* animate live 3D AI data streams (Context -> Agent -> Conveyor Item) & rotating holograms inside open workshops */
    if (ex.streams && ex.streams.length) {
      const show = st.cutK > .15 && !RM;
      for (const s of ex.streams) {
        const active = show && !(pausedAI && s.aiOnly);
        s.tube.visible = st.cutK > .25 && !(pausedAI && s.aiOnly);
        const spd = pausedAI ? .22 : s.spd;
        s.dots.forEach((d, j) => {
          d.visible = active;
          if (!active) return;
          const u = ((now/1000)*spd + j/s.dots.length + s.off) % 1;
          s.curve.getPoint(u, d.position);
          d.scale.setScalar(s.sz*Math.max(.2, Math.sin(u*Math.PI)));
        });
      }
    }
    if (ex.holos && ex.holos.length && !RM) {
      for (const h of ex.holos) {
        h.visible = !pausedAI;
        h.rotation.y = now/650;
        h.rotation.x = Math.sin(now/900)*.22;
      }
    }
    if (ex.inLeds && now - (ex.lt || 0) > 160) {
      ex.lt = now; const sweep = Math.floor(now/160) % 6, ok = new THREE.Color('#16b096'), bad = new THREE.Color('#e0645a'), dim = new THREE.Color('#1d3a5e');
      for (const L of ex.inLeds) { for (let i = 0; i < L.count; i++) { const h = (i*2654435761 + Math.floor(now/700)*97) % 997; L.setColorAt(i, h < 20 ? bad : Math.floor(i/4) === sweep ? ok.clone().multiplyScalar(1.4) : h < 280 ? dim : ok); } L.instanceColor.needsUpdate = true; }
    }
  }
}

function stationExterior(st, gS, gallery = false) {
  const K = kitOf(gS), gRoof = new THREE.Group(); gS.add(gRoof); const KR = kitOf(gRoof);
  const w = st.w, h = st.h, kind = st.kind || 'build', A = ACT[st.actor];
  const d = st.actor === 'system' ? 8.4 : CHD, zc = st.actor === 'system' ? ZF - 4.2 : CHZ, b0 = {x:0, z:zc, w, d};
  const zf = st.actor === 'system' ? zc + d/2 : ZF, zBack = zc - d/2;
  const out = {bots:[], people:[], screens:[], manualStack:null, roof:gRoof, interior:null, xs:[0], scanRings:[], scanT0:0, scanIdx:0, inLeds:[], d, zc, zf, zBack};
  let roofExtra = .2;

  /* 1. Permanent grounded architectural base & cutaway walls (stay solidly on campus when gRoof lifts open!) */
  const wallC = {analysis:'#ebe6dc', test:'#eef3f6', review:'#dfe6ef', build:'#dce1e7', intake:'#ede6da', decision:'#efe9df', output:'#dfe5e3', check:'#cfd5dc'}[kind] || '#e1e4e7';
  const rwH = Math.min(h - .9, 4.3);
  K.b(w + .26, .7, d + .26, '#4a5058', 0, 0, zc);
  K.b(w - .24, .06, d - .24, '#f2f5f8', 0, .7, zc);
  for (const s of [-1, 1]) {
    K.b(.22, 1.05, d, wallC, s*(w/2 - .11), .7, zc);
    K.b(.26, .08, d + .04, A.acc, s*(w/2 - .11), 1.75, zc);
  }
  K.b(w, .52, .22, wallC, 0, .7, zf - .11);
  K.b(w + .04, .07, .26, A.acc, 0, 1.22, zf - .11);
  K.b(w, rwH, .26, wallC, 0, .7, zBack + .13);
  K.b(w + .08, .22, .34, DK, 0, .7 + rwH, zBack + .13);
  K.b(w + .1, .08, .36, st.actor === 'agent' ? 'led' : 'ledA', 0, .66 + rwH, zBack + .13);

  /* 2. Retractable upper exterior shell (KR / gRoof) + permanent forecourt crew/belt props (K / gS) */
  if (st.actor === 'agent') {
    if (kind === 'analysis') {
      /* DESIGN 1: SPEC & RESEARCH OBSERVATORY */
      hall(KR, b0, h, {wall:'#ebe6dc', rib:'#cbbba4', acc:'#2f7fe6', glassFront:true, door:false, ribbon:false, hvac:1});
      KR.b(w - 2.4, 1.5, d - 3.6, DK, 0, h + .12, zc - .4);
      KR.b(w - 2.8, 1.2, .16, 'cw', 0, h + .25, zc - .4 + (d - 3.6)/2 + .06);
      const dome = mk(new THREE.SphereGeometry(Math.min(2.3, w*.18), 24, 14, 0, Math.PI*2, 0, Math.PI/2), M.glassT, gRoof);
      dome.position.set(-w*.2, h + .15, zc + 1.2);
      roofExtra = 1.9;
      KR.b(w - 1.6, h - 4.5, .08, '#1a2436', 0, .85, zf + .05);
      for (const rowY of [1.2, 2.3, 3.4]) if (rowY < h - 3.9) {
        KR.b(w - 2.4, .12, .35, WOOD, 0, rowY, zf + .16);
        for (let bx = -w/2 + 1.5; bx < w/2 - 1.5; bx += .65) KR.b(.36, .68, .24, ['#4a6fa8', '#16b096', '#ffb13b'][(Math.abs(Math.round(bx*3 + rowY))) % 3], bx, rowY + .14, zf + .18);
      }
      KR.b(w - 1.2, h - 4.3, .1, 'glassT', 0, .8, zf + .36);
      for (let u = -w/2 + .9; u <= w/2 - .85; u += 1.45) KR.b(.14, h - 4.2, .38, WOOD, u, .8, zf + .38);
    } else if (kind === 'test') {
      /* DESIGN 2: GEODESIC / BARREL-VAULT QA VERIFICATION LAB */
      hall(KR, b0, h, {wall:'#eef3f6', rib:'#b9cad6', acc:'#2f7fe6', glassFront:true, door:false, ribbon:true, hvac:1});
      const vw = Math.max(3.6, w - 2.2), arch = mk(new THREE.CylinderGeometry(2.1, 2.1, vw, 24, 1, false, 0, Math.PI), '#dce7f0', gRoof);
      arch.rotation.z = Math.PI/2; arch.scale.set(1, 1, (d - 2.8)/4.2); arch.position.set(0, h + .12, zc);
      for (const s of [-.32, 0, .32]) {
        const rib = mk(new THREE.CylinderGeometry(2.18, 2.18, .28, 24, 1, false, 0, Math.PI), DK, gRoof);
        rib.rotation.z = Math.PI/2; rib.scale.set(1, 1, (d - 2.6)/4.2); rib.position.set(s*vw, h + .13, zc);
      }
      roofExtra = 2.2;
      KR.b(w - 1.6, h - 4.8, .06, '#0b1324', 0, .9, zf + .06);
      KR.b(w - 1.1, h - 4.4, .1, 'glassT', 0, .8, zf + .32);
      const scr = canvasPlane(Math.max(2, w - 2.2), h - 5.3, ledDraw, {basic:true, res:44});
      scr.mesh.position.set(0, 1.0 + (h - 5.3)/2 + .2, zf + .14); gRoof.add(scr.mesh); out.screens.push(scr.redraw);
      for (const s of [-1, 1]) { K.c(.12, 2.4, STEEL, s*(w/2 - .7), 0, zf + 1.35); K.s(.22, '#16b096', s*(w/2 - .7), 2.62, zf + 1.35); }
    } else if (kind === 'review') {
      /* DESIGN 3: CANTILEVERED OPTICAL CRITIQUE STUDIO */
      hall(KR, b0, h - .8, {wall:'#dfe6ef', rib:'#9fb0c4', acc:'#2f7fe6', glassFront:true, door:false, ribbon:false, solar:.35});
      const uw = w*.76, ux = w*.12;
      KR.b(uw, 2.4, d - 1.8, DK, ux, h - .65, zc + .5);
      KR.b(Math.max(1.6, uw - .4), 1.65, .16, 'cw', ux, h - .3, zf + 1.02);
      KR.b(uw + .1, .12, d - 1.7, 'led', ux, h + 1.7, zc + .5);
      roofExtra = 2.0;
      KR.b(w - 1.6, h - 5.2, .06, '#101827', 0, .85, zf + .06);
      const scr = canvasPlane(Math.max(2, w - 2.2), h - 5.6, reviewFacadeDraw, {basic:true, res:44});
      scr.mesh.position.set(0, 1.0 + (h - 5.6)/2 + .1, zf + .13); gRoof.add(scr.mesh); out.screens.push(scr.redraw);
      const lens = mk(new THREE.TorusGeometry(1.45, .13, 12, 36), glowMat('#4aa3ff', .75), gS);
      lens.position.set(-w*.22, 2.55, PBZ); lens.rotation.y = Math.PI/2;
      K.b(.22, 2.55, .22, DK, -w*.22, 0, PBZ + 1.55); K.b(.22, 2.55, .22, DK, -w*.22, 0, PBZ - 1.55);
    } else {
      /* DESIGN 4: SAWTOOTH ROBOTICS & CODE FOUNDRY */
      hall(KR, b0, h, {wall:'#dce1e7', rib:'#aeb7c2', acc:A.acc, glassFront:true, door:false, ribbon:true, hvac:1});
      sawRoof(gRoof, b0, h + .15, Math.max(2, Math.round(w/4.5)), 2.5, '#c5ccd4');
      roofExtra = 2.6;
      for (const s of [-1, 1]) {
        KR.b(.32, h + .2, .4, DK, s*(w/2 - .24), 0, zf + .24);
        KR.b(.2, 4.85, .2, '#eab308', s*(w/2 - .8), 0, PBZ + 2.15);
      }
      KR.b(w - 1.2, .24, .28, '#eab308', 0, 4.8, PBZ + 2.15);
      KR.b(w - 1.6, h - 4.9, .06, '#0b1324', 0, .9, zf + .06);
      KR.b(w - 1.1, h - 4.4, .1, 'glassT', 0, .8, zf + .32);
      for (let u = -w/2 + .8; u <= w/2 - .79; u += 2.2) KR.b(.12, h - 4.4, .2, DK, u, .8, zf + .3);
      const scr = canvasPlane(Math.max(2, w - 2.2), h - 5.4, codeDraw, {basic:true, res:42});
      scr.mesh.position.set(0, 1.0 + (h - 5.4)/2 + .2, zf + .12); gRoof.add(scr.mesh); out.screens.push(scr.redraw);
    }
    KR.b(w - .4, .2, 1.55, DK, 0, 4.65, zf + .78); KR.b(w - .4, .08, .1, 'led', 0, 4.61, zf + 1.54);
    const n = st.steps.length, xs = n === 1 ? [0] : n === 2 ? [-w*.22, w*.22] : n === 3 ? [-w*.3, 0, w*.3] : spread(n, w*.35);
    xs.forEach((x, k) => {
      const a = actorAt(st, k);
      if (a === 'agent') {
        K.b(1.3, .9, .46, '#4a5058', x, 0, zf + 1.28); K.b(1.1, .06, .28, 'glow', x, .9, zf + 1.4);
        out.bots.push(agentBot(x, zf + .55, 0, gS, {role:roleOf(st, k)}));
        robotArm(x + .2, PBZ + 2.25, k*1.1 + st.idx*.7, gS);
      } else if (a === 'human') {
        K.b(1.8, .75, .75, '#8d7d6c', x, 0, zf + 1.45);
        out.people.push(human(x, zf + .62, 0, 0, gS, CREW[(k + st.idx) % CREW.length], {pose:'type', hat:false}));
      } else {
        for (const s of [-2.2, 2.2]) K.b(.3, 4.1, .3, DK, x, 0, PBZ + s);
        K.b(.44, .52, 4.7, '#9aa3ad', x, 4.1, PBZ);
      }
    });
  } else if (st.actor === 'human') {
    if (kind === 'intake') {
      /* DESIGN 5: DISPATCH ROTUNDA & ARRIVAL PAVILION */
      hall(KR, {x:w*.08, z:zc, w:w*.84, d}, h - .4, {wall:'#ede6da', rib:'#c9baa6', acc:A.acc, corner:w*.48, door:false, ribbon:false});
      const rx = -w*.26, rr = Math.min(2.9, w*.28);
      KR.c(rr + .14, .5, '#4a5058', rx, 0, zf - 1.2);
      KR.c(rr, h - 1.2, 'cw', rx, .5, zf - 1.2);
      KR.c(rr + .18, .44, DK, rx, h - .7, zf - 1.2);
      KR.c(rr + .22, .1, 'ledA', rx, h - .74, zf - 1.2);
      KR.c(.08, 2.6, STEEL, rx, h - .25, zf - 1.2); KR.s(.26, '#ff8a47', rx, h + 2.55, zf - 1.2);
      roofExtra = 1.6;
    } else {
      /* DESIGN 6: WARM CEDAR & GLASS EXECUTIVE BOARDROOM */
      hall(KR, b0, h, {wall:'#efe9df', rib:'#d2c5b2', acc:A.acc, glassFront:true, door:false, ribbon:false});
      KR.b(w - 1.1, h - 3.6, .14, 'cw', 0, .7, zf + .12);
      for (let u = -w/2 + .5; u <= w/2 - .45; u += .72) if (Math.abs(u) > w*.24) KR.b(.15, h - 3.5, .44, WOOD, u, .7, zf + .25);
      KR.b(w*.66, .28, d*.52, GRN, -w*.06, h + .14, zc - 1.0);
      for (let i = 0; i < 3; i++) KR.s(.56, i % 2 ? '#6aa95c' : '#5f9e55', -w*.22 + i*Math.min(1.3, w*.22), h + .95, zc - 1.0);
      for (const px of [-w*.3, w*.16]) for (const pz of [zc - 2.4, zc + .5]) KR.b(.13, 1.55, .13, WOOD, px, h + .2, pz);
      for (let bx = -w*.3; bx <= w*.17; bx += .65) KR.b(.1, .11, 3.2, WOOD, bx, h + 1.75, zc - 1.0);
      roofExtra = 1.8;
    }
    KR.b(w - .5, .2, 1.5, DK, 0, 4.55, zf + .75); KR.b(w - .5, .08, .1, 'ledA', 0, 4.51, zf + 1.5);
    if (kind === 'decision') {
      const tr = Math.min(1.25, w*.2);
      K.c(tr, .1, WOOD, 0, .74, zf + 1.32); K.c(.2, .74, '#4a5058', 0, 0, zf + 1.32);
      for (const [ang, k] of [[-1.05, 0], [0, 1], [1.05, 2]]) {
        const px = Math.sin(ang)*Math.min(1.55, w*.28), pz = zf + 1.32 - Math.cos(ang)*.95;
        K.b(.42, .42, .42, '#55595f', px, 0, pz);
        out.people.push(human(px, pz, -ang, 0, gS, CREW[(k + st.idx) % CREW.length], {pose:'type', hat:false}));
      }
    } else {
      K.b(Math.max(1.8, w - 2.6), .76, .8, '#8d7d6c', 0, 0, zf + 1.42);
      for (const [x, k] of [[-w*.18, 0], [w*.18, 1]]) {
        K.b(.46, .44, .44, '#55595f', x, 0, zf + .55);
        out.people.push(human(x, zf + .64, 0, 0, gS, CREW[(k + st.idx) % CREW.length], {pose:'type', hat:false}));
      }
    }
    out.ok = glowMat('#16b096', .9); const l = mk(G.sph, out.ok, gS); l.scale.setScalar(.52); l.position.set(-w/2 + .95, 2.35, zf + 1.95);
    K.c(.06, 2.05, STEEL, -w/2 + .95, 0, zf + 1.95);
  } else {
    if (kind === 'output') {
      /* DESIGN 7: AUTOMATED PACKAGING & RELEASE TERMINAL */
      hall(KR, b0, h + .4, {wall:'#dfe5e3', rib:'#b2c2bd', acc:'#16b096', door:false, ribbon:false, solar:.4});
      KR.b(Math.max(1.8, w - 1.6), 2.1, .12, 'cw', 0, 1.3, zf + .12);
      roofExtra = .6;
    } else {
      /* DESIGN 8: TWIN-PYLON SECURITY & QUALITY GATEHOUSE */
      hall(KR, b0, h, {wall:'#cfd5dc', rib:'#9aa3ad', acc:A.acc, door:false, ribbon:false, hvac:1});
      KR.c(.5, 1.05, STEEL, w*.2, h + .12, zc);
      KR.s(1.25, '#eef1f4', w*.2, h + 2.2, zc);
      roofExtra = 2.3;
    }
    const ns = st.steps.length, ax = ns === 1 ? [0] : ns === 2 ? [-w*.22, w*.22] : [-w*.3, 0, w*.3];
    const m = new THREE.MeshBasicMaterial({color:kind === 'output' ? '#16b096' : '#4aa3ff', transparent:true, opacity:.22, depthWrite:false}); out.scan = m;
    for (const a of ax) {
      for (const s of [-2.3, 2.3]) {
        K.b(.5, 4.7, .5, DK, a, 0, PBZ + s);
        K.b(.11, 4.3, .13, kind === 'output' ? 'led' : 'ledA', a + .28, .2, PBZ + s);
      }
      K.b(.76, .76, 5.2, kind === 'output' ? '#12a58c' : '#4a5568', a, 4.7, PBZ);
      const s = new THREE.Mesh(new THREE.BoxGeometry(.2, 3.1, 4.0), m); s.position.set(a, 2.95, PBZ); gS.add(s);
    }
    const t = tag(Math.min(3.6, w - .4), .78, 0, 5.1, PBZ + 2.65, {p:gS, bg:'#1f2a3d', fg:'#ffffff'});
    t(kind === 'output' ? 'RELEASE GATE' : kind === 'intake' ? 'START GATE' : 'VERIFY GATE'); out.gateSign = gS.children[gS.children.length - 1];
    if (kind === 'output') {
      for (const [dx, y] of [[w*.22, 0], [w*.22 + .95, 0], [w*.22 + .48, .78]]) K.b(.9, .75, .85, '#d9b98a', dx, y, zf + 1.05);
    } else {
      K.b(1.15, .92, 1.0, '#cf2a4f', w/2 - .35, 0, PBZ + 2.85);
      K.b(1.2, .08, 1.05, '#1d2024', w/2 - .35, .92, PBZ + 2.85);
    }
  }

  if (kind === 'intake') {
    for (let i = 0; i < 4; i++) K.b(.95, .07, .72, '#f4f1ea', -w/2 + 1.05, .86 + i*.09, zf + 2.05);
    K.b(1.2, .85, .9, '#8d7d6c', -w/2 + 1.05, 0, zf + 2.05);
  }

  if (!gallery) {
    const mq = new THREE.Group(); mq.visible = false; mq.position.set(-w/2 + 1.35, 0, PBZ + 2.6); gS.add(mq);
    const KM = kitOf(mq);
    KM.b(1.45, .15, 1.1, '#7c5c3e', 0, 0, 0);
    for (let k = 0; k < 7; k++) KM.b(.66, .19, .82, k >= 5 ? '#cf2a4f' : '#f4efe4', (k % 2 ? .28 : -.28), .15 + Math.floor(k/2)*.22, 0);
    KM.c(.055, 2.1, '#cf2a4f', 0, .2, 0);
    KM.done();
    tag(2.4, .54, 0, 2.45, 0, {p:mq, bg:'#cf2a4f', fg:'#ffffff'})(st.actor === 'agent' ? 'MANUAL WORK' : 'QUEUE JAM');
    out.manualStack = mq;
  }

  const bx = w/2 - 1.1, by = h + roofExtra, bz = zc + 1;
  KR.c(.07, 1.85, STEEL, bx, by, bz);
  out.beacon = glowMat('#4aa3ff', .25); const bm = mk(G.sph, out.beacon, gRoof); bm.position.set(bx, by + 2.1, bz); out.bm = bm;
  out.plate = plate(Math.min(Math.max(3.6, w - .9), 12.2), 1.45, 0, (st.actor === 'agent' && kind === 'review' ? h - 1.85 : h - 1.05), zf + .24, {p:gRoof});
  out.plate(`STEP ${st.num} · ${KIND_WORDS[kind].toUpperCase()}`, st.name.toUpperCase(), (ACT[st.actor] || ACT.system).label);
  KR.done(); K.done(); if (!gallery) gS.userData.st = st.id; return out;
}

function reviewFacadeDraw(c, W, H, t = 0) {
  c.fillStyle = '#0f172a'; c.fillRect(0, 0, W, H);
  const mid = W*.5;
  c.fillStyle = '#1e293b'; c.fillRect(W*.04, H*.12, mid - W*.06, H*.76); c.fillRect(mid + W*.02, H*.12, mid - W*.06, H*.76);
  for (let r = 0; r < 6; r++) {
    const y = H*(.2 + r*.11), hi = (r + Math.floor(t*.4)) % 5 === 0;
    c.fillStyle = hi ? '#fbbf24' : '#64748b'; c.fillRect(W*.07, y, (mid - W*.14)*(.55 + (r % 3)*.15), H*.055);
    c.fillStyle = hi ? '#34d399' : '#94a3b8'; c.fillRect(mid + W*.05, y, (mid - W*.14)*(.6 + ((r + 1) % 3)*.13), H*.055);
  }
}

function roleOf(st, k) {
  const t = String((STEPS_TEXT[st.steps[k] ?? st.steps[0]] || '')), r = /\[([A-Z]{2,6})\]/.exec(t);
  if (r) return r[1];
  const hy = /\b([a-z]{3,9})-(?:reviewer|agent|planner|builder|verifier)\b/i.exec(t);
  if (hy) return hy[1].slice(0, 6).toUpperCase();
  const kind = stepKind(t, 'agent'); return {analysis:'SPEC', build:'CODE', test:'QA', review:'CRITIC'}[kind] || 'AGENT';
}
let STEPS_TEXT = [], STEPS_ACTOR = [];
const actorAt = (st, k) => st.mixed ? (STEPS_ACTOR[st.steps[k]] || st.actor) : st.actor;
function ledDraw(c, W, H, t = 0) { c.fillStyle = '#0b1324'; c.fillRect(0, 0, W, H); const cols = 18, rows = 6, cw = W/cols, ch = H/rows; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const h = ((r*31 + k*17 + Math.floor(t)*7) % 23); c.fillStyle = h < 2 ? '#e0645a' : h < 9 ? '#1d3a5e' : '#16b096'; c.fillRect(k*cw + 2, r*ch + 2, cw - 4, ch - 4); } }

/* ---------- glow sprites for the beacons ---------- */
let GLOWTEX = null;
function glowSprite(color, size) {
  if (!GLOWTEX) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.22, 'rgba(255,255,255,.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); GLOWTEX = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:GLOWTEX, color, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:.5, fog:false})); s.scale.setScalar(size); s.userData.size = size; return s;
}

function buildPhaseSpans(parent, sts) {
  if (sts.length < 4) return null;
  const g = new THREE.Group(); parent.add(g); const K = kitOf(g);
  const phaseLabel = x => {
    if (x.lane) return String(x.lane).replace(/\d+/g, '').trim().toUpperCase() || 'STAGE';
    if (x.kind === 'intake' || x.kind === 'analysis') return 'INTAKE & SPEC';
    if (x.kind === 'build' || x.kind === 'review') return 'BUILD & REVIEW';
    if (x.kind === 'test' || x.kind === 'check') return 'QA & GATES';
    return 'APPROVAL & RELEASE';
  };
  let groups = [];
  if (sts.some(s => s.lane)) {
    for (const s of sts) {
      const lb = phaseLabel(s), last = groups[groups.length - 1];
      if (last && last.lb === lb) last.list.push(s); else groups.push({lb, list:[s]});
    }
  } else {
    const nb = Math.min(4, Math.max(3, Math.ceil(sts.length/4))), per = Math.ceil(sts.length/nb);
    const names4 = ['INTAKE & SPEC', 'DESIGN & BUILD', 'REVIEW & QA', 'SIGN-OFF & RELEASE'];
    for (let i = 0; i < sts.length; i += per) {
      const slice = sts.slice(i, i + per), idx = Math.min(names4.length - 1, groups.length);
      groups.push({lb:sts.length <= 6 ? phaseLabel(slice[0]) : names4[idx], list:slice});
    }
  }
  const zb = CHZ - CHD/2 - 1.5, yb = 10.8;
  const cols = ['#e2854a', '#2f7fe6', '#16b096', '#ffb13b'];
  groups.forEach((gr, idx) => {
    const x0 = gr.list[0].x - gr.list[0].w/2 + .2, x1 = gr.list[gr.list.length - 1].x + gr.list[gr.list.length - 1].w/2 - .2;
    const cx = (x0 + x1)/2, span = Math.max(4.5, x1 - x0), acc = cols[idx % cols.length];
    for (const px of [x0 + .2, x1 - .2]) K.b(.12, yb - .4, .12, STEEL, px, 0, zb);
    K.b(span, .14, .18, acc, cx, yb - .45, zb);
    const tw = Math.min(span - .3, Math.max(5.2, gr.lb.length*.62));
    K.b(tw + .3, 1.25, .2, DK, cx, yb - .2, zb);
    const cp = canvasPlane(tw, 1.05, (c, W, H) => {
      c.fillStyle = '#18233a'; c.fillRect(0, 0, W, H);
      c.fillStyle = acc; c.fillRect(0, 0, W, Math.max(4, H*.12));
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFill(c, gr.lb, W/2, H*.56, W*.92, Math.round(H*.52), 800);
    }, {basic:true, res:85});
    cp.mesh.position.set(cx, yb + .42, zb + .12); g.add(cp.mesh);
  });
  K.done();
  return g;
}
function buildLine(flow, spec) {
  const R = WORLDS.plant, M_ = lineModel(flow, spec); STEPS_TEXT = flow.map(f => f.step); STEPS_ACTOR = M_.steps.map(s => s.actor);
  if (R.lineG) { R.scene.remove(R.lineG); for (const s of LINE.st) { delete R.obj[s.id]; delete R.B[s.id]; delete R.beacons[s.id]; delete R.bm[s.id]; delete R.bglow[s.id]; delete WORLDS['st:' + s.id]; } delete R.obj.ship2; delete R.B.ship2; }
  for (const k of ['intake', 'story', 'code', 'gate', 'review', 'shipping']) { if (R.B[k]) R.B[k].visible = false; delete R.obj[k]; }
  if (R.items) R.items.visible = false;
  const G0 = new THREE.Group(); R.scene.add(G0); R.lineG = G0; R.manualStacks = []; for (let i = R.pick.length - 1; i >= 0; i--) if (R.pick[i].userData.station) R.pick.splice(i, 1);
  const gap = 2.6, span = 128, stw = M_.st.reduce((a, s) => a + s.w + gap, 0), k = Math.max(LINE_MIN_SCALE, Math.min(1, (span - STW.ship)/Math.max(1, stw)));
  let x = Math.max(-64, -2 - (stw*k + STW.ship)/2); LINE.scale = k;
  for (const s of M_.st) { s.w *= k; s.x = x + s.w/2; x += s.w + gap*k; }
  const ship = {id:'ship2', x:x + STW.ship/2, w:STW.ship}; LINE.st = M_.st; LINE.steps = M_.steps; LINE.ship = ship;
  LINE.x0 = M_.st.length ? M_.st[0].x - M_.st[0].w/2 - 5 : ship.x - 14; LINE.x1 = ship.x + 2;
  const prevS = scene; scene = G0;
  beltX(LINE.x0, ship.x + 6, PBZ);
  const KB = kitOf(G0);
  for (const s of [-1, 1]) KB.b(LINE.x1 - LINE.x0 + 8, .03, .2, '#f2c230', (LINE.x0 + LINE.x1)/2, 0, PBZ + s*2.5);
  for (let xx = LINE.x0 + 2; xx < ship.x; xx += 4) for (const r of [.62, -.62]) KB.b(.5, .04, .09, 'ledA', xx + .1, 1.77, PBZ + .95 + (r > 0 ? -.12 : .12), -r);
  /* stations */
  for (const s of M_.st) {
    const g = new THREE.Group(); g.position.set(s.x, 0, 0); G0.add(g);
    const ex = stationExterior(s, g); s.ex = ex; s.g = g;
    if (ex.manualStack) R.manualStacks.push(ex.manualStack);
    g.userData.id = 'r:plant:' + s.id; g.userData.station = true; R.pick.push(g);
    R.B[s.id] = g; R.obj[s.id] = {name:s.name, pos:[s.x, s.h + 3.8, CHZ], r:Math.max(s.w, CHD)*.62, b:{x:s.x, z:CHZ, w:s.w, d:CHD}, door:[s.x, 2.5, ZF], n:s.num, st:s};
    R.beacons[s.id] = ex.beacon; R.bm[s.id] = ex.bm; const gs = glowSprite('#4aa3ff', 5); gs.position.copy(ex.bm.position); (ex.roof || g).add(gs); R.bglow[s.id] = gs;
    floorText(s.num, s.num.length > 2 ? 4.2 : 2.6, 1.7, s.x, 4.7, {p:G0, color:'#ffffff', op:.75});
  }
  R.phaseG = buildPhaseSpans(G0, M_.st);
  /* the shipping dock closes the line + live Delivery Road to Client office */
  { const g = new THREE.Group(); g.position.set(ship.x, 0, 0); G0.add(g); const K = kitOf(g), b0 = {x:0, z:CHZ, w:16, d:14};
    hall(K, b0, 9, {acc:'#ff6b1a', solar:.7, hvac:2, doorX:-3, door2:2.6, doorW:4.2});
    for (const [dx, y, dz] of [[7.2, 0, 0], [9.6, 0, 0], [8.4, 1.2, 0], [7.2, 0, -2.4]]) K.b(2.2, 1.2, 2.2, '#12a58c', dx, y, PBZ + 2.6 + dz);
    K.b(.16, 3.8, 3.4, '#cdd2d6', 8.14, .9, CHZ); K.b(1.4, .9, 4, DK, 8.7, 0, CHZ);
    const pl = plate(13, 1.6, -.7, 7.95, CHZ + 7.22, {p:g});
    ship.truckRight = ship.x + 18.7 <= 74;
    /* Park the branded truck right in front/beside the loading apron in 100% clear view of the camera (never hidden behind the building!) */
    ship.homePos = ship.truckRight ? [ship.x + 12.6, 0, CHZ + 4.8] : [Math.min(58.5, ship.x + 1.5), 0, PBZ + 5.6];
    ship.homeRot = 0;
    ship.clientPos = [46.0, 0, 93.6];
    ship.clientRot = Math.PI;
    const tr = truck('', '#22304b', false); G0.add(tr); tr.position.set(...ship.homePos); tr.rotation.y = ship.homeRot;
    ship.cargoLight = glowMat('#16b096', .25);
    const cg = mk(G.sph, ship.cargoLight, tr); cg.scale.setScalar(.38); cg.position.set(2.1, 4.12, 0);
    for (const s of [-.82, .82]) { const hl = mk(G.box, glowMat('#fff4d2', .9), tr); hl.scale.set(.08, .22, .34); hl.position.set(4.88, 1.08, s); }
    /* paved delivery lane from Shipping dock -> Service Gate (x=66.8, z=56) -> east of Client office (x=60.4) -> FRONT entrance plaza (z=93.6) */
    KB.b(4.6, .035, 69, '#36393e', 66.8, 0, 26.5);
    for (let zz = -3; zz <= 58; zz += 5.2) KB.b(.2, .042, 2.1, '#eef2f6', 66.8, 0, zz);
    const ax0 = Math.min(ship.homePos[0] - 4.5, 62), aw = Math.max(4, 69.1 - ax0);
    KB.b(aw, .032, 5.4, '#36393e', ax0 + aw/2, 0, ship.homePos[2]);
    KB.b(4.2, .032, 24, '#3c3f45', 60.2, 0, 82);
    KB.b(24, .032, 4.6, '#3c3f45', 50, 0, 93.6);
    const dr = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.1, 48), new THREE.MeshBasicMaterial({color:'#16b096', transparent:true, opacity:.78, side:THREE.DoubleSide, depthWrite:false}));
    dr.rotation.x = -Math.PI/2; dr.position.set(46.0, .09, 91.4); dr.visible = false; G0.add(dr); ship.dropRing = dr;
    const sx = ship.homePos[0], sz = ship.homePos[2];
    const wps = [[sx, 0, sz], [Math.max(sx + 2.5, 64.8), 0, sz], [66.8, 0, sz + 4.8], [66.8, 0, 24], [66.8, 0, 44], [66.2, 0, 56], [64.2, 0, 64.5], [60.2, 0, 72.5], [60.2, 0, 86.5], [58.2, 0, 93.6], [46.0, 0, 93.6]];
    ship.route = new THREE.CatmullRomCurve3(wps.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .22);
    /* glowing route ribbon + animated directional flow beads from Shipping dock to Client office FRONT entrance */
    const rtG = new THREE.Group(); rtG.visible = false; G0.add(rtG);
    const rtTube = new THREE.Mesh(new THREE.TubeGeometry(ship.route, 72, .18, 6, false), new THREE.MeshBasicMaterial({color:'#16b096', transparent:true, opacity:.45, depthWrite:false}));
    rtTube.position.y = .16; rtG.add(rtTube);
    const rtBeads = [];
    for (let j = 0; j < 12; j++) { const bd = mk(G.sph, glowMat('#59e3d1', 1.25), rtG); bd.castShadow = false; bd.scale.setScalar(.34); rtBeads.push(bd); }
    ship.routeTrail = rtG; ship.routeBeads = rtBeads;
    /* packaged delivery crate that unloads onto Client office FRONT entrance pad + client greeter */
    const dc = new THREE.Group(); dc.visible = false; G0.add(dc);
    const dBox = mk(G.box, '#d9b98a', dc); dBox.scale.set(1.5, 1.05, 1.2);
    const dBand = mk(G.box, glowMat('#16b096', .65), dc); dBand.scale.set(1.56, .22, 1.26);
    ship.dropCrate = dc;
    human(49.2, 91.4, Math.PI, 0, G0, '#2f7fe6', {pose:'tablet', hat:false});
    ship.plate = pl; ship.truckTags = [-1, 1].map(s => tag(6.4, 1.1, -1.5, 2.75, s*1.3, {p:tr, ry:s > 0 ? 0 : Math.PI, bg:'#eeebe4', fg:'#2b2e33'})); ship.truck = tr;
    K.c(.07, 2.2, STEEL, 6.8, 9.15, CHZ - 5.6); const bmat = glowMat('#4aa3ff', .25), bm = mk(G.sph, bmat, g); bm.position.set(6.8, 11.65, CHZ - 5.6);
    const gs = glowSprite('#4aa3ff', 5); gs.position.copy(bm.position); g.add(gs);
    K.done(); R.B.ship2 = g; R.obj.ship2 = {name:'Shipping dock', pos:[ship.x, 12.5, CHZ], r:11, b:{x:ship.x, z:CHZ, w:16, d:14}, door:[ship.x, 2.5, CHZ + 7]};
    R.beacons.ship2 = bmat; R.bm.ship2 = bm; R.bglow.ship2 = gs; ship.g = g;
    for (const f of HOOKS.dock) f(R, ship, g); }
  /* empty ends of the line pad hold racks and planters (leaving east x >= 62 clear for the delivery road) */
  for (const [a, b] of [[-74, LINE.x0 - 2], [LINE.x1 + 18, 62]]) for (let xx = a + 4; xx < b - 3; xx += 9) { PROP.rack(KB, xx, -12, 2); PROP.planter(KB, xx, -4.4); }
  /* compute and context feeds drop into every agent station */
  for (const f of R.feeds) if (f.k !== 'qa') f.grp.visible = false;
  R.feeds = R.feeds.filter(f => f.k === 'qa');
  const DC = [[-40, 8.45, -31.4], [-40, 8.45, -22]], CX = [[8, 5.45, -31.4], [8, 5.45, -22]], back = CHZ - CHD/2 - .1;
  const runs = (K, pts, c, t) => { for (let i = 0; i < pts.length - 1; i++) K.beam(c, pts[i], pts[i + 1], t, 'cyl'); };
  for (const s of M_.st.filter(s => s.actor === 'agent')) {
    for (const [kind, base, y, lo, hi, c, t] of [['c', DC, 8.45, -40, 2, 'led', .3], ['x', CX, 5.45, -37, 8, '#b98a5c', .36]]) {
      const grp = new THREE.Group(); G0.add(grp); const K = kitOf(grp), sx = s.x + (kind === 'c' ? -1.5 : 1.5);
      runs(K, [[Math.min(Math.max(sx, lo), hi), y, -22], [sx, y, -22], [sx, y, back]], c, t); K.done();
      R.feeds.push({k:s.id, kind, grp, path:polyPath([...base, [sx, y, -22], [sx, y, back]])});
    }
  }
  for (const key of ['pulses', 'packets']) { const old = R[key]; R.scene.remove(old); const im = new THREE.InstancedMesh(G.sph, old.material, 48); im.frustumCulled = false; im.count = 0; R.scene.add(im); R[key] = im; }
  KB.done(); flush(); scene = prevS;
  LINE.built = true; return LINE;
}

/* ---------- DATA-RICH STEP ARTEFACTS INSIDE STATIONS (shows real team tools, sources & checks!) ---------- */
function stepTokens(info) {
  /* known tools and sources the step text names, then its proper names (SonarQube, GitLab CI, MCP), never common words */
  const raw = stripPhase(info.text || ''), out = [], add = w => { w = String(w).replace(/[.,;:!?)]+$/, '').replace(/^[(“"']+/, ''); if (w && !out.some(x => x.toLowerCase() === w.toLowerCase())) out.push(w); };
  for (const k of [...(info.tools || []), ...(info.sources || [])].map(x => String(x).trim()).filter(x => x.length >= 2 && x.length <= 26)) if (new RegExp('(^|[^A-Za-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(raw)) add(k);
  raw.split(/\s+/).forEach((w0, i) => {
    const w = w0.replace(/^[(“"']+|[)”"'.,;:!?]+$/g, ''); if (w.length < 2 || w.length > 22) return;
    const proper = /^[A-Z][a-z0-9]*[A-Z]/.test(w) || /^[A-Z]{2,}[a-z0-9]*$/.test(w) || (i > 0 && /^[A-Z][a-z]+$/.test(w));
    if (proper && !/^(The|This|That|These|Each|Every|Then|When|And|Agent|Agents|Person|People|System|Step|Team|AI)$/.test(w)) add(w);
  });
  return out.slice(0, 5);
}

function artDraw(kind, info = {}) {
  const ink = '#1f2328', mute = '#9aa3ad', line = (c, x, y, w, h, col = mute) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const roleTag = info.role ? ` · ${info.role}` : '';
  const tools = (info.tools || []).filter(Boolean);
  const srcs = (info.sources || []).filter(Boolean);
  const toks = stepTokens(info);
  const clause = String(stripPhase(info.text || '')).split(/[.;—–]/)[0].trim();

  const page = (c, W, H, title, accent, sub = '') => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    c.fillStyle = accent; c.fillRect(0, 0, W, Math.max(8, H*.045));
    c.fillStyle = ink; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    fitFill(c, title, W*.06, H*.17, W*.88, Math.round(H*.095), 800);
    if (sub) { c.fillStyle = '#5f6369'; fitFill(c, sub, W*.06, H*.265, W*.88, Math.round(H*.062), 600); }
  };
  const tick = (c, x, y, r, col) => { c.strokeStyle = col; c.lineWidth = r*.32; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r*.55, y); c.lineTo(x - r*.1, y + r*.45); c.lineTo(x + r*.6, y - r*.5); c.stroke(); };
  const cross = (c, x, y, r, col) => { c.strokeStyle = col; c.lineWidth = r*.32; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r*.5, y - r*.5); c.lineTo(x + r*.5, y + r*.5); c.moveTo(x + r*.5, y - r*.5); c.lineTo(x - r*.5, y + r*.5); c.stroke(); };

  return {
    analysis:(c, W, H) => {
      page(c, W, H, 'SPECIFICATION' + roleTag, '#2f7fe6', clause);
      const items = [...srcs.slice(0, 2), ...tools.slice(0, 2), ...toks].slice(0, 4);
      for (let i = 0; i < 4; i++) {
        const y = H*(.38 + i*.145);
        c.strokeStyle = '#2f7fe6'; c.lineWidth = 3; c.strokeRect(W*.06, y - H*.055, H*.065, H*.065);
        tick(c, W*.06 + H*.032, y - H*.022, H*.028, '#2f7fe6');
        if (items[i]) { c.fillStyle = '#1f2328'; fitFill(c, items[i], W*.14, y, W*.78, Math.round(H*.068), 700); }
        else line(c, W*.14, y - H*.035, W*(.5 + (i % 2)*.2), H*.032);
      }
    },
    review:(c, W, H) => {
      page(c, W, H, 'REVIEW' + roleTag, '#2f7fe6', clause);
      const notes = [tools[0] || toks[0] || 'Criteria check', srcs[0] || toks[1] || 'Ambiguity scan', info.out || toks[2] || 'Diff verified'];
      for (let i = 0; i < 3; i++) {
        const y = H*(.41 + i*.17), warn = i === 1;
        c.fillStyle = warn ? 'rgba(255,196,0,.28)' : '#f1f5f9'; c.fillRect(W*.06, y - H*.085, W*.88, H*.13);
        c.fillStyle = warn ? '#e0645a' : '#16b096'; c.beginPath(); c.arc(W*.11, y - H*.02, H*.038, 0, 7); c.fill();
        if (warn) { c.fillStyle = '#ffffff'; c.font = `800 ${Math.round(H*.055)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', W*.11, y - H*.018); }
        else tick(c, W*.11, y - H*.02, H*.026, '#ffffff');
        c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#1f2328';
        fitFill(c, notes[i], W*.17, y, W*.73, Math.round(H*.068), 700);
      }
    },
    build:(c, W, H) => {
      c.fillStyle = '#0b1324'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#16243d'; c.fillRect(0, 0, W, H*.18);
      c.fillStyle = '#9fd0ff'; c.textAlign = 'left'; c.textBaseline = 'middle';
      fitFill(c, (tools[0] || 'AGENT CODE') + roleTag, W*.05, H*.095, W*.66, Math.round(H*.075), 800);
      c.fillStyle = '#59e3d1'; c.textAlign = 'right';
      fitFill(c, '+DIFF', W*.95, H*.095, W*.24, Math.round(H*.075), 800);
      c.textAlign = 'left';
      const lh = H*.082;
      for (let i = 0; i < 8; i++) {
        const y = H*.24 + i*lh, add = i >= 2 && i <= 5, del = i === 1;
        if (add || del) line(c, 0, y - lh*.18, W, lh*.82, add ? 'rgba(22,176,150,.22)' : 'rgba(224,100,90,.22)');
        c.fillStyle = add ? '#59e3d1' : del ? '#ff8a80' : '#64748b';
        c.font = `700 ${Math.round(lh*.62)}px ${FONT}`; c.fillText(add ? '+' : del ? '−' : '·', W*.04, y + lh*.24);
        line(c, W*.1 + ((i*3) % 3)*W*.03, y + lh*.08, W*(.34 + ((i*37) % 42)/100), lh*.34, add ? '#9be7da' : del ? '#ffb3ab' : '#64748b');
      }
      if (clause) { c.fillStyle = '#cbd5e1'; c.textBaseline = 'alphabetic'; fitFill(c, clause, W*.05, H*.94, W*.9, Math.round(H*.06), 600); }
    },
    test:(c, W, H) => {
      c.fillStyle = '#0c1914'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#142b22'; c.fillRect(0, 0, W, H*.18);
      c.fillStyle = '#88d6c6'; c.textAlign = 'left'; c.textBaseline = 'middle';
      fitFill(c, tools[0] || 'TEST SUITE', W*.05, H*.095, W*.65, Math.round(H*.075), 800);
      c.fillStyle = '#3ddc97'; c.textAlign = 'right';
      fitFill(c, 'PASS', W*.95, H*.095, W*.26, Math.round(H*.08), 800);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      const rows = [toks[0] || 'Unit checks', toks[1] || 'Integration', tools[1] || toks[2] || 'Regression', info.out || 'Verified'];
      rows.forEach((r, i) => {
        const y = H*(.33 + i*.165);
        tick(c, W*.09, y - H*.022, H*.042, '#3ddc97');
        c.fillStyle = '#d1fae5'; fitFill(c, r, W*.16, y, W*.76, Math.round(H*.068), 700);
      });
    },
    check:(c, W, H) => {
      page(c, W, H, 'AUTOMATED GATE', '#4a5568', clause);
      const checks = [...toks.slice(0, 3), 'Policy & quality gate'].slice(0, 4);
      for (let i = 0; i < 4; i++) {
        const y = H*(.39 + i*.15);
        tick(c, W*.1, y - H*.022, H*.042, '#16b096');
        c.fillStyle = '#1f2328'; fitFill(c, checks[i] || 'Check passed', W*.18, y, W*.74, Math.round(H*.068), 700);
      }
    },
    decision:(c, W, H) => {
      page(c, W, H, 'HUMAN DECISION', '#ff6b1a', clause);
      for (let i = 0; i < 3; i++) {
        const y = H*(.39 + i*.12);
        line(c, W*.06, y - H*.04, W*.88, H*.075, i === 2 ? 'rgba(255,107,26,.14)' : 'rgba(22,176,150,.14)');
        line(c, W*.1, y - H*.015, W*(.48 + (i % 2)*.2), H*.028, i === 2 ? '#e08a3c' : '#16b096');
      }
      for (const [x, col, t] of [[.28, '#16b096', 'APPROVE'], [.72, '#ffb13b', 'REVISE']]) {
        c.fillStyle = col; c.fillRect(W*(x - .19), H*.78, W*.38, H*.14);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        fitFill(c, t, W*x, H*.85, W*.34, Math.round(H*.068), 800);
      }
      c.textAlign = 'left';
    },
    intake:(c, W, H) => {
      const Wd = info.W || {src:'TICKET', srcC:'#ff6b1a', noun:'WORK ITEM'};
      page(c, W, H, `${Wd.src}${Wd.noun ? ' · ' + Wd.noun : ''}`, Wd.srcC || '#ff6b1a', clause);
      for (let i = 0; i < 3; i++) line(c, W*.06, H*(.42 + i*.11), W*(.58 + (i % 2)*.22), H*.035);
      c.fillStyle = '#e2f9f4'; c.fillRect(W*.06, H*.77, W*.42, H*.13);
      c.fillStyle = '#075449'; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFill(c, 'TRIGGERED →', W*.27, H*.835, W*.36, Math.round(H*.065), 800);
      c.textAlign = 'left';
    },
    output:(c, W, H) => {
      const outLbl = (info.W && info.W.out) || 'DELIVERY';
      page(c, W, H, outLbl, '#12a58c', clause || 'Packaged for delivery');
      tick(c, W*.5, H*.62, H*.22, '#12a58c');
    },
  }[kind] || null;
}

const ART = {w:3.6, h:2.3, y:1.35};
function artefact(kind, x, z, g, {w = ART.w, h = ART.h, y = ART.y, ry = 0, info = {}} = {}) {
  const draw = artDraw(kind, info); if (!draw) return null;
  const st = new THREE.Group(); st.position.set(x, 0, z); st.rotation.y = ry; g.add(st);
  for (const dx of [-w*.38, w*.38]) cyl(.07, y + .1, '#7f8287', dx, 0, -.08, st);
  box(w + .3, h + .3, .16, '#2c3036', 0, y - .15, -.12, st);
  const cp = canvasPlane(w, h, draw, {basic:true, res:120}); cp.mesh.position.set(0, y + h/2, 0); st.add(cp.mesh);
  return st;
}

/* ---------- SEAMLESS ON-CAMPUS INTERIOR: built right inside each station on WORLDS.plant (revealed when roof lifts!) ---------- */
/* E2: every kind of step has an object of its own in its room, so no two rooms read alike */
function sigProp(K, kd, ak, x, fy, fz, zBack, slotW, sc, gInt) {
  const side = x + Math.min(1.3, slotW*.33), lamp = (c, i, px, py, pz, r = .13) => { const s = mk(G.sph, glowMat(c, i), gInt); s.scale.setScalar(r); s.position.set(px, py, pz); s.castShadow = false; return s; };
  if (ak === 'system' && kd === 'intake') {             /* a ticket printer and its stack of tickets */
    K.b(.9*sc, .95, .72*sc, '#e9edf2', side, fy, fz - .25); K.b(.62*sc, .07, .14, '#1d2024', side, fy + .78, fz + .12);
    K.b(.46*sc, .02, .56*sc, '#ffffff', side, fy + .8, fz + .42, 0, -.35); lamp('#16b096', 1.1, side + .3*sc, fy + 1.02, fz + .05, .07);
    K.b(.62*sc, .52, .48*sc, '#55595f', side - 1.05*sc, fy, fz + .05);
    for (let i = 0; i < 6; i++) K.b(.5*sc, .035, .36*sc, i % 2 ? '#ffffff' : '#f4f1ea', side - 1.05*sc, fy + .52 + i*.04, fz + .05, i*.06);
  } else if (ak === 'system' && kd === 'check') {       /* a lock arch: two posts, a padlock on the lintel, red and green lamps, a barrier arm */
    const ax = side, az = zBack + 1.3;
    for (const s of [-1, 1]) K.b(.18, 2.3, .18, '#4a5058', ax + s*.6*sc, fy, az);
    K.b(1.4*sc, .22, .24, '#2c3036', ax, fy + 2.3, az); K.b(.46*sc, .4, .16, '#e2b13c', ax, fy + 2.55, az + .05);
    const sh = mk(new THREE.TorusGeometry(.15*sc, .04, 8, 18, Math.PI), '#8a9099', gInt); sh.position.set(ax, fy + 2.95, az + .05);
    lamp('#e0645a', .9, ax - .38*sc, fy + 2.12, az + .16); lamp('#16b096', 1.3, ax + .38*sc, fy + 2.12, az + .16);
    K.b(.16, .95, .16, '#2c3036', x - 1.0*sc, fy, fz + .75); K.b(1.7*sc, .1, .1, '#e0645a', x - .12*sc, fy + .9, fz + .75);
    for (let i = 0; i < 4; i++) K.b(.2*sc, .102, .104, '#ffffff', x - .7*sc + i*.42*sc, fy + .9, fz + .75);
  } else if (ak === 'system' && kd === 'output') {      /* a packing machine: body, chute, tape roll */
    K.b(1.25*sc, 1.15, .95*sc, '#c9d2d9', side, fy, fz - .45); K.b(.9*sc, .12, .7*sc, '#2c3036', side, fy + 1.15, fz - .45);
    K.b(.5*sc, .05, .9*sc, '#9aa3ad', side - .2*sc, fy + .55, fz + .3, 0, .35); K.c(.16, .18, '#e2b13c', side + .38*sc, fy + 1.27, fz - .45, Math.PI/2);
    lamp('#16b096', 1.1, side - .4*sc, fy + 1.32, fz - .1, .08);
  } else if (ak === 'agent' && kd === 'review') {       /* a standing magnifier: the review lens */
    const lx = side, ly = fy + 1.55, lz = fz - .25, ring = mk(new THREE.TorusGeometry(.5*sc, .075, 10, 32), glowMat('#4aa3ff', .9), gInt);
    ring.position.set(lx, ly, lz); ring.castShadow = false;
    const gl = mk(new THREE.CircleGeometry(.46*sc, 28), new THREE.MeshBasicMaterial({color:'#bfe0ff', transparent:true, opacity:.28, depthWrite:false, side:THREE.DoubleSide}), gInt); gl.position.set(lx, ly, lz); gl.castShadow = false;
    K.beam('#4a5058', [lx + .3*sc, ly - .4*sc, lz], [lx + .75*sc, fy, lz], .12, 'cyl');
  } else if (ak === 'agent' && kd === 'build') {        /* a wall of code beside the console */
    const cw = Math.min(1.5, 1.2*sc + .2), chh = .95, cx = side, cy = fy + 1.25, cz = zBack + 1.0;
    K.b(cw + .14, chh + .14, .1, '#1d2024', cx, cy - chh/2 - .07, cz - .06); K.b(.1, cy - chh/2 - fy - .07, .1, '#3a3f46', cx, fy, cz - .06);
    const cp = canvasPlane(cw, chh, (c, W, H) => { c.fillStyle = '#0b1324'; c.fillRect(0, 0, W, H); const lh = H/11, cols = ['#7fb2ff', '#88d6c6', '#ffb13b', '#c9d3e3', '#ff9a8a'];
      for (let i = 0; i < 10; i++) { const ind = [0, 1, 2, 2, 1, 2, 3, 2, 1, 0][i], y = lh*(i + .9); c.fillStyle = '#3d4d6a'; c.fillRect(W*.03, y - lh*.32, W*.05, lh*.34); let xx = W*.12 + ind*W*.06; for (let j = 0; j < 3; j++) { const ww = W*(.08 + ((i*7 + j*13) % 9)*.025); c.fillStyle = cols[(i + j*2) % 5]; c.fillRect(xx, y - lh*.38, ww, lh*.42); xx += ww + W*.025; if (xx > W*.9) break; } } }, {basic:true, res:90});
    cp.mesh.position.set(cx, cy, cz); gInt.add(cp.mesh);
  } else if (ak === 'agent' && kd === 'analysis') {     /* a wall of sticky notes beside the shelves */
    const bx = side, bz = zBack + 1.15;
    K.b(1.15*sc, 1.3, .08, '#f4f1ea', bx, fy + .55, bz); K.b(1.22*sc, 1.36, .05, '#4a5058', bx, fy + .52, bz - .04);
    ['#ffe27a', '#bfe7d9', '#ffd0b8', '#cfe4ff', '#ffe27a', '#ffd0b8'].forEach((c, i) => K.b(.3*sc, .26, .04, c, bx + ((i % 3) - 1)*.34*sc, fy + .78 + Math.floor(i/3)*.4, bz + .06));
  } else if (ak === 'human' && kd === 'decision') {     /* the approve and revise lamps beside the table */
    const px = x - Math.min(1.5, slotW*.36), pz = fz - .9;
    K.b(.12, 1.6, .12, '#4a5058', px, fy, pz); K.b(.5*sc, .16, .2, '#2c3036', px, fy + 1.6, pz);
    lamp('#16b096', 1.3, px - .12*sc, fy + 1.86, pz, .14); lamp('#ffb13b', .8, px + .14*sc, fy + 1.86, pz, .14);
  } else if (ak === 'human' && kd === 'intake') {       /* an in-tray of incoming tickets on the desk */
    K.b(.5*sc, .08, .38*sc, '#3a3f46', x - .55*sc, fy + .86, fz - .2);
    for (let i = 0; i < 5; i++) K.b(.44*sc, .03, .32*sc, i % 2 ? '#ffffff' : '#f4f1ea', x - .55*sc, fy + .94 + i*.035, fz - .2, i*.08);
  }
}
function makeStationRoom(st, tools) {
  const ex = st.ex; if (!ex || !st.g) return null;
  if (ex.interior) { st.g.remove(ex.interior); ex.interior = null; }
  const gInt = new THREE.Group(); st.g.add(gInt); ex.interior = gInt;
  const K = kitOf(gInt), w = st.w, d = ex.d, zc = ex.zc, zBack = ex.zBack, zf = ex.zf;
  const n = st.steps.length, slotW = Math.max(1.8, (w - .56)/n);
  const xs = Array.from({length:n}, (_, k) => -w/2 + .28 + slotW*(k + .5));
  ex.xs = xs; ex.scanRings = []; ex.inLeds = []; ex.streams = []; ex.holos = []; ex.inBots = [];
  const srcsAll = (((typeof D !== 'undefined' && D && D.coverage) || {}).sources || []).filter(has).map(s => String(s).split(/[:(–—]/)[0].trim().slice(0, 24));
  const unitW = itemWords();
  const prevS = scene; scene = gInt;

  const addStream = (p0, p1, p2, col, spd, aiOnly, sz = .17) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(...p2));
    const tGeo = new THREE.TubeGeometry(curve, 20, .032, 6, false);
    const tMat = new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:.24, depthWrite:false});
    const tube = new THREE.Mesh(tGeo, tMat); gInt.add(tube);
    const dMat = glowMat(col, 1.15);
    const dots = [0, 1, 2].map(() => { const m = mk(G.sph, dMat, gInt); m.scale.setScalar(sz); m.castShadow = false; return m; });
    ex.streams.push({curve, tube, dots, spd, aiOnly, sz, off:rnd()});
  };

  xs.forEach((x, k) => {
    const si = st.steps[k], stepObj = (LINE.steps || [])[si] || {}, text = STEPS_TEXT[si] || '';
    const ak = actorAt(st, k), kd = stepKind(text, ak), role = ak === 'agent' ? roleOf(st, k) : '';
    const stTools = (typeof toolsFor === 'function' && stepObj ? (toolsFor(stepObj) || {}).tools : null) || tools.slice(0, 3);
    const artInfo = {text, actor:ak, role, tools:stTools, sources:srcsAll, out:stepObj.out || '', W:unitW};
    const sc = Math.min(1, Math.max(.46, slotW/4.6));

    // Zoned architectural floor + illuminated sub-floor data conduits inside bay k
    const ZK = {intake:'#cfdcee', analysis:'#e6d8bd', build:'#d3d8de', test:'#cbe6dd', review:'#ddd3ee', decision:'#efdcc6', check:'#d6dade', output:'#e8d6b5'};
    K.b(slotW - .14, .04, d - .62, ZK[kd] || '#dfe3e7', x, .74, zc + .05);
    K.b(.24*sc, .048, d - 1.3, '#283240', x - .45*sc, .75, zc + .05);
    K.b(.08*sc, .054, d - 1.4, ak === 'agent' ? 'led' : 'ledA', x - .45*sc, .755, zc + .05);
    K.b(slotW - .36, .054, .11, ak === 'agent' ? 'led' : ak === 'human' ? 'ledA' : '#16b096', x, .755, zf - .38);
    if (k > 0) K.b(.08, .65, d - .7, '#b8c0c8', x - slotW/2 + .04, .75, zc + .05);

    // Rear-wall high-res live data screen (`artDraw`) + step badge (zero invented numbers!)
    const sw = Math.min(3.6, Math.max(1.4, slotW - .32)), sh = Math.min(2.2, Math.max(1.05, sw*.64));
    const sy = 1.65 + sh/2, draw = artDraw(kd, artInfo);
    if (draw) {
      K.b(sw + .22, sh + .22, .14, '#1d2024', x, 1.54, zBack + .24);
      const cp = canvasPlane(sw, sh, draw, {basic:true, res:115});
      cp.mesh.position.set(x, sy, zBack + .33); gInt.add(cp.mesh);
    }
    const hdr = canvasPlane(sw + .18, .44, (c, W, H) => {
      c.fillStyle = '#18233a'; c.fillRect(0, 0, W, H);
      c.fillStyle = ak === 'agent' ? '#9fd0ff' : ak === 'human' ? '#ffb13b' : '#cbd5e1';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFill(c, `STEP ${si + 1} · ${(ACT[ak] || ACT.system).label.toUpperCase()}`, W/2, H/2 + 2, W*.92, Math.round(H*.54), 800);
    }, {basic:true, res:85});
    hdr.mesh.position.set(x, 1.68 + sh + .34, zBack + .32); gInt.add(hdr.mesh);

    // Arrival Laser Scan Ring over the conveyor belt (`PBZ = 1`)
    {
      const srMat = new THREE.MeshBasicMaterial({color:ak === 'human' ? '#ff8a47' : ak === 'agent' ? '#4aa3ff' : '#16b096', transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false});
      const sr = new THREE.Mesh(new THREE.RingGeometry(.9, 1.3, 36), srMat);
      sr.rotation.x = -Math.PI/2; sr.position.set(x, 2.1, PBZ); gInt.add(sr);
      ex.scanRings.push({mesh:sr, mat:srMat, x});
    }

    // Proportional interior workstation furniture + AI racks + holographic synthesis pads + live data streams!
    const fy = .78, fz = zc + .35;
    sigProp(K, kd, ak, x, fy, fz, zBack, slotW, sc, gInt);
    if (ak === 'agent') {
      const ab = agentBot(x - .55*sc, fz + .65, Math.PI, gInt, {role}); ab.position.y = fy; ab.scale.setScalar(Math.max(.74, sc)); ex.inBots.push(ab);
      // Rear AI Context & Tool Ingestion Server Tower
      const rx = x - Math.min(1.25, slotW*.33), rz = zBack + .78;
      K.b(.68*sc, 1.95, .52*sc, '#1e2736', rx, fy, rz);
      for (let b = 0; b < 4; b++) K.b(.52*sc, .07, .06, b % 2 ? 'led' : 'ledA', rx, fy + .38 + b*.38, rz + .27*sc);
      // Foreground Holographic Synthesis Pedestal + Spinning Hologram!
      const hx = x + .52*sc, hz = fz + 1.15;
      K.b(.95*sc, .68, .68*sc, '#283240', hx, fy, hz);
      K.b(1.02*sc, .06, .74*sc, 'glass', hx, fy + .68, hz);
      const holo = mk(new THREE.OctahedronGeometry(.26*Math.max(.75, sc), 0), glowMat('#4aa3ff', .95), gInt);
      holo.position.set(hx, fy + 1.12, hz); holo.castShadow = false; ex.holos.push(holo);
      // Live 3D Data Streams: (1) Context Rack/Screen -> AI Agent, (2) AI Agent/Hologram -> Work Item on Belt!
      addStream([rx, fy + 1.75, rz + .25], [x - .55*sc, fy + 2.35, (rz + fz)/2], [x - .55*sc, fy + 1.35, fz + .55], '#ffb13b', .62, true, .15);
      addStream([hx, fy + 1.05, hz], [x + .2*sc, fy + 2.15, (hz + PBZ)/2], [x, 1.85, PBZ], '#4aa3ff', .75, true, .18);

      if (kd === 'analysis') {
        K.b(2.0*sc, .74, 1.0*sc, '#8a6a4c', x + .42*sc, fy, fz - .65);
        K.b(.42*sc, .04, .52*sc, '#ffffff', x + .22*sc, fy + .75, fz - .6);
        K.c(.06, .55, '#4a5058', x + .95*sc, fy + .74, fz - .9);
        K.s(.18, '#e8b931', x + .95*sc, fy + 1.38, fz - .9);
        K.b(Math.min(1.9, slotW*.52), 1.85, .36, '#6d4f38', x + .35*sc, fy, zBack + .68);
        for (let r = 0; r < 3; r++) for (let b = -2; b <= 2; b++) K.b(.18*sc, .4, .26, ['#4a6fa8', '#12a58c', '#e08a3c'][(r + b + 3) % 3], x + (.35 + b*.26)*sc, fy + .18 + r*.56, zBack + .74);
      } else if (kd === 'test') {
        K.b(2.0*sc, .78, 1.0*sc, '#e6ece9', x + .4*sc, fy, fz - .6);
        for (let i = 0; i < 5; i++) K.c(.06, .36, i === 3 ? '#e0645a' : '#16b096', x + (-.1 + i*.22)*sc, fy + .78, fz - .6);
        const L = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial({color:'#ffffff'}), 24); gInt.add(L);
        for (let i = 0; i < 24; i++) { _o.position.set(x + (.85 + (i % 4)*.22)*sc, fy + .45 + Math.floor(i/4)*.22, fz - 1.4); _o.rotation.set(0, 0, 0); _o.scale.set(.17*sc, .13, .05); _o.updateMatrix(); L.setMatrixAt(i, _o.matrix); L.setColorAt(i, new THREE.Color('#16b096')); }
        K.b(1.15*sc, 1.65, .22, '#2c3036', x + 1.15*sc, fy, fz - 1.52);
        ex.inLeds.push(L);
      } else if (kd === 'review') {
        K.b(2.0*sc, .76, 1.0*sc, '#dfe6ef', x + .35*sc, fy, fz - .55);
        const lr = mk(new THREE.TorusGeometry(.4*sc, .06, 10, 28), glowMat('#4aa3ff', .65), gInt);
        lr.rotation.x = Math.PI/2; lr.position.set(x + .38*sc, fy + 1.25, fz - .55);
        K.c(.06, 1.25, '#4a5058', x + .92*sc, fy, fz - .9);
      } else {
        K.b(2.1*sc, .8, 1.02*sc, '#55595f', x + .4*sc, fy, fz - .6);
        K.b(2.0*sc, .05, .34*sc, 'glow', x + .4*sc, fy + .8, fz - .42);
        ['#2f7fe6', '#12a58c', '#e08a3c', '#2f7fe6'].forEach((c, i) => K.b(.26*sc, .2, .26*sc, c, x + (-.1 + i*.32)*sc, fy + .82, fz - .7));
      }
    } else if (ak === 'human') {
      // Side Kanban / Architecture Briefing Board inside human room
      const bx = x - Math.min(1.2, slotW*.33), bz = zBack + .95;
      K.b(1.05*sc, 1.55, .1, '#f4f1ea', bx, fy + .3, bz); K.b(1.12*sc, 1.62, .07, '#4a5058', bx, fy + .27, bz - .04);
      for (const s of [-.4, .4]) K.b(.06, .35, .08, '#4a5058', bx + s*sc, fy, bz);
      ['#ffe27a', '#bfe7d9', '#ffd0b8', '#cfe4ff'].forEach((c, i) => K.b(.34*sc, .28, .04, c, bx + ((i % 2) ? .22 : -.22)*sc, fy + .62 + Math.floor(i/2)*.42, bz + .06));
      // Human Decision / Dispatch Stream -> Belt Item
      addStream([x, fy + 1.15, fz + .4], [x, fy + 2.05, (fz + PBZ)/2], [x, 1.85, PBZ], '#ff8a47', .48, false, .15);

      if (kd === 'intake') {
        K.b(Math.min(2.6, slotW - .6), .85, .85, '#8d7d6c', x + .15*sc, fy, fz - .2);
        K.b(.65*sc, .05, .38*sc, 'ledA', x + .15*sc, fy + .86, fz - .1);
        const p1 = human(x - .35*sc, fz - 1.05, 0, fy, gInt, CREW[k % CREW.length], {pose:'type', hat:false}); p1.scale.setScalar(Math.max(.75, sc));
        const p2 = human(x + .55*sc, fz + .8, Math.PI, fy, gInt, CREW[(k + 2) % CREW.length], {pose:'tablet', hat:false}); p2.scale.setScalar(Math.max(.75, sc));
      } else {
        const tr = Math.min(1.3, slotW*.27);
        K.c(tr, .1, '#8d7d6c', x + .15*sc, fy + .72, fz + .1); K.c(.22, .72, '#55595f', x + .15*sc, fy, fz + .1);
        K.c(tr*.42, .04, 'ledA', x + .15*sc, fy + .83, fz + .1);
        for (const [ang, j] of [[-2.1, 0], [0, 1], [2.1, 2]]) {
          const px = x + .15*sc + Math.sin(ang)*(tr + .44*sc), pz = fz + .1 - Math.cos(ang)*(tr + .44*sc);
          K.b(.4*sc, .4, .4*sc, '#55595f', px, fy, pz);
          const hp = human(px, pz, -ang, fy, gInt, CREW[(j + k + st.idx) % CREW.length], {pose:'type', hat:false}); hp.scale.setScalar(Math.max(.74, sc));
        }
      }
    } else {
      for (const s of [-1, 1]) {
        const px = x + s*Math.min(1.15, slotW*.32);
        K.b(.55*sc, 1.75, .48*sc, '#232b38', px, fy, zBack + .85);
        K.b(.4*sc, .08, .06, '#16b096', px, fy + 1.35, zBack + 1.1);
      }
      K.b(Math.min(2.0, slotW - .6), .92, .75, '#3a3f46', x, fy, fz - .35);
      K.b(Math.min(1.7, slotW - .8), .06, .35, 'led', x, fy + .92, fz - .25);
      addStream([x, fy + 1.05, fz - .2], [x, fy + 2.05, (fz + PBZ)/2], [x, 1.85, PBZ], '#16b096', .7, false, .15);
      if (kd === 'output') {
        for (const [dx, dy] of [[-.45*sc, 0], [.45*sc, 0], [0, .62]]) K.b(.72*sc, .6, .68*sc, '#d9b98a', x + dx, fy + dy, fz + .95);
      }
    }
  });

  K.done(); scene = prevS;
  return gInt;
}
const shortStep = (t, n = 30) => { const s = stripPhase(t); return s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1) > 8 ? s.lastIndexOf(' ', n - 1) : n - 1) + '…'; };

/* ---------- occluders fade out of the shot instead of hiding the station ---------- */
const FADE = {groups:new Set(), clones:new Map(), k:1, t0:0, pend:null, last:null};
function fadedMat(m) {
  if (!FADE.clones.has(m)) { const c = m.clone(); c.transparent = true; c.depthWrite = false; c.userData.faded = true; c.userData.base = m.transparent ? m.opacity : 1; FADE.clones.set(m, c); }
  return FADE.clones.get(m);
}
function fadeApply(set) {
  for (const g of FADE.groups) if (!set.has(g)) g.traverse(o => { if (o.userData.fm0) { o.material = o.userData.fm0; delete o.userData.fm0; o.castShadow = !!o.userData.cs0; } });
  for (const g of set) if (!FADE.groups.has(g)) g.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && !Array.isArray(o.material) && !o.userData.fm0) { o.userData.fm0 = o.material; o.material = fadedMat(o.material); o.userData.cs0 = o.castShadow; o.castShadow = false; } });
  FADE.groups = set; FADE.t0 = performance.now();
}
/* a building between the camera and the subject fades almost away (to 8 %) and drops its shadow, so no glass block sits in the shot */
function fadeTick(now) { const k = RM ? 1 : Math.min(1, (now - FADE.t0)/450), v = 1 - k*.92; for (const c of FADE.clones.values()) c.opacity = c.userData.base*v; }
function fadeClear() { fadeApply(new Set()); FADE.pend = null; FADE.last = null; }
function targetFor(s) {
  const R = WORLDS.plant, keys = s.focus || (s.stop ? [s.stop] : []);
  const groups = keys.map(k => R.B[k]).filter(Boolean);
  const boxes = groups.map(visBox).filter(b => !b.isEmpty());
  if (s.crateFocus && R.crate.visible) boxes.push(new THREE.Box3().setFromCenterAndSize(R.crate.position.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(2, 2.6, 2)));
  return {groups, boxes};
}
function samplePts(b) { const pts = [], c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); for (const fx of [-.32, 0, .32]) for (const fy of [-.44, -.25, .1, .38]) pts.push(new THREE.Vector3(c.x + fx*s.x, c.y + fy*s.y, b.max.z - .25)); pts.push(new THREE.Vector3(c.x, b.max.y - .2, c.z)); return pts; }
const _ray = new THREE.Raycaster();
function rayBlockers(tgt, ignoreFaded) {
  const R = WORLDS.plant, cam = camera.position, cands = Object.values(R.B).filter(g => g.visible && !tgt.groups.includes(g) && !(ignoreFaded && FADE.groups.has(g)));
  const boxes = cands.map(g => new THREE.Box3().setFromObject(g)), occ = new Set(); let total = 0, blocked = 0;
  for (const b of tgt.boxes) for (const p of samplePts(b)) {
    total++; const dir = p.clone().sub(cam), dist = dir.length(); _ray.set(cam, dir.normalize()); _ray.camera = camera; _ray.far = dist - .4; let hit = false;
    cands.forEach((g, i) => { if (!_ray.ray.intersectsBox(boxes[i])) return; if (_ray.intersectObject(g, true).some(h => (h.object.isMesh || h.object.isInstancedMesh) && !h.object.isSprite && !(h.object.material.transparent && h.object.material.opacity < .5))) { occ.add(g); hit = true; } });
    if (hit) blocked++;
  }
  return {occ, vis:total ? 1 - blocked/total : 1};
}
function runFade(s) { if (world !== 'plant') return; const t = targetFor(s); if (!t.boxes.length) { fadeApply(new Set()); return; } FADE.last = s; fadeApply(rayBlockers(t, false).occ); }

/* ---------- shots: stations framed into the free area right of the card ---------- */
const DIR_ST = new THREE.Vector3(.4, .56, 1).normalize(), DIR_IN = new THREE.Vector3(.22, .78, 1).normalize(), DIR_LN = new THREE.Vector3(.14, 1.02, 1).normalize();
function freeFrac() { const w = sceneEl.clientWidth || innerWidth; if (w <= 760 || document.body.classList.contains('free')) return .9; return Math.max(.36, (w - (($('#dk') || {}).offsetWidth || 0) - 110)/w); }
function fitDist(width, height) { const th = Math.tan(THREE.MathUtils.degToRad(camera.fov/2)), tw = th*camera.aspect; const hf = (sceneEl.clientWidth || innerWidth) <= 760 && !document.body.classList.contains('free') ? (() => { const b = phoneBand(), h = sceneEl.clientHeight || innerHeight; return Math.max(.3, (b.bot - b.top)/h); })() : .76; return Math.max(width/(2*tw*freeFrac()), height/(2*th*hf), 22); }
function shotStation(st, k = 1) { const tg = new THREE.Vector3(st.x + .6, 2.6, -2.2); flyTo(tg, tg.clone().addScaledVector(DIR_ST, fitDist(st.w + 18, 15)*k*1.08)); userMoved = true; }
function shotStationCutaway(st, inside = 0, k = 1) {
  FIT = null;
  const wsX = (st.ex && st.ex.xs && st.ex.xs[inside]) || 0;
  const n = st.steps.length, bay = n >= 4; /* a work bay of 4 to 6 places is framed whole, from its middle */
  const sh = 1 - Math.min(1, LINE.scale || 1); /* a scaled-down line keeps the belt and the item in front of a small room: aim nearer the belt, stand further back */
  const tg = new THREE.Vector3(st.x + (bay ? 0 : wsX*.35), 1.9, CHZ + 2.2 + sh*3.2);
  /* on a phone the room sits in the band above the card: a step further back keeps it clear of the card */
  const ph = ((sceneEl.clientWidth || innerWidth) <= 760 ? 1.12 : 1) * (st.actor === 'system' || st.kind === 'review' ? 1.16 : 1) * (bay ? 1 + .07*(n - 3) : 1) * (1 + sh*.42); /* a system room has its gate over the belt in front, a review studio its cantilever: frame them whole */
  flyTo(tg, tg.clone().addScaledVector(DIR_IN, fitDist(Math.max(st.w + 4.8, 12.6), 10.6)*k*ph));
  userMoved = true;
}
function shotShip(k = 1) { const s = LINE.ship, tg = new THREE.Vector3(s.x + 5, 3, -3); flyTo(tg, tg.clone().addScaledVector(DIR_ST, fitDist(34, 16)*k)); userMoved = true; }
function shotLine(k = 1) { const tg = new THREE.Vector3((LINE.x0 + LINE.x1)/2, 3, -6); flyTo(tg, tg.clone().addScaledVector(DIR_LN, fitDist(LINE.x1 - LINE.x0 + 14, 26)*k)); userMoved = true; }

/* ---------- the camera corridor in front of the line stays low: the crane site swaps with the training centre ---------- */
function moveBuilding(R, key, dx, dz) {
  const g = R.B[key], o = R.obj[key]; if (!g || !o) return;
  g.position.x += dx; g.position.z += dz; o.pos = [o.pos[0] + dx, o.pos[1], o.pos[2] + dz];
  if (o.b) o.b = {...o.b, x:o.b.x + dx, z:o.b.z + dz}; if (o.door) o.door = [o.door[0] + dx, o.door[1], o.door[2] + dz];
}
function clearCorridor(R) { if (R.corridor) return; R.corridor = true; moveBuilding(R, 'build', 0, 21); moveBuilding(R, 'training', 0, -21); }
