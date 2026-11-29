/* The conductor: scroll position -> journey time -> scene, camera, effects,
   text panels and HUD. */
(function () {
  "use strict";
  const W = window.W, AP = window.AP;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const html = document.documentElement;

  const sections = $$(".chapter");
  const rail = $("#rail");
  rail.innerHTML = sections.map((s, i) => `<a href="#${s.id}" data-i="${i}"><span>${s.dataset.label}</span><i></i></a>`).join("");
  const railLinks = $$("a", rail);
  const menuBtn = $("#menu-toggle");
  menuBtn.addEventListener("click", () => {
    const open = !rail.classList.contains("open");
    rail.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  railLinks.forEach((a) => a.addEventListener("click", () => { rail.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }));

  /* ------------------------------------------------- scroll -> journey */
  let tops = [], heights = [];
  const measure = () => {
    tops = sections.map((s) => s.offsetTop);
    heights = sections.map((s) => s.offsetHeight);
  };
  measure();
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  function tauNow() {
    const vh = window.innerHeight, y = window.scrollY + vh * 0.5;
    if (y < tops[1]) return Math.max(0, Math.min(0.9999, window.scrollY / (heights[0] - vh * 0.5)));
    for (let i = sections.length - 1; i >= 1; i--) {
      if (y >= tops[i]) return i + Math.min(0.9999, (y - tops[i]) / heights[i]);
    }
    return 0;
  }

  /* ------------------------------------------------------------ panels */
  const panels = sections.map((s) => $$(".panel", s).map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out })));
  function updatePanels(i, t) {
    panels.forEach((list, si) => {
      list.forEach((p) => {
        let vis = 0;
        if (si === i) {
          const inn = p.a < 0 ? 1 : W.smooth(p.a, p.a + 0.05, t);
          vis = inn * (1 - W.smooth(p.b - 0.05, p.b, t));
        }
        if (p.vis !== vis) {
          p.vis = vis;
          p.el.style.opacity = vis.toFixed(3);
          p.el.style.setProperty("--sy", ((1 - vis) * 22).toFixed(1) + "px");
          p.el.classList.toggle("on", vis > 0.5);
        }
      });
    });
  }

  /* --------------------------------------------------------- the HUD */
  const hud1 = $("#hud-l1"), hud2 = $("#hud-l2");
  const cue = $("#scroll-cue");
  const receiver = $("#receiver"), rxCanvas = $("canvas", receiver), rxFoot = $("#rx-foot");
  const M = AP.skyMath;
  function lstString() {
    const lst = (((M.gmst(M.julian(Date.now())) + M.LON) % 360) + 360) % 360 / 15;
    const h = Math.floor(lst), m = Math.floor((lst - h) * 60), s = Math.floor(((lst - h) * 60 - m) * 60);
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  }
  const fmtDist = (kpc) => (kpc < 1 ? Math.round(kpc * 1000) + " pc" : kpc < 1000 ? (kpc < 10 ? kpc.toFixed(1) : Math.round(kpc)) + " kpc" : (kpc / 1000 < 10 ? (kpc / 1000).toFixed(1) : Math.round(kpc / 1000)) + " Mpc");
  const setHTML = (el, s) => { if (el.innerHTML !== s) el.innerHTML = s; };

  // receiver: a dispersed sweep for each detected burst
  let rx = null, rxT = -1, rxNoise = null;
  function rxLayout() {
    const r = rxCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    rxCanvas.width = Math.round(r.width * dpr);
    rxCanvas.height = Math.round(r.height * dpr);
    rx = { ctx: rxCanvas.getContext("2d"), w: r.width, h: r.height, dpr };
    const rnd = AP.rng(9);
    rxNoise = [];
    for (let i = 0; i < 520; i++) rxNoise.push([rnd() * r.width, rnd() * r.height, rnd()]);
  }
  function rxDraw(dt) {
    if (!rx) rxLayout();
    const { ctx, w, h, dpr } = rx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    rxNoise.forEach((p) => {
      const a = 0.08 + 0.14 * Math.abs(Math.sin(p[2] * 40 + performance.now() * 0.004 * p[2]));
      ctx.fillStyle = `rgba(150,120,200,${a})`;
      ctx.fillRect(p[0], p[1], 1.4, 1.4);
    });
    ctx.fillStyle = "rgba(188,182,170,0.6)";
    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillText("800", 4, 10);
    ctx.fillText("400", 4, h - 4);
    if (rxT >= 0) {
      rxT += dt;
      const draw = Math.min(1, rxT / 0.9), fade = rxT < 2.2 ? 1 : Math.max(0, 1 - (rxT - 2.2) / 1.4);
      ctx.strokeStyle = `rgba(245,165,36,${0.95 * fade})`;
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(245,165,36,0.9)";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      for (let i = 0; i <= 60 * draw; i++) {
        const nu = 0.8 - (0.4 * i) / 60;
        const x = 26 + (w - 40) * ((1 / (nu * nu) - 1 / 0.64) / (1 / 0.16 - 1 / 0.64));
        const y = 4 + (h - 8) * (i / 60);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (rxT > 3.8) rxT = -1;
    }
  }

  /* --------------------------------------------------------- the warp */
  const warpCv = $("#warp");
  const warpCtx = warpCv.getContext("2d");
  const streaks = [];
  const NSTREAK = W.isMobile ? 220 : 460;
  {
    const rnd = AP.rng(3);
    for (let i = 0; i < NSTREAK; i++) streaks.push({ a: rnd() * 6.283, r: 0.02 + rnd() * 1.1, v: 0.6 + rnd() * 0.8, c: rnd() });
  }
  function warpLayout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    warpCv.width = Math.round(window.innerWidth * dpr);
    warpCv.height = Math.round(window.innerHeight * dpr);
    warpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  warpLayout();
  window.addEventListener("resize", warpLayout);
  let warpWas = 0;
  // clear in device pixels: at fractional scaling (1.25) a CSS-sized clear misses the last row
  function clearWarp() {
    warpCtx.save();
    warpCtx.setTransform(1, 0, 0, 1, 0, 0);
    warpCtx.clearRect(0, 0, warpCv.width, warpCv.height);
    warpCtx.restore();
  }
  function drawWarp(w, dt) {
    const W2 = window.innerWidth, H2 = window.innerHeight;
    if (w <= 0.001) {
      if (warpWas > 0) clearWarp();
      warpWas = 0;
      return;
    }
    warpWas = w;
    clearWarp();
    const cx = W2 / 2, cy = H2 / 2, R = Math.hypot(cx, cy);
    warpCtx.globalCompositeOperation = "lighter";
    streaks.forEach((s) => {
      const r0 = s.r;
      s.r += dt * s.r * (0.4 + 5.5 * w) * s.v;
      if (s.r > 1.15) { s.r = 0.015 + Math.random() * 0.12; s.a = Math.random() * 6.283; return; }
      const len = Math.max(s.r - r0, 0.002) * (1 + 7 * w);
      const x1 = cx + Math.cos(s.a) * s.r * R, y1 = cy + Math.sin(s.a) * s.r * R;
      const x0 = cx + Math.cos(s.a) * Math.max(0, s.r - len) * R, y0 = cy + Math.sin(s.a) * Math.max(0, s.r - len) * R;
      const a = Math.min(1, w * 1.2) * Math.min(1, s.r * 3);
      warpCtx.strokeStyle = s.c < 0.7 ? `rgba(200,225,255,${a})` : `rgba(255,214,150,${a})`;
      warpCtx.lineWidth = 0.6 + 1.6 * s.r;
      warpCtx.beginPath();
      warpCtx.moveTo(x0, y0);
      warpCtx.lineTo(x1, y1);
      warpCtx.stroke();
    });
    warpCtx.globalCompositeOperation = "source-over";
  }

  /* ---------------------------------------------------------- the world */
  const veil = $("#veil");
  const canvas = $("#world");
  const ok = W.start(canvas);
  if (!ok) {
    html.classList.add("no-webgl");
    canvas.style.display = "none";
    receiver.classList.add("off");
    W.ready = true;
    return;
  }

  const S = {};
  S.A = W.buildObservatory();
  const info = S.A.info;
  const frbNote = (AP.SKY.frbs.find((f) => f[0] === info.name) || [])[4];
  $("#sky-note").textContent = info.name
    ? `The sky behind them is the real sky over Kanpur right now, worked out for this moment. The dishes are tracking ${info.name}, ${info.alt.toFixed(0)}° up. ${frbNote || ""}`
    : "The sky behind them is the real sky over Kanpur right now, worked out for this moment.";
  S.A.onBurst((b) => {
    rxT = 0;
    const snr = (24 + Math.random() * 16).toFixed(1);
    rxFoot.innerHTML = b.name
      ? `Burst ${b.n} from <b>${b.name}</b><br>DM ${b.dm} pc cm⁻³ · S/N ${snr}`
      : `Burst ${b.n} · S/N ${snr}`;
  });
  // the rest of the universe is built a moment later, so the intro stays smooth
  const queue = [["B", W.buildCosmos], ["C", W.buildMagnetar], ["D", W.buildLattice]];
  (function next() {
    if (!queue.length) { W.ready = true; return; }
    const [k, fn] = queue.shift();
    setTimeout(() => {
      try { S[k] = fn(); } catch (e) { console.error("scene", k, e); }
      next();
    }, 30);
  })();
  W.readyA = true;

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  const sceneOf = (tau) => (tau < 1 ? "A" : tau < 4 ? "B" : tau < 5 ? "C" : tau < 7 ? "B" : tau < 8 ? "D" : "A");
  const CUTS = [[1, [255, 255, 255], 0.05], [4, [210, 235, 255], 0.045], [5, [210, 235, 255], 0.045], [7, [0, 0, 0], 0.07], [8, [0, 0, 0], 0.07]];

  function knobsFor(i, t) {
    const k = { galaxy: 1, halo: 0, incoming: 0, web: 0, host: 0, pulse: -1, bursts: false, flares: true };
    if (i === 0) k.bursts = t < 0.5;
    if (i === 1) { k.halo = 0; }
    if (i === 2) {
      k.halo = W.smooth(0.02, 0.3, t);
      k.incoming = W.smooth(0.18, 0.42, t);
    }
    if (i === 3) {
      k.halo = 1 - 0.75 * W.smooth(0.25, 0.6, t);
      k.incoming = 1 - W.smooth(0.04, 0.3, t);
      k.web = W.smooth(0.1, 0.38, t);
      k.host = W.smooth(0.5, 0.82, t);
    }
    if (i === 5) {
      k.web = 0.6;
      k.host = 1 - W.smooth(0.2, 0.5, t);
      k.halo = 0.25 + 0.5 * W.smooth(0.7, 1, t);
      k.pulse = Math.min(1, t * 1.04);
    }
    if (i === 6) { k.web = 0.18; k.halo = 0.75 - 0.3 * t; }
    return k;
  }

  function hudFor(i, t, cam) {
    if (i === 0) return t < 0.5
      ? (info.name ? `Dishes on <b>${info.name}</b> · alt ${info.alt.toFixed(0)}° az ${info.az.toFixed(0)}°` : "Dishes at the zenith")
      : "Leaving Kanpur";
    if (i === 1 && S.B) return `Distance from Kanpur <b>${fmtDist(cam.pos.distanceTo(S.B.SUN) * 2.5)}</b>`;
    if (i === 2 && S.B) return `Bursts that crossed the halo to reach us <b>${S.B.info.arrived}</b>`;
    if (i === 3) return `Distance from Kanpur <b>${fmtDist(700 * Math.pow(950000 / 700, AP.ease(t)))}</b>`;
    if (i === 4) return `Magnetar · spin period <b>3.24 s</b>${flareFlash > 0 ? " · <b>flare</b>" : ""}`;
    if (i === 5 && S.B) {
      const dm = S.B.info.pulseDM;
      return `Burst DM <b>${dm.toFixed(0)} pc cm⁻³</b> · lag across 400 to 800 MHz <b>${(0.01945 * dm).toFixed(2)} s</b> · ${fmtDist(950000 * (1 - Math.min(1, t)) + 25)} to go`;
    }
    if (i === 6) return "Back at the Milky Way · 25 kpc from Kanpur";
    if (i === 7 && t > 0.52) return "Kitaev chain · a Majorana at each end · π modes flash with the drive";
    if (i === 7 && S.D) {
      const T = S.D.info.T, m = S.D.info.m;
      return `Fe₃GaTe₂ · T = <b>${T.toFixed(0)} K</b> · ${m > 0.3 ? "ordered" : m > 0.05 ? "near the Curie point" : "disordered"}`;
    }
    if (i === 8) return "Home · the sky over IIT Kanpur, this moment";
    return "&nbsp;";
  }
  let flareFlash = 0;
  let flareHooked = false;

  // bloom per scene: strength, radius, threshold
  const BLOOM = { A: [0.95, 0.55, 0.2], B: [0.8, 0.5, 0.24], C: [0.72, 0.45, 0.3], D: [0.42, 0.4, 0.55] };
  // which side the text panel is on: +1 left (push the scene right), -1 right
  function sideFor(i, t) {
    if (i === 1 || i === 3 || i === 5) return 1;
    if (i === 2 || i === 4) return -1;
    if (i === 7) return t < 0.5 ? 1 : -1;
    return 0;
  }
  let shift = 0, lift = 0;
  function applyOffset() {
    const w = window.innerWidth, h = window.innerHeight;
    if (w < 760) W.camera.setViewOffset(w, h, 0, lift * 0.18 * h, w, h);
    else W.camera.setViewOffset(w, h, -shift * 0.15 * w, 0, w, h);
  }

  const labTemp = $("#lab-temp");
  let tauS = tauNow(), time = 0, last = performance.now(), hudTick = 0, cut = 0;
  let lastScene = null;

  function frame(now) {
    const real = (now - last) / 1000;
    last = now;
    requestAnimationFrame(frame);
    if (document.hidden && !W.forceRun) return;
    if (real < 0.5) W.governor(real);
    step(Math.min(0.05, real), true);
  }
  // advance the whole world by `sec` seconds (used for testing)
  W.debugAdvance = (sec) => {
    const n = Math.max(1, Math.round(sec * 30));
    for (let k = 0; k < n; k++) step(1 / 30, k === n - 1);
  };

  function step(dt, draw) {
    time += dt;
    const tau = tauNow();
    if (Math.abs(tau - tauS) > 1.5) { tauS = tau; cut = 1; }
    else tauS += (tau - tauS) * (1 - Math.exp(-dt * 6));
    const i = Math.min(sections.length - 1, Math.floor(tauS)), t = tauS - i;

    let key = sceneOf(tauS);
    if (!S[key]) key = "A";
    const sc = S[key];
    if (S.C && !flareHooked) { flareHooked = true; S.C.onFlare(() => (flareFlash = 1.2)); }
    flareFlash = Math.max(0, flareFlash - dt);

    mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 3));
    mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 3));
    const camFns = [
      () => S.A.camHero(t, mouse),
      () => S.B.camGalaxy(t),
      () => S.B.camHalo(t),
      () => S.B.camWeb(t),
      () => S.C.cam(t),
      () => S.B.camBurst(t),
      () => S.B.camProjects(t),
      () => S.D.cam(t),
      () => S.A.camHome(t, mouse),
    ];
    let cam;
    const want = sceneOf(tauS);
    if (S[want]) cam = camFns[i]();
    else cam = S.A.camHero(0, mouse);
    W.camera.position.copy(cam.pos);
    W.camera.lookAt(cam.target);
    W.camera.fov = cam.fov;
    const side = sideFor(i, t);
    shift += (side - shift) * (1 - Math.exp(-dt * 2.5));
    const wantLift = i === 6 || i === 8 ? 0 : i === 0 ? 1.75 * (1 - W.smooth(0.45, 0.6, t)) : 1;
    lift += (wantLift - lift) * (1 - Math.exp(-dt * 2.5));
    applyOffset();
    const bp = BLOOM[key];
    W.bloom.strength = bp[0];
    W.bloom.radius = bp[1];
    W.bloom.threshold = bp[2];

    const knobs = knobsFor(i, t);
    for (let m = 0; m < W.allPointMats.length; m++) W.allPointMats[m].uniforms.uTime.value = time;
    sc.update(dt, time, knobs);
    if (draw) W.render(sc.scene);
    if (key !== lastScene) lastScene = key;

    // flashes at scene cuts
    let v = 0, col = [255, 255, 255];
    CUTS.forEach(([at, c, wdt]) => {
      const d = Math.abs(tauS - at);
      if (d < wdt) {
        const q = Math.pow(1 - d / wdt, 1.3);
        if (q > v) { v = q; col = c; }
      }
    });
    if (cut > 0) { cut = Math.max(0, cut - dt * 2.5); if (cut > v) { v = cut; col = [0, 0, 0]; } }
    veil.style.opacity = v.toFixed(3);
    veil.style.background = `rgb(${col.join(",")})`;

    // the warp
    const wv = W.reduced ? 0 : i === 0 ? W.smooth(0.55, 0.985, t) : i === 1 ? 1 - W.smooth(0, 0.14, t) : 0;
    if (draw) drawWarp(wv, dt);

    updatePanels(i, t);
    railLinks.forEach((a, j) => a.classList.toggle("on", j === i));
    receiver.classList.toggle("off", !(i === 0 && t < 0.45));
    cue.classList.toggle("off", window.scrollY > 60);
    if (i === 0 && t < 0.5) rxDraw(dt);

    hudTick -= dt;
    if (hudTick <= 0) {
      hudTick = 0.2;
      setHTML(hud1, `IIT Kanpur · 26.51°N 80.23°E · LST ${lstString()}`);
      setHTML(hud2, hudFor(i, t, cam));
      if (i === 7 && S.D) labTemp.textContent = `T = ${S.D.info.T.toFixed(0)} K · ${S.D.info.m > 0.3 ? "ordered" : S.D.info.m > 0.05 ? "near the Curie point" : "disordered"}`;
    }
  }
  requestAnimationFrame(frame);

  // count-up numbers in the last chapter
  const counters = $$("[data-count]");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const el = e.target, end = +el.dataset.count, plus = el.hasAttribute("data-plus");
        const t0 = performance.now();
        const step = (n) => {
          const k = Math.min(1, (n - t0) / 1400);
          el.textContent = Math.round(end * AP.ease(k)).toLocaleString("en-US") + (plus && k >= 1 ? "+" : "");
          if (k < 1) requestAnimationFrame(step);
        };
        if (!W.reduced) requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach((c) => io.observe(c));
  }
})();
