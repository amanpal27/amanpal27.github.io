/* Scene C: a magnetar inside its supernova remnant.
   Dipole field lines r = L sin^2(theta), magnetic axis tilted 25 degrees from
   the spin axis, spin period 3.24 s (that of SGR 1935+2154), periodic flares. */
(function () {
  "use strict";
  const W = window.W, AP = window.AP;

  W.buildMagnetar = function () {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020306);
    const rand = AP.rng(1935);
    const mob = W.isMobile;

    // background stars
    {
      const n = mob ? 1200 : 3000;
      const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const z = rand() * 2 - 1, ph = rand() * 6.283, sz = Math.sqrt(1 - z * z);
        p.set([9000 * sz * Math.cos(ph), 9000 * z, 9000 * sz * Math.sin(ph)], i * 3);
        const b = 0.2 + 0.55 * Math.pow(rand(), 3);
        c.set([b * 0.92, b * 0.95, b], i * 3);
        s[i] = 1 + 1.3 * rand();
      }
      scene.add(W.makePoints(p, c, s, null, { fixed: true, twinkle: 0.25 }));
    }

    // supernova remnant: filamentary shell
    {
      const noise = AP.makeNoise3(54);
      const n = mob ? 9000 : 24000;
      const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n);
      let k = 0, guard = 0;
      while (k < n && guard++ < n * 30) {
        const z = rand() * 2 - 1, ph = rand() * 6.283, sz = Math.sqrt(1 - z * z);
        const dx = sz * Math.cos(ph), dy = z, dz = sz * Math.sin(ph);
        const fil = 1 - Math.abs(noise.fbm(dx * 3.4 + 3.1, dy * 3.4, dz * 3.4 - 1.7, 4)) * 7;
        if (fil < 0.15 || rand() > fil) continue;
        const r = 44 + 9 * noise.fbm(dx * 1.4, dy * 1.4 + 5, dz * 1.4, 3) + AP.gauss(rand) * 1.3;
        p.set([dx * r, dy * r, dz * r], k * 3);
        const outer = (r - 44) / 9 + 0.5 + 0.3 * AP.gauss(rand);
        const a = 0.16 + 0.2 * rand();
        const col = outer > 0.55 ? [1.0, 0.32, 0.42] : [0.28, 0.9, 0.82];
        c.set([col[0] * a, col[1] * a, col[2] * a], k * 3);
        s[k] = 2 + 3 * rand();
        k++;
      }
      scene.add(W.makePoints(p.subarray(0, k * 3), c.subarray(0, k * 3), s.subarray(0, k), null, { scale: 95, maxSize: 14 }));
      const glow = W.sprite(W.glowTexture([[0, "rgba(90,200,210,0.16)"], [0.6, "rgba(200,80,110,0.06)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 1);
      glow.scale.setScalar(130);
      scene.add(glow);
    }

    // the star
    const spin = new THREE.Group();
    scene.add(spin);
    const magF = new THREE.Group();
    magF.rotation.z = 25 * W.deg;
    spin.add(magF);
    const starMat = new THREE.ShaderMaterial({
      uniforms: { uFlare: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vL;
        void main(){ vL = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uFlare; varying vec3 vN; varying vec3 vV; varying vec3 vL;
        void main(){ float fr = pow(1.0 - max(dot(vN, vV), 0.0), 2.4); float pole = pow(abs(vL.y), 16.0);
        vec3 col = vec3(0.32, 0.5, 0.95) * 0.85 + vec3(0.85, 0.96, 1.0) * pole * 2.4 + vec3(0.45, 0.75, 1.0) * fr * 1.6;
        col *= 1.0 + uFlare * 2.2; gl_FragColor = vec4(col, 1.0); }`,
    });
    magF.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), starMat));
    const starGlow = W.sprite(W.glowTexture([[0, "rgba(170,210,255,0.85)"], [0.3, "rgba(110,160,255,0.25)"], [1, "rgba(0,0,0,0)"]]), 0xffffff, 0.9);
    starGlow.scale.setScalar(5);
    scene.add(starGlow);

    // dipole field lines in the magnetic frame (axis = local y)
    const lineMats = [];
    [1.9, 2.6, 3.5, 4.7, 6.3, 8.4].forEach((L, li) => {
      const pts = [];
      const th0 = Math.asin(Math.sqrt(1 / L));
      for (let q = 0; q < 10; q++) {
        const ph = (q / 10) * 2 * Math.PI + li * 0.3;
        let prev = null;
        for (let i = 0; i <= 70; i++) {
          const th = th0 + ((Math.PI - 2 * th0) * i) / 70;
          const r = L * Math.sin(th) ** 2;
          const v = [r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph)];
          if (prev) pts.push(...prev, ...v);
          prev = v;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.LineBasicMaterial({ color: 0x63d9ff, transparent: true, opacity: 0.4 - li * 0.05, blending: THREE.AdditiveBlending, depthWrite: false });
      m.userData.base = m.opacity;
      lineMats.push(m);
      magF.add(new THREE.LineSegments(g, m));
    });

    // beams from the magnetic poles
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uLen: { value: 24 }, uA: { value: 0.13 } },
      vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uLen, uA; varying float vY; void main(){ float t = clamp(vY / uLen, 0.0, 1.0); float a = (1.0 - t) * (1.0 - t) * uA; gl_FragColor = vec4(0.62, 0.86, 1.0, a); }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const beamGeo = new THREE.ConeGeometry(2.8, 24, 40, 1, true);
    beamGeo.translate(0, -12, 0);
    beamGeo.rotateX(Math.PI);
    const north = new THREE.Mesh(beamGeo, beamMat);
    north.position.y = 0.9;
    magF.add(north);
    const south = new THREE.Mesh(beamGeo, beamMat);
    south.rotation.x = Math.PI;
    south.position.y = -0.9;
    magF.add(south);

    // flare shell
    const shellMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float fr = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(vec3(0.7, 0.9, 1.0) * fr, fr * uA); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flareShell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), shellMat);
    scene.add(flareShell);

    const P = 3.24;
    let flareT = -1, nextFlare = 2.5;
    const listeners = [];
    function update(dt, time, k) {
      spin.rotation.y = W.reduced ? 0.6 : ((time % P) / P) * 2 * Math.PI;
      nextFlare -= dt;
      if (nextFlare <= 0 && flareT < 0 && k.flares) {
        flareT = 0;
        nextFlare = 6 + 2 * rand();
        listeners.forEach((fn) => fn());
      }
      if (flareT >= 0) {
        flareT += dt;
        const f = flareT;
        starMat.uniforms.uFlare.value = Math.exp(-f * 2.4) * (f < 0.08 ? f / 0.08 : 1);
        flareShell.scale.setScalar(1.2 + 30 * (1 - Math.exp(-f * 1.6)));
        shellMat.uniforms.uA.value = Math.max(0, 0.9 - f * 0.55);
        lineMats.forEach((m) => (m.opacity = m.userData.base * (1 + 1.6 * Math.exp(-f * 2.2))));
        starGlow.scale.setScalar(5 + 14 * Math.exp(-f * 3));
        if (f > 2) { flareT = -1; shellMat.uniforms.uA.value = 0; }
      }
    }

    function cam(t) {
      const r = 19 - 8 * W.smooth(0, 0.7, t) + 3 * W.smooth(0.75, 1, t);
      const el = (10 + 14 * t) * W.deg, az = (20 + 80 * t) * W.deg;
      return { pos: new THREE.Vector3(r * Math.cos(el) * Math.cos(az), r * Math.sin(el), r * Math.cos(el) * Math.sin(az)), target: new THREE.Vector3(0, 0, 0), fov: 50 };
    }
    return { scene, update, cam, onFlare: (fn) => listeners.push(fn) };
  };
})();
