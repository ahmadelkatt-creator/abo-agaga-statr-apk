// 3D Stadium Renderer: Detailed mowed pitch, reactive goal nets, LED ad boards,
// instanced animated crowd, floodlights, weather (sunny/cloudy/night/rain), and 4 cameras.
(function () {
  window.VF = window.VF || {};

  const C = {
    PITCH_L: 96,
    HALF_L: 48,
    PITCH_W: 62,
    HALF_W: 31,
    GOAL_W: 7.4,
    HALF_GW: 3.7,
    GOAL_H: 2.65,
    GOAL_DEPTH: 2.55,
    BALL_R: 0.26,
    PEN_DEPTH: 15.2,
    PEN_W: 36,
    SIX_DEPTH: 5.5,
    SIX_W: 16.4,
    CENTER_R: 8.8
  };
  window.VF.CONST = C;

  // Generates a high-resolution procedural grass texture with mowed stripes & accurate pitch lines
  function createPitchTexture() {
    const W = 2048, H = 1360;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Outer apron grass (extends past pitch boundary)
    const outerL = C.PITCH_L + 16; // 112
    const outerW = C.PITCH_W + 14; // 76
    const sx = W / outerL;
    const sz = H / outerW;
    const px = (x) => (x + outerL / 2) * sx;
    const pz = (z) => (z + outerW / 2) * sz;

    ctx.fillStyle = '#25602e';
    ctx.fillRect(0, 0, W, H);

    // Mowed vertical stripes across entire pitch + slight apron
    const stripes = 18;
    const sw = C.PITCH_L / stripes;
    for (let i = -2; i < stripes + 2; i++) {
      ctx.fillStyle = (i % 2 === 0) ? '#2f7a38' : '#276b30';
      const x0 = px(-C.HALF_L + i * sw);
      ctx.fillRect(x0, 0, sw * sx + 1, H);
    }

    // Cross-mow subtle checker variation inside pitch
    for (let j = 0; j < 10; j++) {
      if (j % 2 === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      ctx.fillRect(px(-C.HALF_L), pz(-C.HALF_W + j * (C.PITCH_W / 10)), C.PITCH_L * sx, (C.PITCH_W / 10) * sz);
    }

    // Fine grass blade noise grain
    for (let i = 0; i < 6500; i++) {
      const gx = Math.random() * W;
      const gy = Math.random() * H;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(180,235,140,0.06)' : 'rgba(10,35,12,0.08)';
      ctx.fillRect(gx, gy, 2, 3);
    }

    // Slight darker wear inside both penalty boxes
    const wearGrad = (cx) => {
      const g = ctx.createRadialGradient(px(cx), pz(0), 20, px(cx), pz(0), 170);
      g.addColorStop(0, 'rgba(92,76,42,0.16)');
      g.addColorStop(1, 'rgba(92,76,42,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px(cx), pz(0), 170, 0, Math.PI * 2);
      ctx.fill();
    };
    wearGrad(-C.HALF_L + 4);
    wearGrad(C.HALF_L - 4);

    // Crisp white pitch lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
    ctx.lineWidth = 4.2;

    // Outer touchlines & goal lines
    ctx.strokeRect(px(-C.HALF_L), pz(-C.HALF_W), C.PITCH_L * sx, C.PITCH_W * sz);

    // Halfway line
    ctx.beginPath();
    ctx.moveTo(px(0), pz(-C.HALF_W));
    ctx.lineTo(px(0), pz(C.HALF_W));
    ctx.stroke();

    // Center circle + spot
    ctx.beginPath();
    ctx.ellipse(px(0), pz(0), C.CENTER_R * sx, C.CENTER_R * sz, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px(0), pz(0), 6, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes, 6-yard boxes, penalty spots, arcs
    [-1, 1].forEach((side) => {
      const gl = side * C.HALF_L;
      const penX = side === -1 ? gl : gl - C.PEN_DEPTH;
      const sixX = side === -1 ? gl : gl - C.SIX_DEPTH;
      ctx.strokeRect(px(penX), pz(-C.PEN_W / 2), C.PEN_DEPTH * sx, C.PEN_W * sz);
      ctx.strokeRect(px(sixX), pz(-C.SIX_W / 2), C.SIX_DEPTH * sx, C.SIX_W * sz);

      // Penalty spot
      const pSpotX = gl - side * 10.6;
      ctx.beginPath();
      ctx.arc(px(pSpotX), pz(0), 5, 0, Math.PI * 2);
      ctx.fill();

      // Penalty arc
      ctx.beginPath();
      const ang = side === -1 ? 0 : Math.PI;
      ctx.ellipse(px(pSpotX), pz(0), 8.5 * sx, 8.5 * sz, 0, ang - 0.92, ang + 0.92);
      ctx.stroke();
    });

    // Corner arcs
    const corners = [
      [-C.HALF_L, -C.HALF_W, 0, Math.PI / 2],
      [C.HALF_L, -C.HALF_W, Math.PI / 2, Math.PI],
      [C.HALF_L, C.HALF_W, Math.PI, Math.PI * 1.5],
      [-C.HALF_L, C.HALF_W, Math.PI * 1.5, Math.PI * 2]
    ];
    corners.forEach(([x, z, a0, a1]) => {
      ctx.beginPath();
      ctx.ellipse(px(x), pz(z), 1.6 * sx, 1.6 * sz, 0, a0, a1);
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.encoding = THREE.sRGBEncoding;
    return { tex, outerL, outerW };
  }

  function createBallTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);

    // Classic modern geometric panel pattern (high visibility from broadcast cam)
    const drawPoly = (cx, cy, r, sides, color, rot) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = rot + (i / sides) * Math.PI * 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    };

    const centers = [
      [64, 64], [192, 64], [320, 64], [448, 64],
      [128, 128], [256, 128], [384, 128], [0, 128], [512, 128],
      [64, 192], [192, 192], [320, 192], [448, 192]
    ];
    centers.forEach(([x, y], i) => {
      drawPoly(x, y, 22, 5, i % 3 === 0 ? '#0f172a' : '#1e293b', i * 0.4);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createAdBoardTexture() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 128;
    const ctx = c.getContext('2d');
    const ads = [
      { bg: '#0b1930', fg: '#38bdf8', text: 'ABO AGAGA STATR', sub: 'PRO LEAGUE' },
      { bg: '#7f1d1d', fg: '#fbbf24', text: 'SOLTERRA AIR', sub: 'FLY FURTHER' },
      { bg: '#064e3b', fg: '#6ee7b7', text: 'NOVA BANK', sub: 'DIGITAL PAY' },
      { bg: '#312e81', fg: '#f472b6', text: 'AETHER MOBILE', sub: 'PLAY LIVE' },
      { bg: '#18181b', fg: '#fb923c', text: 'APEX HYDRATE', sub: 'ZERO SUGAR' },
      { bg: '#0c4a6e', fg: '#fde047', text: 'KESTREL SPORT', sub: 'PRO KITS' }
    ];
    const segW = c.width / ads.length;
    ads.forEach((a, i) => {
      const x = i * segW;
      ctx.fillStyle = a.bg;
      ctx.fillRect(x, 0, segW, c.height);
      ctx.fillStyle = a.fg;
      ctx.fillRect(x, 0, segW, 8);
      ctx.fillRect(x, c.height - 8, segW, 8);
      ctx.font = '900 30px system-ui, Segoe UI, Arial';
      ctx.textAlign = 'center';
      ctx.fillText(a.text, x + segW / 2, 62);
      ctx.font = '700 18px system-ui, Segoe UI, Arial';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(a.sub, x + segW / 2, 98);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createNetTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 128; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // Reactive spring-deformable goal net built from cloth planes
  class ReactiveGoalNet {
    constructor(scene, side, netTex) {
      this.side = side; // -1 left goal, +1 right goal
      this.group = new THREE.Group();
      this.panels = [];

      const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.25 });
      const postR = 0.095;
      const glX = side * C.HALF_L;

      // Posts & crossbar
      const vPostGeo = new THREE.CylinderGeometry(postR, postR, C.GOAL_H, 10);
      [-C.HALF_GW, C.HALF_GW].forEach((z) => {
        const p = new THREE.Mesh(vPostGeo, postMat);
        p.position.set(glX, C.GOAL_H / 2, z);
        p.castShadow = true;
        this.group.add(p);

        // Rear ground support stanchion
        const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, C.GOAL_DEPTH, 6), postMat);
        sup.rotation.z = Math.PI / 2;
        sup.position.set(glX + side * (C.GOAL_DEPTH / 2), 0.05, z);
        this.group.add(sup);

        // Rear vertical stanchion
        const rear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, C.GOAL_H, 6), postMat);
        rear.position.set(glX + side * C.GOAL_DEPTH, C.GOAL_H / 2, z);
        this.group.add(rear);
      });

      const bar = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, C.GOAL_W + postR * 2, 10), postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(glX, C.GOAL_H, 0);
      bar.castShadow = true;
      this.group.add(bar);

      // Rear crossbar
      const rbar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, C.GOAL_W, 6), postMat);
      rbar.rotation.x = Math.PI / 2;
      rbar.position.set(glX + side * C.GOAL_DEPTH, C.GOAL_H, 0);
      this.group.add(rbar);

      // Helper to add a spring-deformable net panel
      const addPanel = (w, h, segX, segY, pos, rot, repX, repY) => {
        const tex = netTex.clone();
        tex.needsUpdate = true;
        tex.repeat.set(repX, repY);
        const geo = new THREE.PlaneGeometry(w, h, segX, segY);
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(pos[0], pos[1], pos[2]);
        mesh.rotation.set(rot[0], rot[1], rot[2]);
        this.group.add(mesh);

        const attr = geo.attributes.position;
        const base = new Float32Array(attr.array.length);
        base.set(attr.array);
        const vel = new Float32Array(attr.count);
        const disp = new Float32Array(attr.count);
        this.panels.push({ mesh, geo, base, vel, disp });
      };

      // Back net
      addPanel(C.GOAL_W, C.GOAL_H, 12, 6, [glX + side * C.GOAL_DEPTH, C.GOAL_H / 2, 0], [0, side === 1 ? Math.PI / 2 : -Math.PI / 2, 0], 6, 3);
      // Top net
      addPanel(C.GOAL_DEPTH, C.GOAL_W, 5, 10, [glX + side * (C.GOAL_DEPTH / 2), C.GOAL_H, 0], [Math.PI / 2, 0, 0], 3, 6);
      // Left & Right side nets
      addPanel(C.GOAL_DEPTH, C.GOAL_H, 5, 6, [glX + side * (C.GOAL_DEPTH / 2), C.GOAL_H / 2, -C.HALF_GW], [0, 0, 0], 3, 3);
      addPanel(C.GOAL_DEPTH, C.GOAL_H, 5, 6, [glX + side * (C.GOAL_DEPTH / 2), C.GOAL_H / 2, C.HALF_GW], [0, 0, 0], 3, 3);

      scene.add(this.group);
    }

    impulse(worldPos, strength) {
      const s = Math.min(2.2, Math.max(0.25, strength));
      const tmp = new THREE.Vector3();
      this.panels.forEach((p, idx) => {
        const attr = p.geo.attributes.position;
        let touched = false;
        for (let i = 0; i < attr.count; i++) {
          tmp.set(p.base[i * 3], p.base[i * 3 + 1], p.base[i * 3 + 2]);
          p.mesh.localToWorld(tmp);
          const d = tmp.distanceTo(worldPos);
          if (d < 3.6) {
            const falloff = (1 - d / 3.6);
            const push = (idx === 0 ? -this.side : 1) * falloff * s * 10.0;
            p.vel[i] += Math.abs(push) * (idx === 0 ? 1 : 0.7);
            touched = true;
          }
        }
        if (touched) attr.needsUpdate = true;
      });
    }

    update(dt) {
      this.panels.forEach((p, idx) => {
        const attr = p.geo.attributes.position;
        let dirty = false;
        const stiffness = 68;
        const damping = 5.2;
        for (let i = 0; i < attr.count; i++) {
          if (Math.abs(p.vel[i]) > 0.001 || Math.abs(p.disp[i]) > 0.001) {
            const acc = -stiffness * p.disp[i] - damping * p.vel[i];
            p.vel[i] += acc * dt;
            p.disp[i] += p.vel[i] * dt;
            // Pin bottom edge on back/side nets slightly
            const by = p.base[i * 3 + 1];
            const pin = (idx !== 1 && by < -C.GOAL_H * 0.45) ? 0.1 : 1.0;
            const zPush = (idx === 0 ? -1 : 1) * p.disp[i] * pin * (idx === 0 ? 0.55 : 0.35);
            // Back panel local -Z points outward for +1 goal, +Z for -1 goal
            attr.setZ(i, p.base[i * 3 + 2] + (idx === 0 ? (this.side === 1 ? p.disp[i] : -p.disp[i]) * 0.65 * pin : zPush * 0.4));
            dirty = true;
          }
        }
        if (dirty) attr.needsUpdate = true;
      });
    }
  }

  class StadiumRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.quality = 'high';
      this.weather = 'sunny';
      this.cameraMode = 'broadcast';
      this.time = 0;

      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x93c5fd, 0.0028);

      this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 420);
      this.camLook = new THREE.Vector3(0, 0, 0);
      this.camPos = new THREE.Vector3(0, 32, 56);
      this.camera.position.copy(this.camPos);

      this.buildLights();
      this.buildPitch();
      this.buildGoals();
      this.buildStadium();
      this.buildAdBoards();
      this.buildCornerFlags();
      this.buildCrowd();
      this.buildBall();
      this.buildRain();
      this.buildIndicators();

      this.setWeather('sunny');
      this.resize();
    }

    buildLights() {
      this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x265928, 0.72);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff6e5, 1.35);
      this.sunLight.position.set(42, 68, 38);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 15;
      this.sunLight.shadow.camera.far = 190;
      const d = 62;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d * 0.75;
      this.sunLight.shadow.camera.bottom = -d * 0.75;
      this.sunLight.shadow.bias = -0.0005;
      this.scene.add(this.sunLight);

      // Night floodlight fill lights
      this.floodLights = [];
      const corners = [[-52, 34, -36], [52, 34, -36], [-52, 34, 36], [52, 34, 36]];
      corners.forEach(([x, y, z]) => {
        const fl = new THREE.PointLight(0xe0f2fe, 0, 145, 1.1);
        fl.position.set(x, y, z);
        this.scene.add(fl);
        this.floodLights.push(fl);
      });
    }

    buildPitch() {
      const { tex, outerL, outerW } = createPitchTexture();
      const geo = new THREE.PlaneGeometry(outerL, outerW);
      this.pitchMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
        metalness: 0.02
      });
      this.pitch = new THREE.Mesh(geo, this.pitchMat);
      this.pitch.rotation.x = -Math.PI / 2;
      this.pitch.receiveShadow = true;
      this.scene.add(this.pitch);

      // Surrounding dark concrete track apron
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 190),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.y = -0.04;
      apron.receiveShadow = true;
      this.scene.add(apron);
    }

    buildGoals() {
      const netTex = createNetTexture();
      this.goalLeft = new ReactiveGoalNet(this.scene, -1, netTex);
      this.goalRight = new ReactiveGoalNet(this.scene, 1, netTex);
    }

    buildStadium() {
      this.stadiumGroup = new THREE.Group();
      const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
      const seatBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.35 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5, metalness: 0.2 });

      const buildStand = (length, x, z, rotY) => {
        const g = new THREE.Group();
        // Lower & upper tiered bowls
        for (let t = 0; t < 4; t++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(length, 2.5, 4.6), t % 2 === 0 ? seatBaseMat : concreteMat);
          step.position.set(0, 1.2 + t * 2.5, 4.2 + t * 4.0);
          step.receiveShadow = true;
          g.add(step);
        }
        // Accent fascia strip
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(length, 0.75, 0.5), accentMat);
        fascia.position.set(0, 0.5, 1.9);
        g.add(fascia);
        // Back wall
        const wall = new THREE.Mesh(new THREE.BoxGeometry(length, 15.5, 1.6), concreteMat);
        wall.position.set(0, 7.75, 20.4);
        g.add(wall);
        // Overhanging modern stadium roof
        const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 3, 0.9, 17), roofMat);
        roof.position.set(0, 16.0, 13.5);
        roof.rotation.x = 0.08;
        g.add(roof);

        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        this.stadiumGroup.add(g);
      };

      // North (far) stand, South (near, slightly lower so broadcast cam never clips), East & West end stands
      buildStand(118, 0, -42, Math.PI);
      buildStand(102, 58, 0, Math.PI / 2);
      buildStand(102, -58, 0, -Math.PI / 2);

      // Lower near-side stand for depth without blocking broadcast camera
      const nearWall = new THREE.Mesh(new THREE.BoxGeometry(118, 3.2, 5.5), seatBaseMat);
      nearWall.position.set(0, 1.4, 43.5);
      this.stadiumGroup.add(nearWall);

      // 4 Tall Floodlight Towers
      this.floodPanels = [];
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
      const towerPos = [[-60, -42], [60, -42], [-60, 42], [60, 42]];
      towerPos.forEach(([x, z]) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 34, 8), poleMat);
        pole.position.set(x, 17, z);
        this.stadiumGroup.add(pole);

        const headMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const head = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 0.8), headMat);
        head.position.set(x, 34, z);
        head.lookAt(0, 0, 0);
        this.stadiumGroup.add(head);
        this.floodPanels.push(headMat);
      });

      this.scene.add(this.stadiumGroup);
    }

    buildAdBoards() {
      const adTex = createAdBoardTexture();
      this.adTex = adTex;
      const mat = new THREE.MeshStandardMaterial({
        map: adTex,
        emissiveMap: adTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.32,
        roughness: 0.4
      });
      this.adMat = mat;

      // Far sideline boards
      const farBoard = new THREE.Mesh(new THREE.BoxGeometry(102, 1.25, 0.3), mat);
      farBoard.position.set(0, 0.62, -35.8);
      this.scene.add(farBoard);

      // Left & Right goal-end boards (with space behind goals)
      [-1, 1].forEach((side) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.25, 68), mat);
        b.position.set(side * 54.2, 0.62, 0);
        this.scene.add(b);
      });
    }

    buildCornerFlags() {
      this.flags = [];
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });
      const flagMat = new THREE.MeshStandardMaterial({ color: 0xef4444, side: THREE.DoubleSide, roughness: 0.6 });
      const corners = [
        [-C.HALF_L, -C.HALF_W], [C.HALF_L, -C.HALF_W],
        [C.HALF_L, C.HALF_W], [-C.HALF_L, C.HALF_W]
      ];
      corners.forEach(([x, z], i) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.65, 6), poleMat);
        pole.position.set(x, 0.82, z);
        this.scene.add(pole);

        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.38, 3, 1), flagMat);
        flag.position.set(x + 0.29, 1.46, z);
        this.scene.add(flag);
        this.flags.push({ mesh: flag, phase: i * 1.4 });
      });
    }

    buildCrowd() {
      // Lightweight instanced spectators waving softly — looks rich & stays 60 FPS!
      const crowdCount = 900;
      const geo = new THREE.BoxGeometry(0.85, 1.35, 0.65);
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      this.crowd = new THREE.InstancedMesh(geo, mat, crowdCount);
      this.crowdData = [];

      const palette = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xf8fafc, 0x8b5cf6, 0xec4899, 0x0f172a, 0x38bdf8, 0xfb923c];
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      let idx = 0;
      const placeRow = (count, fn) => {
        for (let i = 0; i < count && idx < crowdCount; i++, idx++) {
          const p = fn(i);
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, p.ry, 0);
          dummy.scale.set(0.85 + Math.random() * 0.3, 0.85 + Math.random() * 0.35, 0.85);
          dummy.updateMatrix();
          this.crowd.setMatrixAt(idx, dummy.matrix);
          color.setHex(palette[Math.floor(Math.random() * palette.length)]);
          this.crowd.setColorAt(idx, color);
          this.crowdData.push({ x: p.x, y: p.y, z: p.z, ry: p.ry, sx: dummy.scale.x, sy: dummy.scale.y, sz: dummy.scale.z, phase: Math.random() * Math.PI * 2 });
        }
      };

      // Far stand (North)
      placeRow(420, () => {
        const tier = Math.floor(Math.random() * 4);
        return {
          x: (Math.random() - 0.5) * 110,
          y: 3.1 + tier * 2.5,
          z: -45.5 - tier * 4.0 + (Math.random() - 0.5) * 1.4,
          ry: 0
        };
      });
      // East stand
      placeRow(240, () => {
        const tier = Math.floor(Math.random() * 4);
        return {
          x: 61.5 + tier * 4.0 + (Math.random() - 0.5) * 1.4,
          y: 3.1 + tier * 2.5,
          z: (Math.random() - 0.5) * 92,
          ry: -Math.PI / 2
        };
      });
      // West stand
      placeRow(240, () => {
        const tier = Math.floor(Math.random() * 4);
        return {
          x: -61.5 - tier * 4.0 + (Math.random() - 0.5) * 1.4,
          y: 3.1 + tier * 2.5,
          z: (Math.random() - 0.5) * 92,
          ry: Math.PI / 2
        };
      });

      this.crowd.instanceMatrix.needsUpdate = true;
      if (this.crowd.instanceColor) this.crowd.instanceColor.needsUpdate = true;
      this.scene.add(this.crowd);
      this.crowdDummy = new THREE.Object3D();
      this.crowdExcitement = 0;
    }

    buildBall() {
      const geo = new THREE.SphereGeometry(C.BALL_R, 20, 16);
      const mat = new THREE.MeshStandardMaterial({
        map: createBallTexture(),
        roughness: 0.38,
        metalness: 0.05
      });
      this.ballMesh = new THREE.Mesh(geo, mat);
      this.ballMesh.castShadow = true;
      this.ballMesh.position.set(0, C.BALL_R, 0);
      this.scene.add(this.ballMesh);

      // Soft contact shadow decal right under the ball so height is super clear!
      const shadowGeo = new THREE.CircleGeometry(C.BALL_R * 1.35, 16);
      const shadowMat = new THREE.MeshBasicMaterial({
        color: 0x051408,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      });
      this.ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
      this.ballShadow.rotation.x = -Math.PI / 2;
      this.ballShadow.position.y = 0.03;
      this.scene.add(this.ballShadow);
    }

    buildRain() {
      const count = 1400;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 130;
        pos[i * 3 + 1] = Math.random() * 44;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xcbd5e1,
        size: 0.28,
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      });
      this.rainPoints = new THREE.Points(geo, mat);
      this.rainPoints.visible = false;
      this.scene.add(this.rainPoints);
    }

    buildIndicators() {
      // Glowing ring under active controlled player
      const ringGeo = new THREE.RingGeometry(0.68, 0.92, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.activeRing = new THREE.Mesh(ringGeo, ringMat);
      this.activeRing.rotation.x = -Math.PI / 2;
      this.activeRing.position.y = 0.05;
      this.activeRing.visible = false;
      this.scene.add(this.activeRing);

      // Subtle diamond indicator under best pass target
      const tGeo = new THREE.RingGeometry(0.45, 0.62, 4);
      const tMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.targetRing = new THREE.Mesh(tGeo, tMat);
      this.targetRing.rotation.x = -Math.PI / 2;
      this.targetRing.position.y = 0.045;
      this.targetRing.visible = false;
      this.scene.add(this.targetRing);

      // Crisp 3D name plate right underneath the selected player (PES-style!)
      this.nameCanvas = document.createElement('canvas');
      this.nameCanvas.width = 512;
      this.nameCanvas.height = 96;
      this.nameCtx = this.nameCanvas.getContext('2d');
      this.nameTex = new THREE.CanvasTexture(this.nameCanvas);
      this.nameTex.encoding = THREE.sRGBEncoding;
      this.nameSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthTest: false })
      );
      this.nameSprite.scale.set(5.4, 1.0, 1);
      this.nameSprite.renderOrder = 20;
      this.nameSprite.visible = false;
      this.scene.add(this.nameSprite);
      this.lastLabelKey = '';
    }

    updateActiveNameLabel(player) {
      if (!player) {
        this.nameSprite.visible = false;
        return;
      }
      const key = `${player.id}_${player.num}_${player.name}_${player.hasBall ? 1 : 0}`;
      if (key !== this.lastLabelKey) {
        this.lastLabelKey = key;
        const ctx = this.nameCtx;
        ctx.clearRect(0, 0, 512, 96);
        // Dark translucent pill
        ctx.fillStyle = player.hasBall ? 'rgba(6, 78, 59, 0.88)' : 'rgba(8, 15, 32, 0.85)';
        ctx.strokeStyle = player.hasBall ? '#4ade80' : '#22d3ee';
        ctx.lineWidth = 4;
        ctx.beginPath();
        const x = 36, y = 14, w = 440, h = 68, r = 34;
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const label = `#${player.num} ${player.name.toUpperCase()}`;
        ctx.font = '900 34px system-ui, Segoe UI, Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(label, 256, 49);
        this.nameTex.needsUpdate = true;
      }
      this.nameSprite.visible = true;
      this.nameSprite.position.set(player.x, 0.25, player.z + 1.85);
    }

    setQuality(level) {
      this.quality = level;
      const dpr = level === 'high' ? Math.min(window.devicePixelRatio || 1, 2)
        : level === 'medium' ? Math.min(window.devicePixelRatio || 1, 1.35) : 1;
      this.renderer.setPixelRatio(dpr);
      const shadows = level !== 'low';
      this.renderer.shadowMap.enabled = shadows;
      this.sunLight.castShadow = shadows;
      this.resize();
    }

    setWeather(weather) {
      this.weather = weather;
      const isRain = weather === 'rain';
      const isNight = weather === 'night';
      const isCloudy = weather === 'cloudy';

      this.rainPoints.visible = isRain;
      this.pitchMat.roughness = isRain ? 0.34 : isNight ? 0.72 : 0.88;
      this.pitchMat.metalness = isRain ? 0.18 : 0.02;

      if (weather === 'sunny') {
        this.scene.background = new THREE.Color(0x60a5fa);
        this.scene.fog.color.setHex(0x93c5fd);
        this.scene.fog.density = 0.0024;
        this.hemiLight.color.setHex(0xe0f2fe);
        this.hemiLight.groundColor.setHex(0x2d6a30);
        this.hemiLight.intensity = 0.78;
        this.sunLight.color.setHex(0xfff4d6);
        this.sunLight.intensity = 1.45;
        this.sunLight.position.set(42, 68, 38);
        this.floodLights.forEach((f) => (f.intensity = 0));
        this.floodPanels.forEach((m) => m.color.setHex(0x94a3b8));
        this.adMat.emissiveIntensity = 0.28;
        this.renderer.toneMappingExposure = 1.08;
      } else if (isCloudy) {
        this.scene.background = new THREE.Color(0x94a3b8);
        this.scene.fog.color.setHex(0x94a3b8);
        this.scene.fog.density = 0.0042;
        this.hemiLight.color.setHex(0xe2e8f0);
        this.hemiLight.groundColor.setHex(0x334155);
        this.hemiLight.intensity = 0.92;
        this.sunLight.color.setHex(0xf1f5f9);
        this.sunLight.intensity = 0.65;
        this.floodLights.forEach((f) => (f.intensity = 0.25));
        this.floodPanels.forEach((m) => m.color.setHex(0xe2e8f0));
        this.adMat.emissiveIntensity = 0.45;
        this.renderer.toneMappingExposure = 1.02;
      } else if (isNight) {
        this.scene.background = new THREE.Color(0x070f20);
        this.scene.fog.color.setHex(0x0a1428);
        this.scene.fog.density = 0.0045;
        this.hemiLight.color.setHex(0x3b82f6);
        this.hemiLight.groundColor.setHex(0x0f172a);
        this.hemiLight.intensity = 0.48;
        this.sunLight.color.setHex(0xe0f2fe);
        this.sunLight.intensity = 0.95;
        this.sunLight.position.set(-20, 72, 24);
        this.floodLights.forEach((f) => (f.intensity = 1.35));
        this.floodPanels.forEach((m) => m.color.setHex(0xfef9c3));
        this.adMat.emissiveIntensity = 0.78;
        this.renderer.toneMappingExposure = 1.15;
      } else if (isRain) {
        this.scene.background = new THREE.Color(0x334155);
        this.scene.fog.color.setHex(0x475569);
        this.scene.fog.density = 0.0058;
        this.hemiLight.color.setHex(0x94a3b8);
        this.hemiLight.groundColor.setHex(0x1e293b);
        this.hemiLight.intensity = 0.72;
        this.sunLight.color.setHex(0xcbd5e1);
        this.sunLight.intensity = 0.78;
        this.floodLights.forEach((f) => (f.intensity = 0.85));
        this.floodPanels.forEach((m) => m.color.setHex(0xf8fafc));
        this.adMat.emissiveIntensity = 0.65;
        this.renderer.toneMappingExposure = 1.0;
      }
      if (window.VF.Audio) window.VF.Audio.setWeather(weather);
    }

    setCameraMode(mode) {
      this.cameraMode = mode;
    }

    updateEnvironment(dt) {
      this.time += dt;

      // Scroll LED advertising boards slowly
      this.adTex.offset.x = (this.adTex.offset.x + dt * 0.025) % 1;

      // Sway corner flags
      this.flags.forEach((f) => {
        f.mesh.rotation.y = Math.sin(this.time * 4.5 + f.phase) * 0.28 + (this.weather === 'rain' ? 0.35 : 0.1);
      });

      // Update reactive goal nets
      this.goalLeft.update(dt);
      this.goalRight.update(dt);

      // Update falling rain
      if (this.rainPoints.visible) {
        const attr = this.rainPoints.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) - dt * 36;
          let x = attr.getX(i) - dt * 4;
          if (y < 0) {
            y = 42;
            x = (Math.random() - 0.5) * 130;
          }
          attr.setXY(i, x, y);
        }
        attr.needsUpdate = true;
      }

      // Subtle crowd bounce (explodes during goals!)
      this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.32);
      const amp = 0.08 + this.crowdExcitement * 0.55;
      const spd = 2.6 + this.crowdExcitement * 7.5;
      // Update a subset each frame for silky 60 FPS even on mobile
      const step = this.quality === 'high' ? 1 : 2;
      const start = Math.floor(this.time * 60) % step;
      for (let i = start; i < this.crowdData.length; i += step) {
        const d = this.crowdData[i];
        this.crowdDummy.position.set(d.x, d.y + Math.abs(Math.sin(this.time * spd + d.phase)) * amp, d.z);
        this.crowdDummy.rotation.set(0, d.ry, 0);
        this.crowdDummy.scale.set(d.sx, d.sy, d.sz);
        this.crowdDummy.updateMatrix();
        this.crowd.setMatrixAt(i, this.crowdDummy.matrix);
      }
      this.crowd.instanceMatrix.needsUpdate = true;
    }

    updateCamera(dt, mode, targetPos, focusPlayer, attackDir) {
      const wantPos = new THREE.Vector3();
      const wantLook = new THREE.Vector3();
      const bx = targetPos.x;
      const bz = targetPos.z;
      const clampedX = Math.max(-36, Math.min(36, bx * 0.84));
      const clampedZ = Math.max(-16, Math.min(18, bz * 0.45));

      if (mode === 'menu') {
        const a = this.time * 0.14;
        wantPos.set(Math.cos(a) * 58, 25 + Math.sin(a * 0.7) * 4, Math.sin(a) * 46);
        wantLook.set(0, 1.5, 0);
      } else if (mode === 'goal' && focusPlayer) {
        wantPos.set(focusPlayer.x - attackDir * 11, 5.2, focusPlayer.z + 12);
        wantLook.set(focusPlayer.x, 1.4, focusPlayer.z);
      } else if (this.cameraMode === 'broadcast') {
        // Classic PES wide broadcast side camera
        wantPos.set(clampedX, 24.5, 42.5 + clampedZ * 0.55);
        wantLook.set(bx * 0.88, 0.5, bz * 0.52);
      } else if (this.cameraMode === 'dynamic') {
        // Tighter, punchier action angle
        wantPos.set(bx * 0.92, 16.5, bz * 0.55 + 28.5);
        wantLook.set(bx + attackDir * 2.5, 0.8, bz * 0.68);
      } else if (this.cameraMode === 'pro') {
        // Behind-the-attacking-team cinematic view
        wantPos.set(bx - attackDir * 22, 11.5, bz * 0.72);
        wantLook.set(bx + attackDir * 14, 1.0, bz * 0.42);
      } else {
        // Tactical high top-down
        wantPos.set(bx * 0.45, 52, 19 + bz * 0.25);
        wantLook.set(bx * 0.48, 0, bz * 0.3);
      }

      const lerp = Math.min(1, dt * (mode === 'menu' ? 2.5 : 4.2));
      this.camPos.lerp(wantPos, lerp);
      this.camLook.lerp(wantLook, lerp);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    }

    syncBall(ball) {
      this.ballMesh.position.set(ball.pos.x, ball.pos.y, ball.pos.z);
      // Roll ball visually according to velocity & spin
      this.ballMesh.rotation.z -= ball.vel.x * 0.05;
      this.ballMesh.rotation.x += ball.vel.z * 0.05;
      this.ballMesh.rotation.y += ball.spin * 0.08;

      this.ballShadow.position.set(ball.pos.x, 0.035, ball.pos.z);
      const s = Math.max(0.45, 1.0 - ball.pos.y * 0.065);
      this.ballShadow.scale.set(s, s, 1);
      this.ballShadow.material.opacity = Math.max(0.12, 0.44 - ball.pos.y * 0.03);
    }

    resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    render() {
      this.renderer.render(this.scene, this.camera);
    }
  }

  window.VF.StadiumRenderer = StadiumRenderer;
})();
