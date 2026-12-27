// Realistic Sculpted 3D Footballer Mesh & Procedural Skeletal Animation System
// Features: tapered athletic torso, collar, crest & back number, neck, sculpted face
// (eyes, brows, nose, ears), varied hairstyles, rounded muscular limbs, socks with fold,
// shin-guard contour, modern sculpted boots, GK gloves, captain armband & smooth damping.
(function () {
  window.VF = window.VF || {};

  const jerseyTexCache = new Map();
  const BOOT_COLORS = ['#0f172a', '#f8fafc', '#ef4444', '#22c55e', '#f59e0b', '#06b6d4', '#ec4899'];

  function makeJerseyTexture(primary, secondary, pattern, num, isBack) {
    const key = `${primary}_${secondary}_${pattern}_${num}_${isBack ? 'B' : 'F'}`;
    if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle woven fabric micro-grain & athletic contour shading
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    if (pattern === 'stripes') {
      ctx.fillStyle = secondary;
      for (let x = 14; x < 256; x += 52) ctx.fillRect(x, 0, 22, 256);
    } else if (pattern === 'hoops') {
      ctx.fillStyle = secondary;
      for (let y = 26; y < 256; y += 56) ctx.fillRect(0, y, 256, 22);
    } else if (pattern === 'sash') {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 44;
      ctx.beginPath(); ctx.moveTo(-10, 235); ctx.lineTo(266, 25); ctx.stroke();
    } else if (pattern === 'split') {
      ctx.fillStyle = secondary;
      ctx.fillRect(128, 0, 128, 256);
    }

    // Subtle side athletic mesh panel seams
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, 0, 18, 256);
    ctx.fillRect(238, 0, 18, 256);

    // Crisp collar trim at top
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 0, 256, 16);

    // Subtle jersey hem
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 240, 256, 16);

    const isLight = ['#f59e0b', '#38bdf8', '#fef3c7', '#f8fafc', '#fde047'].includes(primary.toLowerCase());
    const ink = isLight ? '#0f172a' : '#ffffff';

    // Chest crest badge (on front half centered at x=128) & sleek shirt sponsor bar
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(88, 62, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle sponsor wordmark on front chest (clean real-kit look; back number uses crisp decal)
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.80)' : 'rgba(255,255,255,0.88)';
    ctx.font = '900 18px system-ui, Segoe UI, Arial';
    ctx.textAlign = 'center';
    ctx.fillText('AGAGA', 128, 126);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    jerseyTexCache.set(key, tex);
    return tex;
  }

  // Dedicated back-plate number decal for crystal-clear PES broadcast readability
  function makeNumberBadgeTexture(primary, num) {
    const key = `num_${primary}_${num}`;
    if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    const isLight = ['#f59e0b', '#38bdf8', '#fef3c7', '#f8fafc', '#fde047'].includes(primary.toLowerCase());
    ctx.font = '900 84px system-ui, Segoe UI, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.75)';
    ctx.strokeText(String(num), 64, 66);
    ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
    ctx.fillText(String(num), 64, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    jerseyTexCache.set(key, tex);
    return tex;
  }

  function makeClubCrestPatch(primary, secondary) {
    const key = `crest_${primary}_${secondary}`;
    if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.lineTo(56, 16);
    ctx.lineTo(52, 42);
    ctx.lineTo(32, 58);
    ctx.lineTo(12, 42);
    ctx.lineTo(8, 16);
    ctx.closePath();
    ctx.fillStyle = secondary;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = primary;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(32, 30, 8, 0, Math.PI * 2);
    ctx.fillStyle = primary;
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    jerseyTexCache.set(key, tex);
    return tex;
  }

  function buildHair(hairMat, styleIdx) {
    const g = new THREE.Group();
    const mode = styleIdx % 5;
    if (mode === 0) {
      // Classic short athletic crop + subtle fade
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      cap.position.set(0, 0.022, -0.012);
      cap.scale.set(0.98, 0.96, 1.04);
      g.add(cap);
    } else if (mode === 1) {
      // Modern textured quiff / swept-up front
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
      cap.position.set(0, 0.02, -0.01);
      g.add(cap);
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), hairMat);
      quiff.scale.set(1.05, 0.65, 1.25);
      quiff.position.set(0, 0.135, 0.045);
      quiff.rotation.x = -0.25;
      g.add(quiff);
    } else if (mode === 2) {
      // Full curly / afro volume
      const main = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), hairMat);
      main.position.set(0, 0.055, -0.02);
      main.scale.set(1.05, 0.96, 1.04);
      g.add(main);
    } else if (mode === 3) {
      // Clean buzz cut
      const buzz = new THREE.Mesh(new THREE.SphereGeometry(0.141, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.50), hairMat);
      buzz.position.set(0, 0.018, -0.01);
      g.add(buzz);
    } else {
      // Swept medium-long backflow hair
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      cap.position.set(0, 0.022, -0.012);
      g.add(cap);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.11), hairMat);
      back.position.set(0, 0.0, -0.105);
      back.rotation.x = 0.22;
      g.add(back);
    }
    return g;
  }

  class PlayerRig {
    constructor(club, playerData, isGK) {
      this.group = new THREE.Group();
      this.bodyPivot = new THREE.Group();
      this.group.add(this.bodyPivot);

      const h = (playerData.height || 1) * 1.03;
      this.bodyPivot.scale.set(h, h, h);

      const skinMat = new THREE.MeshStandardMaterial({ color: playerData.skin, roughness: 0.58, metalness: 0.04 });
      const hairMat = new THREE.MeshStandardMaterial({ color: playerData.hair, roughness: 0.82 });
      const jerseyColor = isGK ? club.gkColor : club.primary;
      const jerseyTex = makeJerseyTexture(jerseyColor, club.secondary, isGK ? 'solid' : club.pattern, playerData.num, false);

      const shirtMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.58, metalness: 0.04 });
      const sleeveMat = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.60, metalness: 0.04 });
      const trimMat = new THREE.MeshStandardMaterial({ color: club.secondary, roughness: 0.55 });
      const shortMat = new THREE.MeshStandardMaterial({ color: isGK ? '#0f172a' : club.shorts, roughness: 0.68 });
      const sockMat = new THREE.MeshStandardMaterial({ color: isGK ? club.gkColor : club.socks, roughness: 0.66 });
      const bootHex = isGK ? '#facc15' : BOOT_COLORS[(playerData.num * 3) % BOOT_COLORS.length];
      const bootMat = new THREE.MeshStandardMaterial({ color: bootHex, roughness: 0.34, metalness: 0.22 });
      const soleMat = new THREE.MeshStandardMaterial({ color: '#0b1018', roughness: 0.85 });
      const gloveMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.48 });
      const glovePalmMat = new THREE.MeshStandardMaterial({ color: club.primary, roughness: 0.62 });

      // Grounded soft contact shadow
      const shGeo = new THREE.CircleGeometry(0.48, 16);
      const shMat = new THREE.MeshBasicMaterial({ color: 0x051408, transparent: true, opacity: 0.36, depthWrite: false });
      const sh = new THREE.Mesh(shGeo, shMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.025;
      this.group.add(sh);

      // ---- Torso (Athletic V-Taper) ----
      this.torso = new THREE.Group();
      this.torso.position.y = 0.94;
      this.bodyPivot.add(this.torso);

      // Sculpted upper chest (wider shoulders tapering smoothly to waist)
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.168, 0.52, 14), shirtMat);
      chest.scale.set(1.16, 1.0, 0.72);
      chest.position.y = 0.30;
      chest.castShadow = true;
      this.torso.add(chest);

      // Smooth shoulder bridge cap
      const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), sleeveMat);
      shoulders.scale.set(1.26, 0.42, 0.68);
      shoulders.position.y = 0.51;
      this.torso.add(shoulders);

      // Jersey collar ring
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 6, 14), trimMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.565;
      this.torso.add(collar);

      // Crisp Front Crest patch
      const crestPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(0.085, 0.085),
        new THREE.MeshBasicMaterial({ map: makeClubCrestPatch(jerseyColor, club.secondary), transparent: true })
      );
      crestPatch.position.set(0.095, 0.41, 0.156);
      this.torso.add(crestPatch);

      // Crisp Back Number Decal
      const numPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.25, 0.25),
        new THREE.MeshBasicMaterial({ map: makeNumberBadgeTexture(jerseyColor, playerData.num), transparent: true })
      );
      numPlane.position.set(0, 0.33, -0.156);
      numPlane.rotation.y = Math.PI;
      this.torso.add(numPlane);

      // Pelvis / Shorts hip block
      const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.184, 0.22, 12), shortMat);
      pelvis.scale.set(1.12, 1.0, 0.78);
      pelvis.position.y = -0.02;
      pelvis.castShadow = true;
      this.torso.add(pelvis);

      // ---- Neck & Realistic Sculpted Head ----
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.11, 10), skinMat);
      neck.position.y = 0.60;
      this.torso.add(neck);

      this.head = new THREE.Group();
      this.head.position.y = 0.745;

      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.138, 16, 14), skinMat);
      skull.scale.set(0.92, 1.08, 0.98);
      skull.castShadow = true;
      this.head.add(skull);

      // Ears
      const earGeo = new THREE.SphereGeometry(0.026, 6, 6);
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.scale.set(0.6, 1.15, 0.8);
        ear.position.set(side * 0.126, -0.005, -0.008);
        this.head.add(ear);
      });

      // Nose bridge
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.055, 6), skinMat);
      nose.rotation.x = Math.PI * 0.42;
      nose.position.set(0, -0.012, 0.132);
      this.head.add(nose);

      // Eyes & eyebrows
      const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), scleraMat);
        eye.position.set(side * 0.046, 0.018, 0.118);
        this.head.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), pupilMat);
        pupil.position.set(side * 0.046, 0.018, 0.131);
        this.head.add(pupil);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.012), hairMat);
        brow.position.set(side * 0.046, 0.045, 0.121);
        this.head.add(brow);
      });

      // Varied 3D Hairstyles
      this.head.add(buildHair(hairMat, playerData.num + (playerData.pos.charCodeAt(0) || 0)));
      this.torso.add(this.head);

      // ---- Sculpted Arms (Shoulder + Sleeve + Forearm + Hand / GK Glove) ----
      const isCaptain = !!playerData.isCaptain || playerData.num === 10 || playerData.num === 4;
      const buildArm = (side) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.258, 0.495, 0);

        // Rounded shoulder deltoid cap
        const delt = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), sleeveMat);
        shoulder.add(delt);

        // Upper arm sleeve
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.21, 10), sleeveMat);
        sleeve.position.y = -0.105;
        sleeve.castShadow = true;
        shoulder.add(sleeve);

        // Sleeve trim band
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.058, 0.025, 10), trimMat);
        band.position.y = -0.20;
        shoulder.add(band);

        // Captain armband on left upper arm!
        if (side === -1 && isCaptain && !isGK) {
          const armBand = new THREE.Mesh(
            new THREE.CylinderGeometry(0.066, 0.062, 0.045, 10),
            new THREE.MeshBasicMaterial({ color: 0xfacc15 })
          );
          armBand.position.y = -0.14;
          shoulder.add(armBand);
        }

        // Exposed bicep-to-elbow joint
        const elbow = new THREE.Group();
        elbow.position.y = -0.24;
        const elbBall = new THREE.Mesh(new THREE.SphereGeometry(0.050, 8, 8), skinMat);
        elbow.add(elbBall);

        // Tapered forearm
        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.038, 0.23, 10), isGK ? gloveMat : skinMat);
        fore.position.y = -0.115;
        fore.castShadow = true;
        elbow.add(fore);

        if (isGK) {
          const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), glovePalmMat);
          cuff.position.y = -0.22;
          elbow.add(cuff);
          const glove = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), gloveMat);
          glove.scale.set(0.75, 1.18, 1.0);
          glove.position.y = -0.275;
          elbow.add(glove);
        } else {
          const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), skinMat);
          hand.scale.set(0.72, 1.12, 0.92);
          hand.position.y = -0.25;
          elbow.add(hand);
        }

        shoulder.add(elbow);
        this.torso.add(shoulder);
        return { shoulder, elbow };
      };
      this.armL = buildArm(-1);
      this.armR = buildArm(1);

      // ---- Sculpted Athletic Legs (Shorts Cuff + Muscular Thigh + Knee + Sock + Boot) ----
      const buildLeg = (side) => {
        const hip = new THREE.Group();
        hip.position.set(side * 0.105, 0.89, 0);

        // Short leg cuff
        const shortCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.090, 0.17, 12), shortMat);
        shortCuff.position.y = -0.07;
        shortCuff.castShadow = true;
        hip.add(shortCuff);

        // Muscular tapered thigh
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.064, 0.28, 12), skinMat);
        thigh.position.y = -0.25;
        thigh.castShadow = true;
        hip.add(thigh);

        // Knee pivot
        const knee = new THREE.Group();
        knee.position.y = -0.395;
        const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.060, 10, 8), skinMat);
        knee.add(kneeCap);

        // High sock cuff fold
        const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.063, 0.045, 12), trimMat);
        fold.position.y = -0.045;
        knee.add(fold);

        // Tapered calf / shin (slightly wider mid-calf for realistic footballer silhouette!)
        const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.044, 0.36, 12), sockMat);
        calf.position.y = -0.22;
        calf.castShadow = true;
        knee.add(calf);

        // Ankle ball
        const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), sockMat);
        ankle.position.y = -0.40;
        knee.add(ankle);

        // Modern Sculpted Football Boot (Heel + Tapered Toe + Studded Sole)
        const bootGroup = new THREE.Group();
        bootGroup.position.set(0, -0.445, 0.045);

        const heel = new THREE.Mesh(new THREE.SphereGeometry(0.050, 10, 8), bootMat);
        heel.scale.set(0.95, 0.85, 1.15);
        heel.position.set(0, 0.015, -0.045);
        bootGroup.add(heel);

        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.050, 10, 8), bootMat);
        toe.scale.set(0.92, 0.65, 1.85);
        toe.position.set(0, 0.0, 0.045);
        bootGroup.add(toe);

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.018, 0.245), soleMat);
        sole.position.set(0, -0.025, 0.02);
        bootGroup.add(sole);

        knee.add(bootGroup);
        hip.add(knee);
        this.bodyPivot.add(hip);
        return { hip, knee };
      };
      this.legL = buildLeg(-1);
      this.legR = buildLeg(1);

      this.stridePhase = Math.random() * Math.PI * 2;
      this.isGK = isGK;
      // Smooth damped pose state
      this.pose = {
        pivotY: 0, pivotRotX: 0, pivotRotZ: 0, torsoRotX: 0, torsoRotZ: 0, headRotX: 0,
        lHip: 0, rHip: 0, lKnee: 0, rKnee: 0,
        lArmX: 0, rArmX: 0, lArmZ: 0.14, rArmZ: -0.14, lElb: -0.25, rElb: -0.25
      };
      this.prevFacing = 0;
      this.turnBank = 0;
    }

    updateAnimation(p, dt) {
      this.group.position.set(p.x, 0, p.z);
      this.group.rotation.y = p.facing;

      // Measure angular turn rate for realistic lean/bank into sharp turns
      let df = p.facing - this.prevFacing;
      while (df > Math.PI) df -= Math.PI * 2;
      while (df < -Math.PI) df += Math.PI * 2;
      this.prevFacing = p.facing;
      const wantBank = Math.max(-0.26, Math.min(0.26, (df / Math.max(0.01, dt)) * 0.045));
      this.turnBank += (wantBank - this.turnBank) * Math.min(1, dt * 8);

      const speed = Math.hypot(p.vx, p.vz);
      const t = performance.now() * 0.001;

      const target = {
        pivotY: 0, pivotRotX: 0, pivotRotZ: 0, torsoRotX: 0, torsoRotZ: 0, headRotX: 0,
        lHip: 0, rHip: 0, lKnee: 0.06, rKnee: 0.06,
        lArmX: 0, rArmX: 0, lArmZ: 0.14, rArmZ: -0.14, lElb: -0.22, rElb: -0.22
      };

      if (p.anim === 'highdive' && p.animTimer > 0) {
        // Dramatic top-corner goalkeeper leap & full fingertip stretch!
        const dir = p.diveDir || 1;
        const arc = Math.sin((p.animTimer / 0.56) * Math.PI);
        target.pivotY = 0.85 + arc * 0.85;
        target.pivotRotZ = dir * 1.18;
        target.lArmX = -2.85; target.rArmX = -2.75;
        target.lArmZ = 0.30; target.rArmZ = -0.20;
        target.lElb = -0.05; target.rElb = -0.05;
        target.lHip = 0.15; target.rHip = -0.18;
        target.lKnee = 0.48; target.rKnee = 0.25;
      } else if (p.anim === 'dive' && p.animTimer > 0) {
        // Low grass-skimming goalkeeper save stretch
        const dir = p.diveDir || 1;
        const arc = Math.sin((p.animTimer / 0.50) * Math.PI);
        target.pivotY = 0.32 + arc * 0.26;
        target.pivotRotZ = dir * 1.48;
        target.lArmX = -2.65; target.rArmX = -2.65;
        target.lArmZ = 0.22; target.rArmZ = -0.22;
        target.lElb = -0.06; target.rElb = -0.06;
        target.lKnee = 0.32; target.rKnee = 0.16;
      } else if (p.anim === 'punch' && p.animTimer > 0) {
        // Goalkeeper leaping two-fist aerial punch clearance
        const arc = Math.sin((p.animTimer / 0.42) * Math.PI);
        target.pivotY = 0.15 + arc * 0.92;
        target.torsoRotX = -0.18;
        target.rArmX = -2.7; target.rElb = -0.25;
        target.lArmX = -1.6; target.lElb = -0.8;
        target.lKnee = 0.65; target.rKnee = 0.35;
      } else if (p.anim === 'catch' && p.animTimer > 0) {
        // Goalkeeper secure chest cradle holding the ball
        target.torsoRotX = 0.16;
        target.lArmX = -1.05; target.rArmX = -1.05;
        target.lArmZ = -0.22; target.rArmZ = 0.22;
        target.lElb = -1.35; target.rElb = -1.35;
        target.lKnee = 0.22; target.rKnee = 0.22;
      } else if (p.anim === 'punt' && p.animTimer > 0) {
        // Goalkeeper dramatic drop-kick distribution
        const k = 1 - p.animTimer / 0.38;
        const swing = k < 0.38 ? (-k / 0.38) * 0.95 : (-0.95 + ((k - 0.38) / 0.62) * 2.25);
        target.pivotY = k > 0.45 ? 0.14 : 0;
        target.rHip = swing;
        target.rKnee = k < 0.38 ? 0.85 : 0.08;
        target.lHip = -0.18; target.lKnee = 0.15;
        target.torsoRotX = k < 0.38 ? 0.12 : -0.22;
        target.lArmX = -0.9; target.rArmX = 0.55;
        target.lArmZ = 0.65; target.rArmZ = -0.55;
      } else if (p.anim === 'gkcommand' && p.animTimer > 0) {
        // GK waving & organizing the defensive line
        const w = Math.sin(t * 14);
        target.torsoRotX = 0.08;
        target.rArmX = -2.0 + w * 0.35; target.rArmZ = -0.35; target.rElb = -0.25;
        target.lArmX = -1.3; target.lArmZ = 0.45; target.lElb = -0.45;
      } else if (p.anim === 'header' && p.animTimer > 0) {
        // Athletic leaping aerial header!
        const arc = Math.sin((p.animTimer / 0.42) * Math.PI);
        target.pivotY = arc * 0.95;
        target.torsoRotX = p.animTimer > 0.22 ? -0.32 : 0.42;
        target.headRotX = p.animTimer > 0.22 ? -0.35 : 0.48;
        target.lArmX = -0.6; target.rArmX = -0.6;
        target.lArmZ = 0.72; target.rArmZ = -0.72;
        target.lKnee = 0.75; target.rKnee = 0.55;
      } else if (p.anim === 'windup') {
        // Dramatic shot/lob power-charge windup hold!
        target.rHip = -0.82; target.rKnee = 1.05;
        target.lHip = 0.18; target.lKnee = 0.26;
        target.torsoRotX = -0.14; target.torsoRotZ = -0.10;
        target.lArmX = -0.75; target.lArmZ = 0.65; target.lElb = -0.4;
        target.rArmX = 0.42; target.rArmZ = -0.42; target.rElb = -0.5;
      } else if (p.anim === 'tackle' && p.animTimer > 0) {
        target.pivotY = 0.22;
        target.pivotRotX = -1.24;
        target.rHip = -0.94; target.rKnee = 0.08;
        target.lHip = 0.25; target.lKnee = 1.32;
        target.lArmZ = 0.94; target.rArmZ = -0.94;
        target.lElb = -0.4; target.rElb = -0.4;
      } else if (p.anim === 'celebrate') {
        this.stridePhase += dt * 11.8;
        const s = Math.sin(this.stridePhase);
        target.pivotY = Math.abs(Math.sin(t * 9 + p.id)) * 0.30;
        target.lHip = s * 0.68; target.rHip = -s * 0.68;
        target.lKnee = Math.max(0.08, -s * 0.72); target.rKnee = Math.max(0.08, s * 0.72);
        target.lArmX = -2.55 + Math.sin(t * 14) * 0.22;
        target.rArmX = -2.55 - Math.sin(t * 14) * 0.22;
        target.lArmZ = 0.44; target.rArmZ = -0.44;
        target.lElb = -0.22; target.rElb = -0.22;
        target.torsoRotX = -0.14;
      } else if (p.anim === 'sad') {
        // Frustrated hands-on-head reaction after conceding a goal!
        if (this.isGK) {
          target.pivotY = -0.22;
          target.torsoRotX = 0.55;
          target.lKnee = 1.05; target.rKnee = 1.05;
          target.lHip = -0.65; target.rHip = -0.65;
          target.lArmX = -0.8; target.rArmX = -0.8;
        } else {
          target.torsoRotX = 0.28;
          target.headRotX = 0.42;
          target.lArmX = -2.25; target.rArmX = -2.25;
          target.lArmZ = -0.28; target.rArmZ = 0.28;
          target.lElb = -1.65; target.rElb = -1.65;
        }
      } else if (p.anim === 'kick' && p.animTimer > 0) {
        const k = 1 - p.animTimer / 0.28;
        const swing = k < 0.35 ? (-k / 0.35) * 1.15 : (-1.15 + ((k - 0.35) / 0.65) * 2.25);
        target.rHip = swing;
        target.rKnee = k < 0.35 ? 1.02 : 0.10;
        target.lHip = -0.24; target.lKnee = 0.24;
        target.torsoRotX = k < 0.35 ? -0.16 : 0.30;
        target.lArmX = -0.68; target.rArmX = 0.52;
        target.lArmZ = 0.52; target.rArmZ = -0.45;
        target.lElb = -0.58; target.rElb = -0.45;
      } else if (speed > 0.35) {
        const isSprint = speed > 8.6;
        const freq = isSprint ? 15.8 : 10.4 + speed * 0.46;
        this.stridePhase += dt * freq;
        const s = Math.sin(this.stridePhase);
        const amp = Math.min(1.08, 0.34 + speed * 0.068);
        const dribbleMult = p.hasBall ? 0.80 : 1.0;

        target.lHip = s * amp * dribbleMult;
        target.rHip = -s * amp * dribbleMult;
        target.lKnee = Math.max(0.08, -Math.cos(this.stridePhase) * 0.94 * (amp / 0.92));
        target.rKnee = Math.max(0.08, Math.cos(this.stridePhase) * 0.94 * (amp / 0.92));

        // Skillful subtle step-over torso sway when dribbling fast
        target.torsoRotZ = (p.hasBall ? Math.sin(this.stridePhase * 0.5) * 0.08 : 0) + this.turnBank;
        target.lArmX = -s * amp * 0.74;
        target.rArmX = s * amp * 0.74;
        target.lElb = isSprint ? -1.18 : -0.70;
        target.rElb = isSprint ? -1.18 : -0.70;
        target.lArmZ = p.hasBall ? 0.38 : 0.18;
        target.rArmZ = p.hasBall ? -0.38 : -0.18;

        target.torsoRotX = isSprint ? 0.28 : p.hasBall ? 0.18 : 0.11;
        target.pivotY = Math.abs(Math.sin(this.stridePhase)) * (isSprint ? 0.092 : 0.044);
        target.headRotX = p.hasBall ? 0.18 : -0.06;
      } else {
        const breath = Math.sin(t * 2.6 + p.id) * 0.028;
        if (this.isGK) {
          // Active goalkeeper bounce-step crouch ready to spring either side!
          const bounce = Math.abs(Math.sin(t * 4.4)) * 0.04;
          target.pivotY = -0.09 + bounce;
          target.torsoRotX = 0.25 + breath;
          target.torsoRotZ = Math.sin(t * 2.2) * 0.04;
          target.lKnee = 0.48; target.rKnee = 0.48;
          target.lHip = -0.26; target.rHip = -0.26;
          target.lArmX = -0.68; target.rArmX = -0.68;
          target.lArmZ = 0.52; target.rArmZ = -0.52;
          target.lElb = -0.82; target.rElb = -0.82;
        } else {
          target.torsoRotX = breath;
          target.lArmZ = 0.15 + breath * 0.6;
          target.rArmZ = -0.15 - breath * 0.6;
          target.lElb = -0.28; target.rElb = -0.28;
        }
      }

      const fastAnim = ['kick', 'dive', 'highdive', 'tackle', 'header', 'punch', 'punt'].includes(p.anim);
      const blend = Math.min(1, dt * (fastAnim ? 22 : 14));
      const P = this.pose;
      for (const k in target) {
        P[k] += (target[k] - P[k]) * blend;
      }

      this.bodyPivot.position.y = P.pivotY;
      this.bodyPivot.rotation.x = P.pivotRotX;
      this.bodyPivot.rotation.z = P.pivotRotZ;
      this.torso.rotation.x = P.torsoRotX;
      this.torso.rotation.z = P.torsoRotZ;
      this.head.rotation.x = P.headRotX;

      this.legL.hip.rotation.x = P.lHip;
      this.legR.hip.rotation.x = P.rHip;
      this.legL.knee.rotation.x = P.lKnee;
      this.legR.knee.rotation.x = P.rKnee;

      this.armL.shoulder.rotation.x = P.lArmX;
      this.armR.shoulder.rotation.x = P.rArmX;
      this.armL.shoulder.rotation.z = P.lArmZ;
      this.armR.shoulder.rotation.z = P.rArmZ;
      this.armL.elbow.rotation.x = P.lElb;
      this.armR.elbow.rotation.x = P.rElb;
    }
  }

  window.VF.PlayerRig = PlayerRig;
})();
