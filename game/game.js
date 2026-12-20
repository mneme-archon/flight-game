/* Input, radio synthesis, sortie state machine, persistence and deterministic QA. */
(function (root) {
  'use strict';
  const D = root.LData;
  const W = root.LWorld;
  const F = root.LFlight;
  class Sound {
    constructor() {
      this.context = null;
      this.enabled = false;
    }
    start() {
      if (this.context) {
        this.context.resume();
        return;
      }
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        this.context = new Audio();
        const c = this.context;
        this.engine = c.createOscillator();
        this.engine.type = 'sawtooth';
        this.engineGain = c.createGain();
        this.engineGain.gain.value = 0;
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 300;
        this.engine.connect(filter).connect(this.engineGain).connect(c.destination);
        this.engine.start();
        // Seeded noise, generated in memory, supplies wind and radio squelch.
        const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const values = noise.getChannelData(0);
        const random = D.rng(941);
        for (let i = 0; i < values.length; i++) values[i] = random() * 2 - 1;
        this.wind = c.createBufferSource();
        this.wind.buffer = noise;
        this.wind.loop = true;
        this.windGain = c.createGain();
        this.windGain.gain.value = 0;
        const windFilter = c.createBiquadFilter();
        windFilter.type = 'lowpass';
        windFilter.frequency.value = 650;
        this.wind.connect(windFilter).connect(this.windGain).connect(c.destination);
        this.wind.start();
        this.enabled = true;
      } catch (_) {
        // Sound is optional when the browser denies an audio device.
      }
    }
    update(game) {
      if (!this.enabled) return;
      const active = game.mode === 'flight' && !game.paused;
      const t = this.context.currentTime;
      this.engine.frequency.setTargetAtTime(36 + game.plane.throttle * 72, t, 0.2);
      this.engineGain.gain.setTargetAtTime(active ? 0.013 + game.plane.throttle * 0.025 : 0, t, 0.2);
      this.windGain.gain.setTargetAtTime(active ? game.plane.speed / 4000 : 0, t, 0.2);
    }
    chime(kind = 'lamp') {
      if (!this.enabled) return;
      const c = this.context;
      const notes = kind === 'lamp' ? [523, 659, 784, 1047] : [220, 170];
      notes.forEach((frequency, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        const t = c.currentTime + i * 0.11;
        osc.type = 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        osc.connect(gain).connect(c.destination);
        osc.start(t);
        osc.stop(t + 0.65);
      });
    }
    radio() {
      if (!this.enabled) return;
      const t = this.context.currentTime;
      this.windGain.gain.setValueAtTime(0.055, t);
      this.windGain.gain.setTargetAtTime(0.005, t + 0.06, 0.08);
    }
  }
  function freshProgress() {
    return { version: 1, completed: 0, score: 0, best: 0, refits: [], counters: {}, records: [] };
  }
  class Game {
    constructor() {
      const params = new URLSearchParams(location.search);
      this.seed = Number(params.get('seed') || 7) >>> 0;
      this.shot = params.get('shot') || '';
      this.progress = freshProgress();
      if (!this.shot) {
        try {
          const stored = JSON.parse(localStorage.getItem('lantern-line-v1'));
          if (stored && stored.version === 1 && Array.isArray(stored.refits) && Array.isArray(stored.records)) {
            this.progress = { ...freshProgress(), ...stored };
            this.progress.completed = W.clamp(Number(stored.completed) || 0, 0, D.sorties.length);
            this.progress.refits = stored.refits.filter(i => Number.isInteger(i) && D.refits[i]);
          }
        } catch (_) { /* A blocked or damaged save must not block flight. */ }
      }
      this.aircraftIndex = 0;
      this.world = W.create(this.seed);
      this.mode = 'title';
      this.camera = 'chase';
      this.sortieIndex = 0;
      this.sortie = D.sorties[0];
      this.destination = 0;
      this.plane = F.create(0, D.fields[0], this.progress.refits);
      this.elapsed = 0;
      this.lit = new Set([4, 8, 12, 16]);
      this.lampScore = 0;
      this.oilDelivered = 0;
      this.radioLine = D.radio.start;
      this.keys = new Set();
      this.newFeats = [];
      this.paused = false;
      this.push = false;
      this.diverted = false;
      this.threatPrompt = false;
      this.threatResolved = false;
      this.look = 0;
      this.freeFlight = false;
      this.trial = false;
      this.sound = new Sound();
      this.renderer = new root.LRenderer(document.getElementById('world'));
      this.hud = new root.LHUD(this);
      this.installInput();
      if (this.shot) this.stage(this.shot);
      this.hud.render(true);
      this.previous = performance.now();
      requestAnimationFrame(t => this.frame(t));
    }
    save() {
      if (this.shot) return;
      try { localStorage.setItem('lantern-line-v1', JSON.stringify(this.progress)); } catch (_) { /* Offline private mode. */ }
    }
    counter(name) {
      return Number(this.progress.counters[name]) || 0;
    }
    count(name, amount = 1) {
      this.progress.counters[name] = this.counter(name) + amount;
    }
    say(event) {
      this.radioLine = D.radio[event] || event;
      this.sound.radio();
    }
    launch(index, options = {}) {
      this.sortieIndex = W.clamp(index, 0, D.sorties.length - 1);
      this.sortie = { ...D.sorties[this.sortieIndex], chain: [...D.sorties[this.sortieIndex].chain] };
      this.freeFlight = !!options.free;
      this.trial = !!options.trial;
      this.weatherScale = options.weather || 1;
      if (this.freeFlight) {
        this.sortie.from = options.field || 0;
        this.sortie.to = this.sortie.from;
        this.sortie.chain = D.beacons.map((_, i) => i);
        this.sortie.duration = 36000;
        this.sortie.name = 'An evening without orders';
        this.sortie.oil = 0;
      }
      if (this.trial) {
        this.sortie.chain = [0, 1, 2, 3];
        this.sortie.duration = 310;
        this.sortie.name = 'The gale trial';
        this.sortie.oil = 0;
      }
      this.world = W.create(this.seed + this.sortieIndex);
      this.plane = F.create(this.aircraftIndex, D.fields[this.sortie.from], this.progress.refits);
      this.destination = this.sortie.to;
      this.elapsed = 0;
      this.lit = new Set();
      this.lampScore = 0;
      this.parBonus = 0;
      this.oilDelivered = 0;
      this.push = false;
      this.diverted = false;
      this.threatPrompt = false;
      this.threatResolved = false;
      this.paused = false;
      this.look = 0;
      this.mode = 'flight';
      this.newFeats = [];
      this.featsBefore = new Set(D.feats.filter(f => this.counter(f.counter) >= f.goal).map(f => f.name));
      this.hud.overlay.innerHTML = '';
      this.say('start');
      this.hud.render(true);
    }
    relight(index, oil = false) {
      if (oil) {
        this.oilDelivered++;
        this.count('drops');
      }
      if (!this.lit.has(index)) {
        this.lit.add(index);
        this.count('lamps');
        this.lampScore += Math.round(100 * (this.push ? 2 : 1) * (1 + (this.plane.spec.scoreBonus || 0)));
        this.sound.chime();
      }
      this.say(oil ? 'oil' : 'relight');
    }
    goalsComplete() {
      return this.sortie.chain.every(i => this.lit.has(i)) && this.oilDelivered >= this.sortie.oil;
    }
    decide(push) {
      this.threatPrompt = false;
      this.threatResolved = true;
      this.push = push;
      if (push) {
        this.count('pushes');
        this.say('push');
      } else {
        const field = W.nearestOpen(this);
        if (field) this.destination = D.fields.indexOf(field);
        this.diverted = true;
        this.count('diverts');
        this.say('divert');
      }
      this.hud.render(true);
    }
    finish(win, reason) {
      if (this.mode !== 'flight') return;
      this.mode = 'result';
      this.paused = true;
      this.keys.clear();
      if (win) {
        this.count('wins');
        if (this.plane.touchdown?.grade === 'GREASED') this.count('greased');
        if (Object.values(this.plane.damage).every(v => v < 1)) this.count('clean');
        if (this.elapsed <= this.sortie.par) {
          this.parBonus = 150;
          this.count('pars');
        }
        const reward = this.lampScore + this.sortie.reward + this.parBonus;
        this.progress.score += reward;
        this.progress.best = Math.max(this.progress.best, reward);
        if (!this.freeFlight && !this.trial && this.sortieIndex === this.progress.completed) this.progress.completed++;
        this.progress.records.push({ sortie: this.sortieIndex, time: Math.round(this.elapsed), score: reward });
        this.say('land');
      } else {
        this.say('crash');
        this.sound.chime('loss');
      }
      this.newFeats = D.feats.filter(f => this.counter(f.counter) >= f.goal && !this.featsBefore?.has(f.name)).map(f => f.name);
      this.save();
      this.hud.render(true);
      this.hud.debrief(win, reason);
    }
    update(dt) {
      if (this.mode !== 'flight' || this.paused || this.shot) return;
      const k = this.keys;
      const input = {
        pitch: (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0),
        roll: (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0),
        throttle: (k.has('shift') || k.has('+') || k.has('=') ? 1 : 0) - (k.has('control') || k.has('-') ? 1 : 0),
        brake: k.has('b')
      };
      this.elapsed += dt;
      const distanceBefore = this.plane.distance;
      const events = F.step(this, input, dt);
      this.count('distance', this.plane.distance - distanceBefore);
      F.ringHits(this).forEach(i => this.relight(i));
      for (const event of events) {
        if (['crash', 'ditching', 'fuel'].includes(event)) {
          this.finish(false, { crash: 'CRASH / terrain or an uncontrolled touchdown.', ditching: 'DITCHING / no grass under the wheels.', fuel: 'FUEL EXHAUSTION / the reserve ran dry.' }[event]);
          return;
        }
        if (event === 'landing') {
          const field = W.fieldAt(this.plane.x, this.plane.z);
          if (this.goalsComplete() && field && this.elapsed < field.closes) {
            this.finish(true, `${this.plane.touchdown.grade} at ${field.name}. All lamps burning; home before the gale.`);
            return;
          }
          this.say(`MARA / ${this.plane.touchdown.grade}. ${this.plane.touchdown.reasons.join(', ')}. There are still lamps to tend.`);
        } else if (D.radio[event]) this.say(event);
      }
      if (!this.threatResolved && this.sortie.duration - this.elapsed < 145) {
        this.threatPrompt = true;
        this.say('threat');
      }
      if (this.elapsed >= this.sortie.duration) {
        if (this.plane.grounded && this.goalsComplete()) this.finish(true, 'On open grass before the front. The line is burning.');
        else this.finish(false, 'GALE LANDFALL / the fields are closed. The watch is lost.');
      }
    }
    action(action) {
      this.sound.start();
      const [name, argument] = action.split(':');
      const index = Number(argument);
      if (['title', 'sorties', 'hangar', 'logbook'].includes(name)) {
        this.mode = name;
        this.paused = false;
        this.hud.overlay.innerHTML = '';
      } else if (name === 'campaign') {
        if (this.progress.completed >= D.sorties.length) return this.action('victory');
        this.hud.brief(this.progress.completed);
      } else if (name === 'brief' && index <= this.progress.completed) this.hud.brief(index);
      else if (name === 'launch') this.launch(index);
      else if (name === 'close') {
        this.hud.overlay.innerHTML = '';
        this.paused = false;
      } else if (name === 'chart') {
        if (document.getElementById('large-chart')) return this.action('close');
        this.paused = true;
        this.hud.map();
      } else if (name === 'pause') {
        this.paused = !this.paused;
        if (this.paused) this.hud.modal(`<div class="eyebrow">ENGINE IDLE / WATCH PAUSED</div><h1>A moment of quiet.</h1><p>The gale waits while you fold your chart.<br>${D.scale}</p><p class="tiny">${keys}</p><button data-action="close" class="primary">RESUME FLIGHT [P]</button><button data-action="title">FLIGHT DESK</button>`);
        else this.hud.overlay.innerHTML = '';
      } else if (name === 'divert') this.decide(false);
      else if (name === 'push') this.decide(true);
      else if (name === 'plane' && this.progress.completed >= D.aircraft[index]?.unlock) this.aircraftIndex = index;
      else if (name === 'buy') {
        const r = D.refits[index];
        if (r && !this.progress.refits.includes(index) && this.progress.score >= r.price) {
          this.progress.score -= r.price;
          this.progress.refits.push(index);
          this.count('refits');
          this.save();
          this.sound.chime();
        }
      } else if (name === 'free') this.hud.free();
      else if (name === 'free-launch') {
        const field = Number(document.getElementById('free-field').value);
        const weather = Number(document.getElementById('free-weather').value);
        this.aircraftIndex = Number(document.getElementById('free-plane').value);
        this.launch(0, { free: true, field, weather });
      } else if (name === 'trial') this.launch(0, { trial: true });
      else if (name === 'victory') {
        this.hud.modal(`<div class="eyebrow">CAMPAIGN WIN / EVERY WATCH KEPT</div><h1>The coast is alight.</h1><p>All ${D.sorties.length} watches flown. ${D.beacons.length} towers stand against the night. Mara has left a lamp in the hangar window for you.</p><p>${this.progress.score} lamp-score · ${this.counter('lamps')} flames restored</p><button class="primary" data-action="logbook">SIGN THE LOGBOOK</button><button data-action="free">FLY INTO THE MORNING</button>`);
      }
      this.hud.render(true);
    }
    installInput() {
      document.addEventListener('click', e => {
        const button = e.target.closest('[data-action]');
        if (button && !button.disabled) this.action(button.dataset.action);
      });
      window.addEventListener('keydown', e => {
        if (e.target.tagName === 'SELECT') return;
        const key = e.key.toLowerCase();
        if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'control'].includes(key)) e.preventDefault();
        this.keys.add(key);
        if (e.repeat) return;
        if (key === 'p' && this.mode === 'flight') this.action('pause');
        if (key === 'm') this.action('chart');
        if (key === 'escape') this.action('close');
        if (key === 'c') {
          this.camera = this.camera === 'chase' ? 'cockpit' : 'chase';
          this.hud.render(true);
        }
        if (this.mode !== 'flight' || this.paused) return;
        if (key === 'f') this.plane.flaps = !this.plane.flaps;
        if (key === 'g') this.plane.gear = !this.plane.gear;
        if (key === ' ') {
          const result = F.drop(this);
          if (result && !result.miss) this.relight(result.beacon, true);
          else this.say('MARA / Canister away. Aim ahead of the tower, below 310 metres.');
        }
        this.sound.start();
      });
      window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
      window.addEventListener('blur', () => {
        this.keys.clear();
        if (this.mode === 'flight' && !this.shot && !this.paused) this.action('pause');
      });
      window.addEventListener('wheel', e => {
        if (this.mode !== 'flight' || this.paused) return;
        this.plane.throttle = W.clamp(this.plane.throttle - Math.sign(e.deltaY) * 0.05, 0, 1);
        e.preventDefault();
      }, { passive: false });
      const canvas = document.getElementById('world');
      canvas.addEventListener('pointerdown', e => {
        this.dragX = e.clientX;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (this.dragX === undefined) return;
        this.look = W.clamp((e.clientX - this.dragX) / 500, -0.8, 0.8);
      });
      canvas.addEventListener('pointerup', () => {
        this.dragX = undefined;
        this.look = 0;
      });
    }
    stage(name) {
      if (name === 'title') return;
      if (name === 'sorties') {
        this.mode = 'sorties';
        return;
      }
      this.launch(0);
      this.elapsed = 138;
      this.plane.x = -160;
      this.plane.z = 850;
      this.plane.y = 165;
      this.plane.speed = 53;
      this.plane.throttle = 0.78;
      this.plane.fuel = 76;
      this.plane.bank = -0.12;
      this.plane.grounded = false;
      this.plane.airborneOnce = true;
      this.plane.gear = false;
      this.plane.flaps = false;
      this.lit = new Set([1, 4, 8, 12, 16]);
      this.lampScore = 100;
      this.radioLine = 'MARA / Needle is just ahead. Thread her amber ring — the boats are counting on us.';
      if (name === 'cockpit') {
        this.camera = 'cockpit';
        this.plane.x = 0;
        this.plane.z = -1350;
        this.plane.y = 95;
        this.plane.speed = 31;
        this.plane.throttle = 0.38;
        this.plane.bank = 0;
        this.plane.vertical = -1.6;
        this.plane.gear = true;
        this.plane.flaps = true;
        this.lit.add(0);
        this.radioLine = 'MARA / Wickhaven is open. Grass ahead, gear down. Bring the light home.';
      }
    }
    frame(now) {
      const dt = Math.min(0.05, (now - this.previous) / 1000);
      this.previous = now;
      // Small integration steps keep controls and collision stable on slow frames.
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(1 / 90, remaining);
        this.update(step);
        remaining -= step;
      }
      this.renderer.render(this);
      this.hud.render();
      this.sound.update(this);
      requestAnimationFrame(t => this.frame(t));
    }
  }
  root.lantern = new Game();
})(window);
