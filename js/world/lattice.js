/* Scene D: down to the atoms.
   A layered van der Waals ferromagnet whose spins order and melt as the
   temperature drifts across T_C, using the measured M(T) of my SURGE crystal,
   and a chain on a superconductor with a Majorana mode glowing at each end. */
(function () {
  "use strict";
  const W = window.W, AP = window.AP;

  W.buildLattice = function () {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04050b);
    const rand = AP.rng(355);
    const noise = AP.makeNoise3(77);

    scene.add(new THREE.AmbientLight(0x8a9ad0, 0.22));
    const key = new THREE.DirectionalLight(0xffe2b8, 0.7);
    key.position.set(6, 10, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x6fa8ff, 0.6);
    rim.position.set(-8, 4, -7);
    scene.add(rim);

    // faint dust of background points
    {
      const n = 1500;
      const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const z = rand() * 2 - 1, ph = rand() * 6.283, sz = Math.sqrt(1 - z * z);
        p.set([400 * sz * Math.cos(ph), 400 * z, 400 * sz * Math.sin(ph)], i * 3);
        const b = 0.15 + 0.3 * rand();
        c.set([b * 0.8, b * 0.85, b], i * 3);
        s[i] = 1 + rand();
      }
      scene.add(W.makePoints(p, c, s, null, { fixed: true, twinkle: 0.3 }));
    }

    /* ------------------------------------------------------- crystal */
    const NX = 9, NZ = 9, A = 0.92, LAYERS = [-1.7, 0, 1.7];
    const fe = [], te = [];
    LAYERS.forEach((y) => {
      for (let j = 0; j < NZ; j++) {
        for (let i = 0; i < NX; i++) {
          const x = (i + 0.5 * (j % 2) - (NX - 1) / 2) * A, z = (j - (NZ - 1) / 2) * A * 0.866;
          fe.push(new THREE.Vector3(x, y, z));
          te.push(new THREE.Vector3(x + A / 2, y + 0.46, z + A * 0.29));
          te.push(new THREE.Vector3(x, y - 0.46, z - A * 0.29));
        }
      }
    });
    const feMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 18, 14), new THREE.MeshStandardMaterial({ color: 0xa8773a, metalness: 0.35, roughness: 0.45 }), fe.length);
    const teMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 18, 14), new THREE.MeshStandardMaterial({ color: 0x343d58, metalness: 0.1, roughness: 0.6 }), te.length);
    const m4 = new THREE.Matrix4();
    fe.forEach((p, i) => feMesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
    te.forEach((p, i) => teMesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
    scene.add(feMesh, teMesh);

    // spins on the iron sites
    const spinMat = new THREE.MeshBasicMaterial({ color: 0xffb547 });
    const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 6), spinMat, fe.length);
    const head = new THREE.InstancedMesh(new THREE.ConeGeometry(0.075, 0.17, 10), spinMat, fe.length);
    scene.add(shaft, head);
    const UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), tmp = new THREE.Vector3(), dirv = new THREE.Vector3();

    // order parameter from the measured field-cooled M(T), background removed
    const mt = window.SURGE_DATA && window.SURGE_DATA.mt;
    const Mlo = mt ? mt.M[mt.M.length - 1] : 0, Mhi = mt ? mt.M[0] : 1;
    function order(T) {
      if (!mt) return T < 355 ? Math.pow(1 - T / 355, 0.35) : 0;
      if (T >= mt.T[mt.T.length - 1]) return 0;
      let k = 1;
      while (k < mt.T.length - 1 && mt.T[k] < T) k++;
      const f = (T - mt.T[k - 1]) / (mt.T[k] - mt.T[k - 1]);
      const M = mt.M[k - 1] + f * (mt.M[k] - mt.M[k - 1]);
      return Math.min(1, Math.max(0, (M - Mlo) / (Mhi - Mlo)));
    }

    /* --------------------------------------------- Majorana chain */
    const CH = new THREE.Vector3(0, 0.4, -10);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(11, 0.4, 2.6), new THREE.MeshStandardMaterial({ color: 0x111a2c, metalness: 0.5, roughness: 0.5, emissive: 0x081a30, emissiveIntensity: 0.35 }));
    slab.position.copy(CH).add(new THREE.Vector3(0, -0.45, 0));
    scene.add(slab);
    const NSITE = 12, SP = 0.82;
    const siteMat = new THREE.MeshStandardMaterial({ color: 0x3a8f89, metalness: 0.3, roughness: 0.4, emissive: 0x0b3b38, emissiveIntensity: 0.4 });
    const halfGeo = new THREE.SphereGeometry(0.11, 14, 10);
    const ends = [];
    const bondPts = [];
    for (let j = 0; j < NSITE; j++) {
      const x = (j - (NSITE - 1) / 2) * SP;
      const a = new THREE.Vector3(x - 0.17, 0, 0).add(CH), b = new THREE.Vector3(x + 0.17, 0, 0).add(CH);
      const isEndA = j === 0, isEndB = j === NSITE - 1;
      [[a, isEndA], [b, isEndB]].forEach(([p, end]) => {
        const m = new THREE.Mesh(halfGeo, end ? new THREE.MeshBasicMaterial({ color: 0xffc15a }) : siteMat);
        m.position.copy(p);
        scene.add(m);
        if (end) ends.push(m);
      });
      if (j < NSITE - 1) {
        const a2 = new THREE.Vector3(x + SP - 0.17, 0, 0).add(CH);
        bondPts.push(b.x, b.y, b.z, a2.x, a2.y, a2.z);
      }
    }
    const bondGeo = new THREE.BufferGeometry();
    bondGeo.setAttribute("position", new THREE.Float32BufferAttribute(bondPts, 3));
    const bondMat = new THREE.LineBasicMaterial({ color: 0x7ff0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending });
    scene.add(new THREE.LineSegments(bondGeo, bondMat));
    const endTex = W.glowTexture([[0, "rgba(255,210,120,1)"], [0.25, "rgba(255,170,60,0.45)"], [1, "rgba(0,0,0,0)"]]);
    const piTex = W.glowTexture([[0, "rgba(255,120,170,1)"], [0.3, "rgba(230,70,130,0.4)"], [1, "rgba(0,0,0,0)"]]);
    const endGlows = ends.map((m) => {
      const s = W.sprite(endTex, 0xffffff, 0.9);
      s.position.copy(m.position);
      s.scale.setScalar(1.2);
      scene.add(s);
      const pi = W.sprite(piTex, 0xffffff, 0);
      pi.position.copy(m.position);
      pi.scale.setScalar(1.6);
      scene.add(pi);
      return { s, pi };
    });

    /* -------------------------------------------------------- update */
    const info = { T: 300, m: 1 };
    let clock = 0;
    function update(dt, time) {
      clock += dt;
      const T = W.reduced ? 300 : 335 + 55 * Math.sin((2 * Math.PI * clock) / 18 - 1.2);
      const m = order(T);
      info.T = T;
      info.m = m;
      const speed = 0.35 + 1.6 * (1 - m);
      for (let i = 0; i < fe.length; i++) {
        const p = fe[i];
        const nx = noise.n3(i * 1.37, clock * speed, 0.5), ny = noise.n3(i * 2.11, clock * speed, 4.2), nz = noise.n3(i * 0.73, clock * speed, 9.1);
        dirv.set(nx, ny, nz).multiplyScalar(2.2 * (1 - m)).add(tmp.set(0, m * 1.2, 0));
        if (dirv.lengthSq() < 1e-4) dirv.set(0, 1, 0);
        dirv.normalize();
        q.setFromUnitVectors(UP, dirv);
        tmp.copy(p).addScaledVector(dirv, 0.25);
        shaft.setMatrixAt(i, m4.compose(tmp, q, sc));
        tmp.copy(p).addScaledVector(dirv, 0.5);
        head.setMatrixAt(i, m4.compose(tmp, q, sc));
      }
      shaft.instanceMatrix.needsUpdate = true;
      head.instanceMatrix.needsUpdate = true;
      spinMat.color.setHSL(0.1 - 0.06 * (1 - m), 0.95, 0.5 + 0.12 * m);

      // chain: steady zero modes, a pi pair flickers on with each "drive"
      const pulse = 0.85 + 0.15 * Math.sin(clock * 3.1);
      const drive = Math.max(0, Math.sin(clock * 0.9));
      endGlows.forEach((g) => {
        g.s.material.opacity = 0.75 * pulse;
        g.pi.material.opacity = 0.75 * Math.pow(drive, 6);
      });
      bondMat.opacity = 0.55 + 0.25 * Math.sin(clock * 2.0);
    }

    function cam(t) {
      const a = W.smooth(0.45, 0.62, t);
      const az = (30 + 70 * t) * W.deg;
      const r = 14 - 2.5 * t;
      const p1 = new THREE.Vector3(r * Math.cos(az), 5.4, r * Math.sin(az));
      const p2 = CH.clone().add(new THREE.Vector3(1.5 * Math.cos(az * 0.6), 3.4, 10.5));
      return { pos: p1.lerp(p2, a), target: new THREE.Vector3(0, 0, 0).lerp(CH, a), fov: 48 };
    }
    return { scene, update, cam, info };
  };
})();
