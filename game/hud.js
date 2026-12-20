/* Mission desk, paper chart, flight readouts and after-action ledger. */
(function (root) {
  'use strict';
  const D = root.LData;
  const W = root.LWorld;
  const time = seconds => {
    seconds = Math.max(0, Math.floor(seconds));
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  };
  const keys = 'W/S ↑/↓ PITCH · A/D ←/→ BANK · SHIFT/CTRL +/− THROTTLE · SPACE OIL · F FLAPS · G GEAR · B BRAKE · C VIEW · M CHART · P PAUSE';
  const button = (name, action, cls = '') => `<button class="${cls}" data-action="${action}">${name}</button>`;
  const strip = () => `<div class="scale">${D.scale}</div>`;
  function chart(canvas, game, wide = false) {
    if (!canvas) return;
    const width = wide ? 760 : 414;
    const height = wide ? 440 : 430;
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    c.fillStyle = '#ddd7b7';
    c.fillRect(0, 0, width, height);
    const map = (x, z) => ({ x: width * 0.5 + x / 13000 * width, y: height - 28 - (z + 600) / 20500 * (height - 36) });
    const line = (a, b, color, dash = []) => {
      c.setLineDash(dash);
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
      c.setLineDash([]);
    };
    c.lineWidth = 1;
    for (let x = -6000; x <= 6000; x += 2000) line(map(x, -1000), map(x, 20000), '#879b812a');
    for (let z = 0; z < 21000; z += 3000) line(map(-6500, z), map(6500, z), '#879b812a');
    for (const land of game.world.islands) {
      c.fillStyle = '#8e9d73';
      c.strokeStyle = '#758b6c';
      c.beginPath();
      land.rim.forEach((v, i) => {
        const p = map(v.x, v.z);
        i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y);
      });
      c.closePath();
      c.fill();
      c.stroke();
    }
    for (let i = 0; i < D.beacons.length - 1; i++) {
      const a = D.beacons[i];
      const b = D.beacons[i + 1];
      line(map(a.x, a.z), map(b.x, b.z), '#a28442', [3, 4]);
    }
    const p = map(game.plane.x, game.plane.z);
    const range = Math.min(width * 0.45, W.range(game.plane) / 13000 * width);
    c.strokeStyle = '#315b675a';
    c.setLineDash([5, 4]);
    c.beginPath();
    c.arc(p.x, p.y, range, 0, 6.28);
    c.stroke();
    c.setLineDash([]);
    D.fields.forEach((f, i) => {
      const point = map(f.x, f.z);
      const open = game.elapsed < f.closes;
      c.fillStyle = open ? '#34584a' : '#b36248';
      c.fillRect(point.x - 4, point.y - 4, 8, 8);
      if (wide) {
        c.font = '11px monospace';
        c.fillText(f.name, point.x + 9, point.y + 4);
      }
    });
    D.beacons.forEach((b, i) => {
      const point = map(b.x, b.z);
      c.fillStyle = game.lit.has(i) ? '#f7be48' : '#5d6c5d';
      c.strokeStyle = game.sortie.chain.includes(i) ? '#c48e32' : '#f5ebc8';
      c.lineWidth = game.sortie.chain.includes(i) ? 2 : 1;
      c.beginPath();
      c.arc(point.x, point.y, wide ? 4 : 4.2, 0, 6.28);
      c.fill();
      c.stroke();
      if (wide) {
        c.fillStyle = '#34564c';
        c.font = '10px monospace';
        c.fillText(b.name, point.x + (i % 2 ? 9 : -85), point.y - 6);
      }
    });
    const front = Math.max(0, Math.min(height, map(0, W.galeZ(game.elapsed)).y));
    c.fillStyle = '#b7735340';
    c.fillRect(0, front, width, height - front);
    line({ x: 0, y: front }, { x: width, y: front }, '#a25c44', [7, 3]);
    c.fillStyle = '#8e5038';
    c.font = '10px monospace';
    c.fillText('GALE FRONT', 10, Math.min(height - 5, front - 5));
    c.save();
    c.translate(p.x, p.y);
    c.rotate(game.plane.heading);
    c.fillStyle = '#1b4b59';
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(7, 7);
    c.lineTo(0, 3);
    c.lineTo(-7, 7);
    c.closePath();
    c.fill();
    c.restore();
    c.fillStyle = '#3b5b51';
    c.font = 'bold 12px monospace';
    c.fillText('N ↑', width - 37, 21);
    c.font = '9px monospace';
    c.fillText('0 ━━━ 5 km', 10, 18);
  }
  class HUD {
    constructor(game) {
      this.game = game;
      this.root = document.getElementById('interface');
      this.overlay = document.getElementById('overlay');
      this.lastMode = '';
      this.lastRender = -1;
    }
    header() {
      return `<header class="menu-header"><div class="brand">LANTERN LINE<small>THE LAMP-KEEPER’S FLIGHT SERVICE / EST. 1931</small></div>
        <nav>${button('FLIGHT DESK', 'title', 'ghost')}${button('SORTIES', 'sorties', 'ghost')}${button('HANGAR', 'hangar', 'ghost')}${button('LOGBOOK', 'logbook', 'ghost')}</nav></header>`;
    }
    footer() {
      return `<footer class="menu-footer">${keys}<br>MOUSE DRAG LOOK · WHEEL THROTTLE · ORIGINAL CODE-DRAWN ART / NO NETWORK / PROGRESS SAVED LOCALLY</footer>`;
    }
    title() {
      const g = this.game;
      return `<section class="menu">${this.header()}<div class="title-grid">
        <div class="title-hero"><div class="eyebrow">A SMALL AEROPLANE. AN ENTIRE COAST.</div>
        <h1>LANTERN<br>LINE</h1><p class="subtitle">relight the beacons before the gale</p>
        <p class="mechanic">Relight the cliff beacons before the gale closes every field.</p>
        <div class="billboard">${Object.entries(D.counts).map(([k, v]) => `<div><strong>${v}</strong><span>${k.toUpperCase()}</span></div>`).join('')}</div>
        <div style="display:flex;gap:8px">${button('BEGIN CAMPAIGN →', 'campaign', 'primary')}${button('FREE FLIGHT', 'free')}${button('GALE TRIAL', 'trial', 'dark')}</div>
        <div class="conditions"><p><strong>WIN / BRING THE LIGHT HOME</strong>Relight every assigned tower, deliver oil, then land at home or an open divert field.</p><p><strong>LOSE / THE GALE TAKES THE SKY</strong>Crash, ditch, empty your tank, or remain airborne when the landfall clock runs out.</p></div>
        <p class="divert-note"><b>DIVERT OR PUSH —</b> choose open grass and spend fuel, or brave rising gusts for double lamp-score.</p>
        </div><div>
        <div class="title-chart"><h3>THE AMBER CHAIN / COASTAL CHART No. 18</h3><canvas id="menu-chart"></canvas><div class="chart-legend">● LAMP BURNING &nbsp; ○ DARK TOWER &nbsp; ▪ GRASS FIELD &nbsp; ┄ FUEL RANGE</div>
        <div class="field-strip">${D.fields.map(f => `<span>▰ ${f.name}<br> &nbsp; CLOSE ${time(f.closes)}</span>`).join('')}</div></div>
        <div class="first-card"><div class="eyebrow">YOUR NEXT WATCH / SORTIE ${String(Math.min(g.progress.completed + 1, D.sorties.length)).padStart(2, '0')}</div>
        <h3>${D.sorties[Math.min(g.progress.completed, D.sorties.length - 1)].name}</h3>
        <p>Needle → Candlewick · W 06 · PAR ${time(D.sorties[0].par)}<br>Thread the amber rings. Bring the Wick back in one piece.</p></div>
        <div class="aircraft-row">${D.aircraft.map(a => `<div class="aircraft-stamp"><div class="plane-icon"></div><b>${a.name}</b><span>${g.progress.completed >= a.unlock ? 'CLEARED TO FLY' : 'UNLOCK / WATCH ' + a.unlock}</span></div>`).join('')}</div>
        </div></div>${this.footer()}</section>`;
    }
    sorties() {
      const g = this.game;
      return `<section class="menu">${this.header()}<div class="sortie-toolbar"><div><div class="eyebrow">THE COAST WILL NOT LIGHT ITSELF</div><h1>The keeper’s flight board</h1></div><div class="clock">GALE LANDFALL ${time(g.sortie.duration)}<small>FIELDS OPEN ${W.openFields(g.elapsed).length}/${D.fields.length}</small></div></div>
        <div style="margin-bottom:15px">${strip()}</div>
        <div class="sortie-grid">${D.sorties.map((s, i) => {
          const locked = i > g.progress.completed;
          return `<article class="sortie-card ${locked ? 'locked' : ''}"><div class="card-top"><span>WATCH ${String(i + 1).padStart(2, '0')}</span><span>${i < g.progress.completed ? '★★★' : locked ? 'LOCKED ◇' : '☆☆☆ / OPEN'}</span></div><h3>${s.name}</h3>
          <div class="route">${D.fields[s.from].name} → ${D.fields[s.to].name}<br>${s.chain.map(i => D.beacons[i].name).join(' / ')}</div>
          <div class="meta">${s.chain.length} BEACONS · WIND ${s.wind}<br>PAR ${time(s.par)} · ${s.reward} LAMP-SCORE<br>RISK / ${s.risk}</div>
          ${locked ? '' : button('BRIEF →', 'brief:' + i)}</article>`;
        }).join('')}</div>
        <div class="feat-row">${D.feats.map(f => `<span title="${f.name}" class="feat-icon ${g.counter(f.counter) >= f.goal ? 'earned' : ''}">${f.icon}</span>`).join('')}</div>
        <div class="tiny">${D.feats.filter(f => g.counter(f.counter) >= f.goal).length}/${D.feats.length} FEATS EARNED &nbsp; · &nbsp; ${g.progress.refits.length}/${D.refits.length} REFITS FITTED &nbsp; · &nbsp; BALANCE ${g.progress.score} LAMP-SCORE</div>${this.footer()}</section>`;
    }
    hangar() {
      const g = this.game;
      return `<section class="menu">${this.header()}<div class="sortie-toolbar"><h1>The wick & wing workshop</h1><div class="clock">${g.progress.score}<small>LAMP-SCORE TO SPEND</small></div></div>${strip()}
        <div class="hangar-aircraft">${D.aircraft.map((a, i) => `<article><div class="plane-icon"></div><h3>${a.name}</h3><p>${a.role}<br>CRUISE ${a.max} m/s · STALL ${a.stall}<br>TANK ${a.tank} L · OIL RACK ${a.cargo}</p>${g.progress.completed >= a.unlock ? button(g.aircraftIndex === i ? 'SELECTED ✓' : 'SELECT AIRCRAFT', 'plane:' + i, 'small') : `<p>UNLOCK AFTER WATCH ${a.unlock}</p>`}</article>`).join('')}</div>
        <div class="workshop-grid">${D.refits.map((r, i) => `<article class="refit"><div><h3>${r.name}</h3><p>${r.detail}</p></div><button class="small ${g.progress.refits.includes(i) ? 'dark' : ''}" data-action="buy:${i}" ${g.progress.refits.includes(i) || g.progress.score < r.price ? 'disabled' : ''}>${g.progress.refits.includes(i) ? 'FITTED ✓' : r.price + ' ✦'}</button></article>`).join('')}</div>${this.footer()}</section>`;
    }
    logbook() {
      const g = this.game;
      return `<section class="menu">${this.header()}<div class="sortie-toolbar"><h1>A coast worth keeping</h1><div class="clock">${g.progress.completed}/${D.sorties.length}<small>WATCHES COMPLETED</small></div></div>${strip()}
        <div class="feat-grid">${D.feats.map(f => `<article class="feat-card"><span class="feat-icon ${g.counter(f.counter) >= f.goal ? 'earned' : ''}">${f.icon}</span><h3>${f.name}</h3><p>${Math.floor(g.counter(f.counter))} / ${f.goal} ${f.counter.toUpperCase()}</p><div class="bar"><i style="width:${Math.min(100, g.counter(f.counter) / f.goal * 100)}%"></i></div></article>`).join('')}</div>
        <div style="margin-top:15px">${button('OPEN BEACON CHART', 'chart', 'dark')} <span class="tiny">BEST WATCH ${g.progress.best || 0} ✦ · DISTANCE ${(g.counter('distance') / 1000).toFixed(1)} km · BEACONS RESTORED ${g.counter('lamps')}</span></div>${this.footer()}</section>`;
    }
    flight() {
      const g = this.game;
      const p = g.plane;
      const s = g.sortie;
      const remaining = s.duration - g.elapsed;
      const goals = s.chain.map(i => `<div class="objective ${g.lit.has(i) ? 'done' : ''}"><span class="check">${g.lit.has(i) ? '☑' : '□'}</span><span>Relight ${D.beacons[i].name}</span></div>`).join('');
      const heading = Math.round(p.heading * 180 / Math.PI) % 360;
      return `<div class="${g.camera === 'cockpit' ? 'cockpit-hud' : ''}">
        <header class="topbar"><div class="brand">LANTERN LINE<small>COASTAL LAMP SERVICE / ${p.spec.name}</small></div>
        <div class="clock">GALE LANDFALL IN ${time(remaining)}<small>FIELDS OPEN ${W.openFields(g.elapsed).length}/${D.fields.length} &nbsp; · &nbsp; ${g.push ? 'PUSH / DOUBLE WICK' : 'WATCH THE WEST'}</small></div>
        <div class="top-actions">${button('CHART [M]', 'chart', 'ghost small')}${button('PAUSE [P]', 'pause', 'ghost small')}</div></header>
        <div class="stats"><div class="stat"><span>ALT</span><strong>${Math.round(p.y * 3.281).toString().padStart(3, '0')}</strong><small>FT</small></div><div class="stat"><span>SPD</span><strong>${Math.round(p.speed * 1.944).toString().padStart(2, '0')}</strong><small>KT</small></div><div class="stat"><span>HDG</span><strong>${heading.toString().padStart(3, '0')}</strong><small>°</small></div></div>
        <aside class="panel objectives"><div class="sortie-number">WATCH ${String(g.sortieIndex + 1).padStart(2, '0')} / ${D.sorties.length} &nbsp; · &nbsp; ${s.risk}</div><h2>${s.name}</h2><h3>KEEPER’S CHECKLIST</h3>${goals}
        <div class="objective ${g.oilDelivered >= s.oil ? 'done' : ''}"><span class="check">${g.oilDelivered >= s.oil ? '☑' : '□'}</span><span>${s.oil ? 'Deliver oil / ' + g.oilDelivered + ' of ' + s.oil : 'Lamp oil secured'}</span></div>
        <div class="objective"><span class="check">□</span><span>Land at ${D.fields[g.destination].name}<br>before ${time(s.duration)}</span></div>
        <div class="route-note tiny">${s.wind} CROSSWIND<br>PAR ${time(s.par)} · REWARD ${s.reward} ✦<br>RING ALT ${D.beacons[s.chain.find(i => !g.lit.has(i)) ?? s.chain[0]].ring} m</div></aside>
        <aside class="panel chart-panel"><h3>COAST CHART / FUEL RANGE</h3><canvas id="flight-chart"></canvas><div class="chart-legend">● LAMP &nbsp; ▪ FIELD &nbsp; ┄ RANGE<br>RED LINE / ADVANCING GALE</div></aside>
        <aside class="panel fuel-panel"><h3>FUEL / DIVERSION RESERVE</h3><div class="fuel-number">${Math.round(p.fuel)}<small> / ${p.spec.tank} L</small></div><div class="bar"><i style="width:${p.fuel / p.spec.tank * 100}%"></i></div><div class="reachable">${W.reachability(g)}</div><div class="tiny">RANGE ${(W.range(p) / 1000).toFixed(1)} km · OIL ${p.cargo}</div></aside>
        <aside class="damage-panel"><h3>AIRFRAME / SURFACES</h3><div class="damage-plane">━╋━<br> ┻ </div>${Object.entries(p.damage).map(([k, v]) => `<div class="damage-line"><span>${k.toUpperCase()}</span><span>${Math.round(100 - v)}% ${v > 50 ? '!' : '✓'}</span></div>`).join('')}</aside>
        <div class="nav-cue">${g.camera === 'cockpit' ? 'FINAL APPROACH / WATCH YOUR SINK' : 'FOLLOW THE AMBER LINE'} · ${g.lampScore} ✦</div>
        <div class="flight-flags"><span class="tag lit">THR ${Math.round(p.throttle * 100)}%</span><span class="tag ${p.flaps ? 'lit' : ''}">FLAPS ${p.flaps ? 'DOWN' : 'UP'}</span><span class="tag ${p.gear ? 'lit' : ''}">GEAR ${p.gear ? 'DOWN' : 'UP'}</span><span class="tag">VS ${p.vertical.toFixed(1)} m/s</span></div>
        ${p.stall ? '<div class="warning">STALL / LOWER NOSE + ADD POWER</div>' : ''}
        ${g.threatPrompt ? `<div class="threat"><h2>DIVERT OR PUSH</h2><p>Open grass costs fuel. Pushing doubles lamp-score — and the gale bites harder.</p>${button('DIVERT → OPEN FIELD', 'divert')}${button('PUSH / ×2 SCORE', 'push', 'primary')}</div>` : ''}
        <div class="radio"><div class="portrait"></div><div class="radio-copy"><small>MARA QUILL / LAMP-KEEPER · 118.40</small>${g.radioLine.replace(/^MARA \/ /, '')}</div></div>
        <div class="keys"><span>${keys}</span><span>${g.camera.toUpperCase()} VIEW</span></div><div class="scale scale-bottom">${D.scale}</div></div>`;
    }
    modal(inner, extra = '') {
      this.overlay.innerHTML = `<div class="modal-backdrop"><section class="modal ${extra}">${inner}</section></div>`;
    }
    brief(index) {
      const s = D.sorties[index];
      this.modal(`<div class="eyebrow">KEEPER’S ORDERS / WATCH ${index + 1}</div><h1>${s.name}</h1><p>${s.description}</p><ul>${s.chain.map(i => `<li>□ Relight ${D.beacons[i].name} / ring ${D.beacons[i].ring} m</li>`).join('')}<li>□ ${s.oil ? 'Deliver ' + s.oil + ' oil canister by low pass' : 'Keep the lamp cargo secure'}</li><li>□ Land at ${D.fields[s.to].name} or an open divert field</li></ul><p class="tiny">WIND ${s.wind} · PAR ${time(s.par)} · REWARD ${s.reward} ✦<br>WIN: all goals + safe landing before ${time(s.duration)}.<br>LOSE: crash, ditch, empty fuel, or airborne at landfall.<br>Start on grass: throttle up, hold W to lift at 45 knots.</p>${button('FLY THIS WATCH →', 'launch:' + index, 'primary')}${button('BACK', 'close')}`);
    }
    debrief(win, reason) {
      const g = this.game;
      const p = g.plane;
      this.modal(`<div class="eyebrow">${win ? 'WATCH COMPLETE / THE CHANNEL IS SAFE' : 'WATCH LOST / RESCUE LAUNCH DISPATCHED'}</div><h1>${win ? 'A light to come home to.' : 'The coast remembers.'}</h1><p>${reason}</p><div class="score-grid"><span>BEACON SCORE</span><b>${g.lampScore} ✦</b><span>WATCH REWARD</span><b>${win ? g.sortie.reward : 0} ✦</b><span>PAR BONUS</span><b>${g.parBonus || 0} ✦</b><span>LANDING</span><b>${p.touchdown ? p.touchdown.grade : 'NO TOUCHDOWN'}</b></div><p class="tiny">${p.touchdown ? p.touchdown.reasons.join(' · ') + '<br>' : ''}DAMAGE / ${Object.entries(p.damage).map(([k, v]) => k.toUpperCase() + ' ' + Math.round(v) + '%').join(' · ')}<br>FEATS THIS WATCH / ${g.newFeats.length ? g.newFeats.join(', ') : 'None yet — keep the line burning.'}</p>${win ? button(g.progress.completed >= D.sorties.length ? 'CAMPAIGN COMPLETE →' : 'NEXT WATCH →', g.progress.completed >= D.sorties.length ? 'victory' : 'campaign', 'primary') : button('RETRY WATCH', 'launch:' + g.sortieIndex, 'primary')}${button('WORKSHOP', 'hangar')}${button('FLIGHT DESK', 'title')}`);
    }
    free() {
      this.modal(`<div class="eyebrow">NO ORDERS / JUST SKY</div><h1>Choose your harbour.</h1><p>Explore the chain, relight rings, and practise your landings. A full tank and a very distant gale.</p><label class="tiny">FIELD<select id="free-field">${D.fields.map((f, i) => `<option value="${i}">${f.name}</option>`).join('')}</select></label><br><label class="tiny">AIRCRAFT<select id="free-plane">${D.aircraft.map((a, i) => `<option value="${i}" ${this.game.progress.completed < a.unlock ? 'disabled' : ''}>${a.name}</option>`).join('')}</select></label><br><label class="tiny">WEATHER<select id="free-weather"><option value="0.3">Calm evening</option><option value="1">Coastal crosswind</option><option value="2">Gale practice</option></select></label><br>${button('TAKE THE SKY', 'free-launch', 'primary')}${button('BACK', 'close')}`);
    }
    map() {
      this.modal(`<div class="eyebrow">CHART No. 18 / THE KEEPER’S ARCHIPELAGO</div><h2>The amber chain</h2><canvas id="large-chart"></canvas><p class="tiny">Blue arrow: you · dotted circle: fuel range · red line: the gale<br>Fields close at their printed gale time. Divert while there is still grass.</p>${button('FOLD CHART [M]', 'close', 'primary')}`, 'large-chart');
      chart(document.getElementById('large-chart'), this.game, true);
    }
    render(force = false) {
      const g = this.game;
      if (!force && g.mode === this.lastMode && performance.now() - this.lastRender < 150) return;
      this.lastRender = performance.now();
      this.lastMode = g.mode;
      if (g.mode === 'flight' || g.mode === 'result') this.root.innerHTML = this.flight();
      else if (g.mode === 'sorties') this.root.innerHTML = this.sorties();
      else if (g.mode === 'hangar') this.root.innerHTML = this.hangar();
      else if (g.mode === 'logbook') this.root.innerHTML = this.logbook();
      else this.root.innerHTML = this.title();
      chart(document.getElementById('flight-chart'), g);
      chart(document.getElementById('menu-chart'), g, true);
    }
  }
  root.LHUD = HUD;
})(window);
