/* Scene A: a radio array at night under the real sky over IIT Kanpur.
   Star and Milky Way positions are computed for the moment the page loads;
   the dishes track a known FRB that is above the horizon right now. */
(function () {
  "use strict";
  const W = window.W, AP = window.AP;
  const D = Math.PI / 180;
  const mod = (x, m) => ((x % m) + m) % m;
  const dir = (alt, az) => new THREE.Vector3(Math.sin(az * D) * Math.cos(alt * D), Math.sin(alt * D), -Math.cos(az * D) * Math.cos(alt * D));

  W.buildObservatory = function () {
    const M = AP.skyMath;
    const rand = AP.rng(1967);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x03050b);
    scene.fog = new THREE.FogExp2(0x0c1226, 0.0011);

    /* ---------------------------------------------- the sky, right now */
    const jd = M.julian(Date.now());
    const lst = mod(M.gmst(jd) + M.LON, 360);
    const hz = (raDeg, decDeg) => M.horiz(raDeg, decDeg, lst);

    // pick a repeater or famous burst that is up, ideally ~38 degrees high
    let target = null;
    AP.SKY.frbs.forEach(([name, ra, dec, dm]) => {
      const [alt, az] = hz(ra * 15, dec);
      if (alt < 14) return;
      const score = Math.abs(alt - 38) + (alt > 64 ? 40 : 0);
      if (!target || score < target.score) target = { name, alt, az, dm, score };
    });
    if (!target) target = { name: null, alt: 40, az: 150, dm: 557 };
    const tDir = dir(target.alt, target.az);
    const viewAz = target.az - 12;
    const pitch = Math.min(32, Math.max(13, target.alt - 18));
    const fwd = new THREE.Vector3(Math.sin(viewAz * D), 0, -Math.cos(viewAz * D));
    const right = new THREE.Vector3(Math.cos(viewAz * D), 0, Math.sin(viewAz * D));
    const UP = new THREE.Vector3(0, 1, 0);
    const C = new THREE.Vector3(0, 2.4, 0);

    // dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1500, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTop: { value: new THREE.Color(0x020309) }, uHor: { value: new THREE.Color(0x111a36) }, uGlow: { value: new THREE.Color(0x1e3150) } },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uHor, uGlow;
          void main(){ float h = vDir.y; vec3 c = mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.42));
          c += uGlow * exp(-max(h, 0.0) * 11.0) * 0.55; if (h < 0.0) c = uHor * 0.55; gl_FragColor = vec4(c, 1.0); }`,
      })
    );
    scene.add(dome);

    const STARCOL = { b: [0.78, 0.86, 1.0], w: [1, 0.97, 0.92], y: [1, 0.9, 0.72], r: [1, 0.74, 0.56] };
    // catalogue stars + faint random stars
    const NF = W.isMobile ? 2600 : 6500;
    const cat = AP.SKY.stars.filter((s) => hz(s[1] * 15, s[2])[0] > -4);
    const nS = cat.length + NF;
    const sp = new Float32Array(nS * 3), sc = new Float32Array(nS * 3), ss = new Float32Array(nS);
    let k = 0;
    cat.forEach(([, ra, dec, mag, cl]) => {
      const [alt, az] = hz(ra * 15, dec);
      const v = dir(alt, az).multiplyScalar(1300);
      sp.set([v.x, v.y, v.z], k * 3);
      const c = STARCOL[cl] || STARCOL.w;
      const b = Math.min(1, 1.15 - mag * 0.12);
      sc.set([c[0] * b, c[1] * b, c[2] * b], k * 3);
      ss[k] = Math.min(7.5, Math.max(1.6, 6.0 - 1.15 * mag));
      k++;
    });
    for (let i = 0; i < NF; i++) {
      const z = rand() * 2 - 1, ph = rand() * 2 * Math.PI, s2 = Math.sqrt(1 - z * z);
      sp.set([1300 * s2 * Math.cos(ph), 1300 * z, 1300 * s2 * Math.sin(ph)], k * 3);
      const m = Math.pow(rand(), 2.2);
      const t = rand();
      const c = t < 0.25 ? STARCOL.b : t < 0.75 ? STARCOL.w : t < 0.92 ? STARCOL.y : STARCOL.r;
      const b = 0.25 + 0.55 * m;
      sc.set([c[0] * b, c[1] * b, c[2] * b], k * 3);
      ss[k] = 0.9 + 1.5 * m;
      k++;
    }
    const stars = W.makePoints(sp, sc, ss, null, { fixed: true, twinkle: 0.28 });
    scene.add(stars);

    // Milky Way band, placed with the real Galactic coordinate transform
    const NMW = W.isMobile ? 16000 : 46000;
    const mp = new Float32Array(NMW * 3), mc = new Float32Array(NMW * 3), ms = new Float32Array(NMW);
    let n = 0, guard = 0;
    while (n < NMW && guard++ < NMW * 8) {
      const l = rand() * 360, lw = mod(l + 180, 360) - 180;
      const sig = 3.2 + 3.0 * (1 - Math.exp(-(lw * lw) / 3600));
      const b = (rand() < 0.5 ? -1 : 1) * -Math.log(1 - rand() * 0.999) * sig * 0.8;
      let w = 0.32 + Math.exp(-(lw * lw) / 2000) + 0.5 * Math.exp(-((lw - 27) * (lw - 27) + (b + 3) * (b + 3) * 6) / 40);
      if (lw > 5 && lw < 75 && b > -1.6 && b < 3.0) w *= 0.25; // the Great Rift
      if (rand() > w / 1.9) continue;
      const [ra, dec] = M.fromGal(l, b);
      const [alt, az] = hz(ra, dec);
      if (alt < -3) continue;
      const v = dir(alt, az).multiplyScalar(1250);
      mp.set([v.x, v.y, v.z], n * 3);
      const warm = Math.exp(-(lw * lw) / 1500);
      const a = 0.13 + 0.12 * rand();
      mc.set([(0.72 + 0.28 * warm) * a, (0.78 + 0.12 * warm) * a, (1.0 - 0.25 * warm) * a], n * 3);
      ms[n] = 1.1 + 1.4 * rand() * rand();
      n++;
    }
    const mw = W.makePoints(mp.subarray(0, n * 3), mc.subarray(0, n * 3), ms.subarray(0, n), null, { fixed: true });
    scene.add(mw);
    // soft glow blobs along the band
    const NB = W.isMobile ? 500 : 1400;
    const bp = new Float32Array(NB * 3), bc = new Float32Array(NB * 3), bs = new Float32Array(NB);
    let nb = 0;
    for (let i = 0; i < NB * 4 && nb < NB; i++) {
      const l = rand() * 360, lw = mod(l + 180, 360) - 180;
      const b = (rand() - 0.5) * 9;
      if (rand() > 0.3 + Math.exp(-(lw * lw) / 2500)) continue;
      const [ra, dec] = M.fromGal(l, b);
      const [alt, az] = hz(ra, dec);
      if (alt < -2) continue;
      const v = dir(alt, az).multiplyScalar(1240);
      bp.set([v.x, v.y, v.z], nb * 3);
      const a = 0.022 + 0.02 * Math.exp(-(lw * lw) / 2500);
      bc.set([0.75 * a, 0.8 * a, 1.0 * a], nb * 3);
      bs[nb] = 26 + 30 * rand();
      nb++;
    }
    scene.add(W.makePoints(bp.subarray(0, nb * 3), bc.subarray(0, nb * 3), bs.subarray(0, nb), null, { fixed: true }));

    /* --------------------------------------------- ground, hills, light */
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ color: 0x0a0d14 }));
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const noise = AP.makeNoise3(11);
    const HN = 360, hillPos = [], hillCol = [];
    for (let i = 0; i <= HN; i++) {
      const a = (i / HN) * 2 * Math.PI;
      const r = 1150;
      const h = 14 + 52 * Math.max(0, noise.fbm(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0.5, 4) + 0.35);
      hillPos.push(r * Math.cos(a), 0, r * Math.sin(a), r * Math.cos(a), h, r * Math.sin(a));
      hillCol.push(0.02, 0.025, 0.04, 0.05, 0.065, 0.11);
    }
    const hillIdx = [];
    for (let i = 0; i < HN; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      hillIdx.push(a, c, b, b, c, d);
    }
    const hg = new THREE.BufferGeometry();
    hg.setAttribute("position", new THREE.Float32BufferAttribute(hillPos, 3));
    hg.setAttribute("color", new THREE.Float32BufferAttribute(hillCol, 3));
    hg.setIndex(hillIdx);
    scene.add(new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })));

    scene.add(new THREE.HemisphereLight(0x34446e, 0x030306, 0.6));
    const moon = new THREE.DirectionalLight(0xa9bcff, 1.15);
    moon.position.copy(C).addScaledVector(fwd, 420).addScaledVector(right, -180).addScaledVector(UP, 260);
    scene.add(moon);
    const fill = new THREE.DirectionalLight(0x4a5a80, 0.3);
    fill.position.copy(C).addScaledVector(fwd, -200).addScaledVector(UP, 60);
    scene.add(fill);

    /* ------------------------------------------------------- the dishes */
    const dishMat = new THREE.MeshStandardMaterial({ color: 0xc9d1dc, metalness: 0.25, roughness: 0.5, side: THREE.DoubleSide });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a4252, metalness: 0.45, roughness: 0.6 });
    const ribMat = new THREE.LineBasicMaterial({ color: 0x9fb2cc, transparent: true, opacity: 0.28 });
    const R = 6, F = 0.42 * 2 * R, V0 = 0.6;
    const prof = [];
    for (let i = 0; i <= 24; i++) { const r = (R * i) / 24; prof.push(new THREE.Vector2(r, (r * r) / (4 * F))); }
    const reflGeo = new THREE.LatheGeometry(prof, 56);
    const ribPts = [];
    for (let j = 0; j < 24; j++) {
      const a = (j / 24) * 2 * Math.PI;
      for (let i = 0; i < 24; i++) {
        const r0 = (R * i) / 24, r1 = (R * (i + 1)) / 24;
        ribPts.push(r0 * Math.cos(a), (r0 * r0) / (4 * F) + 0.02, r0 * Math.sin(a), r1 * Math.cos(a), (r1 * r1) / (4 * F) + 0.02, r1 * Math.sin(a));
      }
    }
    [2, 4, 6].forEach((r) => {
      for (let j = 0; j < 48; j++) {
        const a0 = (j / 48) * 2 * Math.PI, a1 = ((j + 1) / 48) * 2 * Math.PI, y = (r * r) / (4 * F) + 0.02;
        ribPts.push(r * Math.cos(a0), y, r * Math.sin(a0), r * Math.cos(a1), y, r * Math.sin(a1));
      }
    });
    const ribGeo = new THREE.BufferGeometry();
    ribGeo.setAttribute("position", new THREE.Float32BufferAttribute(ribPts, 3));

    function leg(a, b, rad) {
      const len = a.distanceTo(b);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 6), darkMat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
      return m;
    }

    const dishes = [];
    function makeDish(pos, scale) {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.scale.setScalar(scale);
      const az = new THREE.Group();
      g.add(az);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 7.2, 14), darkMat);
      ped.position.y = 3.6;
      az.add(ped);
      [-1.25, 1.25].forEach((x) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 1.1), darkMat);
        arm.position.set(x, 8.0, 0);
        az.add(arm);
      });
      const el = new THREE.Group();
      el.position.y = 8.6;
      az.add(el);
      const refl = new THREE.Mesh(reflGeo, dishMat);
      refl.position.y = V0;
      el.add(refl);
      const ribs = new THREE.LineSegments(ribGeo, ribMat);
      ribs.position.y = V0;
      el.add(ribs);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.42, 0.7, 1.7, 14, 1, true), darkMat);
      back.position.y = V0 - 0.3;
      el.add(back);
      const focus = new THREE.Vector3(0, V0 + F, 0);
      for (let q = 0; q < 4; q++) {
        const a = Math.PI / 4 + (q * Math.PI) / 2;
        const rim = new THREE.Vector3(R * 0.94 * Math.cos(a), V0 + (R * 0.94) ** 2 / (4 * F), R * 0.94 * Math.sin(a));
        el.add(leg(rim, focus, 0.07));
      }
      const feedMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, emissive: 0xffb347, emissiveIntensity: 0, metalness: 0.3, roughness: 0.5 });
      const feed = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.75), feedMat);
      feed.position.copy(focus);
      el.add(feed);
      scene.add(g);
      const d = { g, az, el, feedMat, focus, scale };
      dishes.push(d);
      return d;
    }
    [[30, 9, 1], [52, -10, 1], [80, 18, 1], [118, -4, 1], [170, 22, 1], [240, 6, 1], [320, -14, 1]].forEach(([dd, xx, s]) => {
      makeDish(C.clone().setY(0).addScaledVector(fwd, dd).addScaledVector(right, xx), s);
    });

    // a small control building with a lit window
    const hut = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 6), new THREE.MeshStandardMaterial({ color: 0x1a1e27, roughness: 0.9 }));
    const hutPos = C.clone().setY(2).addScaledVector(fwd, 46).addScaledVector(right, -16);
    hut.position.copy(hutPos);
    hut.lookAt(C.clone().setY(2));
    scene.add(hut);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ color: 0xffb45c }));
    win.position.copy(hutPos).addScaledVector(C.clone().setY(2).sub(hutPos).normalize(), 3.02);
    win.position.y = 2.3;
    win.lookAt(C.clone().setY(2.3));
    scene.add(win);
    const lamp = new THREE.PointLight(0xffa24a, 1.4, 30, 2);
    lamp.position.copy(win.position).addScaledVector(C.clone().setY(2).sub(hutPos).normalize(), 2);
    scene.add(lamp);

    /* ------------------------------------------------ burst machinery */
    const flash = W.sprite(W.glowTexture([[0, "rgba(255,255,255,1)"], [0.15, "rgba(200,230,255,0.9)"], [0.4, "rgba(120,170,255,0.25)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 0);
    flash.position.copy(tDir).multiplyScalar(1180);
    scene.add(flash);
    const ringTex = W.ringTexture();
    const rings = [0, 1].map(() => {
      const s = W.sprite(ringTex, 0x9fd0ff, 0);
      s.position.copy(flash.position);
      scene.add(s);
      return s;
    });

    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uHead: { value: 2 }, uAlpha: { value: 0 } },
      vertexShader: `attribute float s; varying float vS; void main(){ vS = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vS; uniform float uHead, uAlpha;
        void main(){ float d = (vS - uHead) / 0.05; float a = exp(-d * d) + 0.06; gl_FragColor = vec4(vec3(0.7, 0.88, 1.0), a * uAlpha); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beams = [];
    function rebuildBeams() {
      beams.forEach((b) => scene.remove(b));
      beams.length = 0;
      dishes.slice(0, 4).forEach((d) => {
        const p0 = d.feedWorld || new THREE.Vector3();
        const p1 = p0.clone().addScaledVector(tDir, 650);
        const g = new THREE.BufferGeometry();
        const pts = [], ssv = [];
        for (let i = 0; i <= 40; i++) {
          const q = p0.clone().lerp(p1, i / 40);
          pts.push(q.x, q.y, q.z);
          ssv.push(i / 40);
        }
        g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
        g.setAttribute("s", new THREE.Float32BufferAttribute(ssv, 1));
        const line = new THREE.Line(g, beamMat);
        line.frustumCulled = false;
        scene.add(line);
        beams.push(line);
      });
    }

    // shooting star
    const meteorGeo = new THREE.BufferGeometry();
    meteorGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const meteorMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const meteor = new THREE.Line(meteorGeo, meteorMat);
    meteor.frustumCulled = false;
    scene.add(meteor);
    let meteorT = -1, meteorNext = 6, meteorA = null, meteorB = null;

    /* --------------------------------------------------------- state */
    let clock = 0, slewT = 0;
    let burstT = -1, nextBurst = 3.2, burstCount = 0, arrived = false;
    const listeners = [];
    const aimAll = (alt, az) => dishes.forEach((d) => {
      d.az.rotation.y = -az * D;
      d.el.rotation.x = (alt - 90) * D;
    });
    aimAll(89, target.az);
    const updateFeeds = () => {
      dishes.forEach((d) => {
        d.el.updateWorldMatrix(true, false);
        d.feedWorld = d.focus.clone().applyMatrix4(d.el.matrixWorld);
      });
    };

    function update(dt, time, knobs) {
      clock += dt;
      W.allPointMats.forEach((m) => (m.uniforms.uTime.value = time));
      // slew from stow to the target over the first few seconds
      if (slewT < 1) {
        slewT = Math.min(1, slewT + dt / (W.reduced ? 0.01 : 6.5));
        const e = AP.ease(slewT);
        aimAll(89 + (target.alt - 89) * e, target.az);
        updateFeeds();
        if (slewT >= 1) rebuildBeams();
      }
      // bursts from the target, while the hero is on screen
      if (knobs.bursts && slewT >= 1) {
        nextBurst -= dt;
        if (nextBurst <= 0 && burstT < 0) { burstT = 0; arrived = false; nextBurst = 8.5; }
      }
      if (burstT >= 0) {
        burstT += dt;
        const f = burstT;
        flash.material.opacity = f < 0.12 ? f / 0.12 : Math.max(0, 1 - (f - 0.12) / 0.9);
        flash.scale.setScalar(60 + 170 * Math.min(1, f / 0.25));
        rings.forEach((r, i) => {
          const q = Math.max(0, f - i * 0.22);
          r.material.opacity = q > 0 ? Math.max(0, 0.8 - q * 0.6) : 0;
          r.scale.setScalar(40 + q * 420);
        });
        const h = 1 - Math.min(1, Math.max(0, (f - 0.25) / 0.85));
        beamMat.uniforms.uHead.value = h;
        beamMat.uniforms.uAlpha.value = f < 1.6 ? 1 : Math.max(0, 1 - (f - 1.6) / 0.6);
        if (!arrived && f > 1.1) {
          arrived = true;
          burstCount++;
          listeners.forEach((fn) => fn({ name: target.name, dm: target.dm, n: burstCount }));
        }
        const glow = f > 1.1 ? Math.exp(-(f - 1.1) * 1.6) * 4 : 0;
        dishes.forEach((d, i) => (d.feedMat.emissiveIntensity = i < 4 ? glow : glow * 0.4));
        if (f > 3.2) burstT = -1;
      }
      // meteors
      meteorNext -= dt;
      if (meteorNext <= 0 && meteorT < 0 && !W.reduced) {
        meteorT = 0;
        meteorNext = 9 + rand() * 12;
        const a0 = viewAz - 30 + rand() * 60, h0 = 35 + rand() * 30;
        meteorA = dir(h0, a0).multiplyScalar(1100);
        meteorB = dir(h0 - 10 - rand() * 8, a0 + (rand() < 0.5 ? -1 : 1) * (14 + rand() * 10)).multiplyScalar(1100);
      }
      if (meteorT >= 0) {
        meteorT += dt / 0.9;
        const head = meteorA.clone().lerp(meteorB, Math.min(1, meteorT));
        const tail = meteorA.clone().lerp(meteorB, Math.max(0, meteorT - 0.25));
        const pa = meteorGeo.attributes.position.array;
        pa.set([tail.x, tail.y, tail.z, head.x, head.y, head.z]);
        meteorGeo.attributes.position.needsUpdate = true;
        meteorMat.opacity = Math.sin(Math.min(1, meteorT) * Math.PI) * 0.9;
        if (meteorT > 1.25) { meteorT = -1; meteorMat.opacity = 0; }
      }
    }

    /* -------------------------------------------------------- cameras */
    const heroDir = dir(pitch, viewAz);
    const tmp = new THREE.Vector3();
    function camHero(t, mouse) {
      // t in [0,1] over the hero chapter: hold, then turn up the beam and rise
      const w = W.smooth(0.52, 1.0, t);
      const sway = W.reduced ? 0 : 1;
      // portrait screens see a narrow slice of sky: step back, widen, tilt down
      const tall = W.camera.aspect < 0.9;
      const yaw = viewAz + (tall ? 4 : 0) + (mouse ? mouse.x * 2.2 : 0) * (1 - w) + Math.sin(clock * 0.07) * 0.6 * sway * (1 - w);
      const pit = (tall ? 7 : pitch) + (mouse ? -mouse.y * 1.3 : 0) * (1 - w) + Math.sin(clock * 0.05) * 0.3 * sway * (1 - w);
      const d0 = dir(pit, yaw);
      const look = d0.clone().lerp(tDir, w).normalize();
      const pos = C.clone().addScaledVector(UP, 7 * w * w + (tall ? 3 : 0)).addScaledVector(fwd, 12 * w * w - (tall ? 34 : 0));
      return { pos, target: tmp.copy(pos).addScaledVector(look, 100).clone(), fov: (tall ? 72 : 55) - 17 * w };
    }
    function camHome(t, mouse) {
      const pos = C.clone().addScaledVector(fwd, -20 + 14 * t).addScaledVector(right, -26 + 6 * t).addScaledVector(UP, 8 - 3 * t);
      const look = C.clone().addScaledVector(fwd, 130).addScaledVector(right, 8).addScaledVector(UP, 46 + (mouse ? -mouse.y * 4 : 0));
      if (mouse) look.addScaledVector(right, mouse.x * 6);
      return { pos, target: look, fov: 55 };
    }

    return {
      scene,
      update,
      camHero,
      camHome,
      onBurst: (fn) => listeners.push(fn),
      info: { name: target.name, alt: target.alt, az: target.az, dm: target.dm, lst },
      heroDir,
    };
  };
})();
