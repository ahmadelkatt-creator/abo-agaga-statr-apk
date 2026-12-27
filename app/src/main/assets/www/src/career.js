// ABO AGAGA STATR — Career Modes Module (PES 2019 Inspired)
// 1) Manager Career (Master League): 14-team League, Table, Fixtures, Auto-Sim, Budget & Transfer Market
// 2) Player Career (Become a Legend): Create/Pick your star, XP, Skill Upgrades, Match Rating, Transfer Offers
(function () {
  window.VF = window.VF || {};

  const SAVE_KEY_MGR = 'abo_agaga_statr_manager_v1';
  const SAVE_KEY_PLR = 'abo_agaga_statr_player_v1';

  // Generate balanced round-robin league schedule (13 matchweeks for 14 teams)
  function generateSchedule(count) {
    const teams = [];
    for (let i = 0; i < count; i++) teams.push(i);
    const weeks = [];
    const n = teams.length;
    const arr = teams.slice();
    for (let r = 0; r < n - 1; r++) {
      const matches = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        matches.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
      weeks.push(matches);
      const last = arr.pop();
      arr.splice(1, 0, last);
    }
    return weeks;
  }

  function simScore(homeClub, awayClub) {
    const hr = homeClub.rating.ovr + 1.8;
    const ar = awayClub.rating.ovr;
    const diff = (hr - ar) * 0.14;
    const gH = Math.max(0, Math.min(6, Math.round(Math.random() * 2.6 + Math.max(0, diff))));
    const gA = Math.max(0, Math.min(6, Math.round(Math.random() * 2.3 + Math.max(0, -diff))));
    return [gH, gA];
  }

  class CareerManager {
    constructor() {
      this.mgr = this.load(SAVE_KEY_MGR);
      this.plr = this.load(SAVE_KEY_PLR);
    }

    load(key) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    saveMgr() {
      try { localStorage.setItem(SAVE_KEY_MGR, JSON.stringify(this.mgr)); } catch (e) {}
    }

    savePlr() {
      try { localStorage.setItem(SAVE_KEY_PLR, JSON.stringify(this.plr)); } catch (e) {}
    }

    emptyTable() {
      return window.VF.CLUBS.map((c, idx) => ({
        idx, name: c.name, code: c.code, mp: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0
      }));
    }

    getSortedTable(table) {
      return table.slice().sort((a, b) =>
        b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf
      );
    }

    applyResult(table, hIdx, aIdx, gh, ga) {
      const h = table[hIdx], a = table[aIdx];
      h.mp++; a.mp++;
      h.gf += gh; h.ga += ga;
      a.gf += ga; a.ga += gh;
      if (gh > ga) { h.w++; a.l++; h.pts += 3; }
      else if (gh < ga) { a.w++; h.l++; a.pts += 3; }
      else { h.d++; a.d++; h.pts += 1; a.pts += 1; }
    }

    // ---- MANAGER CAREER (Master League) ----
    startManagerCareer(clubIdx) {
      const club = window.VF.CLUBS[clubIdx];
      this.mgr = {
        clubIdx,
        season: 1,
        week: 0,
        budget: club.budget || 120,
        table: this.emptyTable(),
        schedule: generateSchedule(window.VF.CLUBS.length),
        transfers: []
      };
      this.saveMgr();
      return this.mgr;
    }

    getNextManagerMatch() {
      if (!this.mgr || this.mgr.week >= this.mgr.schedule.length) return null;
      const round = this.mgr.schedule[this.mgr.week];
      const m = round.find(([a, b]) => a === this.mgr.clubIdx || b === this.mgr.clubIdx);
      if (!m) return null;
      return { homeIdx: m[0], awayIdx: m[1], isHome: m[0] === this.mgr.clubIdx };
    }

    finishManagerWeek(userHomeScore, userAwayScore, matchInfo) {
      if (!this.mgr || this.mgr.week >= this.mgr.schedule.length) return;
      const round = this.mgr.schedule[this.mgr.week];
      const clubs = window.VF.CLUBS;

      round.forEach(([h, a]) => {
        if (h === matchInfo.homeIdx && a === matchInfo.awayIdx) {
          this.applyResult(this.mgr.table, h, a, userHomeScore, userAwayScore);
          const userWon = (matchInfo.isHome && userHomeScore > userAwayScore) || (!matchInfo.isHome && userAwayScore > userHomeScore);
          const drew = userHomeScore === userAwayScore;
          this.mgr.budget += userWon ? 12 : drew ? 5 : 2;
        } else {
          const [gh, ga] = simScore(clubs[h], clubs[a]);
          this.applyResult(this.mgr.table, h, a, gh, ga);
        }
      });

      this.mgr.week++;
      if (this.mgr.week >= this.mgr.schedule.length) {
        // Season complete bonus!
        const rank = this.getSortedTable(this.mgr.table).findIndex(r => r.idx === this.mgr.clubIdx) + 1;
        this.mgr.budget += rank === 1 ? 85 : rank <= 3 ? 45 : 25;
        this.mgr.lastSeasonRank = rank;
      }
      this.saveMgr();
    }

    startNextManagerSeason() {
      if (!this.mgr) return;
      this.mgr.season++;
      this.mgr.week = 0;
      this.mgr.table = this.emptyTable();
      this.mgr.schedule = generateSchedule(window.VF.CLUBS.length);
      this.saveMgr();
    }

    buyPlayer(fromClubIdx, playerIdx) {
      if (!this.mgr) return { ok: false, msg: 'No active career' };
      const seller = window.VF.CLUBS[fromClubIdx];
      const buyer = window.VF.CLUBS[this.mgr.clubIdx];
      const p = seller.roster[playerIdx];
      if (!p) return { ok: false, msg: 'Player not found' };
      if (this.mgr.budget < p.value) return { ok: false, msg: `Need $${p.value}M (Budget: $${this.mgr.budget}M)` };

      // Replace lowest OVR player of matching role (or last non-GK slot) in buyer's starting XI
      let repIdx = buyer.roster.findIndex((x) => x.role === p.role && x.ovr <= p.ovr);
      if (repIdx === -1) repIdx = buyer.roster.findIndex((x) => !x.isGK);
      if (repIdx === -1) return { ok: false, msg: 'No squad slot' };

      const outgoing = buyer.roster[repIdx];
      // Swap players cleanly keeping formation coordinates intact!
      const incoming = Object.assign({}, p, { fx: outgoing.fx, fz: outgoing.fz, pos: outgoing.pos });
      const returned = Object.assign({}, outgoing, { fx: p.fx, fz: p.fz, pos: p.pos });
      buyer.roster[repIdx] = incoming;
      seller.roster[playerIdx] = returned;

      this.mgr.budget -= p.value;
      this.mgr.transfers.unshift(`${p.name} (${p.ovr}) → ${buyer.name} ($${p.value}M)`);
      this.mgr.transfers = this.mgr.transfers.slice(0, 8);
      this.saveMgr();
      return { ok: true, msg: `Signed ${p.name} for $${p.value}M!` };
    }

    // ---- PLAYER CAREER (Become a Legend) ----
    startPlayerCareer(opts) {
      const club = window.VF.CLUBS[opts.clubIdx];
      const role = opts.pos === 'ST' || opts.pos === 'LW' || opts.pos === 'RW' ? 'ATT' : 'MID';
      const baseOvr = opts.presetStar ? opts.presetStar.ovr : 76;
      const stats = opts.presetStar
        ? Object.assign({}, opts.presetStar.stats)
        : { pace: 78, power: 77, shoot: 75, pass: 74, drib: 76, def: 58 };

      this.plr = {
        name: opts.name || 'New Star',
        num: Number(opts.num) || 19,
        pos: opts.pos || 'ST',
        role,
        clubIdx: opts.clubIdx,
        season: 1,
        week: 0,
        matches: 0,
        goals: 0,
        shots: 0,
        passes: 0,
        xp: 0,
        level: 1,
        skillPoints: 2,
        ovr: baseOvr,
        avgRating: 7.0,
        stats,
        table: this.emptyTable(),
        schedule: generateSchedule(window.VF.CLUBS.length),
        pendingOffer: null
      };
      this.savePlr();
      return this.plr;
    }

    getNextPlayerMatch() {
      if (!this.plr || this.plr.week >= this.plr.schedule.length) return null;
      const round = this.plr.schedule[this.plr.week];
      const m = round.find(([a, b]) => a === this.plr.clubIdx || b === this.plr.clubIdx);
      if (!m) return null;
      return { homeIdx: m[0], awayIdx: m[1], isHome: m[0] === this.plr.clubIdx };
    }

    finishPlayerWeek(hGoals, aGoals, matchInfo, userGoals, userShots, userPasses) {
      if (!this.plr) return null;
      const round = this.plr.schedule[this.plr.week];
      const clubs = window.VF.CLUBS;
      round.forEach(([h, a]) => {
        if (h === matchInfo.homeIdx && a === matchInfo.awayIdx) {
          this.applyResult(this.plr.table, h, a, hGoals, aGoals);
        } else {
          const [gh, ga] = simScore(clubs[h], clubs[a]);
          this.applyResult(this.plr.table, h, a, gh, ga);
        }
      });

      const won = (matchInfo.isHome && hGoals > aGoals) || (!matchInfo.isHome && aGoals > hGoals);
      const rating = Math.min(10.0, Math.max(5.8, Number((6.4 + userGoals * 1.15 + Math.min(1.0, userShots * 0.15) + Math.min(0.6, userPasses * 0.04) + (won ? 0.5 : 0)).toFixed(1))));
      const gainedXP = Math.round(rating * 25 + userGoals * 65 + (won ? 40 : 15));

      this.plr.matches++;
      this.plr.goals += userGoals;
      this.plr.shots += userShots;
      this.plr.passes += userPasses;
      this.plr.xp += gainedXP;
      this.plr.avgRating = Number((((this.plr.avgRating * (this.plr.matches - 1)) + rating) / this.plr.matches).toFixed(1));

      let leveledUp = false;
      while (this.plr.xp >= 250) {
        this.plr.xp -= 250;
        this.plr.level++;
        this.plr.skillPoints += 2;
        leveledUp = true;
      }

      // Transfer offer from Audi Club or top club once rating rises!
      if (!this.plr.pendingOffer && this.plr.clubIdx !== 0 && (this.plr.ovr >= 82 || this.plr.goals >= 4) && Math.random() < 0.42) {
        this.plr.pendingOffer = { clubIdx: 0, msg: 'Audi Club wants to sign you to partner Abo Agaga & Afify!' };
      }

      this.plr.week++;
      this.savePlr();
      return { rating, gainedXP, leveledUp };
    }

    upgradeStat(statKey) {
      if (!this.plr || this.plr.skillPoints <= 0) return false;
      if ((this.plr.stats[statKey] || 0) >= 99) return false;
      this.plr.stats[statKey] = Math.min(99, (this.plr.stats[statKey] || 70) + 2);
      this.plr.skillPoints--;
      this.plr.ovr = window.VF.calcOvr(this.plr.role, this.plr.stats);
      this.savePlr();
      return true;
    }

    acceptTransferOffer() {
      if (!this.plr || !this.plr.pendingOffer) return;
      this.plr.clubIdx = this.plr.pendingOffer.clubIdx;
      this.plr.pendingOffer = null;
      this.savePlr();
    }

    startNextPlayerSeason() {
      if (!this.plr) return;
      this.plr.season++;
      this.plr.week = 0;
      this.plr.table = this.emptyTable();
      this.plr.schedule = generateSchedule(window.VF.CLUBS.length);
      this.savePlr();
    }
  }

  window.VF.CareerManager = CareerManager;
})();
