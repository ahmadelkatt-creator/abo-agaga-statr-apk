// Tactical Football AI with rich Goalkeeper suite:
// low dive, high top-corner dive, aerial fist punch, catch cradle, drop-kick punt, command wave.
(function () {
  window.VF = window.VF || {};

  class TacticalAI {
    constructor(game) {
      this.game = game;
      this.C = window.VF.CONST;
    }

    getAnchor(p, ballX, ballZ, teamHasBall, attackDir) {
      const C = this.C;
      const ownGoalX = -attackDir * C.HALF_L;
      const normBallX = (ballX - ownGoalX) / (attackDir * C.PITCH_L);

      const pushShift = (teamHasBall ? 0.14 : -0.05) + (normBallX - 0.5) * 0.42;
      let fx = p.fx + (p.role === 'GK' ? 0 : pushShift * (p.role === 'ATT' ? 1.15 : p.role === 'MID' ? 0.95 : 0.72));
      fx = Math.max(p.role === 'GK' ? 0.025 : 0.12, Math.min(0.92, fx));

      const x = ownGoalX + attackDir * fx * C.PITCH_L;
      let z = p.fz * (C.HALF_W - 3.5) + ballZ * (p.role === 'GK' ? 0.16 : 0.34);
      z = Math.max(-C.HALF_W + 2.5, Math.min(C.HALF_W - 2.5, z));
      return { x, z };
    }

    updateGoalkeeper(gk, ball, attackDir, dt) {
      const C = this.C;
      const ownGoalX = -attackDir * C.HALF_L;

      if (gk.hasBall) {
        gk.aiTimer -= dt;
        // Cradle ball close to chest right after saving!
        if (gk.aiTimer > 0.35 && gk.anim !== 'catch' && gk.anim !== 'punt') {
          gk.anim = 'catch';
          gk.animTimer = 0.55;
        }
        if (gk.aiTimer <= 0) {
          const target = this.game.findBestPassTarget(gk, attackDir * 1, 0, true);
          const pwr = 0.55 + ((gk.stats.power || 74) - 60) / 100;
          gk.anim = 'punt';
          gk.animTimer = 0.38;
          if (target) {
            this.game.performPass(gk, target, 'lob', pwr, true);
          } else {
            this.game.ball.kick(attackDir * (20 + pwr * 8), 10.5, (Math.random() - 0.5) * 10, 0, gk, true);
            gk.hasBall = false;
          }
        }
        return;
      }

      const comingAtGoal = (ball.vel.x * attackDir < -7.0) && Math.abs(ball.pos.x - ownGoalX) < 20;
      if (comingAtGoal && gk.animTimer <= 0 && !ball.owner) {
        const distX = ownGoalX - ball.pos.x;
        const tHit = distX / ball.vel.x;
        if (tHit > 0.04 && tHit < 0.78) {
          const predZ = ball.pos.z + ball.vel.z * tHit;
          const predY = Math.max(0.2, ball.pos.y + ball.vel.y * tHit - 10.7 * tHit * tHit);

          // High crossing ball -> leaping two-fist punch!
          if (predY > 1.85 && predY < 3.4 && Math.abs(predZ - gk.z) < 2.8 && Math.abs(ball.pos.x - ownGoalX) < 11) {
            gk.anim = 'punch';
            gk.animTimer = 0.42;
            gk.vx = 0;
            gk.vz = Math.sign(predZ - gk.z) * 4.5;
            return;
          }

          if (Math.abs(predZ) < C.HALF_GW + 1.4) {
            const dz = predZ - gk.z;
            if (Math.abs(dz) > 0.9 && Math.abs(dz) < 5.0) {
              // High top-corner shot -> dramatic high dive!
              const isHigh = predY > 1.35 || ball.vel.y > 2.2;
              gk.anim = isHigh ? 'highdive' : 'dive';
              gk.animTimer = isHigh ? 0.56 : 0.50;
              gk.diveDir = Math.sign(dz) * (attackDir === 1 ? -1 : 1);
              gk.vx = 0;
              gk.vz = Math.sign(dz) * Math.min(12.2, Math.abs(dz) * 5.6);
              return;
            }
          }
        }
      }

      // Periodically command the defense line when play is in opponent half
      const distFromGoal = Math.abs(ball.pos.x - ownGoalX);
      if (distFromGoal > 56 && gk.animTimer <= 0 && Math.random() < dt * 0.28) {
        gk.anim = 'gkcommand';
        gk.animTimer = 0.85;
      }

      const stepOut = Math.min(5.5, Math.max(1.5, distFromGoal * 0.088));
      const targetX = ownGoalX + attackDir * (distFromGoal < 10 ? 1.8 : stepOut);
      const targetZ = Math.max(-C.HALF_GW + 0.65, Math.min(C.HALF_GW - 0.65, ball.pos.z * 0.44));

      this.game.movePlayerToward(gk, targetX, targetZ, gk.maxSpeed, dt);
      gk.facing = Math.atan2(ball.pos.x - gk.x, ball.pos.z - gk.z);
    }

    updateFieldPlayer(p, isChaser, attackDir, diff, dt) {
      const C = this.C;
      const ball = this.game.ball;
      const teamHasBall = ball.owner && ball.owner.team === p.team;
      const oppGoalX = attackDir * C.HALF_L;

      if (p.hasBall) {
        p.aiTimer -= dt;
        const distGoal = Math.hypot(oppGoalX - p.x, 0 - p.z);
        const shootRange = diff === 'pro' ? 24 : diff === 'regular' ? 21 : 18;
        if (distGoal < shootRange && Math.abs(p.z) < 15.5 && p.aiTimer <= 0) {
          const targetZ = (Math.random() > 0.5 ? 1 : -1) * (1.1 + Math.random() * 2.2);
          const aimX = oppGoalX - p.x;
          const aimZ = targetZ - p.z;
          const len = Math.hypot(aimX, aimZ) || 1;
          const pwr = Math.min(1, 0.56 + (distGoal / 30) * 0.40);
          const accErr = p.ovr >= 94 ? 0.06 : diff === 'amateur' ? 0.36 : diff === 'regular' ? 0.21 : 0.11;
          const spin = (Math.random() - 0.5) * 4.8;
          p.facing = Math.atan2(aimX, aimZ);
          this.game.performShot(p, aimX / len, aimZ / len + (Math.random() - 0.5) * accErr, pwr, spin);
          p.aiTimer = 0.62;
          return;
        }

        const nearestOpp = this.game.findClosestOpponent(p);
        const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - p.x, nearestOpp.z - p.z) : 99;
        if (p.aiTimer <= 0 && (oppDist < 4.5 || Math.random() < dt * (diff === 'pro' ? 1.45 : 1.05))) {
          const mate = this.game.findForwardPassTarget(p, attackDir);
          if (mate) {
            const dMate = Math.hypot(mate.x - p.x, mate.z - p.z);
            const pType = dMate > 18 ? 'lob' : (mate.x * attackDir > p.x * attackDir + 4 ? 'thru' : 'pass');
            this.game.performPass(p, mate, pType, Math.min(1, dMate / 26));
            p.aiTimer = 0.52;
            return;
          }
          p.aiTimer = 0.44;
        }

        let tx = oppGoalX;
        let tz = p.z * 0.72;
        if (nearestOpp && oppDist < 6.2) {
          tz += (p.z > nearestOpp.z ? 6.5 : -6.5);
        }
        const spdMult = diff === 'pro' ? 0.96 : diff === 'regular' ? 0.88 : 0.76;
        this.game.movePlayerToward(p, tx, tz, p.maxSpeed * spdMult * 0.90, dt);
        return;
      }

      if (isChaser && !teamHasBall) {
        const leadX = ball.pos.x + ball.vel.x * 0.12;
        const leadZ = ball.pos.z + ball.vel.z * 0.12;
        const spdMult = diff === 'pro' ? 0.98 : diff === 'regular' ? 0.90 : 0.78;
        this.game.movePlayerToward(p, leadX, leadZ, p.maxSpeed * spdMult, dt);

        const dBall = Math.hypot(ball.pos.x - p.x, ball.pos.z - p.z);
        if (dBall < 2.2 && ball.owner && ball.owner.team !== p.team && p.tackleCooldown <= 0 && p.team === 1) {
          const tackleChance = diff === 'pro' ? 0.032 : diff === 'regular' ? 0.018 : 0.008;
          if (Math.random() < tackleChance) this.game.performTackle(p);
        }
        return;
      }

      const anchor = this.getAnchor(p, ball.pos.x, ball.pos.z, teamHasBall, attackDir);
      let ax = anchor.x;
      let az = anchor.z;
      if (teamHasBall && p.role === 'ATT' && Math.abs(ball.pos.x - oppGoalX) < 38) {
        ax += attackDir * 5.2;
      }
      const dAnchor = Math.hypot(ax - p.x, az - p.z);
      const speed = dAnchor > 8 ? p.maxSpeed * 0.86 : p.maxSpeed * 0.62;
      if (dAnchor > 0.7) {
        this.game.movePlayerToward(p, ax, az, speed, dt);
      } else {
        p.vx *= 0.8;
        p.vz *= 0.8;
        p.facing = Math.atan2(ball.pos.x - p.x, ball.pos.z - p.z);
      }
    }
  }

  window.VF.TacticalAI = TacticalAI;
})();
