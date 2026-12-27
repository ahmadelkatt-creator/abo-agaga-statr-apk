// 3D Ball Physics Engine: Weight, Gravity, Magnus Spin Curve, Friction, Bounce,
// Rain/Wet pitch physics, Goalpost/Crossbar metallic collisions & Reactive Goal Net impulses.
(function () {
  window.VF = window.VF || {};

  class BallPhysics {
    constructor(renderer) {
      this.renderer = renderer;
      this.C = window.VF.CONST;
      this.reset();
    }

    reset() {
      this.pos = { x: 0, y: this.C.BALL_R, z: 0 };
      this.vel = { x: 0, y: 0, z: 0 };
      this.spin = 0; // Y-axis spin (rad/s) for curled shots & passes!
      this.topSpin = 0;
      this.owner = null;
      this.lastTouchTeam = 0;
      this.lastTouchPlayer = null;
      this.freeTimer = 0; // Brief lockout so kicker doesn't immediately re-magnetize
      this.weather = 'sunny';
    }

    setWeather(w) {
      this.weather = w;
    }

    kick(vx, vy, vz, spin, player, isLoft) {
      this.owner = null;
      this.vel.x = vx;
      this.vel.y = vy;
      this.vel.z = vz;
      this.spin = spin || 0;
      this.freeTimer = 0.22;
      if (player) {
        this.lastTouchTeam = player.team;
        this.lastTouchPlayer = player;
      }
      const spd = Math.hypot(vx, vy, vz);
      if (window.VF.Audio) window.VF.Audio.kick(Math.min(1, spd / 32), isLoft);
    }

    // Steps ball physics and returns event string if goal/out happens:
    // null | 'GOAL_LEFT' | 'GOAL_RIGHT' | 'OUT_TOP' | 'OUT_BOTTOM' | 'OUT_LEFT' | 'OUT_RIGHT'
    step(dt) {
      const C = this.C;
      if (this.freeTimer > 0) this.freeTimer = Math.max(0, this.freeTimer - dt);

      if (this.owner) {
        // Controlled dribble handled in main loop, keep synced gently
        this.spin *= 0.85;
        return null;
      }

      const isRain = this.weather === 'rain';
      const gravity = -21.5;
      const airDrag = isRain ? 0.34 : 0.27;
      // Wet pitch: lower rolling friction (skids faster!), slightly crisper low bounce
      const grassFriction = isRain ? 1.15 : 2.05;
      const bounceRestitution = isRain ? 0.62 : 0.56;

      // Apply gravity
      this.vel.y += gravity * dt;

      // Magnus force for realistic curled shots & crosses!
      const hSpd = Math.hypot(this.vel.x, this.vel.z);
      if (Math.abs(this.spin) > 0.05 && hSpd > 2.5) {
        const magnusFactor = 0.145 * this.spin;
        const nx = -this.vel.z / hSpd;
        const nz = this.vel.x / hSpd;
        this.vel.x += nx * magnusFactor * hSpd * dt;
        this.vel.z += nz * magnusFactor * hSpd * dt;
        this.spin *= Math.max(0, 1 - dt * 0.55);
      }

      // Air drag
      const drag = Math.max(0, 1 - airDrag * dt);
      this.vel.x *= drag;
      this.vel.z *= drag;
      this.vel.y *= Math.max(0, 1 - airDrag * 0.35 * dt);

      // Move
      this.pos.x += this.vel.x * dt;
      this.pos.y += this.vel.y * dt;
      this.pos.z += this.vel.z * dt;

      // Ground collision & bounce
      if (this.pos.y <= C.BALL_R) {
        this.pos.y = C.BALL_R;
        if (this.vel.y < -1.1) {
          const impact = Math.abs(this.vel.y);
          this.vel.y = impact * bounceRestitution;
          // Wet rain skid boosts forward glide slightly on first bounce
          const skid = isRain ? 0.96 : 0.91;
          this.vel.x *= skid;
          this.vel.z *= skid;
          if (window.VF.Audio) window.VF.Audio.bounce(Math.min(1, impact / 15));
        } else {
          this.vel.y = 0;
          // Rolling friction
          const rf = Math.max(0, 1 - grassFriction * dt);
          this.vel.x *= rf;
          this.vel.z *= rf;
          this.spin *= Math.max(0, 1 - dt * 2.2);
          if (Math.hypot(this.vel.x, this.vel.z) < 0.08) {
            this.vel.x = 0;
            this.vel.z = 0;
          }
        }
      }

      // Goalpost & Crossbar metallic collisions
      [-1, 1].forEach((side) => {
        const glX = side * C.HALF_L;
        const postR = 0.14 + C.BALL_R;

        // Vertical posts
        [-C.HALF_GW, C.HALF_GW].forEach((pz) => {
          if (this.pos.y < C.GOAL_H + 0.15) {
            const dx = this.pos.x - glX;
            const dz = this.pos.z - pz;
            const dist = Math.hypot(dx, dz);
            if (dist < postR && dist > 0.001) {
              const nx = dx / dist;
              const nz = dz / dist;
              this.pos.x = glX + nx * postR;
              this.pos.z = pz + nz * postR;
              const dot = this.vel.x * nx + this.vel.z * nz;
              if (dot < 0) {
                this.vel.x -= 1.72 * dot * nx;
                this.vel.z -= 1.72 * dot * nz;
                this.vel.x *= 0.85;
                this.vel.z *= 0.85;
                if (window.VF.Audio) window.VF.Audio.postHit();
              }
            }
          }
        });

        // Crossbar
        if (Math.abs(this.pos.z) <= C.HALF_GW + 0.15) {
          const dx = this.pos.x - glX;
          const dy = this.pos.y - C.GOAL_H;
          const dist = Math.hypot(dx, dy);
          if (dist < postR && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            this.pos.x = glX + nx * postR;
            this.pos.y = C.GOAL_H + ny * postR;
            const dot = this.vel.x * nx + this.vel.y * ny;
            if (dot < 0) {
              this.vel.x -= 1.68 * dot * nx;
              this.vel.y -= 1.68 * dot * ny;
              if (window.VF.Audio) window.VF.Audio.postHit();
            }
          }
        }

        // Reactive net containment when ball enters goal
        const inGoalX = side === 1 ? this.pos.x > C.HALF_L + 0.12 : this.pos.x < -C.HALF_L - 0.12;
        if (inGoalX && Math.abs(this.pos.z) < C.HALF_GW + 0.25 && this.pos.y < C.GOAL_H + 0.35) {
          const net = side === 1 ? this.renderer.goalRight : this.renderer.goalLeft;
          const backX = glX + side * (C.GOAL_DEPTH - C.BALL_R);
          const hitBack = side === 1 ? this.pos.x > backX : this.pos.x < backX;
          if (hitBack) {
            this.pos.x = backX;
            const str = Math.abs(this.vel.x) / 14;
            this.vel.x *= -0.18;
            this.vel.y *= 0.45;
            this.vel.z *= 0.45;
            net.impulse(new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z), str);
            if (window.VF.Audio && str > 0.15) window.VF.Audio.netSwish();
          }
          if (Math.abs(this.pos.z) > C.HALF_GW - C.BALL_R) {
            this.pos.z = Math.sign(this.pos.z) * (C.HALF_GW - C.BALL_R);
            const str = Math.abs(this.vel.z) / 12;
            this.vel.z *= -0.22;
            net.impulse(new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z), str);
          }
          if (this.pos.y > C.GOAL_H - C.BALL_R) {
            this.pos.y = C.GOAL_H - C.BALL_R;
            const str = Math.abs(this.vel.y) / 12;
            this.vel.y *= -0.25;
            net.impulse(new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z), str);
          }
        }
      });

      // Check Goal Scored (whole ball crosses line between posts & under crossbar)
      if (Math.abs(this.pos.z) < C.HALF_GW - 0.12 && this.pos.y < C.GOAL_H - 0.08) {
        if (this.pos.x > C.HALF_L + C.BALL_R * 0.9) return 'GOAL_RIGHT';
        if (this.pos.x < -C.HALF_L - C.BALL_R * 0.9) return 'GOAL_LEFT';
      }

      // Check Out of Bounds (touchlines & goal lines)
      if (this.pos.z < -C.HALF_W - 0.45) return 'OUT_TOP';
      if (this.pos.z > C.HALF_W + 0.45) return 'OUT_BOTTOM';
      if (this.pos.x < -C.HALF_L - 0.45) return 'OUT_LEFT';
      if (this.pos.x > C.HALF_L + 0.45) return 'OUT_RIGHT';

      return null;
    }
  }

  window.VF.BallPhysics = BallPhysics;
})();
