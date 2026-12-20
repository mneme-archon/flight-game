/* LANTERN LINE — the keeper's gazetteer. All displayed scale derives here. */
(function (root) {
  'use strict';
  const fields = [
    { name: 'Wickhaven', x: 0, z: 0, heading: 0, length: 760, closes: 240 },
    { name: 'Copper Holm', x: -1700, z: 2400, heading: 12, length: 680, closes: 280 },
    { name: 'Morrow Isle', x: 1900, z: 4100, heading: 340, length: 820, closes: 320 },
    { name: 'Eider Reach', x: -2600, z: 6400, heading: 20, length: 650, closes: 360 },
    { name: 'Saltglass', x: 1600, z: 8200, heading: 355, length: 720, closes: 400 },
    { name: 'Bellweather', x: -1900, z: 10700, heading: 15, length: 800, closes: 440 },
    { name: 'Ocher Ness', x: 2300, z: 13000, heading: 350, length: 690, closes: 480 },
    { name: 'Farthing', x: -1200, z: 15100, heading: 10, length: 780, closes: 520 },
    { name: 'Last Light', x: 700, z: 17800, heading: 0, length: 900, closes: 560 }
  ];
  const beaconNames = [
    'Needle', 'Candlewick', 'Brass Sister', 'Hush Rock', 'Morrow Crown',
    'The Thimble', 'Eider Eye', 'Salt Tooth', 'Glass Saint', 'Low Bell',
    'Widow Lantern', 'Ember Stack', 'Ocher Watch', 'Tern Spire',
    'Farthing Flame', 'Sable Wick', 'North Choir', 'Last Ember'
  ];
  const beacons = beaconNames.map((name, i) => ({
    name,
    x: (i % 2 ? 1 : -1) * (650 + (i * 347 % 1700)),
    z: 1500 + i * 930,
    y: 80 + i % 4 * 16,
    ring: 165 + i % 4 * 16,
    radius: 95,
    field: Math.min(fields.length - 1, Math.floor(i / 2))
  }));
  // The first approach has a clean, legible channel from the home strip.
  beacons[0].x = 0;
  beacons[0].z = 1900;
  const aircraft = [
    {
      name: 'WICK / 01', role: 'Keeper’s high-wing', unlock: 0,
      max: 76, stall: 23, burn: 0.035, tank: 100, cargo: 4,
      climb: 13, turn: 1, color: '#e7b650'
    },
    {
      name: 'TERN / 02', role: 'Fast mail courier', unlock: 3,
      max: 96, stall: 29, burn: 0.046, tank: 105, cargo: 3,
      climb: 16, turn: 1.15, color: '#e78b66'
    },
    {
      name: 'MOTH / 03', role: 'Short-strip specialist', unlock: 6,
      max: 66, stall: 18, burn: 0.028, tank: 115, cargo: 5,
      climb: 15, turn: 1.25, color: '#a8c6b0'
    },
    {
      name: 'HERON / 04', role: 'Heavy lantern tender', unlock: 9,
      max: 83, stall: 25, burn: 0.04, tank: 140, cargo: 7,
      climb: 12, turn: 0.85, color: '#d7d5bc'
    }
  ];
  const sortieSpecs = [
    ['First wick', [0, 1], 0, 0, 'W 06', 220, 320, 'LOW'],
    ['The brass sisters', [2, 3], 1, 2, 'SW 09', 260, 410, 'LOW'],
    ['Morrow mail', [4, 5], 2, 2, 'W 12', 270, 480, 'MED'],
    ['Eider in the rain', [6, 7], 3, 4, 'NW 14', 300, 550, 'MED'],
    ['Glass after dark', [8, 9], 4, 4, 'W 16', 310, 620, 'MED'],
    ['A widow’s promise', [10, 11], 5, 5, 'SW 18', 330, 690, 'HIGH'],
    ['Ocher watch', [12, 13], 6, 6, 'NW 20', 330, 760, 'HIGH'],
    ['Farthing fire', [14, 15], 7, 7, 'W 22', 350, 830, 'HIGH'],
    ['North choir', [16, 17], 8, 8, 'NW 24', 360, 920, 'HIGH'],
    ['The long return', [1, 4, 7], 1, 4, 'W 20', 390, 1100, 'SEVERE'],
    ['A line of amber', [9, 12, 15], 4, 7, 'SW 26', 420, 1280, 'SEVERE'],
    ['Keep the last light', [13, 16, 17], 6, 8, 'NW 30', 450, 1600, 'EXTREME']
  ];
  const sorties = sortieSpecs.map((s, i) => ({
    name: s[0], chain: s[1], from: s[2], to: s[3], wind: s[4],
    par: s[5], reward: s[6], risk: s[7], oil: i > 1 ? 1 : 0,
    duration: 600 - Math.min(i, 8) * 18,
    description: [
      'Two dark towers. One small aeroplane. Keep the boats off the teeth.',
      'Follow the amber line; the keeper is counting on your return.',
      'Oil for the watch, a lamp for the channel. Mind the crosswind.'
    ][i % 3]
  }));
  const refits = [
    { name: 'Fine-pitch prop', price: 180, stat: 'max', add: 5, detail: '+5 m/s cruise' },
    { name: 'Copper carburettor', price: 240, stat: 'burn', add: -0.004, detail: 'Less fuel per second' },
    { name: 'Long-range tank', price: 300, stat: 'tank', add: 22, detail: '+22 fuel capacity' },
    { name: 'Slotted flaps', price: 260, stat: 'stall', add: -2, detail: 'Stall 2 m/s lower' },
    { name: 'Reinforced spar', price: 250, stat: 'armorWing', add: 0.25, detail: '25% less wing damage' },
    { name: 'Spring oleos', price: 210, stat: 'armorGear', add: 0.3, detail: '30% less gear damage' },
    { name: 'Crate lashings', price: 150, stat: 'armorCargo', add: 0.4, detail: '40% less cargo damage' },
    { name: 'Oil cooler', price: 220, stat: 'cooling', add: 18, detail: 'Oil runs 18° cooler' },
    { name: 'Climb propeller', price: 310, stat: 'climb', add: 3, detail: '+3 m/s climb authority' },
    { name: 'Balanced ailerons', price: 280, stat: 'turn', add: 0.2, detail: 'Sharper bank response' },
    { name: 'Extra oil rack', price: 190, stat: 'cargo', add: 2, detail: '+2 oil canisters' },
    { name: 'Lamp reflector', price: 230, stat: 'ringBonus', add: 22, detail: '+22 m relight tolerance' },
    { name: 'Rubber engine mounts', price: 270, stat: 'armorEngine', add: 0.25, detail: '25% less engine damage' },
    { name: 'Storm static wick', price: 340, stat: 'lightning', add: 0.55, detail: '55% lightning resistance' },
    { name: 'Gust bracing', price: 320, stat: 'stability', add: 0.5, detail: 'Half the gust disturbance' },
    { name: 'Canvas fairings', price: 360, stat: 'max', add: 7, detail: '+7 m/s cruise' },
    { name: 'Reserve bladder', price: 390, stat: 'tank', add: 30, detail: '+30 fuel capacity' },
    { name: 'Keeper’s lens', price: 420, stat: 'scoreBonus', add: 0.25, detail: '+25% beacon lamp-score' }
  ];
  const featSpecs = [
    ['First flame', 'lamps', 1, '✦'],
    ['Three candles', 'lamps', 3, '✧'],
    ['Six lanterns', 'lamps', 6, '❖'],
    ['Chain keeper', 'lamps', 18, '☼'],
    ['Home again', 'wins', 1, '⌂'],
    ['Mail regular', 'wins', 3, '◇'],
    ['Night service', 'wins', 6, '◈'],
    ['Line complete', 'wins', 12, '♜'],
    ['Silk wheels', 'greased', 1, '◎'],
    ['Velvet pilot', 'greased', 5, '◉'],
    ['Oil angel', 'drops', 1, '⬡'],
    ['Supply line', 'drops', 6, '⬢'],
    ['Wise diversion', 'diverts', 1, '↗'],
    ['Safe harbours', 'diverts', 3, '⚑'],
    ['Double wick', 'pushes', 1, 'ϟ'],
    ['Storm tender', 'pushes', 5, '☇'],
    ['Ten kilometres', 'distance', 10000, '≋'],
    ['Long haul', 'distance', 50000, '≈'],
    ['Century flight', 'distance', 100000, '∞'],
    ['First refit', 'refits', 1, '⚙'],
    ['Master mechanic', 'refits', 9, '✥'],
    ['Full workshop', 'refits', 18, '✺'],
    ['Ahead of time', 'pars', 3, '◷'],
    ['Unscarred', 'clean', 3, '♡']
  ];
  const feats = featSpecs.map(s => ({ name: s[0], counter: s[1], goal: s[2], icon: s[3] }));
  const radio = {
    start: 'MARA / Wickhaven radio. Your lamps are aboard. Follow the channel north.',
    relight: 'MARA / I can see her burning! Another safe passage for the night boats.',
    oil: 'MARA / Oil received. The watch can keep that flame alive all winter.',
    stall: 'MARA / Easy on the stick. Lower the nose and let her breathe.',
    threat: 'MARA / The gale is eating the coast. Divert, or push for double lamp-score?',
    divert: 'MARA / Sensible flying. Your new strip is marked on the chart.',
    push: 'MARA / Double wick it is. Keep a little sky under those wings.',
    land: 'MARA / Wheels on grass. Put the kettle on; you have earned it.',
    crash: 'MARA / We have lost your signal. The rescue launch is on its way.',
    bird: 'MARA / Terns on the cliff! Check your wing and keep flying.',
    lightning: 'MARA / That was close. Check the engine and find open grass.'
  };
  function rng(seed) {
    let state = Number(seed) >>> 0;
    return function () {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }
  const counts = {
    sorties: sorties.length,
    fields: fields.length,
    beacons: beacons.length,
    aircraft: aircraft.length,
    refits: refits.length,
    feats: feats.length
  };
  const scale = Object.entries(counts).map(([k, v]) => `${v} ${k.toUpperCase()}`).join(' · ');
  root.LData = { fields, beacons, aircraft, sorties, refits, feats, radio, rng, counts, scale };
})(typeof window === 'undefined' ? globalThis : window);
