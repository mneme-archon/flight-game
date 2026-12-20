/* A front with a timetable: chart position, closing-field warnings and gusts. */
(function (root) {
  'use strict';
  const D = root.LData;
  const W = root.LWorld;
  const F = root.LFlight;
  const baseWeather = W.weather;
  const baseStep = F.step;

  // Interpolate the actual closure timetable, so the line crosses each field
  // at its printed closure time rather than following an unrelated animation.
  W.galeZ = function (time) {
    const fields = D.fields;
    if (time < fields[0].closes) {
      return fields[0].z - (fields[0].closes - time) * 60;
    }
    for (let i = 1; i < fields.length; i++) {
      const a = fields[i - 1];
      const b = fields[i];
      if (time <= b.closes) {
        const fraction = (time - a.closes) / (b.closes - a.closes);
        return a.z + (b.z - a.z) * fraction;
      }
    }
    const last = fields[fields.length - 1];
    return last.z + (time - last.closes) * 60;
  };

  W.weather = function (game) {
    const weather = baseWeather(game);
    if (game.freeFlight) {
      return { ...weather, threat: 0, gust: 0, front: -20000 };
    }
    const field = D.fields[game.destination];
    const local = W.clamp(1 - (field.closes - game.elapsed) / 150, 0, 1);
    const distanceToFront = game.plane.z - W.galeZ(game.elapsed);
    const proximity = W.clamp(1 - distanceToFront / 2400, 0, 1);
    const threat = Math.max(weather.threat, local, proximity);
    const stability = 1 - (game.plane.spec.stability || 0);
    const gust = (Math.sin(game.elapsed * 1.7) + Math.sin(game.elapsed * 3.13) * 0.4)
      * threat * 5 * stability * (game.push ? 1.7 : 1);
    return {
      ...weather,
      threat,
      gust,
      x: weather.x - weather.gust + gust,
      front: W.galeZ(game.elapsed)
    };
  };

  W.nearestOpen = function (game) {
    const open = W.openFields(game.elapsed);
    const safe = open.filter(field => field.closes - game.elapsed > 120
      && field !== D.fields[game.destination]);
    const choices = safe.length ? safe : open;
    return choices.slice().sort((a, b) =>
      Math.hypot(a.x - game.plane.x, a.z - game.plane.z) -
      Math.hypot(b.x - game.plane.x, b.z - game.plane.z))[0];
  };

  F.step = function (game, input, dt) {
    const target = D.fields[game.destination];
    if (!game.freeFlight && game.mode === 'flight' && !game.threatResolved
      && !game.threatPrompt && target.closes - game.elapsed < 145) {
      game.threatPrompt = true;
      game.say('threat');
    }
    const clock = game.elapsed;
    // Free Flight's fields do not close: its optional weather is for practice.
    if (game.freeFlight) game.elapsed = Math.min(clock, D.fields[0].closes - 1);
    const events = baseStep(game, input, dt);
    game.elapsed = clock;
    return events;
  };

  root.LGale = {
    closureIn(game) {
      return Math.max(0, D.fields[game.destination].closes - game.elapsed);
    }
  };
})(typeof window === 'undefined' ? globalThis : window);
