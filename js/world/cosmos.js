/* Scene B: the Milky Way, its hot halo, the cosmic web, and a burst's trip.
   Units: 1 = 2.5 kpc. Disk scale length ~1.6, R200 = 88 (220 kpc). */
(function () {
  "use strict";
  const W = window.W, AP = window.AP;

  const R200 = 88;
  const SUN = new THREE.Vector3(3.3, 0.02, 0);
  const H = new THREE.Vector3(2200, 260, -1500); // host galaxy, far along the web

  function spiral(n, seed, opt) {
    const rnd = AP.rng(seed), g = () => AP.gauss(rnd);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    const arms = opt.arms || 4, k = 1 / Math.tan((opt.pitch || 13) * W.deg);
    for (let i = 0; i < n; i++) {
      const u = rnd();
      let x, y, z, c, s;
      if (u < 0.08) {
        x = g() * 0.62; y = g() * 0.36; z = g() * 0.62;
        const b = 0.22 + 0.2 * rnd();
        c = [1.0 * b, 0.8 * b, 0.55 * b];
        s = 1.0 + 1.0 * rnd();
      } else if (u < 0.11) {
        const r = 1.5 + 9 * rnd(), zz = rnd() * 2 - 1, ph = rnd() * 6.283, sz = Math.sqrt(1 - zz * zz);
        x = r * sz * Math.cos(ph); y = r * zz * 0.7; z = r * sz * Math.sin(ph);
        c = [0.32, 0.3, 0.28];
        s = 0.8;
      } else {
        let r = -1.65 * Math.log(1 - rnd() * 0.988);
        r = Math.max(r, 0.35);
        const arm = Math.floor(rnd() * arms);
        const th0 = (arm * 2 * Math.PI) / arms + Math.log(r / 0.35) * k;
        const inArm = rnd() < 0.7;
        const th = inArm ? th0 + g() * (0.16 + 0.04 * r) : rnd() * 2 * Math.PI;
        x = r * Math.cos(th); z = r * Math.sin(th); y = g() * 0.055 * (1 + 0.12 * r);
        if (inArm && rnd() < 0.035) {
          const b = 0.8 + 0.4 * rnd();
          c = [1.0 * b, 0.36 * b, 0.56 * b]; // HII regions
          s = 2.4 + 2.2 * rnd();
        } else if (inArm) {
          const b = 0.3 + 0.22 * rnd();
          c = [0.7 * b, 0.82 * b, 1.0 * b];
          s = 0.9 + 0.9 * rnd() * rnd();
        } else {
          const b = 0.2 + 0.18 * rnd(), warm = Math.exp(-r / 2.2);
          c = [(0.95 + 0.05 * warm) * b, (0.88 - 0.08 * warm) * b, (0.8 - 0.25 * warm) * b];
          s = 0.8 + 0.7 * rnd();
        }
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      size[i] = s;
    }
    return { pos, col, size };
  }

  W.buildCosmos = function () {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020306);
    const rand = AP.rng(424242), gauss = () => AP.gauss(rand);
    const mob = W.isMobile;

    // distant stars
    {
      const n = mob ? 1500 : 3500;
      const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const z = rand() * 2 - 1, ph = rand() * 6.283, sz = Math.sqrt(1 - z * z);
        p.set([20000 * sz * Math.cos(ph), 20000 * z, 20000 * sz * Math.sin(ph)], i * 3);
        const b = 0.2 + 0.5 * Math.pow(rand(), 3);
        c.set([b * 0.9, b * 0.95, b], i * 3);
        s[i] = 1 + 1.2 * rand();
      }
      scene.add(W.makePoints(p, c, s, null, { fixed: true, twinkle: 0.2 }));
    }

    // the Milky Way
    const G = spiral(mob ? 45000 : 120000, 7, { arms: 4, pitch: 13 });
    const galaxy = W.makePoints(G.pos, G.col, G.size, null, { scale: 18, spin: 0.012, maxSize: 13 });
    scene.add(galaxy);
    const core = W.sprite(W.glowTexture([[0, "rgba(255,226,170,0.9)"], [0.25, "rgba(255,190,120,0.35)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 0.85);
    core.scale.setScalar(4);
    scene.add(core);

    /* ------------------------------------------------------- the halo */
    // a generic hot halo: diffuse warm gas with a few cooler clouds
    const noise = AP.makeNoise3(5);
    const NH = mob ? 10000 : 26000;
    const hp = new Float32Array(NH * 3), hc = new Float32Array(NH * 3), hs = new Float32Array(NH);
    const TONES = [
      { c: [1.0, 0.38, 0.22], a: 0.11, s: [8, 13] },
      { c: [1.0, 0.66, 0.26], a: 0.15, s: [6, 9] },
      { c: [0.4, 0.82, 0.95], a: 0.26, s: [3.5, 5] },
    ];
    for (let i = 0; i < NH; i++) {
      const r = Math.sqrt(36 + rand() * (R200 * R200 - 36));
      const z = rand() * 2 - 1, ph = rand() * 6.283, sz = Math.sqrt(1 - z * z);
      const dx = sz * Math.cos(ph), dy = z, dz = sz * Math.sin(ph);
      const sc = 2.2 * Math.log(1 + r / 8);
      const u = noise.fbm(dx * sc + 3, dy * sc - 1, dz * sc + 7, 4);
      const P = TONES[u > 0.3 ? 2 : u > 0.08 ? 1 : 0];
      hp.set([dx * r, dy * r * 0.85, dz * r], i * 3);
      hc.set([P.c[0] * P.a, P.c[1] * P.a, P.c[2] * P.a], i * 3);
      hs[i] = P.s[0] + (P.s[1] - P.s[0]) * rand();
    }
    const halo = W.makePoints(hp, hc, hs, null, { scale: 110, opacity: 0, maxSize: 40 });
    scene.add(halo);
    const haloGlow = W.sprite(W.glowTexture([[0, "rgba(255,130,80,0.5)"], [0.4, "rgba(200,80,70,0.16)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 0);
    haloGlow.scale.setScalar(230);
    scene.add(haloGlow);

    /* ------------------------------ bursts arriving through the halo */
    // streaks from far away that cross the halo on their way to the Sun
    const sunGlow = W.sprite(W.glowTexture([[0, "rgba(255,240,200,1)"], [0.3, "rgba(255,200,120,0.35)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 0);
    sunGlow.position.copy(SUN);
    sunGlow.scale.setScalar(7);
    scene.add(sunGlow);
    const headTex = W.glowTexture([[0, "rgba(255,255,255,1)"], [0.25, "rgba(190,230,255,0.5)"], [1, "rgba(0,0,0,0)"]]);
    const streaks = [];
    for (let i = 0; i < 18; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute([0.1, 0.3, 0.5, 0.88, 0.96, 1.0], 3));
      const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const line = new THREE.Line(g, m);
      line.frustumCulled = false;
      scene.add(line);
      const dot = W.sprite(headTex, 0xd6eeff, 0);
      dot.scale.setScalar(4.5);
      scene.add(dot);
      streaks.push({ g, m, dot, t: -1, from: new THREE.Vector3() });
    }
    let spawnClock = 0, sunFlash = 0;

    /* ----------------------------------------------------- cosmic web */
    const nodes = [new THREE.Vector3(0, 0, 0), H.clone()];
    for (let i = 0; i < 90; i++) nodes.push(new THREE.Vector3((rand() * 2 - 1) * 3000, (rand() * 2 - 1) * 1100, (rand() * 2 - 1) * 3000));
    // more structure near the burst's path, so the trip passes through filaments
    for (let i = 0; i < 60; i++) nodes.push(H.clone().multiplyScalar(rand()).add(new THREE.Vector3(gauss() * 450, gauss() * 260, gauss() * 450)));
    const edges = [];
    const seen = new Set();
    nodes.forEach((a, i) => {
      const near = nodes.map((b, j) => [a.distanceTo(b), j]).filter((x) => x[1] !== i).sort((x, y) => x[0] - y[0]).slice(0, 3);
      near.forEach(([, j]) => {
        const key = i < j ? i + "-" + j : j + "-" + i;
        if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
      });
    });
    const NW = mob ? 30000 : 85000;
    const wp = new Float32Array(NW * 3), wc = new Float32Array(NW * 3), ws = new Float32Array(NW);
    for (let i = 0; i < NW; i++) {
      let p, c, s;
      if (rand() < 0.7) {
        const [ia, ib] = edges[Math.floor(rand() * edges.length)];
        const u = rand(), spread = 20 + 30 * rand();
        p = nodes[ia].clone().lerp(nodes[ib], u).add(new THREE.Vector3(gauss() * spread, gauss() * spread, gauss() * spread));
        const pink = rand() < 0.18;
        const b = 0.32 + 0.3 * rand();
        c = pink ? [1.0 * b, 0.5 * b, 0.8 * b] : [0.5 * b, 0.45 * b, 1.0 * b];
        s = 1.4 + 1.4 * rand();
      } else {
        const nd = nodes[2 + Math.floor(rand() * (nodes.length - 2))];
        p = nd.clone().add(new THREE.Vector3(gauss() * 60, gauss() * 60, gauss() * 60));
        const b = 0.3 + 0.3 * rand();
        c = [1.0 * b, 0.85 * b, 0.68 * b];
        s = 1.6 + 1.8 * rand();
      }
      wp.set([p.x, p.y, p.z], i * 3);
      wc.set(c, i * 3);
      ws[i] = s;
    }
    const web = W.makePoints(wp, wc, ws, null, { scale: 2600, opacity: 0, maxSize: 12 });
    scene.add(web);

    // host galaxy
    const HG = spiral(mob ? 4000 : 10000, 21, { arms: 2, pitch: 18 });
    for (let i = 0; i < HG.pos.length; i++) HG.pos[i] *= 1.7;
    const host = W.makePoints(HG.pos, HG.col, HG.size, null, { scale: 18, spin: 0.01, opacity: 0, maxSize: 20 });
    host.position.copy(H);
    host.rotation.set(0.9, 0.2, 0.45);
    scene.add(host);
    const hostCore = W.sprite(W.glowTexture([[0, "rgba(255,220,180,0.9)"], [0.3, "rgba(255,170,120,0.3)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 0);
    hostCore.position.copy(H);
    hostCore.scale.setScalar(16);
    scene.add(hostCore);

    /* ------------------------------------ the burst and its dispersion */
    const NK = 8;
    const KCOL = [0xdff1ff, 0x9fd4ff, 0x67e0e8, 0x8be38a, 0xf5e26b, 0xffb24a, 0xff7a3d, 0xff4a3a];
    const pulseTex = W.glowTexture([[0, "rgba(255,255,255,1)"], [0.2, "rgba(255,255,255,0.6)"], [1, "rgba(0,0,0,0)"]]);
    const packets = KCOL.map((col) => {
      const s = W.sprite(pulseTex, col, 0);
      s.scale.setScalar(12);
      scene.add(s);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
      const m = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const trail = new THREE.Line(g, m);
      trail.frustumCulled = false;
      scene.add(trail);
      return { s, g, m, trail };
    });
    const LAG = 0.12;
    const along = (s) => H.clone().lerp(new THREE.Vector3(0, 0, 0), s);
    const side = new THREE.Vector3().subVectors(new THREE.Vector3(0, 0, 0), H).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const UP = new THREE.Vector3(0, 1, 0);

    /* ------------------------------------------------------- update */
    const info = { arrived: 0, pulseDM: 0 };
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
    function update(dt, time, k) {
      halo.material.uniforms.uOpacity.value = k.halo;
      haloGlow.material.opacity = 0.32 * k.halo;
      web.material.uniforms.uOpacity.value = k.web;
      host.material.uniforms.uOpacity.value = k.host;
      hostCore.material.opacity = 0.9 * k.host;
      galaxy.material.uniforms.uOpacity.value = k.galaxy === undefined ? 1 : k.galaxy;
      core.material.opacity = 0.42 * (k.galaxy === undefined ? 1 : k.galaxy);

      // bursts arriving through the halo
      const incoming = k.incoming || 0;
      spawnClock += dt * incoming * 3.5;
      while (spawnClock >= 1) {
        spawnClock -= 1;
        const st = streaks.find((q) => q.t < 0);
        if (!st) break;
        const zz = rand() * 2 - 1, ph = rand() * 6.283, sz = Math.sqrt(1 - zz * zz);
        st.from.set(sz * Math.cos(ph), zz * 0.85, sz * Math.sin(ph)).multiplyScalar(R200 * 1.15);
        st.t = 0;
      }
      streaks.forEach((st) => {
        if (st.t < 0) return;
        st.t += dt / 1.3;
        const e = Math.min(1, st.t);
        const head = tmpA.copy(st.from).lerp(SUN, e);
        const tail = tmpB.copy(st.from).lerp(SUN, Math.max(0, e - 0.22));
        const a = st.g.attributes.position.array;
        a[0] = tail.x; a[1] = tail.y; a[2] = tail.z; a[3] = head.x; a[4] = head.y; a[5] = head.z;
        st.g.attributes.position.needsUpdate = true;
        st.m.opacity = 0.9 * Math.min(1, st.t * 4) * Math.min(1, incoming * 2.5);
        st.dot.position.copy(head);
        st.dot.material.opacity = st.m.opacity;
        if (st.t >= 1) { st.t = -1; st.m.opacity = 0; st.dot.material.opacity = 0; sunFlash = 1; info.arrived++; }
      });
      sunFlash = Math.max(0, sunFlash - dt * 2.2);
      sunGlow.material.opacity = incoming * (0.35 + 0.65 * sunFlash);

      // the burst
      const T = k.pulse;
      packets.forEach((pk, i) => {
        if (T < 0) { pk.s.material.opacity = 0; pk.m.opacity = 0; return; }
        const s = Math.max(0, T - LAG * (i / (NK - 1)) * T);
        const head = along(s), tail = along(Math.max(0, s - 0.03 - 0.05 * T));
        pk.s.position.copy(head);
        pk.s.scale.setScalar(10 + 5 * (1 - i / NK));
        pk.s.material.opacity = 0.95 * Math.min(1, T * 12);
        const a = pk.g.attributes.position.array;
        a[0] = tail.x; a[1] = tail.y; a[2] = tail.z; a[3] = head.x; a[4] = head.y; a[5] = head.z;
        pk.g.attributes.position.needsUpdate = true;
        pk.m.opacity = 0.95 * Math.min(1, T * 12);
      });
      info.pulseDM = 557 * Math.max(0, T);
    }

    /* ------------------------------------------------------ cameras */
    const O = new THREE.Vector3(0, 0, 0);
    const galPath = W.path([[3.32, 0.07, 0.22], [3.6, 0.32, 0.85], [4.6, 2.3, 4.4], [6.4, 6.2, 9.6], [7.5, 9.5, 14]]);
    function camGalaxy(t) {
      return { pos: galPath(AP.ease(t)), target: O.clone(), fov: 62 - 10 * t };
    }
    const haloPath = W.path([[7.5, 9.5, 14], [20, 22, 45], [70, 58, 140], [130, 84, 215], [160, 92, 238]]);
    function camHalo(t) {
      const p = haloPath(W.smooth(0, 0.62, t));
      const a = 0.55 * t;
      const c = Math.cos(a), s = Math.sin(a);
      return { pos: new THREE.Vector3(c * p.x - s * p.z, p.y, s * p.x + c * p.z), target: O.clone(), fov: 52 };
    }
    const end = H.clone().add(new THREE.Vector3(70, 40, 150));
    const webPath = W.path([[160 * Math.cos(0.55) - 238 * Math.sin(0.55), 92, 160 * Math.sin(0.55) + 238 * Math.cos(0.55)], [420, 300, 1000], [1100, 640, 2100], [2200, 760, 900], [end.x, end.y, end.z]]);
    function camWeb(t) {
      const tt = AP.ease(t);
      return { pos: webPath(tt), target: O.clone().lerp(H, W.smooth(0.4, 0.86, t)), fov: 55 };
    }
    function camBurst(t) {
      const T = Math.max(0.0001, t);
      const pos = along(Math.max(0, T - 0.05)).addScaledVector(side, 230).addScaledVector(UP, 80);
      const target = along(Math.max(0, T - 0.07 * T));
      return { pos, target, fov: 55 };
    }
    const burstEnd = along(0.95).addScaledVector(side, 230).addScaledVector(UP, 80);
    function camProjects(t) {
      const a = 0.6 + t * 1.5;
      const orbit = new THREE.Vector3(40 * Math.cos(a), 17, 40 * Math.sin(a));
      return { pos: burstEnd.clone().lerp(orbit, W.smooth(0, 0.28, t)), target: O.clone(), fov: 52 };
    }

    return { scene, update, info, camGalaxy, camHalo, camWeb, camBurst, camProjects, SUN };
  };
})();
