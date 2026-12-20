/* Flight dynamics and touchdown assessment, independent of the DOM. */
(function (root) {
  'use strict';
  const D = root.LData;
  const W = root.LWorld;
  const clamp = W.clamp;
  function specification(index, purchased = []) {
    const spec = { ...D.aircraft[index] };
    for (const i of purchased) {
      const r = D.refits[i];
      spec[r.stat] = (spec[r.stat] || 0) + r.add;
    }
    return spec;
  }
  function create(index, field, purchased) {
    const spec = specification(index, purchased);
    const p = W.stripPoint(field, 0, -field.length * 0.32, 29);
    return {
      ...p,
      spec,
      speed: 0,
      heading: W.radians(field.heading),
      pitch: 0,
      bank: 0,
      vertical: 0,
      throttle: 0,
      fuel: spec.tank,
      oil: 55,
      flaps: true,
      gear: true,
      grounded: true,
      airborneOnce: false,
      stall: false,
      damage: { engine: 0, wing: 0, gear: 0, cargo: 0 },
      cargo: spec.cargo,
      touchdown: null,
      distance: 0,
      safeTime: 0
    };
  }
  function angleDelta(a, b) {
    return Math.atan2(Math.sin(a - b), Math.cos(a - b));
  }
  function gradeLanding({ sink, speed, alignment, gear, gearDamage = 0 }) {
    const reasons = [];
    if (!gear) reasons.push('gear retracted');
    if (sink > 7) reasons.push('excessive sink');
    if (speed > 52) reasons.push('too fast');
    if (alignment > 35) reasons.push('crossed the strip');
    if (sink > 11 || speed > 65 || alignment > 65) {
      return { grade: 'CRASH', damage: 100, reasons: reasons.length ? reasons : ['uncontrolled impact'] };
    }
    if (!gear || gearDamage > 75 || sink > 7) {
      return { grade: 'GEAR DAMAGE', damage: 45, reasons };
    }
    if (sink > 4 || alignment > 20 || speed > 43) {
      return { grade: 'HARD', damage: 22, reasons: reasons.length ? reasons : ['high sink / alignment'] };
    }
    if (sink > 2.2 || speed > 36 || alignment > 10) {
      return { grade: 'FIRM', damage: 5, reasons: ['safe, but a little firm'] };
    }
    return { grade: 'GREASED', damage: 0, reasons: ['low sink', 'aligned', 'safe airspeed'] };
  }
  function damage(p, part, amount) {
    const armor = p.spec['armor' + part[0].toUpperCase() + part.slice(1)] || 0;
    p.damage[part] = clamp(p.damage[part] + amount * (1 - armor), 0, 100);
  }
  function towerApron(game) {
    const p = game.plane;
    if (p.speed > 32) return null;
    const beacon = D.beacons.find(b => Math.hypot(b.x - p.x, b.z - p.z) < 150);
    if (!beacon) return null;
    // A keeper's flat service apron permits the slower hand-crank route.
    // It is not a campaign destination or one of the nine certified fields.
    return {
      name: beacon.name + ' service apron',
      heading: p.heading * 180 / Math.PI,
      closes: D.fields[beacon.field].closes
    };
  }
  function step(game, input, dt) {
    const p = game.plane;
    const events = [];
    const weather = W.weather(game);
    const oldGrounded = p.grounded;
    const oldStall = p.stall;
    p.throttle = clamp(p.throttle + (input.throttle || 0) * dt * 0.3, 0, 1);
    if (p.fuel <= 0 || p.damage.engine >= 100) p.throttle = 0;
    const targetBank = (input.roll || 0) * 0.95;
    p.bank += (targetBank - p.bank) * Math.min(1, dt * (2.4 + p.spec.turn));
    const targetPitch = (input.pitch || 0) * 0.34;
    p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2);
    const stallSpeed = p.spec.stall - (p.flaps ? 4 : 0) + Math.abs(p.bank) * 5;
    const engineHealth = 1 - p.damage.engine / 130;
    const drag = (p.flaps ? 5 : 0) + (p.gear ? 3 : 0) + p.damage.wing * 0.07;
    const targetSpeed = Math.max(0, p.spec.max * p.throttle * engineHealth - drag);
    p.speed += ((targetSpeed - p.speed) * (p.grounded ? 0.18 : 0.12)
      - Math.sin(p.pitch) * 8) * dt;
    p.speed = Math.max(0, p.speed);
    if (p.grounded && input.brake) p.speed = Math.max(0, p.speed - dt * 15);
    p.stall = !p.grounded && p.speed < stallSpeed;
    let verticalTarget = Math.sin(p.pitch) * p.speed * 0.9;
    if (p.stall) {
      verticalTarget -= (stallSpeed - p.speed) * 0.8 + 4;
      p.pitch -= dt * 0.16;
      p.bank += Math.sin(game.elapsed * 29) * 0.008;
    }
    const surface = W.ground(game.world, p.x, p.z);
    if (!p.grounded && p.speed < stallSpeed + 5 && p.y < surface + 14) verticalTarget += 1.2;
    verticalTarget = clamp(verticalTarget, -30, p.spec.climb);
    p.vertical += (verticalTarget - p.vertical) * Math.min(1, dt * 2);
    if (p.grounded) {
      p.vertical = 0;
      p.heading += (input.roll || 0) * dt * Math.min(0.55, p.speed / 55);
      if (p.speed > stallSpeed + 3 && input.pitch > 0.15) {
        p.grounded = false;
        p.airborneOnce = true;
        p.y += 1;
        p.vertical = 3;
        events.push('takeoff');
      }
    } else {
      p.heading += Math.tan(p.bank) * 9.81 / Math.max(20, p.speed) * dt * p.spec.turn;
      p.heading += weather.gust * 0.0005 * dt;
      p.y += p.vertical * dt;
    }
    p.heading = (p.heading + Math.PI * 2) % (Math.PI * 2);
    const drift = p.grounded ? 0 : 1;
    p.x += (Math.sin(p.heading) * p.speed + weather.x * drift) * dt;
    p.z += (Math.cos(p.heading) * p.speed + weather.z * drift) * dt;
    p.distance += p.speed * dt;
    p.fuel = Math.max(0, p.fuel - p.spec.burn * (0.35 + p.throttle * 1.8) * dt);
    p.oil += ((48 + p.throttle * 60 + p.damage.engine * 0.5 - (p.spec.cooling || 0)) - p.oil) * dt * 0.06;
    const terrain = W.ground(game.world, p.x, p.z);
    if (!p.grounded && p.y <= terrain + 3) {
      const field = W.fieldAt(p.x, p.z) || towerApron(game);
      if (!field || game.elapsed >= field.closes) {
        events.push(terrain < 1 ? 'ditching' : 'crash');
      } else {
        const h = W.radians(field.heading);
        const alignment = Math.min(Math.abs(angleDelta(p.heading, h)),
          Math.abs(angleDelta(p.heading, h + Math.PI))) * 180 / Math.PI;
        p.touchdown = gradeLanding({
          sink: Math.max(0, -p.vertical), speed: p.speed, alignment,
          gear: p.gear, gearDamage: p.damage.gear
        });
        damage(p, 'gear', p.touchdown.damage);
        damage(p, 'cargo', p.touchdown.damage * 0.7);
        p.grounded = true;
        p.y = terrain + 3;
        p.vertical = 0;
        events.push(p.touchdown.grade === 'CRASH' ? 'crash' : 'landing');
      }
    }
    if (p.grounded) {
      p.y = terrain + 3;
      if (terrain < 1 && p.speed > 10) events.push('ditching');
      if (!W.fieldAt(p.x, p.z) && !towerApron(game) && p.speed > 30 && oldGrounded) events.push('crash');
    }
    if (p.stall && !oldStall) events.push('stall');
    if (p.fuel <= 0) events.push('fuel');
    if (p.damage.wing >= 100) events.push('crash');
    if (!p.grounded) {
      for (const b of game.world.birds) {
        if (Math.hypot(p.x - b.x, p.z - b.z) < 17 && Math.abs(p.y - b.y) < 12 && !b.hit) {
          b.hit = true;
          damage(p, 'wing', 12);
          events.push('bird');
        }
      }
      if (weather.threat > 0.6 && game.world.random() < dt * 0.018 * (1 - (p.spec.lightning || 0))) {
        damage(p, 'engine', 16);
        events.push('lightning');
      }
    }
    return events;
  }
  function ringHits(game) {
    const p = game.plane;
    const hits = [];
    for (const i of game.sortie.chain) {
      if (game.lit.has(i)) continue;
      const b = D.beacons[i];
      const distance = Math.hypot(p.x - b.x, p.z - b.z);
      const tolerance = b.radius + (p.spec.ringBonus || 0);
      if (!p.grounded && distance < 65 && Math.abs(p.y - b.ring) < tolerance) hits.push(i);
      // A stopped aeroplane beside a tower can hand-crank the lamp.
      if (p.grounded && p.speed < 3 && distance < 240) hits.push(i);
    }
    return hits;
  }
  function drop(game) {
    const p = game.plane;
    if (p.cargo <= 0 || p.damage.cargo > 90 || p.grounded) return null;
    p.cargo--;
    const fallTime = Math.sqrt(Math.max(0, p.y - 45) / 4.9);
    const x = p.x + Math.sin(p.heading) * p.speed * fallTime;
    const z = p.z + Math.cos(p.heading) * p.speed * fallTime;
    const i = game.sortie.chain.find(i => {
      const b = D.beacons[i];
      return Math.hypot(b.x - x, b.z - z) < 230 && p.y < 310;
    });
    return i === undefined ? { miss: true } : { beacon: i };
  }
  root.LFlight = {
    specification,
    create,
    angleDelta,
    gradeLanding,
    damage,
    step,
    ringHits,
    drop,
    towerApron
  };
})(typeof window === 'undefined' ? globalThis : window);
