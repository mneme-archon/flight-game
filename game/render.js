/* LANTERN LINE / painted coastal aviation.
   Rendering only: seeded scenery, perspective world, built aircraft, flight deck. */
(function (root) {
  'use strict';
  const D = root.LData;
  const W = root.LWorld;
  const TAU = Math.PI * 2;
  const ink = '#172f35';
  const cream = '#eee4c8';
  const amber = '#ffd16a';

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 1280;
      this.height = 800;
      this.camera = { x: 0, y: 200, z: 0, heading: 0 };
      this.horizon = 310;
      this.focal = 800;
      this.scenery = new WeakMap();
    }

    // 01 / Canvas and shared drawing vocabulary.
    resize() {
      const ratio = Math.min(2, root.devicePixelRatio || 1);
      const width = Math.round(root.innerWidth * ratio);
      const height = Math.round(root.innerHeight * ratio);
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      this.ctx.setTransform(width / 1280, 0, 0, height / 800, 0, 0);
    }

    project(point) {
      const c = this.camera;
      const dx = point.x - c.x;
      const dz = point.z - c.z;
      const x = dx * Math.cos(c.heading) - dz * Math.sin(c.heading);
      const z = dx * Math.sin(c.heading) + dz * Math.cos(c.heading);
      if (z < 18) return null;
      const s = this.focal / z;
      return { x: 640 + x * s, y: this.horizon - (point.y - c.y) * s, s, z };
    }

    polygon(points, fill, stroke = null, width = 1) {
      if (points.some(p => !p)) return;
      const c = this.ctx;
      c.beginPath();
      points.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
    }

    worldPolygon(points, fill, stroke) {
      this.polygon(points.map(p => this.project(p)), fill, stroke);
    }

    line(a, b, color, width = 1) {
      if (!a || !b) return;
      const c = this.ctx;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }

    label(text, x, y, size = 12, color = cream, align = 'left') {
      const c = this.ctx;
      c.font = `${size >= 20 ? 'bold ' : ''}${size}px monospace`;
      c.fillStyle = color;
      c.textAlign = align;
      c.fillText(text, x, y);
    }

    ellipse(x, y, rx, ry, fill, stroke = null, width = 1) {
      const c = this.ctx;
      c.beginPath();
      c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
    }

    glow(x, y, radius, color) {
      const c = this.ctx;
      const g = c.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, '#ffda8000');
      this.ellipse(x, y, radius, radius, g);
    }

    // 02 / Layered weather, a western rain wall, and moving water.
    sky(game) {
      const c = this.ctx;
      const h = this.horizon;
      const sky = c.createLinearGradient(0, 0, 0, h + 50);
      sky.addColorStop(0, '#183842');
      sky.addColorStop(0.6, '#668180');
      sky.addColorStop(1, '#d3c49b');
      c.fillStyle = sky;
      c.fillRect(0, 0, 1280, 800);
      this.glow(865, h - 80, 175, '#ffe3a869');
      this.ellipse(865, h - 80, 20, 20, '#f4d99c');
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 9; i++) {
          const x = i * 190 - 90 + layer * 67;
          const y = 115 + layer * 53 + Math.sin(i * 2.7) * 20;
          this.ellipse(x, y, 110 + i % 3 * 29, 13 + layer * 5,
            ['#a4b4aa20', '#bfc3ac37', '#ead6ab38'][layer]);
          this.line({ x: x - 70, y: y + 11 }, { x: x + 100, y: y + 11 }, '#eadbb320', 2);
        }
      }
      for (const cloud of game.world.clouds) {
        const p = this.project(cloud);
        if (!p || p.z > 19000) continue;
        this.ellipse(p.x, p.y, Math.min(450, cloud.size * p.s),
          12 + cloud.size * p.s * 0.08, '#d4d1b51a');
      }
      for (let row = 2; row >= 0; row--) {
        const points = [{ x: 0, y: h + 25 }];
        for (let i = 0; i <= 32; i++) {
          points.push({ x: i * 40, y: h - 8 - row * 12
            - Math.abs(Math.sin(i * 0.8 + row * 2)) * (20 + row * 12) });
        }
        points.push({ x: 1280, y: h + 25 });
        this.polygon(points, ['#456c6e', '#6e8985', '#8b9b8d'][row]);
      }
      const sea = c.createLinearGradient(0, h, 0, 800);
      sea.addColorStop(0, '#518b87');
      sea.addColorStop(0.32, '#28686c');
      sea.addColorStop(1, '#103e49');
      c.fillStyle = sea;
      c.fillRect(0, h + 12, 1280, 800 - h);
      // Broken light-path broadens toward the viewer, never a flat yellow stripe.
      for (let i = 0; i < 75; i++) {
        const t = i / 75;
        const y = h + 16 + t * t * 460;
        const x = 865 + Math.sin(i * 2.4) * (8 + t * 70);
        const len = 5 + t * 90;
        this.line({ x: x - len, y }, { x: x + len, y }, '#e9cf8b26', 1 + t * 2);
      }
      for (let i = 0; i < 230; i++) {
        const t = ((i * 71) % 461) / 461;
        const y = h + 18 + t * t * 480;
        const x = (i * 173 + Math.sin(game.elapsed * 0.3 + i) * 8) % 1280;
        const len = 5 + t * 35;
        this.line({ x, y }, { x: x + len, y: y - 1 }, i % 3 ? '#a1c9bd24' : '#092f4245', 1 + t);
      }
      const storm = c.createLinearGradient(0, 0, 660, 0);
      storm.addColorStop(0, '#152b40ed');
      storm.addColorStop(0.7, '#253f4fb0');
      storm.addColorStop(1, '#294a5400');
      const wall = [{ x: 0, y: h + 95 }, { x: 0, y: 165 }];
      for (let i = 0; i <= 18; i++) {
        wall.push({ x: i * 37, y: 168 + Math.sin(i * 1.9) * 15 + i * 1.8 });
      }
      wall.push({ x: 666, y: h + 70 });
      this.polygon(wall, storm);
      for (let i = 0; i < 95; i++) {
        const x = i * 6.4;
        const y = 194 + Math.sin(i * 4.3) * 15;
        this.line({ x, y }, { x: x - 43, y: h + 67 + i % 9 }, '#abc1c32b', 1);
      }
      // The cockpit approach caption occupies this part of the windscreen.
      if (game.camera !== 'cockpit') {
        this.label('THE GALE / WESTERN FRONT', 325, 224, 12, '#d8d5ba');
        this.line({ x: 325, y: 235 }, { x: 515, y: 235 }, '#d8d5ba80');
      }
    }

    // 03 / Cached coastal facets, strata, upland folds and keeper settlements.
    landDetails(land) {
      if (this.scenery.has(land)) return this.scenery.get(land);
      const random = D.rng((land.x * 31 + land.z * 17 + land.height * 103) >>> 0);
      const field = D.fields.some(f => f.name === land.name);
      const peak = { x: land.x - land.rx * 0.12, z: land.z + land.rz * 0.13,
        y: land.height + (field ? 6 : land.height * 0.35 + 17) };
      const trees = [];
      for (let i = 0; i < 22; i++) {
        const x = land.x + (random() - 0.5) * land.rx * 1.35;
        const z = land.z + (random() - 0.5) * land.rz * 1.2;
        if (field && Math.abs(x - land.x) < 210) continue;
        trees.push({ x, z, y: land.height + 2, size: 10 + random() * 18 });
      }
      const houses = [];
      for (let i = 0; i < (field ? 4 : 2); i++) {
        houses.push({ x: land.x + land.rx * (0.33 + i * 0.07),
          z: land.z - land.rz * 0.2 + i * 38, y: land.height + 3 });
      }
      const result = { peak, trees, houses };
      this.scenery.set(land, result);
      return result;
    }

    island(land) {
      const center = this.project({ x: land.x, y: land.height, z: land.z });
      if (!center || center.z > 22000) return;
      const rim = land.rim;
      const detail = this.landDetails(land);
      const faces = rim.map((a, i) => ({ a, b: rim[(i + 1) % rim.length], i }));
      const depth = p => (p.x - this.camera.x) * Math.sin(this.camera.heading)
        + (p.z - this.camera.z) * Math.cos(this.camera.heading);
      faces.sort((a, b) => depth(b.a) - depth(a.a));
      for (const { a, b, i } of faces) {
        const low = p => ({ ...p, y: 0 });
        this.worldPolygon([a, b, low(b), low(a)],
          ['#a38657', '#bda06b', '#8e7651', '#c4a974', '#967c55'][i % 5], '#4d6655');
        for (const f of [0.24, 0.55, 0.79]) {
          this.line(this.project({ ...a, y: a.y * f }),
            this.project({ ...b, y: b.y * f }), f === 0.55 ? '#e1bd8059' : '#514e3d55', 1.5);
        }
      }
      this.worldPolygon(rim, '#72845b', '#b9b887');
      for (let i = 0; i < rim.length; i++) {
        this.worldPolygon([rim[i], rim[(i + 1) % rim.length], detail.peak],
          ['#7b8c60', '#859168', '#6b8058', '#607653', '#74885c'][i % 5]);
        const a = { ...rim[i], y: 1 };
        const b = { ...rim[(i + 1) % rim.length], y: 1 };
        this.line(this.project(a), this.project(b), '#d0ddbc8a', Math.min(3, center.s * 3));
      }
      if (center.z > 10500) return;
      const props = [...detail.trees.map(p => ({ ...p, tree: true })), ...detail.houses];
      props.sort((a, b) => depth(b) - depth(a));
      for (const item of props) {
        const p = this.project(item);
        if (!p) continue;
        if (item.tree) {
          const s = Math.max(1, item.size * p.s);
          this.line(p, { x: p.x, y: p.y - s }, '#5c5b3e', Math.max(1, p.s * 3));
          this.polygon([{ x: p.x - s * 0.4, y: p.y - s * 0.3 },
            { x: p.x, y: p.y - s * 1.6 }, { x: p.x + s * 0.4, y: p.y - s * 0.3 }], '#2e584b');
          this.line({ x: p.x, y: p.y - s * 1.4 }, { x: p.x - s * 0.2, y: p.y - s * 0.4 }, '#6c8757');
        } else {
          const s = Math.max(1.5, p.s * 12);
          this.polygon([{ x: p.x - s, y: p.y }, { x: p.x + s, y: p.y },
            { x: p.x + s, y: p.y - s }, { x: p.x - s, y: p.y - s }], '#d7c59a', ink);
          this.polygon([{ x: p.x - s * 1.2, y: p.y - s }, { x: p.x, y: p.y - s * 1.7 },
            { x: p.x + s * 1.2, y: p.y - s }], '#405c55');
          this.ctx.fillStyle = amber;
          this.ctx.fillRect(p.x - s * 0.5, p.y - s * 0.75, s * 0.4, s * 0.45);
        }
      }
    }

    // 04 / Grass approaches: threshold piano keys, edge lights, PAPI and sock.
    strip(field, game) {
      const point = (x, z, y = 28) => W.stripPoint(field, x, z, y);
      const half = field.length / 2;
      const quad = (x1, x2, z1, z2, color) => this.worldPolygon([
        point(x1, z1), point(x2, z1), point(x2, z2), point(x1, z2)
      ], color);
      quad(-65, 65, -half - 35, half + 35, '#48684a');
      quad(-46, 46, -half, half, '#9b9f6b');
      for (let z = -half; z < half; z += 45) {
        quad(-44, 44, z, Math.min(z + 21, half), '#aeb37b45');
      }
      quad(-46, -43, -half, half, '#ddd9a2');
      quad(43, 46, -half, half, '#ddd9a2');
      for (let z = -half + 70; z < half - 60; z += 75) quad(-2, 2, z, z + 35, cream);
      for (const end of [-1, 1]) {
        for (let x = -34; x <= 30; x += 12) {
          quad(x, x + 6, end * (half - 16), end * (half - 57), '#fff0c7');
        }
        for (let i = 0; i < 4; i++) {
          const p = this.project(point(-75 - i * 12, end * (half - 55), 31));
          if (!p) continue;
          this.glow(p.x, p.y, Math.max(3, p.s * 5), '#ffbc6960');
          this.ellipse(p.x, p.y, Math.max(1.4, p.s * 2), Math.max(1, p.s), i < 2 ? '#ff8665' : '#fff1cf');
        }
      }
      for (let z = -half; z <= half; z += 100) {
        for (const side of [-1, 1]) {
          const p = this.project(point(side * 51, z, 30));
          if (p) this.ellipse(p.x, p.y, Math.max(1, p.s * 1.8), 1.5, '#ffdda0');
        }
      }
      const sock = this.project(point(85, -half + 60, 74));
      const base = this.project(point(85, -half + 60));
      this.line(base, sock, cream, 2);
      if (sock) {
        const len = Math.max(10, sock.s * 38);
        this.polygon([sock, { x: sock.x + len, y: sock.y + 5 },
          { x: sock.x + len, y: sock.y + 10 }, { x: sock.x, y: sock.y + 9 }], '#ea9260', cream);
        for (let i = 1; i <= 3; i++) this.line({ x: sock.x + len * i / 4, y: sock.y + i },
          { x: sock.x + len * i / 4, y: sock.y + 9 }, cream, 2);
      }
      const p = this.project(point(0, 0, 35));
      if (p && p.z < 8500) this.label(field.name.toUpperCase(), p.x, p.y - 18, 12, cream, 'center');
      this.worldPolygon([point(-110, 20), point(-180, 20), point(-180, 20, 65), point(-110, 20, 65)], '#c8b889', ink);
      this.worldPolygon([point(-110, 20, 65), point(-180, 20, 65), point(-180, 100, 65), point(-110, 100, 65)], '#3d5755', ink);
    }

    // 05 / Monumental lantern towers and navigable amber hoops.
    beacon(b, index, game) {
      const p = this.project(b);
      if (!p || p.z > 17000) return;
      const lit = game.lit.has(index);
      const bottom = b.y - 39;
      const top = b.y + 57;
      const at = (x, y, z = 0) => ({ x: b.x + x, y, z: b.z + z });
      this.worldPolygon([at(-25, bottom, -14), at(8, bottom, -19), at(6, top, -10), at(-16, top, -7)], '#ead9b3', ink);
      this.worldPolygon([at(8, bottom, -19), at(26, bottom, 9), at(17, top, 7), at(6, top, -10)], '#ad956b', ink);
      for (let y = bottom + 17; y < top; y += 21) {
        this.line(this.project(at(-21, y, -12)), this.project(at(8, y, -17)), '#ac956c', 2);
      }
      const tp = this.project(at(0, top + 5, -6));
      if (tp) {
        const s = Math.max(2, p.s * 21);
        const sweep = Math.sin(game.elapsed * 0.6 + index);
        // Next dark tower catches dusk; burning towers cast full beams.
        const next = game.sortie.chain.find(i => !game.lit.has(i));
        if (lit || index === next) {
          const reach = Math.min(320, p.s * 420);
          const beam = this.ctx.createLinearGradient(tp.x, tp.y, tp.x + reach, tp.y);
          beam.addColorStop(0, lit ? '#ffe8a569' : '#ffe8a52b');
          beam.addColorStop(1, '#ffe8a500');
          this.polygon([tp, { x: tp.x + reach * (0.8 + sweep * 0.2), y: tp.y - reach * 0.18 },
            { x: tp.x + reach, y: tp.y + reach * 0.08 }], beam);
        }
        this.glow(tp.x, tp.y, s * 3.3, lit ? '#ffdc8580' : '#ffcc6840');
        this.ctx.fillStyle = '#334b49';
        this.ctx.fillRect(tp.x - s, tp.y - s, s * 2, s * 1.5);
        this.ctx.fillStyle = lit ? '#ffe59a' : '#c6914e';
        this.ctx.fillRect(tp.x - s * 0.73, tp.y - s * 0.8, s * 1.46, s);
        this.line({ x: tp.x, y: tp.y - s }, { x: tp.x, y: tp.y + s * 0.5 }, ink, 2);
        this.polygon([{ x: tp.x - s * 1.4, y: tp.y - s },
          { x: tp.x, y: tp.y - s * 1.85 }, { x: tp.x + s * 1.4, y: tp.y - s }], '#2e4949', cream);
      }
      if (!game.sortie.chain.includes(index)) return;
      const ring = this.project({ x: b.x, y: b.ring, z: b.z });
      if (!ring) return;
      const r = Math.max(5, b.radius * ring.s);
      const c = this.ctx;
      c.save();
      c.shadowColor = lit ? '#a1e5bb' : amber;
      c.shadowBlur = 18;
      this.ellipse(ring.x, ring.y, r, r, null, lit ? '#9de1ba' : '#ffce6b', Math.max(2.5, r * 0.045));
      c.shadowBlur = 0;
      this.ellipse(ring.x, ring.y, r - Math.min(7, r * 0.13), r - Math.min(7, r * 0.13), null, '#ffe9ae8a', 1);
      c.restore();
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16;
        this.line({ x: ring.x + Math.cos(a) * (r + 3), y: ring.y + Math.sin(a) * (r + 3) },
          { x: ring.x + Math.cos(a) * (r + (i % 4 ? 9 : 15)), y: ring.y + Math.sin(a) * (r + (i % 4 ? 9 : 15)) }, '#ffe1a0', 2);
      }
      this.label(`${lit ? '✓' : '◇'} ${b.name.toUpperCase()}`, ring.x, ring.y - r - 24, 14, amber, 'center');
      if (r > 18) this.label(lit ? 'LAMP BURNING' : 'THREAD TO RELIGHT', ring.x, ring.y + r + 25, 11, cream, 'center');
    }

    boat(boat, game) {
      const z = boat.z + game.elapsed * boat.speed;
      const p = this.project({ x: boat.x, y: 5, z });
      if (!p || p.z > 12000) return;
      const s = Math.max(1, p.s * 15);
      for (let i = 1; i <= 3; i++) {
        this.line({ x: p.x - s * 0.5, y: p.y + s }, { x: p.x - s * (2 + i), y: p.y + s * (5 + i * 3) }, '#d3e4cc45', 1.5);
        this.line({ x: p.x + s * 0.5, y: p.y + s }, { x: p.x + s * (2 + i), y: p.y + s * (5 + i * 3) }, '#d3e4cc45', 1.5);
      }
      this.polygon([{ x: p.x, y: p.y - s * 2 }, { x: p.x + s, y: p.y },
        { x: p.x + s * 0.6, y: p.y + s * 2 }, { x: p.x - s * 0.6, y: p.y + s * 2 },
        { x: p.x - s, y: p.y }], '#d7c79a', ink);
      this.line({ x: p.x, y: p.y }, { x: p.x, y: p.y - s * 3 }, cream, 1.5);
      this.ellipse(p.x, p.y - s, s * 0.3, s * 0.3, amber);
    }

    // 06 / Rear-above chase airframe. Deliberate painter order keeps the long
    // body readable across the wing: nose at -90, tail at +75, wing at -45.
    // Asymmetric deck/side facets supply the slight three-quarter viewpoint.
    aircraft(game, x = 640, y = 540, scale = 1) {
      const c = this.ctx;
      const p = game.plane;
      c.save();
      c.translate(x, y);
      c.rotate(p.bank * 0.45 + 0.025);
      c.scale(scale, scale * W.clamp(1 + p.pitch * 0.7, 0.78, 1.25));
      const poly = (vertices, fill, stroke = '#554832', width = 1.2) =>
        this.polygon(vertices.map(([x, y]) => ({ x, y })), fill, stroke, width);
      const rod = (x1, y1, x2, y2, color, width = 1) =>
        this.line({ x: x1, y: y1 }, { x: x2, y: y2 }, color, width);
      const paint = p.spec.color;
      const wing = c.createLinearGradient(0, -65, 0, -23);
      wing.addColorStop(0, '#f5dc9c');
      wing.addColorStop(0.23, paint);
      wing.addColorStop(1, '#b58748');
      // Wing undersides and leading faces are separate from the upper skins.
      for (const side of [-1, 1]) {
        const v = points => points.map(([a, b]) => [a * side, b]);
        poly(v([[21,-48],[211,-57],[214,-48],[205,-22],[23,-18]]), '#6e6044');
        poly(v([[20,-57],[211,-66],[214,-57],[21,-48]]), '#e2bd76');
        poly(v([[20,-57],[211,-66],[205,-30],[22,-26]]), wing);
        poly(v([[22,-26],[205,-30],[205,-22],[23,-18]]), '#83643f');
        rod(side*33,-54,side*207,-62,'#fff0bf',1.6);
        for (let n = 54; n < 206; n += 27) {
          rod(side*n,-56-n*0.035,side*(n-3),-27-n*0.015,'#866b3e55');
        }
        poly(v([[112,-36],[201,-39],[200,-30],[111,-28]]), p.flaps ? '#d7a154' : '#d2ad6c');
        rod(side*116,-35,side*198,-38,'#665334');
        rod(side*155,-38,side*154,-30,'#675535');
        // Lift struts descend from the wing to a lower fuselage attachment.
        rod(side*145,-27,side*24,16,ink,5);
        rod(side*145,-28,side*24,15,'#dcd3ae',2);
        rod(side*112,-24,side*23,15,'#a9b5a1',1.7);
        const tx = side*211;
        this.glow(tx,-61,12,side < 0 ? '#ff795b80' : '#91e7b480');
        this.ellipse(tx,-61,3.7,3,side < 0 ? '#ff9277' : '#b8ffd3',ink);
      }
      // Tailplane is joined to the aft body, not floating below the aircraft.
      poly([[-18,57],[-107,59],[-105,73],[-16,82],[82,72],[86,59]], '#806440');
      poly([[-18,53],[-107,55],[-105,67],[-16,75],[82,66],[86,55]], paint);
      rod(-102,63,-18,69,'#78613e');
      rod(-14,69,79,62,'#78613e');
      rod(-105,55,-18,53,'#f8df9f',1.6);
      rod(-14,53,85,55,'#f8df9f',1.6);
      // Gear-up leaves small tires tucked into the belly; no deployed legs.
      for (const side of [-1, 1]) {
        if (p.gear) {
          rod(side*21,-5,side*46,40,ink,7);
          rod(side*21,-6,side*46,39,'#b3b6a0',3);
          rod(side*12,20,side*46,39,'#81948b',2);
          this.ellipse(side*47,43,9,15,'#12262c','#65736b',2);
          this.ellipse(side*47+2,43,3,7,'#899082');
        } else {
          this.ellipse(side*32,13,7,11,'#182d31','#7a816b',1.5);
        }
      }
      // Tapered hull: 64px across the cabin, 165px from cowl to rudder.
      // Lit dorsal surface and deep starboard side remain distinct at thumbnail.
      const hull = c.createLinearGradient(-30,0,34,0);
      hull.addColorStop(0,'#f8dfa1');
      hull.addColorStop(0.36,paint);
      hull.addColorStop(0.73,'#cf9b50');
      hull.addColorStop(1,'#8c6036');
      poly([[-12,-88],[11,-90],[25,-72],[32,-43],[29,-9],[14,39],[-9,76],
        [-19,73],[-24,35],[-32,-7],[-31,-47],[-24,-73]], hull, '#483e30', 1.8);
      poly([[11,-86],[25,-71],[32,-43],[29,-9],[14,39],[-9,76],[-4,46],
        [11,4],[15,-43]], '#976735');
      poly([[-12,-87],[7,-89],[16,-67],[14,-45],[-18,-40],[-24,-63]], '#f5d993');
      rod(-23,-66,17,-70,'#766140');
      rod(-29,-48,-24,-12,'#fff0be',1.5);
      rod(-20,27,-13,65,'#f6d78f',1.4);
      rod(15,33,1,37,'#674e33');
      rod(7,47,-5,50,'#674e33');
      for (let i = 0; i < 4; i++) {
        rod(20+i*0.9,-67+i*5,26+i*0.6,-65+i*5,'#594c35',1.5);
      }
      // Cabin glazing is on top, visibly spanning the wing crossing.
      poly([[-23,-52],[-13,-65],[12,-64],[23,-48],[20,-11],[-18,-9],[-26,-22]], '#22494f', '#efd89e', 2);
      poly([[-21,-51],[-12,-61],[10,-60],[19,-47],[15,-34],[-20,-34]], '#91b8ad', '#dbc78f');
      poly([[19,-47],[23,-43],[20,-13],[14,-17],[15,-34]], '#37656a', '#c3c8a6');
      poly([[-21,-32],[14,-33],[13,-15],[-18,-13]], '#487f7d', '#e3d39b');
      this.glow(-4,-27,15,'#ffc96650');
      // Amber instrument shelf, shoulders, helmet and headset behind the glass.
      rod(-16,-31,11,-31,'#f9bf5e',3);
      for (let i = 0; i < 3; i++) this.ellipse(-11+i*8,-30,1.4,1.3,'#ffe7a6');
      poly([[-13,-16],[-11,-23],[-5,-27],[3,-26],[9,-16]], '#18343b', null);
      this.ellipse(-3,-30,5.5,6.5,'#20383b','#b0b39a');
      rod(-9,-30,-7,-24,'#d2caa2',2);
      rod(-20,-49,-8,-55,'#e9f6df9c',2);
      rod(-19,-45,-11,-49,'#e9f6df65');
      // Oil cargo sits behind the canopy, with visible top, end and lashings.
      for (const [cx, cy] of [[-14,3],[3,6]]) {
        poly([[cx-8,cy-9],[cx+6,cy-10],[cx+9,cy+8],[cx-6,cy+10]], '#90613a');
        poly([[cx-8,cy-9],[cx+6,cy-10],[cx+8,cy+3],[cx-7,cy+5]], '#d6b575');
        rod(cx-6,cy-7,cx+6,cy+2,'#8c633a');
        rod(cx+4,cy-8,cx-5,cy+3,'#8c633a');
        rod(cx-1,cy-9,cx+1,cy+9,'#f3dfb3',2.5);
      }
      rod(-24,16,17,21,'#303f37',3);
      rod(-23,15,17,20,'#d9c999',1);
      // Raised fin casts a narrow shadow down the aft deck; the rudder has depth.
      poly([[-13,72],[-2,43],[-10,12],[-21,17],[-24,39],[-20,69]], '#735536');
      poly([[-16,72],[-10,44],[-15,10],[-23,17],[-27,42],[-22,68]], '#edcd85');
      poly([[-15,10],[-10,44],[-2,43],[-10,12]], '#b18043');
      rod(-23,24,-25,43,'#fff0b5',1.5);
      rod(-25,46,-21,66,'#83613a');
      // Registration on the unobstructed port upper wing.
      c.save();
      c.translate(-105,-43);
      c.rotate(-0.045);
      this.label('LL–01',0,0,14,'#514d34','center');
      c.restore();
      // The nose is ahead of the wing and canopy, with a broad translucent disc.
      const phase = game.elapsed * 37;
      this.ellipse(0,-91,45,18,'#f2efcd14','#eee5c069',1.5);
      this.ellipse(0,-91,39,14,null,'#fff2cc36',3);
      for (let i = 0; i < 2; i++) {
        const a = phase + i*Math.PI;
        const bx = Math.cos(a)*41;
        const by = Math.sin(a)*15;
        rod(0,-91,bx,-91+by,'#fff0c673',5);
      }
      this.ellipse(0,-89,7,6,'#e5c783',ink,1.5);
      this.ellipse(-2,-91,2,2,'#fff0b7');
      c.restore();
    }

    aircraftShadow(game) {
      const p = game.plane;
      // Low evening light casts the silhouette forward across the channel.
      const offset = Math.max(20, p.y * 1.8);
      const x = p.x + Math.sin(p.heading) * offset + 45;
      const z = p.z + Math.cos(p.heading) * offset;
      const y = W.ground(game.world, x, z) + 1;
      const q = this.project({ x, y, z });
      if (!q) return;
      const s = W.clamp(q.s, 0.2, 3);
      const c = this.ctx;
      c.save();
      c.globalAlpha = W.clamp(0.36 - (p.y - y) / 1800, 0.08, 0.36);
      c.filter = 'blur(7px)';
      this.ellipse(q.x, q.y, 84 * s, 8 * s, '#092e38');
      this.ellipse(q.x, q.y, 14 * s, 23 * s, '#092e38');
      this.ellipse(q.x, q.y + 19 * s, 29 * s, 4 * s, '#092e38');
      c.restore();
    }

    // 07 / Flight deck. All instrument bounds are above y=730.
    gauge(x, y, r, title, value, units, fraction, color = amber) {
      this.ellipse(x, y, r, r, '#101f27', '#8a957f', 3);
      this.ellipse(x, y, r - 4, r - 4, null, '#384b48');
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI * (0.75 + i / 20 * 1.5);
        const inner = r - (i % 5 ? 10 : 15);
        this.line({ x: x + Math.cos(a) * (r - 6), y: y + Math.sin(a) * (r - 6) },
          { x: x + Math.cos(a) * inner, y: y + Math.sin(a) * inner }, cream);
      }
      const a = Math.PI * (0.75 + W.clamp(fraction,0,1) * 1.5);
      this.line({ x,y }, { x: x + Math.cos(a) * (r - 16), y: y + Math.sin(a) * (r - 16) }, color, 2.5);
      this.ellipse(x,y,3,3,amber);
      this.label(title,x,y-18,9,'#aec5b7','center');
      this.label(String(value),x,y+17,r > 45 ? 21 : 17,cream,'center');
      this.label(units,x,y+29,8,'#a3b7aa','center');
    }

    cockpit(game) {
      const c = this.ctx;
      const p = game.plane;
      this.line({ x:40,y:0 },{ x:180,y:501 },ink,22);
      this.line({ x:1240,y:0 },{ x:1100,y:501 },ink,22);
      this.line({ x:640,y:0 },{ x:640,y:143 },'#263e40',8);
      this.line({ x:54,y:0 },{ x:190,y:490 },'#c8c39b50',2);
      c.beginPath();
      c.moveTo(0,548);
      c.quadraticCurveTo(640,399,1280,548);
      c.lineTo(1280,800);
      c.lineTo(0,800);
      c.closePath();
      const panel = c.createLinearGradient(0,490,0,745);
      panel.addColorStop(0,'#3d5148');
      panel.addColorStop(1,'#172f32');
      c.fillStyle = panel;
      c.fill();
      c.strokeStyle = '#a39467';
      c.lineWidth = 6;
      c.stroke();
      c.fillStyle = '#13262b';
      c.fillRect(224,523,835,207);
      this.label('LANTERN LINE / WICK FLIGHT INSTRUMENTS',640,512,11,'#d1c294','center');
      this.gauge(290,581,51,'AIRSPEED',Math.round(p.speed*1.944),'KNOTS',p.speed/100);
      this.gauge(430,581,51,'ALTIMETER',Math.round(p.y*3.281),'FEET',p.y/600);
      this.gauge(570,581,51,'HEADING',Math.round(p.heading*180/Math.PI),'DEGREES',p.heading/TAU);
      this.gauge(710,581,51,'VERT SPEED',p.vertical.toFixed(1),'M / SEC',(p.vertical+15)/30);
      this.gauge(850,581,51,'FUEL',Math.round(p.fuel),'LITRES',p.fuel/p.spec.tank);
      this.gauge(990,581,51,'OIL TEMP',Math.round(p.oil),'CELSIUS',p.oil/140);
      this.gauge(350,679,40,'RPM',Math.round(700+p.throttle*1900),'ENGINE',p.throttle);
      this.ellipse(562,679,39,39,'#172b30','#9c9e82',3);
      c.save();
      c.beginPath();
      c.arc(562,679,35,0,TAU);
      c.clip();
      c.translate(562,679);
      c.rotate(-p.bank);
      c.fillStyle = '#598383';
      c.fillRect(-60,-80,120,80+p.pitch*100);
      c.fillStyle = '#9b7e50';
      c.fillRect(-60,p.pitch*100,120,120);
      this.line({ x:-60,y:p.pitch*100 },{ x:60,y:p.pitch*100 },cream,2);
      c.restore();
      this.line({ x:538,y:679 },{ x:554,y:679 },amber,3);
      this.line({ x:570,y:679 },{ x:586,y:679 },amber,3);
      this.label('ATTITUDE',562,729,9,cream,'center');
      for (let i=0;i<4;i++) {
        const active = [p.stall,p.gear,p.flaps,p.oil>100][i];
        c.fillStyle = active ? (i===0 || i===3 ? '#e58058' : '#9db98c') : '#344946';
        c.fillRect(690+i*82,650,72,24);
        this.label(['STALL','GEAR','FLAPS','TEMP'][i],726+i*82,666,10,active ? ink : '#81958a','center');
      }
      this.label('THROTTLE',848,695,10,cream,'center');
      c.fillStyle = '#0e2026';
      c.fillRect(711,706,274,9);
      c.fillStyle = amber;
      c.fillRect(711,706,274*p.throttle,9);
      c.fillStyle = '#d9d0ad';
      c.fillRect(708+274*p.throttle,702,6,17);
      for (const x of [235,1047]) for (const y of [534,721]) {
        this.ellipse(x,y,3,3,'#a7a184');
        this.line({ x:x-2,y },{ x:x+2,y },ink);
      }
    }

    // 08 / Scene orchestration. No simulation state or random stream is mutated.
    render(game) {
      this.resize();
      const p = game.plane;
      const cockpit = game.camera === 'cockpit';
      this.horizon = cockpit ? 292+p.pitch*300 : 310+p.pitch*250;
      this.focal = cockpit ? 1160 : 800;
      const distance = cockpit ? -6 : 220;
      this.camera = {
        x:p.x-Math.sin(p.heading)*distance,
        y:p.y+(cockpit ? 4 : 77),
        z:p.z-Math.cos(p.heading)*distance,
        heading:p.heading+(game.look || 0)
      };
      this.sky(game);
      const objects = [];
      game.world.islands.forEach(land => objects.push({ ...land, draw:() => this.island(land) }));
      D.fields.forEach(f => objects.push({ ...f, draw:() => this.strip(f,game) }));
      D.beacons.forEach((b,i) => objects.push({ ...b, draw:() => this.beacon(b,i,game) }));
      game.world.boats.forEach(b => objects.push({ ...b, z:b.z+game.elapsed*b.speed, draw:() => this.boat(b,game) }));
      const depth = o => (o.x-this.camera.x)*Math.sin(this.camera.heading)
        +(o.z-this.camera.z)*Math.cos(this.camera.heading);
      objects.sort((a,b) => depth(b)-depth(a));
      objects.forEach(o => o.draw());
      for (const b of game.world.birds) {
        const q = this.project({ x:b.x+Math.sin(game.elapsed+b.phase)*35,y:b.y,z:b.z });
        if (!q || q.z>2800) continue;
        const s = Math.min(7,q.s*8);
        const flap = Math.sin(game.elapsed*7+b.phase)*s;
        this.line({ x:q.x-s,y:q.y-flap },q,'#203b3d',1.5);
        this.line(q,{ x:q.x+s,y:q.y-flap },'#203b3d',1.5);
      }
      if (cockpit) this.cockpit(game);
      else { this.aircraftShadow(game); this.aircraft(game); }
      const c = this.ctx;
      c.strokeStyle = '#f4e3b48a';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(640,373,10,0,TAU);
      c.moveTo(615,373);
      c.lineTo(630,373);
      c.moveTo(650,373);
      c.lineTo(665,373);
      c.stroke();
      const vignette = c.createRadialGradient(640,400,250,640,400,780);
      vignette.addColorStop(0,'#09283200');
      vignette.addColorStop(1,'#09283260');
      c.fillStyle = vignette;
      c.fillRect(0,0,1280,800);
    }

    // Both names are retained for callers and standalone rendering checks.
    draw(game) { this.render(game); }
  }
  root.LRenderer = Renderer;
})(window);
