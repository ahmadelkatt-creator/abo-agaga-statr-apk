// Unified Input System: Virtual Touch/Mouse Joystick + Action Buttons + Keyboard + Gamepad API.
(function () {
  window.VF = window.VF || {};

  class InputManager {
    constructor() {
      this.keys = {};
      this.joy = { x: 0, z: 0, active: false, id: null };
      this.touchBtns = {
        sprint: false,
        press: false,
        shotHeld: false,
        lobHeld: false,
        passHeld: false
      };
      this.shotCharge = 0; // 0..1
      this.lobCharge = 0;
      this.prevPad = {};
      this.events = []; // One-shot triggers: { type, charge }
      this.gamepadConnected = false;

      this.bindKeyboard();
      this.bindGamepadEvents();
    }

    bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        const k = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(k)) {
          e.preventDefault();
        }
        if (!this.keys[k]) {
          // One-shot press events
          if (k === 'KeyJ' || k === 'KeyZ' || k === 'Space') this.pushEvent('pass', 0.55);
          if (k === 'KeyK' || k === 'KeyX') this.pushEvent('thru', 0.65);
          if (k === 'KeyQ' || k === 'Tab') this.pushEvent('switch', 0);
          if (k === 'KeyE') this.pushEvent('tackle', 0);
          if (k === 'Escape' || k === 'KeyP') this.pushEvent('pause', 0);
          if (k === 'KeyC') this.pushEvent('cycleCam', 0);
        }
        this.keys[k] = true;
      });

      window.addEventListener('keyup', (e) => {
        const k = e.code;
        if (k === 'KeyU' || k === 'KeyV' || k === 'Enter' || k === 'KeyF') {
          if (this.keys[k]) {
            this.pushEvent('shot', Math.max(0.28, this.shotCharge));
            this.shotCharge = 0;
          }
        }
        if (k === 'KeyL' || k === 'KeyG') {
          if (this.keys[k]) {
            this.pushEvent('lob', Math.max(0.32, this.lobCharge));
            this.lobCharge = 0;
          }
        }
        this.keys[k] = false;
      });
    }

    bindGamepadEvents() {
      window.addEventListener('gamepadconnected', () => { this.gamepadConnected = true; });
      window.addEventListener('gamepaddisconnected', () => { this.gamepadConnected = false; });
    }

    attachTouchControls(joyZone, joyKnob, btnMap) {
      const maxR = 46;
      const updateStick = (clientX, clientY) => {
        const rect = joyZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > maxR) {
          dx = (dx / d) * maxR;
          dy = (dy / d) * maxR;
        }
        this.joy.x = dx / maxR;
        this.joy.z = dy / maxR;
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      };

      const resetStick = () => {
        this.joy.active = false;
        this.joy.id = null;
        this.joy.x = 0;
        this.joy.z = 0;
        joyKnob.style.transform = 'translate(0px, 0px)';
      };

      joyZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        joyZone.setPointerCapture(e.pointerId);
        this.joy.active = true;
        this.joy.id = e.pointerId;
        updateStick(e.clientX, e.clientY);
      });
      joyZone.addEventListener('pointermove', (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.id) return;
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      });
      joyZone.addEventListener('pointerup', (e) => {
        if (e.pointerId === this.joy.id) resetStick();
      });
      joyZone.addEventListener('pointercancel', resetStick);

      const wireBtn = (el, name, holdCharge) => {
        if (!el) return;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          el.classList.add('pressed');
          if (name === 'sprint') { this.touchBtns.sprint = true; return; }
          if (name === 'press') { this.touchBtns.press = true; this.pushEvent('tackle', 0); return; }
          if (name === 'pass') { this.pushEvent('pass', 0.58); return; }
          if (name === 'thru') { this.pushEvent('thru', 0.68); return; }
          if (name === 'switch') { this.pushEvent('switch', 0); return; }
          if (holdCharge === 'shot') { this.touchBtns.shotHeld = true; }
          if (holdCharge === 'lob') { this.touchBtns.lobHeld = true; }
        });
        const release = (e) => {
          e.preventDefault();
          el.classList.remove('pressed');
          if (name === 'sprint') this.touchBtns.sprint = false;
          if (name === 'press') this.touchBtns.press = false;
          if (holdCharge === 'shot' && this.touchBtns.shotHeld) {
            this.touchBtns.shotHeld = false;
            this.pushEvent('shot', Math.max(0.28, this.shotCharge));
            this.shotCharge = 0;
          }
          if (holdCharge === 'lob' && this.touchBtns.lobHeld) {
            this.touchBtns.lobHeld = false;
            this.pushEvent('lob', Math.max(0.32, this.lobCharge));
            this.lobCharge = 0;
          }
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', release);
      };

      wireBtn(btnMap.pass, 'pass');
      wireBtn(btnMap.thru, 'thru');
      wireBtn(btnMap.lob, 'lob', 'lob');
      wireBtn(btnMap.shot, 'shot', 'shot');
      wireBtn(btnMap.press, 'press');
      wireBtn(btnMap.sprint, 'sprint');
      wireBtn(btnMap.switchBtn, 'switch');
    }

    pushEvent(type, charge) {
      this.events.push({ type, charge });
    }

    consumeEvents() {
      const list = this.events;
      this.events = [];
      return list;
    }

    pollGamepad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads && pads[0];
      if (!pad) return { x: 0, z: 0, sprint: false, press: false };

      this.gamepadConnected = true;
      let gx = Math.abs(pad.axes[0] || 0) > 0.16 ? pad.axes[0] : 0;
      let gz = Math.abs(pad.axes[1] || 0) > 0.16 ? pad.axes[1] : 0;
      if (pad.buttons[12]?.pressed) gz = -1;
      if (pad.buttons[13]?.pressed) gz = 1;
      if (pad.buttons[14]?.pressed) gx = -1;
      if (pad.buttons[15]?.pressed) gx = 1;

      const check = (idx, key, fnDown, fnUp) => {
        const down = !!pad.buttons[idx]?.pressed;
        if (down && !this.prevPad[key] && fnDown) fnDown();
        if (!down && this.prevPad[key] && fnUp) fnUp();
        this.prevPad[key] = down;
      };

      check(0, 'A', () => this.pushEvent('pass', 0.58));
      check(3, 'Y', () => this.pushEvent('thru', 0.68));
      check(2, 'X', null, () => this.pushEvent('lob', Math.max(0.32, this.lobCharge)));
      check(1, 'B', null, () => this.pushEvent('shot', Math.max(0.28, this.shotCharge)));
      check(4, 'LB', () => this.pushEvent('switch', 0));
      check(6, 'LT', () => this.pushEvent('tackle', 0));
      check(9, 'START', () => this.pushEvent('pause', 0));

      return {
        x: gx,
        z: gz,
        sprint: !!pad.buttons[5]?.pressed || !!pad.buttons[7]?.pressed,
        press: !!pad.buttons[6]?.pressed,
        shotHeld: !!pad.buttons[1]?.pressed,
        lobHeld: !!pad.buttons[2]?.pressed
      };
    }

    update(dt) {
      const gp = this.pollGamepad();
      const shotActive = this.touchBtns.shotHeld || this.keys.KeyU || this.keys.KeyV || this.keys.Enter || this.keys.KeyF || gp.shotHeld;
      const lobActive = this.touchBtns.lobHeld || this.keys.KeyL || this.keys.KeyG || gp.lobHeld;

      if (shotActive) this.shotCharge = Math.min(1, this.shotCharge + dt * 1.45);
      if (lobActive) this.lobCharge = Math.min(1, this.lobCharge + dt * 1.25);

      let kx = 0, kz = 0;
      if (this.keys.KeyA || this.keys.ArrowLeft) kx -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) kx += 1;
      if (this.keys.KeyW || this.keys.ArrowUp) kz -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) kz += 1;
      if (kx && kz) { kx *= 0.7071; kz *= 0.7071; }

      let x = this.joy.active ? this.joy.x : (Math.hypot(gp.x, gp.z) > 0.1 ? gp.x : kx);
      let z = this.joy.active ? this.joy.z : (Math.hypot(gp.x, gp.z) > 0.1 ? gp.z : kz);
      const mag = Math.hypot(x, z);
      if (mag > 1) { x /= mag; z /= mag; }

      return {
        x,
        z,
        mag: Math.min(1, mag),
        sprint: !!(this.touchBtns.sprint || this.keys.ShiftLeft || this.keys.ShiftRight || gp.sprint),
        press: !!(this.touchBtns.press || this.keys.KeyE || gp.press),
        shotCharging: shotActive,
        lobCharging: lobActive,
        charge: shotActive ? this.shotCharge : lobActive ? this.lobCharge : 0
      };
    }
  }

  window.VF.InputManager = InputManager;
})();
