# Write the client's objects

A brand's signature objects are built in `brands/<slug>/objects.js`. That file is plain JavaScript run with a single argument, `api`, and it never sees the engine. Keep the factory's style: low-poly forms, flat colours, no textures except the logo and the motif, and recognisable silhouettes at 30–60 m.

```js
api.defObject('sneaker', {name:'Sneaker', build(g, a) {
  a.extrude(g, [[0, 0], [2.8, 0], [2.9, .3], [2.2, .55], [1.2, 1.05], [.2, 1.1], [0, .6]], 1, 'paper', {bevel:.04});
  a.box(g, 2.9, .22, 1.04, 'ink', 1.45, -.02, 0);
  for (const x of [1.1, 1.35, 1.6]) a.box(g, .1, .62, 1.06, 'ink', x, .28, 0, .5);
}});
```

## The API

| Call | Builds |
| --- | --- |
| `a.box(g, w, h, d, colour, x, y, z, ry)` | A box standing on `y` |
| `a.cyl(g, r, h, colour, x, y, z, rTop, segments)` | A cylinder or frustum standing on `y` |
| `a.sph(g, r, colour, x, y, z, squash)` | A sphere centred on `y` |
| `a.cone(g, r, h, colour, x, y, z, segments)` | A cone standing on `y` |
| `a.torus(g, R, tube, colour, x, y, z, rx)` | A ring, flat by default |
| `a.extrude(g, points, depth, colour, {x, y, z, ry, rx, bevel})` | A 2D profile (x right, y up) extruded along z and centred |
| `a.lathe(g, points, colour, {x, y, z, seg})` | A profile turned around the y axis |
| `a.mesh(g, geometry, colour, {x, y, z, ry})` | Any Three.js geometry, such as `new a.THREE.IcosahedronGeometry(1, 1)` |
| `a.logo(g, w, h, {color, bg, x, y, z, ry, lockup})` | A plane with the client's mark, or the full logo with `lockup` |
| `a.motif(g, w, h, {color, bg, x, y, z, ry})` | A plane with the brand's motif |
| `a.group(g)`, `a.mat(colour)`, `a.THREE` | A sub-group, a brand material, Three.js for geometry only |
| `api.defObject(id, {name, parts, build(g, a, opts)})` | Registers the object under `objects.js:<id>` |

A colour is a palette reference or a hex value:
- palette references: `ink`, `paper`, `panel`, `line`, `primary`, `action`, `accent`, `sign`, `hero`, `focus`;
- hex values: `'#c0563b'`.

Brand colours are never remapped. Use `focus` only for the orange band that marks the work item.

## Rules

- **Size.** Build at real scale, about 1 unit = 1 m, standing on y = 0 and centred on x and z. The engine fits each slot: landmark 15 m, yard 3.2 m (library world props keep their size), cargo 0.9 m, gallery 5 m.
- **Budget.** At most 3,000 triangles per object, so use few segments (8–18) on round parts. The check reports the count.
- **No coplanar faces.** Two boxes must not share a face plane where they overlap. Offset a lid, band or decal by at least 0.02. The check reports `z-fight`; flush shoebox lids made the old adidas deck flicker.
- **No text but the logo.** Never draw words or numbers: props never carry facts. `a.logo` and `a.motif` are the only textures. The check rejects `objects.js` that uses canvas, text, the DOM, the network or imports.
- **Meanings.** Avoid AI blue, the people's warm orange and the status greens and reds as large surfaces.

## Slots

| Slot | Where the engine puts it | Count |
| --- | --- | --- |
| `item` | The work item's package: `parts:true` and `build(g, a, {part})`. `part: 'tray'` is the open base. Keep the crate footprint 1.8 × 1.34, put the top of the walls at most 0.34 and add a `focus` band. `part: 'lid'` closes it at the output step, `h` units tall from y = 0 on a 1.86 × 1.4 footprint. Without a part it is the closed package. | One; a branded crate when none |
| `landmark` | A sculpture on a plinth in the south yard beyond the front road (else north of the line): every wide shot sees it, no station shot looks that way | First one |
| `yard` | Free yard space outside the camera corridor: client objects prefer the south yard, the world's large props the north | Up to 8, with the world's props |
| `cargo` | Stacked beside the dock and its brand flags | First one, 4 copies |

Every object also appears in the gallery: open the tour with `?gallery`, or look at the brand board. When an object would help other clients of the same industry, move its builder into `BRAND_LIB` in `assets/src/brand.js` with palette references only, so a later brand can use it as `lib:<id>`.
