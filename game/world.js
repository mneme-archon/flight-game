/* Seeded archipelago geometry and local weather; metres, north-positive Z. */
(function (root) {
  'use strict';
  const D = root.LData;
  const radians = d => d * Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function island(x, z, rx, rz, height, random, name) {
    const rim = [];
    const n = 18;
    for (let i = 0; i < n; i++) {
      const angle = i / n * Math.PI * 2;
      const r = 0.8 + random() * 0.32;
      rim.push({
        x: x + Math.cos(angle) * rx * r,
        y: height + Math.sin(angle * 3) * 7,
        z: z + Math.sin(angle) * rz * r
      });
    }
    return { x, z, rx, rz, height, rim, name };
  }
  function create(seed) {
    const random = D.rng(seed);
    const islands = [];
    D.fields.forEach((f, i) => {
      islands.push(island(f.x, f.z, 520 + random() * 250, 1000, 24, random, f.name));
    });
    D.beacons.forEach(b => {
      islands.push(island(b.x, b.z, 260 + random() * 200, 370 + random() * 220,
        b.y - 38, random, b.name));
    });
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      islands.push(island(side * (3300 + random() * 2800),
        -3000 + random() * 25000, 550 + random() * 750,
        800 + random() * 1400, 130 + random() * 260, random, 'Outer skerry'));
    }
    const clouds = Array.from({ length: 32 }, () => ({
      x: (random() - 0.5) * 18000,
      y: 700 + random() * 800,
      z: -3000 + random() * 27000,
      size: 400 + random() * 1200
    }));
    const boats = Array.from({ length: 14 }, (_, i) => ({
      x: Math.sin(i * 3) * 950,
      z: i * 1450 + random() * 400,
      speed: 2 + random() * 4,
      heading: random() * 0.5
    }));
    const birds = Array.from({ length: 26 }, (_, i) => ({
      x: D.beacons[i % D.beacons.length].x + (random() - 0.5) * 250,
      y: 90 + random() * 110,
      z: D.beacons[i % D.beacons.length].z + (random() - 0.5) * 240,
      phase: random() * 6.28
    }));
    return { seed, islands, clouds, boats, birds, random };
  }
  function stripPoint(field, lateral, along, y = 26) {
    const h = radians(field.heading);
    return {
      x: field.x + Math.cos(h) * lateral + Math.sin(h) * along,
      y,
      z: field.z - Math.sin(h) * lateral + Math.cos(h) * along
    };
  }
  function stripPosition(field, x, z) {
    const h = radians(field.heading);
    const dx = x - field.x;
    const dz = z - field.z;
    return {
      lateral: dx * Math.cos(h) - dz * Math.sin(h),
      along: dx * Math.sin(h) + dz * Math.cos(h)
    };
  }
  function fieldAt(x, z) {
    return D.fields.find(f => {
      const p = stripPosition(f, x, z);
      return Math.abs(p.lateral) < 52 && Math.abs(p.along) < f.length / 2;
    });
  }
  function ground(world, x, z) {
    if (fieldAt(x, z)) return 26;
    let height = 0;
    for (const land of world.islands) {
      const r = ((x - land.x) / land.rx) ** 2 + ((z - land.z) / land.rz) ** 2;
      if (r < 0.72) height = Math.max(height, land.height);
    }
    return height;
  }
  function galeZ(time) {
    return -13000 + time * 29;
  }
  function weather(game) {
    const p = game.plane;
    const threat = clamp((game.elapsed - game.sortie.duration + 150) / 150, 0, 1);
    const strength = (game.sortieIndex * 0.4 + 3) * (game.weatherScale || 1);
    const stability = 1 - (p.spec.stability || 0);
    const gust = (Math.sin(game.elapsed * 1.7) + Math.sin(game.elapsed * 3.13) * 0.4)
      * threat * 5 * stability * (game.push ? 1.7 : 1);
    return {
      x: strength + gust,
      z: -strength * 0.28,
      gust,
      threat,
      front: galeZ(game.elapsed)
    };
  }
  function openFields(elapsed) {
    return D.fields.filter(f => elapsed < f.closes);
  }
  function nearestOpen(game) {
    return openFields(game.elapsed).slice().sort((a, b) =>
      Math.hypot(a.x - game.plane.x, a.z - game.plane.z) -
      Math.hypot(b.x - game.plane.x, b.z - game.plane.z))[0];
  }
  function range(plane) {
    const burn = plane.spec.burn * (0.35 + plane.throttle * 1.8);
    return plane.fuel / Math.max(0.005, burn) * Math.max(30, plane.speed) * 0.78;
  }
  function reachability(game) {
    const f = D.fields[game.destination];
    const distance = Math.hypot(f.x - game.plane.x, f.z - game.plane.z);
    const ratio = range(game.plane) / Math.max(1, distance);
    return ratio > 1.4 ? 'HOME REACHABLE' : ratio > 1 ? 'HOME MARGINAL' : 'HOME UNREACHABLE';
  }
  root.LWorld = {
    create,
    stripPoint,
    stripPosition,
    fieldAt,
    ground,
    galeZ,
    weather,
    openFields,
    nearestOpen,
    range,
    reachability,
    radians,
    clamp
  };
})(typeof window === 'undefined' ? globalThis : window);
