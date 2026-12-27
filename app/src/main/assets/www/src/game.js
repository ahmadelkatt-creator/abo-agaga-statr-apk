// ABO AGAGA STATR - Core Match Engine & State Machine
(function () {
  window.VF = window.VF || {};

  class FootballGame {
    constructor() {
      this.C = window.VF.CONST;
      this.canvas = document.getElementById('gameCanvas');
      this.radarCanvas = document.getElementById('radarCanvas');
      this.radarCtx = this.radarCanvas.getContext('2d');

      this.renderer = new window.VF.StadiumRenderer(this.canvas);
      this.ball = new window.VF.BallPhysics(this.renderer);
      this.input = new window.VF.InputManager();
      this.ai = new window.VF.TacticalAI(this);

      // Match settings
      this.homeIdx = 0;
      this.awayIdx = 1;
      this.weather = 'sunny';
      this.difficulty = 'regular';
      this.matchMinutes = 3; // Real minutes per full match (2 halves)
      this.fpsCap = 60;
      this.quality = 'high';
      this.cameraMode = 'broadcast';

      // Runtime state
      this.state = 'MENU'; // MENU | KICKOFF | PLAY | GOAL | SET_PIECE | HALFTIME | FULLTIME | PAUSED
      this.half = 1;
      this.homeAttackDir = 1; // +1 in 1st half, -1 in 2nd half
      this.clock = 0; // Virtual match seconds (0..5400)
      this.score = [0, 0];
      this.stateTimer = 0;
      this.goalScorer = null;
      this.kickoffTeam = 0;
      this.players = [];
      this.controlled = null;
      this.passTarget = null;
      this.lastTime = performance.now();
      this.lastFrameRender = 0;
      this.stats = this.emptyStats();
      this.bannerTimer = 0;
      this.activeMode = 'FRIENDLY'; // FRIENDLY | MANAGER | PLAYER
      this.careerMatchInfo = null;
      this.userPlayerGoals = 0;
      this.career = new window.VF.CareerManager();

      // Bind resize
      window.addEventListener('resize', () => this.renderer.resize());

      // Spawn preview squads so live menu stadium looks alive!
      this.spawnSquads();
      this.setupKickoffPositions(0);
      this.renderer.setWeather(this.weather);

      // Start main loop
      requestAnimationFrame((t) => this.loop(t));
    }

    emptyStats() {
      return {
        possTime: [1, 1],
        shots: [0, 0],
        onTarget: [0, 0],
        passes: [0, 0],
        tackles: [0, 0],
        corners: [0, 0]
      };
    }

    getClub(team) {
      return window.VF.CLUBS[team === 0 ? this.homeIdx : this.awayIdx];
    }

    getAttackDir(team) {
      return team === 0 ? this.homeAttackDir : -this.homeAttackDir;
    }

    clearPlayers() {
      this.players.forEach((p) => {
        if (p.rig && p.rig.group) this.renderer.scene.remove(p.rig.group);
      });
      this.players = [];
    }

    spawnSquads() {
      this.clearPlayers();
      let id = 0;
      [0, 1].forEach((team) => {
        const club = this.getClub(team);
        club.roster.forEach((data, idx) => {
          const isGK = data.role === 'GK';
          const rig = new window.VF.PlayerRig(club, data, isGK);
          this.renderer.scene.add(rig.group);

          const paceNorm = ((data.stats.pace || 75) - 60) / 39;
          const isUserCareerStar = this.activeMode === 'PLAYER' && team === 0 && this.career.plr && idx === 10;
          const pName = isUserCareerStar ? this.career.plr.name : data.name;
          const pNum = isUserCareerStar ? this.career.plr.num : data.num;
          const pOvr = isUserCareerStar ? this.career.plr.ovr : (data.ovr || 78);
          const pStats = isUserCareerStar ? this.career.plr.stats : data.stats;
          const actualPace = ((pStats.pace || 75) - 60) / 39;

          const playerDataCopy = Object.assign({}, data, { name: pName, num: pNum, stats: pStats });
          const rigCopy = isUserCareerStar ? new window.VF.PlayerRig(club, playerDataCopy, false) : rig;
          if (isUserCareerStar) {
            this.renderer.scene.remove(rig.group);
            this.renderer.scene.add(rigCopy.group);
          }

          this.players.push({
            id: id++,
            team,
            idx,
            name: pName,
            short: pName.split(' ').slice(-1)[0].toUpperCase(),
            num: pNum,
            pos: isUserCareerStar ? this.career.plr.pos : data.pos,
            role: data.role,
            isGK,
            isCareerStar: isUserCareerStar,
            fx: data.fx,
            fz: data.fz,
            ovr: pOvr,
            stats: pStats,
            maxSpeed: isGK ? 7.6 + actualPace * 1.4 : 7.6 + actualPace * 3.8,
            x: 0,
            z: 0,
            vx: 0,
            vz: 0,
            facing: 0,
            stamina: 1.0,
            hasBall: false,
            anim: 'idle',
            animTimer: 0,
            diveDir: 1,
            tackleCooldown: 0,
            aiTimer: 0.25 + Math.random() * 0.5,
            rig: rigCopy
          });
        });
      });
    }

    setupKickoffPositions(kickTeam) {
      this.ball.reset();
      this.kickoffTeam = kickTeam;
      this.players.forEach((p) => {
        const dir = this.getAttackDir(p.team);
        const ownGoalX = -dir * this.C.HALF_L;
        let x = ownGoalX + dir * Math.min(0.45, p.fx * 0.92) * this.C.PITCH_L;
        let z = p.fz * (this.C.HALF_W - 4);
        if (p.role === 'ATT' && p.team === kickTeam && Math.abs(p.fz) < 0.1) {
          x = -dir * 1.1;
          z = 0;
        }
        p.x = x;
        p.z = z;
        p.vx = 0;
        p.vz = 0;
        p.hasBall = false;
        p.anim = 'idle';
        p.animTimer = 0;
        p.facing = Math.atan2(dir, 0);
        p.rig.updateAnimation(p, 0.016);
      });

      // Pick user career star, or highest-rated striker (e.g. Abo Agaga!) as initially controlled home player
      const careerStar = this.players.find((p) => p.team === 0 && p.isCareerStar);
      const bestAtt = this.players.filter((p) => p.team === 0 && p.role === 'ATT').sort((a, b) => b.ovr - a.ovr)[0];
      this.controlled = careerStar || bestAtt || this.players[10];
    }

    startMatch(mode, matchInfo) {
      if (window.VF.Audio) window.VF.Audio.unlock();
      this.activeMode = mode || 'FRIENDLY';
      this.careerMatchInfo = matchInfo || null;
      this.userPlayerGoals = 0;
      this.score = [0, 0];
      this.half = 1;
      this.homeAttackDir = 1;
      this.clock = 0;
      this.stats = this.emptyStats();
      this.renderer.setWeather(this.weather);
      this.ball.setWeather(this.weather);
      this.renderer.setQuality(this.quality);
      this.renderer.setCameraMode(this.cameraMode);
      this.spawnSquads();
      this.setupKickoffPositions(0);
      this.state = 'KICKOFF';
      this.stateTimer = 1.15;
      if (window.VF.Audio) window.VF.Audio.whistle('kickoff');
      this.showBanner('KICK OFF', `${this.getClub(0).name} vs ${this.getClub(1).name}`, 1.4);
      if (this.onUIStateChange) this.onUIStateChange('PLAYING');
    }

    togglePause() {
      if (this.state === 'PLAY' || this.state === 'KICKOFF' || this.state === 'SET_PIECE') {
        this.prevPlayState = this.state;
        this.state = 'PAUSED';
        if (this.onUIStateChange) this.onUIStateChange('PAUSED');
      } else if (this.state === 'PAUSED') {
        this.state = this.prevPlayState || 'PLAY';
        if (this.onUIStateChange) this.onUIStateChange('PLAYING');
      }
    }

    returnToMenu() {
      this.state = 'MENU';
      this.setupKickoffPositions(0);
      if (this.onUIStateChange) this.onUIStateChange('MENU');
    }

    showBanner(title, sub, duration) {
      this.bannerTimer = duration || 1.6;
      const el = document.getElementById('eventBanner');
      if (!el) return;
      document.getElementById('bannerTitle').textContent = title;
      document.getElementById('bannerSub').textContent = sub || '';
      el.classList.add('show');
    }

    hideBanner() {
      const el = document.getElementById('eventBanner');
      if (el) el.classList.remove('show');
    }

    movePlayerToward(p, tx, tz, speed, dt) {
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.08) {
        p.vx *= 0.8;
        p.vz *= 0.8;
        return;
      }
      const nx = dx / d;
      const nz = dz / d;
      const targetVx = nx * speed;
      const targetVz = nz * speed;
      const accel = Math.min(1, dt * (this.weather === 'rain' ? 7.2 : 9.6));
      p.vx += (targetVx - p.vx) * accel;
      p.vz += (targetVz - p.vz) * accel;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (Math.hypot(p.vx, p.vz) > 0.35) {
        const wantFace = Math.atan2(p.vx, p.vz);
        let diff = wantFace - p.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.facing += diff * Math.min(1, dt * 11);
      }
      this.clampPlayer(p);
    }

    clampPlayer(p) {
      p.x = Math.max(-this.C.HALF_L - 1.5, Math.min(this.C.HALF_L + 1.5, p.x));
      p.z = Math.max(-this.C.HALF_W - 1.5, Math.min(this.C.HALF_W + 1.5, p.z));
    }

    findClosestOpponent(p) {
      let best = null, bd = 999;
      for (const o of this.players) {
        if (o.team === p.team) continue;
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    }

    findBestPassTarget(from, dirX, dirZ, allowFar) {
      const hasDir = Math.hypot(dirX, dirZ) > 0.2;
      const nx = hasDir ? dirX / Math.hypot(dirX, dirZ) : Math.sin(from.facing);
      const nz = hasDir ? dirZ / Math.hypot(dirX, dirZ) : Math.cos(from.facing);
      let best = null, bestScore = -999;
      for (const m of this.players) {
        if (m.team !== from.team || m.id === from.id) continue;
        const dx = m.x - from.x;
        const dz = m.z - from.z;
        const d = Math.hypot(dx, dz);
        if (d < 3 || (!allowFar && d > 42)) continue;
        const dot = (dx * nx + dz * nz) / d;
        if (dot < 0.22) continue;
        const score = dot * 2.2 - d * 0.028 + (m.isGK ? -1.2 : 0);
        if (score > bestScore) { bestScore = score; best = m; }
      }
      return best;
    }

    findForwardPassTarget(from, attackDir) {
      let best = null, bestScore = -999;
      for (const m of this.players) {
        if (m.team !== from.team || m.id === from.id || m.isGK) continue;
        const dx = m.x - from.x;
        const dz = m.z - from.z;
        const d = Math.hypot(dx, dz);
        if (d < 5 || d > 34) continue;
        const fwd = dx * attackDir;
        const opp = this.findClosestOpponent(m);
        const space = opp ? Math.min(12, Math.hypot(opp.x - m.x, opp.z - m.z)) : 12;
        const score = fwd * 0.14 + space * 0.42 - d * 0.05 + (Math.random() - 0.5) * 2.0;
        if (score > bestScore) { bestScore = score; best = m; }
      }
      return best;
    }

    performPass(from, target, type, power, isPunt) {
      from.hasBall = false;
      from.anim = isPunt ? 'punt' : 'kick';
      from.animTimer = isPunt ? 0.38 : 0.28;
      this.stats.passes[from.team]++;

      const attackDir = this.getAttackDir(from.team);
      let tx = target ? target.x : from.x + Math.sin(from.facing) * 16;
      let tz = target ? target.z : from.z + Math.cos(from.facing) * 16;

      if (type === 'thru' && target) {
        // Lead pass into open space ahead of teammate!
        tx += attackDir * 7.2 + target.vx * 0.42;
        tz += target.vz * 0.42;
      }

      const dx = tx - this.ball.pos.x;
      const dz = tz - this.ball.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d;
      const nz = dz / d;
      from.facing = Math.atan2(nx, nz);

      const isLob = type === 'lob';
      const spd = isLob ? Math.min(27, Math.max(13, d * 0.72 + power * 8))
        : type === 'thru' ? Math.min(26, Math.max(14, d * 0.92 + 5))
        : Math.min(24, Math.max(12, d * 0.98 + 4));
      const vy = isLob ? Math.min(14.5, 6.2 + d * 0.22) : 0.4;
      const spin = isLob ? (Math.random() - 0.5) * 2.2 : 0;

      this.ball.kick(nx * spd, vy, nz * spd, spin, from, isLob);

      // Auto-switch to receiver on user team for crisp PES responsiveness!
      if (from.team === 0 && target && !target.isGK) {
        this.controlled = target;
      }
    }

    performShot(from, dirX, dirZ, power, spin) {
      from.hasBall = false;
      from.anim = 'kick';
      from.animTimer = 0.28;
      this.stats.shots[from.team]++;

      const attackDir = this.getAttackDir(from.team);
      const goalX = attackDir * this.C.HALF_L;

      // Soft broadcast assist toward goal mouth so shots feel rewarding yet skill-based
      const toGoalX = goalX - from.x;
      const toGoalZ = (dirZ * 6.5) - from.z;
      const tgLen = Math.hypot(toGoalX, toGoalZ) || 1;
      const ax = dirX * 0.35 + (toGoalX / tgLen) * 0.65;
      const az = dirZ * 0.42 + (toGoalZ / tgLen) * 0.58;
      const al = Math.hypot(ax, az) || 1;

      const p = Math.max(0.3, Math.min(1, power));
      // Real Kick Power stat (stats.power) drives shot speed & boom!
      const pwrFactor = ((from.stats.power || 78) - 60) / 39; // 0..1
      const shotSpeed = 19 + p * 16.5 + pwrFactor * 7.5;
      const lift = 1.5 + p * 6.0 + pwrFactor * 0.8;

      // Track approximate shot on target
      const timeToGoal = Math.abs((goalX - from.x) / ((ax / al) * shotSpeed || 1));
      const projZ = from.z + (az / al) * shotSpeed * timeToGoal;
      if (Math.abs(projZ) < this.C.HALF_GW + 0.5) this.stats.onTarget[from.team]++;

      this.ball.kick((ax / al) * shotSpeed, lift, (az / al) * shotSpeed, spin || 0, from, false);
    }

    performTackle(p) {
      if (p.tackleCooldown > 0) return;
      p.tackleCooldown = 1.05;
      p.anim = 'tackle';
      p.animTimer = 0.36;
      const dx = this.ball.pos.x - p.x;
      const dz = this.ball.pos.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = d < 8 ? dx / d : Math.sin(p.facing);
      const nz = d < 8 ? dz / d : Math.cos(p.facing);
      p.vx = nx * 13.5;
      p.vz = nz * 13.5;
      p.facing = Math.atan2(nx, nz);
      if (window.VF.Audio) window.VF.Audio.tackle();

      // Steal ball if in lunge reach
      if (d < 2.95) {
        if (this.ball.owner && this.ball.owner.team !== p.team) {
          this.ball.owner.hasBall = false;
          this.ball.owner.tackleCooldown = 0.85;
          this.stats.tackles[p.team]++;
        }
        this.ball.owner = p;
        p.hasBall = true;
        this.ball.lastTouchTeam = p.team;
        this.ball.lastTouchPlayer = p;
      }
    }

    switchToClosestPlayer(team, excludeCurrent) {
      let best = null, bd = 999;
      for (const p of this.players) {
        if (p.team !== team || p.isGK) continue;
        if (excludeCurrent && this.controlled && p.id === this.controlled.id) continue;
        const d = Math.hypot(this.ball.pos.x - p.x, this.ball.pos.z - p.z);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) this.controlled = best;
    }

    handlePlayerBallPickup() {
      if (this.ball.owner || this.ball.freeTimer > 0) return;
      for (const p of this.players) {
        if (p.tackleCooldown > 0.55) continue;
        const d = Math.hypot(this.ball.pos.x - p.x, this.ball.pos.z - p.z);
        const reach = p.isGK ? ((p.anim === 'dive' || p.anim === 'highdive' || p.anim === 'punch') ? 2.4 : 1.5) : 1.2;
        const maxY = p.isGK ? (p.anim === 'highdive' || p.anim === 'punch' ? 3.2 : 2.45) : 2.15;
        if (d < reach && this.ball.pos.y <= maxY) {
          const ballSpd = Math.hypot(this.ball.vel.x, this.ball.vel.z);
          // Aerial ball met by outfield player -> athletic Header jump redirect!
          if (!p.isGK && this.ball.pos.y > 1.22 && p.animTimer <= 0) {
            p.anim = 'header';
            p.animTimer = 0.42;
            const attackDir = this.getAttackDir(p.team);
            const hPwr = 13 + ((p.stats.power || 75) - 60) * 0.22;
            this.ball.kick(attackDir * hPwr, 2.2, (Math.random() - 0.5) * 6, 0, p, false);
            return;
          }
          // High cross punched away by goalkeeper!
          if (p.isGK && (p.anim === 'punch' || (ballSpd > 19 && Math.random() < 0.46))) {
            const awayX = this.getAttackDir(p.team);
            this.ball.kick(awayX * 14, 5.2, (Math.random() - 0.5) * 14, 0, p, true);
            if (window.VF.Audio) window.VF.Audio.nearMiss();
            return;
          }
          this.ball.owner = p;
          p.hasBall = true;
          p.anim = p.isGK ? 'catch' : p.anim;
          if (p.isGK) p.animTimer = 0.55;
          p.aiTimer = p.isGK ? 0.95 : 0.25;
          this.ball.lastTouchTeam = p.team;
          this.ball.lastTouchPlayer = p;
          this.ball.vel.x = 0; this.ball.vel.y = 0; this.ball.vel.z = 0;
          if (p.team === 0 && !p.isGK) this.controlled = p;
          return;
        }
      }
    }

    handleBallEvent(ev) {
      if (!ev) return;
      if (ev === 'GOAL_RIGHT' || ev === 'GOAL_LEFT') {
        const scoringTeam = (ev === 'GOAL_RIGHT')
          ? (this.homeAttackDir === 1 ? 0 : 1)
          : (this.homeAttackDir === -1 ? 0 : 1);
        this.score[scoringTeam]++;
        this.goalScorer = this.ball.lastTouchPlayer;
        this.state = 'GOAL';
        this.stateTimer = 3.0;
        this.kickoffTeam = 1 - scoringTeam;
        this.renderer.crowdExcitement = 1.0;

        // Celebrate for scoring team, disappointed hands-on-head for conceding team!
        if (this.goalScorer && this.goalScorer.isCareerStar) this.userPlayerGoals++;
        this.players.forEach((p) => {
          p.hasBall = false;
          if (p.team === scoringTeam) p.anim = 'celebrate';
          else p.anim = 'sad';
        });

        const club = this.getClub(scoringTeam);
        const scorerName = this.goalScorer ? `${this.goalScorer.name} #${this.goalScorer.num}` : club.name;
        this.showBanner('GOAL!', `${club.name} • ${scorerName}`, 2.9);
        if (window.VF.Audio) {
          window.VF.Audio.whistle('goal');
          window.VF.Audio.goalRoar();
        }
        return;
      }

      // Quick clean set-piece restarts (Throw-in / Goal Kick / Corner)
      const C = this.C;
      let restartTeam = 1 - this.ball.lastTouchTeam;
      let rx = Math.max(-C.HALF_L + 1, Math.min(C.HALF_L - 1, this.ball.pos.x));
      let rz = Math.max(-C.HALF_W + 1, Math.min(C.HALF_W - 1, this.ball.pos.z));
      let label = 'THROW IN';

      if (ev === 'OUT_LEFT' || ev === 'OUT_RIGHT') {
        const endSide = ev === 'OUT_LEFT' ? -1 : 1;
        const defendingTeam = (endSide === -1)
          ? (this.homeAttackDir === 1 ? 0 : 1)
          : (this.homeAttackDir === 1 ? 1 : 0);
        if (this.ball.lastTouchTeam === defendingTeam) {
          // Corner Kick!
          label = 'CORNER KICK';
          restartTeam = 1 - defendingTeam;
          this.stats.corners[restartTeam]++;
          rx = endSide * (C.HALF_L - 1.2);
          rz = (this.ball.pos.z >= 0 ? 1 : -1) * (C.HALF_W - 1.2);
        } else {
          // Goal Kick!
          label = 'GOAL KICK';
          restartTeam = defendingTeam;
          rx = endSide * (C.HALF_L - 5.5);
          rz = 0;
        }
      }

      this.ball.reset();
      this.ball.pos.x = rx;
      this.ball.pos.z = rz;
      // Place closest player from restartTeam on the ball
      const taker = this.players
        .filter((p) => p.team === restartTeam && (label === 'GOAL KICK' ? p.isGK : !p.isGK))
        .sort((a, b) => Math.hypot(a.x - rx, a.z - rz) - Math.hypot(b.x - rx, b.z - rz))[0];
      if (taker) {
        taker.x = rx;
        taker.z = rz;
        taker.vx = 0; taker.vz = 0;
        taker.hasBall = true;
        taker.aiTimer = 0.6;
        this.ball.owner = taker;
        if (restartTeam === 0 && !taker.isGK) this.controlled = taker;
      }
      this.state = 'SET_PIECE';
      this.stateTimer = 0.75;
      this.showBanner(label, this.getClub(restartTeam).name, 0.9);
      if (window.VF.Audio) window.VF.Audio.whistle('foul');
    }

    updateMatch(dt) {
      // Advance match clock (0..5400 virtual seconds over matchMinutes real minutes)
      const clockScale = 5400 / (this.matchMinutes * 60);
      this.clock += dt * clockScale;

      if (this.ball.owner) {
        this.stats.possTime[this.ball.owner.team] += dt;
      }

      if (this.half === 1 && this.clock >= 2700) {
        this.clock = 2700;
        this.state = 'HALFTIME';
        this.stateTimer = 2.6;
        this.showBanner('HALF TIME', `${this.getClub(0).code} ${this.score[0]} - ${this.score[1]} ${this.getClub(1).code}`, 2.5);
        if (window.VF.Audio) window.VF.Audio.whistle('halftime');
        return;
      }
      if (this.half === 2 && this.clock >= 5400) {
        this.clock = 5400;
        this.state = 'FULLTIME';
        if (window.VF.Audio) window.VF.Audio.whistle('fulltime');
        if (this.onUIStateChange) this.onUIStateChange('FULLTIME');
        return;
      }

      // Read unified input
      const inp = this.input.update(dt);
      const events = this.input.consumeEvents();

      for (const ev of events) {
        if (ev.type === 'pause') { this.togglePause(); return; }
        if (ev.type === 'cycleCam') {
          const modes = ['broadcast', 'dynamic', 'pro', 'tactical'];
          const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
          this.cameraMode = next;
          this.renderer.setCameraMode(next);
          this.showBanner('CAMERA', next.toUpperCase(), 0.9);
        }
        if (ev.type === 'switch' && (!this.ball.owner || this.ball.owner.team !== 0)) {
          this.switchToClosestPlayer(0, true);
        }
        if (ev.type === 'tackle' && this.controlled && !this.controlled.hasBall) {
          this.performTackle(this.controlled);
        }
        if (this.controlled && this.controlled.hasBall) {
          const dX = inp.mag > 0.15 ? inp.x : Math.sin(this.controlled.facing);
          const dZ = inp.mag > 0.15 ? inp.z : Math.cos(this.controlled.facing);
          if (ev.type === 'pass') {
            const tgt = this.findBestPassTarget(this.controlled, dX, dZ, false);
            this.performPass(this.controlled, tgt, 'pass', ev.charge);
          } else if (ev.type === 'thru') {
            const tgt = this.findBestPassTarget(this.controlled, dX, dZ, true);
            this.performPass(this.controlled, tgt, 'thru', ev.charge);
          } else if (ev.type === 'lob') {
            const tgt = this.findBestPassTarget(this.controlled, dX, dZ, true);
            this.performPass(this.controlled, tgt, 'lob', ev.charge);
          } else if (ev.type === 'shot') {
            // Add subtle curve spin from lateral joystick input!
            const spin = -inp.z * 5.2 * (this.homeAttackDir);
            this.performShot(this.controlled, dX, dZ, ev.charge, spin);
          }
        }
      }

      // Auto-switch closest defender when defending & current controlled is far away
      if ((!this.ball.owner || this.ball.owner.team !== 0) && this.controlled) {
        const dCtrl = Math.hypot(this.ball.pos.x - this.controlled.x, this.ball.pos.z - this.controlled.z);
        if (dCtrl > 14 && inp.mag < 0.2) this.switchToClosestPlayer(0, false);
      }

      // Determine closest chaser on each team
      const getChaser = (team) => {
        let best = null, bd = 999;
        for (const p of this.players) {
          if (p.team !== team || p.isGK) continue;
          const d = Math.hypot(this.ball.pos.x - p.x, this.ball.pos.z - p.z);
          if (d < bd) { bd = d; best = p; }
        }
        return best;
      };
      const chaser0 = getChaser(0);
      const chaser1 = getChaser(1);

      // Update all 22 players
      for (const p of this.players) {
        if (p.animTimer > 0) {
          p.animTimer = Math.max(0, p.animTimer - dt);
          if (p.animTimer === 0 && p.anim !== 'celebrate') p.anim = 'idle';
        }
        if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);

        if (p.anim === 'tackle' && p.animTimer > 0) {
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.vx *= 0.9;
          p.vz *= 0.9;
          this.clampPlayer(p);
          continue;
        }
        if (p.anim === 'dive' && p.animTimer > 0) {
          p.z += p.vz * dt;
          p.vz *= 0.92;
          this.clampPlayer(p);
          continue;
        }

        const attackDir = this.getAttackDir(p.team);

        if (p === this.controlled && !p.isGK) {
          // Dramatic windup animation while charging shot or lob!
          if (p.hasBall && (inp.shotCharging || inp.lobCharging) && p.animTimer <= 0) {
            p.anim = 'windup';
          } else if (p.anim === 'windup' && !inp.shotCharging && !inp.lobCharging) {
            p.anim = 'idle';
          }
          // User controlled player movement!
          const staminaBoost = p.stamina > 0.12 && inp.sprint ? 1.24 : 1.0;
          if (inp.sprint && inp.mag > 0.15) p.stamina = Math.max(0.05, p.stamina - dt * 0.18);
          else p.stamina = Math.min(1, p.stamina + dt * 0.08);

          const dribblePenalty = p.hasBall ? 0.90 : 1.0;
          const speed = p.maxSpeed * staminaBoost * dribblePenalty;

          if (inp.press && !p.hasBall) {
            this.movePlayerToward(p, this.ball.pos.x, this.ball.pos.z, p.maxSpeed * 1.12, dt);
          } else if (inp.mag > 0.08) {
            this.movePlayerToward(p, p.x + inp.x * 5, p.z + inp.z * 5, speed * inp.mag, dt);
          } else {
            p.vx *= 0.78;
            p.vz *= 0.78;
          }
        } else if (p.isGK) {
          this.ai.updateGoalkeeper(p, this.ball, attackDir, dt);
        } else {
          const isChaser = (p.team === 0 ? chaser0 : chaser1) === p;
          this.ai.updateFieldPlayer(p, isChaser, attackDir, this.difficulty, dt);
        }
      }

      // Soft player-to-player separation + shoulder tackle steals
      for (let i = 0; i < this.players.length; i++) {
        for (let j = i + 1; j < this.players.length; j++) {
          const a = this.players[i], b = this.players[j];
          const dx = b.x - a.x, dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.92 && d > 0.001) {
            const push = (0.92 - d) * 0.5;
            const nx = dx / d, nz = dz / d;
            a.x -= nx * push; a.z -= nz * push;
            b.x += nx * push; b.z += nz * push;
            // Dispossess on close contact
            if (a.team !== b.team) {
              if (a.hasBall && b.tackleCooldown <= 0 && Math.random() < dt * 2.2) {
                a.hasBall = false; b.hasBall = true; this.ball.owner = b;
                a.tackleCooldown = 0.65; this.stats.tackles[b.team]++;
                if (b.team === 0 && !b.isGK) this.controlled = b;
              } else if (b.hasBall && a.tackleCooldown <= 0 && Math.random() < dt * 2.2) {
                b.hasBall = false; a.hasBall = true; this.ball.owner = a;
                b.tackleCooldown = 0.65; this.stats.tackles[a.team]++;
                if (a.team === 0 && !a.isGK) this.controlled = a;
              }
            }
          }
        }
      }

      // Keep dribbled ball smoothly pinned ahead of owner's boots
      if (this.ball.owner) {
        const o = this.ball.owner;
        const lead = o.isGK ? 0.65 : 0.78;
        const bx = o.x + Math.sin(o.facing) * lead;
        const bz = o.z + Math.cos(o.facing) * lead;
        this.ball.pos.x += (bx - this.ball.pos.x) * Math.min(1, dt * 18);
        this.ball.pos.z += (bz - this.ball.pos.z) * Math.min(1, dt * 18);
        this.ball.pos.y = this.C.BALL_R;
        this.ball.vel.x = o.vx;
        this.ball.vel.z = o.vz;
      } else {
        this.handlePlayerBallPickup();
      }

      // Step ball physics & handle goals / outs
      const ballEv = this.ball.step(dt);
      if (ballEv) this.handleBallEvent(ballEv);

      // Update pass target indicator
      if (this.controlled && this.controlled.hasBall) {
        const dX = inp.mag > 0.15 ? inp.x : Math.sin(this.controlled.facing);
        const dZ = inp.mag > 0.15 ? inp.z : Math.cos(this.controlled.facing);
        this.passTarget = this.findBestPassTarget(this.controlled, dX, dZ, false);
      } else {
        this.passTarget = null;
      }

      // Update HUD charge bar & player card
      this.updateHUD(inp);
    }

    updateHUD(inp) {
      const m = Math.floor(this.clock / 60);
      const s = Math.floor(this.clock % 60);
      const clockEl = document.getElementById('hudClock');
      if (clockEl) clockEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const hs = document.getElementById('hudScoreHome');
      const as = document.getElementById('hudScoreAway');
      if (hs) hs.textContent = this.score[0];
      if (as) as.textContent = this.score[1];
      const halfEl = document.getElementById('hudHalf');
      if (halfEl) halfEl.textContent = this.half === 1 ? '1H' : '2H';

      if (this.controlled) {
        const pn = document.getElementById('playerName');
        const pp = document.getElementById('playerPos');
        const pr = document.getElementById('playerStatsMini');
        const sb = document.getElementById('staminaFill');
        const pb = document.getElementById('powerBarWrap');
        const pf = document.getElementById('powerFill');
        if (pn) pn.textContent = `#${this.controlled.num} ${this.controlled.name.toUpperCase()}`;
        if (pp) pp.textContent = `${this.controlled.pos} • ${this.controlled.ovr || 80}`;
        if (pr) pr.textContent = `SPD ${this.controlled.stats.pace} • PWR ${this.controlled.stats.power}`;
        if (sb) sb.style.width = `${Math.round(this.controlled.stamina * 100)}%`;
        if (pb && pf) {
          if (inp && (inp.shotCharging || inp.lobCharging)) {
            pb.classList.add('active');
            pf.style.width = `${Math.round(inp.charge * 100)}%`;
            pf.style.background = inp.charge > 0.82 ? '#ef4444' : inp.charge > 0.48 ? '#f59e0b' : '#22c55e';
          } else {
            pb.classList.remove('active');
          }
        }
      }
      const gpBadge = document.getElementById('gamepadBadge');
      if (gpBadge) gpBadge.style.display = this.input.gamepadConnected ? 'inline-flex' : 'none';
    }

    drawRadar() {
      const ctx = this.radarCtx;
      if (!ctx) return;
      const w = this.radarCanvas.width;
      const h = this.radarCanvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(12, 48, 22, 0.78)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.beginPath();
      ctx.moveTo(w / 2, 2);
      ctx.lineTo(w / 2, h - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 11, 0, Math.PI * 2);
      ctx.stroke();

      const mapX = (x) => ((x + this.C.HALF_L) / this.C.PITCH_L) * (w - 8) + 4;
      const mapZ = (z) => ((z + this.C.HALF_W) / this.C.PITCH_W) * (h - 8) + 4;

      const c0 = this.getClub(0).primary;
      const c1 = this.getClub(1).primary;
      for (const p of this.players) {
        ctx.fillStyle = p.team === 0 ? c0 : c1;
        ctx.beginPath();
        ctx.arc(mapX(p.x), mapZ(p.z), p === this.controlled ? 3.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        if (p === this.controlled) {
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      // Ball dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mapX(this.ball.pos.x), mapZ(this.ball.pos.z), 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    loop(now) {
      requestAnimationFrame((t) => this.loop(t));

      // Respect user-selected 60 FPS or 30 FPS cap option!
      const minInterval = this.fpsCap === 30 ? 32.5 : 0;
      if (minInterval > 0 && now - this.lastFrameRender < minInterval) return;
      this.lastFrameRender = now;

      const rawDt = (now - this.lastTime) * 0.001;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.hideBanner();
      }

      if (this.state === 'PLAY') {
        this.updateMatch(dt);
      } else if (this.state === 'KICKOFF' || this.state === 'SET_PIECE') {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) this.state = 'PLAY';
      } else if (this.state === 'GOAL') {
        this.stateTimer -= dt;
        this.ball.step(dt);
        if (this.stateTimer <= 0) {
          this.setupKickoffPositions(this.kickoffTeam);
          this.state = 'KICKOFF';
          this.stateTimer = 1.1;
          if (window.VF.Audio) window.VF.Audio.whistle('kickoff');
        }
      } else if (this.state === 'HALFTIME') {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.half = 2;
          this.homeAttackDir = -1;
          this.setupKickoffPositions(1);
          this.state = 'KICKOFF';
          this.stateTimer = 1.15;
          this.showBanner('SECOND HALF', 'SIDES SWAPPED', 1.3);
          if (window.VF.Audio) window.VF.Audio.whistle('kickoff');
        }
      }

      // Update environment & animations even during menu / goal / kickoff
      if (this.state !== 'PAUSED') {
        this.renderer.updateEnvironment(dt);
        this.players.forEach((p) => p.rig.updateAnimation(p, dt));
        this.renderer.syncBall(this.ball);
      }

      // Active & pass target ground rings + floating player name tag underneath!
      const showRings = (this.state === 'PLAY' || this.state === 'KICKOFF' || this.state === 'SET_PIECE');
      this.renderer.activeRing.visible = !!(showRings && this.controlled);
      if (this.controlled) {
        this.renderer.activeRing.position.set(this.controlled.x, 0.05, this.controlled.z);
        this.renderer.activeRing.material.color.setHex(this.controlled.hasBall ? 0x22c55e : 0x22d3ee);
      }
      this.renderer.updateActiveNameLabel(showRings ? this.controlled : null);
      this.renderer.targetRing.visible = !!(showRings && this.passTarget);
      if (this.passTarget) {
        this.renderer.targetRing.position.set(this.passTarget.x, 0.045, this.passTarget.z);
      }

      // Camera update
      const camMode = this.state === 'MENU' ? 'menu' : this.state === 'GOAL' ? 'goal' : 'play';
      this.renderer.updateCamera(dt, camMode, this.ball.pos, this.goalScorer, this.homeAttackDir);

      // Render 3D scene + tactical minimap
      this.renderer.render();
      if (showRings || this.state === 'GOAL') this.drawRadar();
    }
  }

  window.VF.FootballGame = FootballGame;
})();
