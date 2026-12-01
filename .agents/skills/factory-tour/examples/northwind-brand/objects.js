/* Northwind Insurance · signature objects (fictional example brand). Built with the brand API only:
   a.box/cyl/sph/cone/torus/extrude/lathe/logo/motif, palette refs (ink, paper, panel, line, primary, action, accent) or hex. */
api.defObject('umbrella', {name:'Umbrella', build(g, a) {
  a.cyl(g, .14, 6.2, 'ink');
  a.cone(g, 4.4, 1.9, 'primary', 0, 5.4, 0, 8);
  a.cone(g, 4.42, .5, 'paper', 0, 5.36, 0, 8);
  a.sph(g, .24, 'ink', 0, 7.42, 0);
  a.torus(g, .45, .12, 'ink', .45, .1, 0, 0);
}});
api.defObject('house', {name:'House', build(g, a) {
  a.box(g, 4, 2.6, 3.4, 'paper');
  a.extrude(g, [[-2.35, 0], [2.35, 0], [0, 1.7]], 3.8, 'primary', {y:2.6});
  a.box(g, .8, 1.5, .08, 'ink', 0, 0, 1.74);
  for (const x of [-1.25, 1.25]) a.box(g, .7, .7, .08, '#9cc4ee', x, 1.2, 1.74);
  a.box(g, .5, 1.1, .5, 'line', 1.1, 3.1, -.6);
}});
api.defObject('policy-box', {name:'Policy box', parts:true, build(g, a, o = {}) {
  const walls = (h, y0) => { for (const [w, d, x, z] of [[1.8, .06, 0, .64], [1.8, .06, 0, -.64], [.06, 1.22, .87, 0], [.06, 1.22, -.87, 0]]) a.box(g, w, h, d, 'primary', x, y0, z); };
  if (o.part === 'tray') { a.box(g, 1.8, .14, 1.34, 'primary'); walls(.2, .14); a.box(g, 1.84, .06, 1.38, 'focus', 0, .34, 0); a.logo(g, .8, .2, {y:.24, z:.675, color:'paper', bg:'primary'}); return; }
  if (o.part === 'lid') { const h = o.h || 1; a.box(g, 1.86, h, 1.4, 'primary'); a.box(g, 1.9, .08, 1.44, 'focus', 0, h*.62, 0); for (const s of [-1, 1]) a.logo(g, 1, Math.min(.46, h*.45), {y:h*.3, z:s*.705, ry:s > 0 ? 0 : Math.PI, color:'paper', bg:'primary'}); return; }
  a.box(g, 1.8, .9, 1.34, 'primary'); a.box(g, 1.86, .2, 1.4, 'ink', 0, .9, 0); a.logo(g, 1, .4, {y:.42, z:.675, color:'paper', bg:'primary'});
}});
