import test from 'node:test';
import assert from 'node:assert/strict';
import '../game/data.js';
import '../game/world.js';
import '../game/flight.js';
import '../game/gale.js';

const D = globalThis.LData;
const W = globalThis.LWorld;
const F = globalThis.LFlight;
function game() {
  return {
    world: W.create(7),
    plane: F.create(0, D.fields[0], []),
    elapsed: 0,
    sortieIndex: 0,
    sortie: D.sorties[0],
    lit: new Set(),
    destination: 0
  };
}

test('honest scale: all six arrays and unique original names', () => {
  const expected = { sorties: 12, fields: 9, beacons: 18, aircraft: 4, refits: 18, feats: 24 };
  assert.deepEqual(D.counts, expected);
  for (const [key, count] of Object.entries(expected)) {
    assert.equal(D[key].length, count);
    assert.equal(new Set(D[key].map(x => x.name)).size, count);
  }
});

test('sortie references, closure times, and refit effects are valid', () => {
  for (const s of D.sorties) {
    assert.ok(D.fields[s.from] && D.fields[s.to]);
    assert.ok(s.chain.length > 0 && s.chain.every(i => D.beacons[i]));
    assert.ok(s.duration > 0 && s.par < s.duration);
  }
  for (let i = 0; i < D.refits.length; i++) {
    const r = D.refits[i];
    const before = F.specification(0);
    const after = F.specification(0, [i]);
    assert.equal(after[r.stat], (before[r.stat] || 0) + r.add);
  }
  assert.equal(W.openFields(0).length, 9);
  assert.equal(W.openFields(1110).length, 0);
});

test('seeded RNG and complete terrain are deterministic', () => {
  const a = D.rng(7);
  const b = D.rng(7);
  const c = D.rng(8);
  const sequence = Array.from({ length: 40 }, a);
  assert.deepEqual(sequence, Array.from({ length: 40 }, b));
  assert.notDeepEqual(sequence, Array.from({ length: 40 }, c));
  assert.deepEqual(W.create(7).islands, W.create(7).islands);
});

test('stall produces nose drop and descent; fuel is consumed', () => {
  const g = game();
  Object.assign(g.plane, { x: 700, y: 500, z: 600, speed: 10, grounded: false, throttle: 0 });
  const initial = g.plane.fuel;
  for (let i = 0; i < 90; i++) {
    g.elapsed += 1 / 90;
    F.step(g, {}, 1 / 90);
  }
  assert.equal(g.plane.stall, true);
  assert.ok(g.plane.pitch < 0);
  assert.ok(g.plane.vertical < 0);
  assert.ok(g.plane.fuel < initial);
});

test('touchdown spectrum: greased, firm, hard, gear damage, crash', () => {
  const base = { sink: 1, speed: 29, alignment: 2, gear: true };
  assert.equal(F.gradeLanding(base).grade, 'GREASED');
  assert.equal(F.gradeLanding({ ...base, sink: 3 }).grade, 'FIRM');
  assert.equal(F.gradeLanding({ ...base, sink: 5 }).grade, 'HARD');
  assert.equal(F.gradeLanding({ ...base, gear: false }).grade, 'GEAR DAMAGE');
  assert.equal(F.gradeLanding({ ...base, sink: 13 }).grade, 'CRASH');
});

test('takeoff roll and level cruise stay finite', () => {
  const g = game();
  g.plane.throttle = 1;
  let tookOff = false;
  for (let i = 0; i < 1800; i++) {
    g.elapsed += 1 / 90;
    const events = F.step(g, { pitch: 1 }, 1 / 90);
    if (events.includes('takeoff')) { tookOff = true; break; }
  }
  assert.ok(tookOff);
  assert.ok(Number.isFinite(g.plane.y));
  assert.ok(g.plane.speed > 20);
});

test('ring hit and aimed low-pass oil delivery', () => {
  const g = game();
  const b = D.beacons[0];
  Object.assign(g.plane, { x: b.x, y: b.ring, z: b.z, grounded: false, speed: 0 });
  assert.deepEqual(F.ringHits(g), [0]);
  const before = g.plane.cargo;
  assert.deepEqual(F.drop(g), { beacon: 0 });
  assert.equal(g.plane.cargo, before - 1);
  assert.ok(W.range(g.plane) > 0);
});

test('gear and wing armor reduce individual damage', () => {
  const plain = F.create(0, D.fields[0], []);
  const armored = F.create(0, D.fields[0], [4, 5]);
  F.damage(plain, 'gear', 50);
  F.damage(armored, 'gear', 50);
  F.damage(armored, 'wing', 40);
  assert.equal(plain.damage.gear, 50);
  assert.equal(armored.damage.gear, 35);
  assert.equal(armored.damage.wing, 30);
});

test('gale chart crosses every field exactly at its closure time', () => {
  for (const field of D.fields) assert.equal(W.galeZ(field.closes), field.z);
  assert.equal(W.openFields(D.fields[3].closes).length, D.fields.length - 4);
});

test('diversion chooses a different field with a real time reserve', () => {
  const g = game();
  g.elapsed = 140;
  const destination = W.nearestOpen(g);
  assert.notEqual(destination, D.fields[g.destination]);
  assert.ok(destination.closes - g.elapsed > 120);
});

test('slow tower-apron landing, braking and hand-crank relighting', () => {
  const g = game();
  const b = D.beacons[0];
  const ground = W.ground(g.world, b.x, b.z);
  Object.assign(g.plane, {
    x: b.x, z: b.z, y: ground + 3.005, speed: 26,
    vertical: -1.5, grounded: false, gear: true, throttle: 0
  });
  const events = F.step(g, {}, 1 / 90);
  assert.ok(events.includes('landing'));
  assert.equal(g.plane.grounded, true);
  for (let i = 0; i < 180; i++) F.step(g, { brake: true }, 1 / 90);
  assert.ok(g.plane.speed < 3);
  assert.deepEqual(F.ringHits(g), [0]);
});
