// ABO AGAGA STATR — 14 Clubs, Formations, Detailed Player Ratings (OVR, Speed/Pace, Kick Power),
// Market Values & SVG Emblems. Led by Audi Club with strikers Abo Agaga & Afify!
(function () {
  window.VF = window.VF || {};

  const SKINS = ['#f1c7a3', '#e0a97f', '#c98a5b', '#9e623c', '#6e4026', '#f5d2b5'];
  const HAIRS = ['#1b1815', '#3b281a', '#6b4728', '#a67b45', '#2a221d', '#0f0f10'];

  const FORMATIONS = {
    '4-3-3': [
      { role: 'GK',  pos: 'GK',  fx: 0.03, fz: 0.00 },
      { role: 'DEF', pos: 'LB',  fx: 0.22, fz: -0.66 },
      { role: 'DEF', pos: 'LCB', fx: 0.18, fz: -0.22 },
      { role: 'DEF', pos: 'RCB', fx: 0.18, fz: 0.22 },
      { role: 'DEF', pos: 'RB',  fx: 0.22, fz: 0.66 },
      { role: 'MID', pos: 'LCM', fx: 0.42, fz: -0.34 },
      { role: 'MID', pos: 'CDM', fx: 0.34, fz: 0.00 },
      { role: 'MID', pos: 'RCM', fx: 0.42, fz: 0.34 },
      { role: 'ATT', pos: 'LW',  fx: 0.60, fz: -0.58 },
      { role: 'ATT', pos: 'ST',  fx: 0.64, fz: 0.00 },
      { role: 'ATT', pos: 'RW',  fx: 0.60, fz: 0.58 }
    ],
    '4-4-2': [
      { role: 'GK',  pos: 'GK',  fx: 0.03, fz: 0.00 },
      { role: 'DEF', pos: 'LB',  fx: 0.21, fz: -0.68 },
      { role: 'DEF', pos: 'LCB', fx: 0.17, fz: -0.22 },
      { role: 'DEF', pos: 'RCB', fx: 0.17, fz: 0.22 },
      { role: 'DEF', pos: 'RB',  fx: 0.21, fz: 0.68 },
      { role: 'MID', pos: 'LM',  fx: 0.44, fz: -0.62 },
      { role: 'MID', pos: 'LCM', fx: 0.39, fz: -0.18 },
      { role: 'MID', pos: 'RCM', fx: 0.39, fz: 0.18 },
      { role: 'MID', pos: 'RM',  fx: 0.44, fz: 0.62 },
      { role: 'ATT', pos: 'ST',  fx: 0.65, fz: -0.20 },
      { role: 'ATT', pos: 'ST',  fx: 0.65, fz: 0.20 }
    ],
    '4-2-3-1': [
      { role: 'GK',  pos: 'GK',  fx: 0.03, fz: 0.00 },
      { role: 'DEF', pos: 'LB',  fx: 0.22, fz: -0.67 },
      { role: 'DEF', pos: 'LCB', fx: 0.18, fz: -0.22 },
      { role: 'DEF', pos: 'RCB', fx: 0.18, fz: 0.22 },
      { role: 'DEF', pos: 'RB',  fx: 0.22, fz: 0.67 },
      { role: 'MID', pos: 'LDM', fx: 0.34, fz: -0.22 },
      { role: 'MID', pos: 'RDM', fx: 0.34, fz: 0.22 },
      { role: 'MID', pos: 'LAM', fx: 0.52, fz: -0.52 },
      { role: 'MID', pos: 'CAM', fx: 0.50, fz: 0.00 },
      { role: 'MID', pos: 'RAM', fx: 0.52, fz: 0.52 },
      { role: 'ATT', pos: 'ST',  fx: 0.66, fz: 0.00 }
    ],
    '3-5-2': [
      { role: 'GK',  pos: 'GK',  fx: 0.03, fz: 0.00 },
      { role: 'DEF', pos: 'LCB', fx: 0.18, fz: -0.42 },
      { role: 'DEF', pos: 'CB',  fx: 0.16, fz: 0.00 },
      { role: 'DEF', pos: 'RCB', fx: 0.18, fz: 0.42 },
      { role: 'MID', pos: 'LWB', fx: 0.38, fz: -0.72 },
      { role: 'MID', pos: 'LCM', fx: 0.36, fz: -0.26 },
      { role: 'MID', pos: 'CDM', fx: 0.31, fz: 0.00 },
      { role: 'MID', pos: 'RCM', fx: 0.36, fz: 0.26 },
      { role: 'MID', pos: 'RWB', fx: 0.38, fz: 0.72 },
      { role: 'ATT', pos: 'ST',  fx: 0.63, fz: -0.20 },
      { role: 'ATT', pos: 'ST',  fx: 0.63, fz: 0.20 }
    ]
  };

  function calcOvr(role, s) {
    if (role === 'GK')  return Math.round(s.def * 0.55 + s.pass * 0.15 + s.power * 0.15 + s.pace * 0.15);
    if (role === 'DEF') return Math.round(s.def * 0.46 + s.pace * 0.20 + s.pass * 0.16 + s.power * 0.12 + s.drib * 0.06);
    if (role === 'MID') return Math.round(s.pass * 0.32 + s.drib * 0.24 + s.pace * 0.16 + s.power * 0.12 + s.shoot * 0.08 + s.def * 0.08);
    return Math.round(s.shoot * 0.28 + s.power * 0.22 + s.pace * 0.22 + s.drib * 0.20 + s.pass * 0.08);
  }

  function calcValue(ovr) {
    // Market value in millions ($M)
    if (ovr >= 97) return Math.round(140 + (ovr - 97) * 45);
    if (ovr >= 90) return Math.round(65 + (ovr - 90) * 10);
    if (ovr >= 82) return Math.round(22 + (ovr - 82) * 5.2);
    return Math.max(4, Math.round(5 + (ovr - 68) * 1.2));
  }

  function makeRoster(names, numbers, formationKey, boost, seed, overrides) {
    const fm = FORMATIONS[formationKey];
    return fm.map((slot, i) => {
      const s = (seed * 31 + i * 17) % 100;
      const isGK = slot.role === 'GK';
      const isDEF = slot.role === 'DEF';
      const isMID = slot.role === 'MID';
      const isATT = slot.role === 'ATT';
      const v = (base, spread) => Math.max(62, Math.min(96, Math.round(base + boost + ((s * spread) % 9) - 4)));

      const stats = {
        pace:  v(isGK ? 64 : isATT ? 84 : isMID ? 79 : 76, 3),
        power: v(isGK ? 74 : isATT ? 85 : isMID ? 78 : 76, 4),
        shoot: v(isGK ? 45 : isATT ? 85 : isMID ? 75 : 64, 5),
        pass:  v(isGK ? 68 : isMID ? 85 : isATT ? 76 : 74, 7),
        drib:  v(isGK ? 56 : isATT ? 84 : isMID ? 82 : 70, 9),
        def:   v(isGK ? 85 : isDEF ? 84 : isMID ? 74 : 58, 11)
      };

      let ovr = calcOvr(slot.role, stats);
      let isStar = false;
      let isCaptain = false;
      let skin = SKINS[(seed + i * 3) % SKINS.length];
      let hair = HAIRS[(seed * 2 + i * 5) % HAIRS.length];
      let height = isGK ? 1.07 : isDEF ? 1.03 : isATT ? 1.02 : 0.99;

      if (overrides && overrides[i]) {
        const ov = overrides[i];
        Object.assign(stats, ov.stats || {});
        if (ov.ovr) ovr = ov.ovr;
        if (ov.isStar) isStar = true;
        if (ov.isCaptain) isCaptain = true;
        if (ov.skin) skin = ov.skin;
        if (ov.hair) hair = ov.hair;
        if (ov.height) height = ov.height;
      }

      return {
        uid: `${seed}_${i}`,
        name: names[i],
        short: names[i].split(' ').slice(-1)[0].toUpperCase(),
        num: numbers[i],
        pos: slot.pos,
        role: slot.role,
        fx: slot.fx,
        fz: slot.fz,
        skin,
        hair,
        height,
        ovr,
        value: calcValue(ovr),
        isStar,
        isCaptain,
        goals: 0,
        assists: 0,
        stats
      };
    });
  }

  function clubAvg(roster) {
    const pick = (r) => {
      const list = roster.filter(p => p.role === r);
      return Math.round(list.reduce((a, b) => a + b.ovr, 0) / Math.max(1, list.length));
    };
    const att = pick('ATT');
    const mid = pick('MID');
    const def = Math.round((pick('DEF') * 0.78 + pick('GK') * 0.22));
    const ovr = Math.round((att + mid + def) / 3);
    return { att, mid, def, ovr };
  }

  const CLUBS = [
    // #1 — THE STRONGEST CLUB IN THE ENTIRE GAME: AUDI CLUB (led by strikers Abo Agaga & Afify!)
    {
      id: 'audi',
      name: 'Audi Club',
      code: 'AUD',
      city: 'Apex Arena',
      formation: '4-4-2',
      primary: '#0f172a',
      secondary: '#e11d48',
      shorts: '#e11d48',
      socks: '#0f172a',
      gkColor: '#facc15',
      pattern: 'sash',
      crestShape: 'rings',
      budget: 280,
      roster: makeRoster(
        ['K. Becker', 'R. Mendes', 'M. Al-Mansoor', 'V. Novak', 'A. Rossi', 'T. Sterling', 'L. Modrin', 'D. Silva', 'Y. Hakim', 'Abo Agaga', 'Afify'],
        [1, 3, 4, 5, 2, 11, 8, 6, 7, 9, 10],
        '4-4-2', 11, 99,
        {
          0: { ovr: 94, stats: { pace: 74, power: 92, shoot: 55, pass: 86, drib: 68, def: 95 } },
          9: {
            ovr: 99, isStar: true, isCaptain: true, skin: '#c98a5b', hair: '#0f0f10', height: 1.05,
            stats: { pace: 98, power: 99, shoot: 99, pass: 94, drib: 98, def: 72 }
          },
          10: {
            ovr: 98, isStar: true, skin: '#e0a97f', hair: '#1b1815', height: 1.03,
            stats: { pace: 99, power: 97, shoot: 98, pass: 95, drib: 99, def: 70 }
          }
        }
      )
    },
    {
      id: 'valeria',
      name: 'Valeria FC',
      code: 'VAL',
      city: 'Solterra',
      formation: '4-3-3',
      primary: '#c81d38',
      secondary: '#f2c14e',
      shorts: '#201824',
      socks: '#c81d38',
      gkColor: '#22c55e',
      pattern: 'stripes',
      crestShape: 'shield',
      budget: 145,
      roster: makeRoster(
        ['M. Navarro', 'R. Deluca', 'H. Salgado', 'T. Ferretti', 'D. Otero', 'L. Camara', 'S. Benitez', 'A. Moretti', 'J. Alcaraz', 'E. Montoya', 'K. Vargas'],
        [1, 3, 4, 5, 2, 8, 6, 10, 11, 9, 7], '4-3-3', 5, 1
      )
    },
    {
      id: 'kestrel',
      name: 'Kestrel City',
      code: 'KST',
      city: 'Westridge',
      formation: '4-3-3',
      primary: '#38bdf8',
      secondary: '#ffffff',
      shorts: '#0f172a',
      socks: '#38bdf8',
      gkColor: '#e11d48',
      pattern: 'solid',
      crestShape: 'circle',
      budget: 160,
      roster: makeRoster(
        ['C. Whitfield', 'O. Haughton', 'M. Bramwell', 'J. Mercer', 'K. Aldridge', 'R. Thornton', 'D. Bellamy', 'L. Sinclair', 'T. Ashworth', 'S. Hargrave', 'E. Gallagher'],
        [1, 3, 5, 6, 2, 8, 4, 10, 11, 9, 7], '4-3-3', 6, 4
      )
    },
    {
      id: 'nordhavn',
      name: 'Nordhavn AC',
      code: 'NRD',
      city: 'Fjordholm',
      formation: '4-4-2',
      primary: '#1d4ed8',
      secondary: '#f8fafc',
      shorts: '#f8fafc',
      socks: '#1d4ed8',
      gkColor: '#f59e0b',
      pattern: 'sash',
      crestShape: 'diamond',
      budget: 120,
      roster: makeRoster(
        ['E. Lindholm', 'O. Bergstrom', 'M. Halvorsen', 'K. Solberg', 'S. Nystrom', 'F. Holm', 'T. Lindqvist', 'J. Ekstrom', 'P. Dahl', 'V. Strand', 'N. Korsgard'],
        [1, 3, 4, 5, 2, 11, 8, 6, 7, 9, 10], '4-4-2', 4, 2
      )
    },
    {
      id: 'solis',
      name: 'Solis United',
      code: 'SOL',
      city: 'Cielo Verde',
      formation: '4-2-3-1',
      primary: '#f59e0b',
      secondary: '#18181b',
      shorts: '#18181b',
      socks: '#f59e0b',
      gkColor: '#06b6d4',
      pattern: 'hoops',
      crestShape: 'hex',
      budget: 115,
      roster: makeRoster(
        ['G. Peixoto', 'L. Tavarez', 'R. Cordeiro', 'B. Alencar', 'D. Rezende', 'F. Moura', 'C. Queiroz', 'P. Batista', 'A. Diniz', 'I. Soares', 'T. Falcao'],
        [1, 6, 4, 5, 2, 8, 14, 11, 10, 7, 9], '4-2-3-1', 4, 3
      )
    },
    {
      id: 'atlas',
      name: 'Atlas Cairo',
      code: 'ATL',
      city: 'New Delta',
      formation: '4-3-3',
      primary: '#dc2626',
      secondary: '#ffffff',
      shorts: '#ffffff',
      socks: '#dc2626',
      gkColor: '#10b981',
      pattern: 'solid',
      crestShape: 'shield',
      budget: 135,
      roster: makeRoster(
        ['Y. El-Masry', 'M. Hamdi', 'T. Sobhi', 'A. Hegazy', 'K. Tawfik', 'H. Fathy', 'O. Gaber', 'Z. Kamal', 'M. Sherif', 'K. Farouk', 'A. Zizo'],
        [1, 3, 4, 5, 2, 8, 6, 10, 11, 9, 7], '4-3-3', 5, 9
      )
    },
    {
      id: 'zamora',
      name: 'Nile Stars',
      code: 'NIL',
      city: 'Giza Bay',
      formation: '4-2-3-1',
      primary: '#f8fafc',
      secondary: '#dc2626',
      shorts: '#f8fafc',
      socks: '#dc2626',
      gkColor: '#2563eb',
      pattern: 'hoops',
      crestShape: 'diamond',
      budget: 110,
      roster: makeRoster(
        ['M. Awad', 'A. Fatouh', 'H. Magdy', 'W. Mahmoud', 'O. El-Sayed', 'T. Hamed', 'N. Emad', 'M. Mostafa', 'Y. Obama', 'S. Jaziri', 'R. Mansour'],
        [1, 6, 4, 5, 2, 8, 14, 11, 10, 9, 7], '4-2-3-1', 3, 10
      )
    },
    {
      id: 'montclair',
      name: 'Montclair AC',
      code: 'MTC',
      city: 'Bellemont',
      formation: '4-2-3-1',
      primary: '#7f1d1d',
      secondary: '#e2e8f0',
      shorts: '#f1f5f9',
      socks: '#7f1d1d',
      gkColor: '#eab308',
      pattern: 'stripes',
      crestShape: 'hex',
      budget: 105,
      roster: makeRoster(
        ['L. Marchand', 'T. Renaud', 'B. Chevalier', 'S. Lefort', 'A. Dumont', 'N. Garnier', 'M. Vidal', 'C. Fontaine', 'J. Moreau', 'D. Perrin', 'R. Bellamy'],
        [1, 3, 4, 5, 2, 6, 8, 11, 10, 7, 9], '4-2-3-1', 3, 6
      )
    },
    {
      id: 'ironwood',
      name: 'Ironwood SC',
      code: 'IRW',
      city: 'Alderford',
      formation: '3-5-2',
      primary: '#15803d',
      secondary: '#fef3c7',
      shorts: '#fef3c7',
      socks: '#15803d',
      gkColor: '#a855f7',
      pattern: 'split',
      crestShape: 'shield',
      budget: 95,
      roster: makeRoster(
        ['A. Kowalski', 'M. Novak', 'P. Richter', 'T. Kraus', 'J. Keller', 'L. Gruber', 'D. Weber', 'S. Hoffman', 'R. Vogt', 'N. Brandt', 'F. Engel'],
        [1, 4, 5, 6, 3, 8, 16, 10, 2, 9, 11], '3-5-2', 2, 5
      )
    },
    {
      id: 'zenith',
      name: 'Zenith Dynamo',
      code: 'ZEN',
      city: 'Aurelia',
      formation: '4-3-3',
      primary: '#6d28d9',
      secondary: '#fbbf24',
      shorts: '#1e1b4b',
      socks: '#6d28d9',
      gkColor: '#f43f5e',
      pattern: 'sash',
      crestShape: 'circle',
      budget: 100,
      roster: makeRoster(
        ['D. Petrenko', 'I. Koval', 'V. Melnyk', 'S. Shevko', 'O. Moroz', 'A. Bondar', 'T. Savko', 'N. Lisenko', 'P. Kraven', 'R. Volkov', 'M. Sokol'],
        [1, 3, 4, 5, 2, 8, 6, 10, 11, 9, 7], '4-3-3', 3, 8
      )
    },
    {
      id: 'harbor',
      name: 'Harbor Rovers',
      code: 'HBR',
      city: 'Portbay',
      formation: '4-4-2',
      primary: '#ea580c',
      secondary: '#0f172a',
      shorts: '#0f172a',
      socks: '#ea580c',
      gkColor: '#10b981',
      pattern: 'hoops',
      crestShape: 'diamond',
      budget: 85,
      roster: makeRoster(
        ['K. Sato', 'R. Tanaka', 'H. Fujimoto', 'T. Okada', 'D. Inoue', 'S. Kato', 'Y. Mori', 'M. Hayashi', 'J. Abe', 'A. Endo', 'N. Sakamoto'],
        [1, 3, 4, 5, 2, 7, 6, 8, 11, 9, 10], '4-4-2', 1, 7
      )
    },
    {
      id: 'crimson',
      name: 'Crimson Lions',
      code: 'CRM',
      city: 'Ironport',
      formation: '4-4-2',
      primary: '#991b1b',
      secondary: '#fde047',
      shorts: '#1f2937',
      socks: '#991b1b',
      gkColor: '#38bdf8',
      pattern: 'split',
      crestShape: 'hex',
      budget: 90,
      roster: makeRoster(
        ['G. Dawson', 'B. Harper', 'N. Shaw', 'C. Bennett', 'J. Fletcher', 'L. Murray', 'O. Reid', 'E. Ellis', 'P. Porter', 'D. Knight', 'S. Brooks'],
        [1, 3, 4, 5, 2, 11, 8, 6, 7, 9, 10], '4-4-2', 2, 11
      )
    },
    {
      id: 'desert',
      name: 'Oasis Falcon',
      code: 'OAS',
      city: 'Al-Rimal',
      formation: '4-3-3',
      primary: '#0f766e',
      secondary: '#facc15',
      shorts: '#042f2e',
      socks: '#0f766e',
      gkColor: '#fb7185',
      pattern: 'sash',
      crestShape: 'shield',
      budget: 150,
      roster: makeRoster(
        ['S. Al-Harbi', 'F. Al-Salem', 'N. Al-Dawsari', 'K. Al-Zahrani', 'R. Al-Rashid', 'M. Al-Qahtani', 'Y. Al-Otaibi', 'H. Al-Shammari', 'T. Al-Ghamdi', 'B. Al-Mutairi', 'A. Al-Shehri'],
        [1, 3, 4, 5, 2, 8, 6, 10, 11, 9, 7], '4-3-3', 3, 12
      )
    },
    {
      id: 'titan',
      name: 'Titan FC',
      code: 'TTN',
      city: 'Metropolis',
      formation: '3-5-2',
      primary: '#1e3a8a',
      secondary: '#22d3ee',
      shorts: '#0f172a',
      socks: '#1e3a8a',
      gkColor: '#f59e0b',
      pattern: 'stripes',
      crestShape: 'circle',
      budget: 125,
      roster: makeRoster(
        ['V. Costa', 'L. Pereira', 'G. Almeida', 'M. Pinto', 'D. Santos', 'R. Gomes', 'F. Oliveira', 'T. Ribeiro', 'P. Carvalho', 'A. Sousa', 'J. Lima'],
        [1, 4, 5, 6, 3, 8, 16, 10, 2, 9, 11], '3-5-2', 3, 13
      )
    }
  ];

  // Auto-compute exact ratings from rosters so Audi Club visibly dominates!
  CLUBS.forEach((c) => {
    c.rating = clubAvg(c.roster);
  });

  function buildCrestSVG(club, size) {
    size = size || 40;
    const p = club.primary;
    const s = club.secondary;
    if (club.crestShape === 'rings') {
      // Iconic luxury dark-metal crest with 4 linked athletic rings for Audi Club!
      return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 5 L90 19 V51 C90 74 71 89 50 96 C29 89 10 74 10 51 V19 Z" fill="#0b101b" stroke="${s}" stroke-width="5"/>
        <path d="M50 13 L82 24 V50 C82 69 66 82 50 88 C34 82 18 69 18 50 V24 Z" fill="#111827" stroke="#e2e8f0" stroke-width="1.8" opacity="0.85"/>
        <g fill="none" stroke="#f8fafc" stroke-width="3.6" opacity="0.96">
          <circle cx="31" cy="40" r="8.5"/><circle cx="43.5" cy="40" r="8.5"/>
          <circle cx="56.5" cy="40" r="8.5"/><circle cx="69" cy="40" r="8.5"/>
        </g>
        <text x="50" y="68" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-weight="900" font-size="18" letter-spacing="1.5" fill="#facc15">AUDI</text>
      </svg>`;
    }

    let outline = '';
    if (club.crestShape === 'shield') {
      outline = `<path d="M50 6 L88 18 V50 C88 73 70 88 50 95 C30 88 12 73 12 50 V18 Z" fill="${p}" stroke="${s}" stroke-width="5"/>`;
    } else if (club.crestShape === 'diamond') {
      outline = `<polygon points="50,6 92,50 50,94 8,50" fill="${p}" stroke="${s}" stroke-width="5"/>`;
    } else if (club.crestShape === 'hex') {
      outline = `<polygon points="50,6 88,26 88,74 50,94 12,74 12,26" fill="${p}" stroke="${s}" stroke-width="5"/>`;
    } else {
      outline = `<circle cx="50" cy="50" r="42" fill="${p}" stroke="${s}" stroke-width="5"/>`;
    }

    let motif = '';
    if (club.pattern === 'stripes') {
      motif = `<rect x="36" y="18" width="9" height="58" rx="3" fill="${s}" opacity="0.28"/><rect x="55" y="18" width="9" height="58" rx="3" fill="${s}" opacity="0.28"/>`;
    } else if (club.pattern === 'sash') {
      motif = `<line x1="26" y1="76" x2="74" y2="24" stroke="${s}" stroke-width="10" stroke-linecap="round" opacity="0.32"/>`;
    } else if (club.pattern === 'hoops') {
      motif = `<rect x="20" y="34" width="60" height="8" rx="2" fill="${s}" opacity="0.3"/><rect x="20" y="56" width="60" height="8" rx="2" fill="${s}" opacity="0.3"/>`;
    } else if (club.pattern === 'split') {
      motif = `<rect x="50" y="14" width="34" height="72" fill="${s}" opacity="0.18"/>`;
    }

    const star = `<polygon points="50,20 53,28 62,28 55,33 57,41 50,36 43,41 45,33 38,28 47,28" fill="${s}"/>`;
    const txtColor = ['#f59e0b', '#38bdf8', '#f8fafc', '#fef3c7'].includes(p.toLowerCase()) ? '#0f172a' : '#ffffff';
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      ${outline}
      ${motif}
      ${star}
      <text x="50" y="69" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-weight="900" font-size="23" letter-spacing="1" fill="${txtColor}">${club.code}</text>
    </svg>`;
  }

  window.VF.CLUBS = CLUBS;
  window.VF.FORMATIONS = FORMATIONS;
  window.VF.buildCrestSVG = buildCrestSVG;
  window.VF.calcOvr = calcOvr;
  window.VF.calcValue = calcValue;
})();
