/* Small looping animations for the project cards (2D canvas). */
(function () {
  "use strict";
  const AP = window.AP;
  const TAU = Math.PI * 2;
  const hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function sky(ctx, w, h, seed) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#070a16");
    g.addColorStop(1, "#03040a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const a = 0.15 + 0.4 * hash(seed + i * 3.1);
      ctx.fillStyle = `rgba(220,228,255,${a})`;
      ctx.fillRect(hash(seed + i) * w, hash(seed + i * 7.3) * h, 1.2, 1.2);
    }
  }
  function glow(ctx, x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  const ANIMS = {
    // a lighthouse: each sweep of the beam across us is a pulse in the trace
    pulsar(ctx, w, h, t) {
      sky(ctx, w, h, 1);
      const P = 1.6, cx = w * 0.3, cy = h * 0.4, L = w * 0.75;
      const phi = (t / P) * TAU;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      [phi, phi + Math.PI].forEach((a) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, L);
        g.addColorStop(0, "rgba(150,210,255,0.55)");
        g.addColorStop(1, "rgba(150,210,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, L, a - 0.09, a + 0.09);
        ctx.closePath();
        ctx.fill();
      });
      glow(ctx, cx, cy, 22, "160,205,255", 0.6);
      ctx.restore();
      ctx.fillStyle = "#e8f3ff";
      ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, TAU); ctx.fill();
      // the receiver trace
      const y0 = h * 0.86;
      ctx.strokeStyle = "rgba(238,233,222,0.12)";
      ctx.beginPath(); ctx.moveTo(10, y0); ctx.lineTo(w - 10, y0); ctx.stroke();
      ctx.strokeStyle = "#f5a524";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let x = 10; x <= w - 10; x += 1) {
        const tau = t - ((w - 10 - x) / (w - 20)) * 4;
        const ph = ((tau / P) % 1 + 1) % 1;
        const d = Math.min(ph, 1 - ph) * P;
        const d2 = Math.abs(ph - 0.5) * P;
        const pulse = Math.exp(-(d * d) / 0.0012) + Math.exp(-(d2 * d2) / 0.0012);
        const n = (hash(Math.floor(tau * 120)) - 0.5) * 0.12;
        const y = y0 - pulse * h * 0.17 + n * h * 0.1;
        x === 10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
    },

    // a Cepheid breathing in and out, and the light curve it traces
    cepheid(ctx, w, h, t) {
      sky(ctx, w, h, 2);
      const P = 2.4;
      const lc = (ph) => (ph < 0.28 ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / 0.28) : 0.5 + 0.5 * Math.cos((Math.PI * (ph - 0.28)) / 0.72));
      const ph = ((t / P) % 1 + 1) % 1, f = lc(ph);
      const cx = w * 0.27, cy = h * 0.48, r = Math.min(w, h) * (0.12 + 0.03 * f);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, cx, cy, r * 3, `255,${190 + 40 * f},${120 + 80 * f}`, 0.3 + 0.35 * f);
      ctx.restore();
      ctx.fillStyle = `rgb(255,${205 + 40 * f},${150 + 85 * f})`;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      const x0 = w * 0.52, x1 = w - 14, ya = h * 0.3, yb = h * 0.7;
      ctx.strokeStyle = "rgba(238,233,222,0.12)";
      ctx.strokeRect(x0 + 0.5, ya - 10.5, x1 - x0, yb - ya + 20);
      ctx.strokeStyle = "#f5a524";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const q = (i / 120) * 2;
        const x = x0 + ((x1 - x0) * i) / 120, y = yb - lc(q % 1) * (yb - ya);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      const mx = x0 + (x1 - x0) * (ph / 2);
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(mx, yb - f * (yb - ya), 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(188,182,170,0.8)";
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText("period sets brightness", x0, yb + 26);
    },

    // galaxies switching on in a light cone; the faint far ones fall below the limit
    universe(ctx, w, h, t) {
      sky(ctx, w, h, 3);
      const ox = 14, oy = h / 2, open = 0.42;
      ctx.strokeStyle = "rgba(124,196,255,0.25)";
      ctx.beginPath();
      ctx.moveTo(ox, oy); ctx.lineTo(w, oy - Math.tan(open) * (w - ox));
      ctx.moveTo(ox, oy); ctx.lineTo(w, oy + Math.tan(open) * (w - ox));
      ctx.stroke();
      const lim = 0.55 + 0.25 * Math.sin(t * 0.6);
      for (let i = 0; i < 150; i++) {
        const d = Math.sqrt(hash(i * 1.3)), ang = (hash(i * 2.7) * 2 - 1) * open * 0.95;
        const x = ox + d * (w - ox - 6), y = oy + Math.tan(ang) * (x - ox);
        const L = Math.pow(hash(i * 5.1), 3);
        const flux = L / (d * d + 0.02);
        const born = (t * 0.9 + hash(i * 9.1) * 6) % 6;
        const a = Math.min(1, born * 2) * (born > 5.4 ? (6 - born) / 0.6 : 1);
        const seen = flux > lim * 0.35;
        ctx.fillStyle = seen ? `rgba(245,165,36,${0.9 * a})` : `rgba(180,190,220,${0.18 * a})`;
        const s = 0.8 + 2.4 * L;
        ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
      }
      glow(ctx, ox, oy, 14, "124,196,255", 0.7);
      ctx.fillStyle = "rgba(188,182,170,0.8)";
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText("gold: above the flux limit", w * 0.36, h - 12);
    },

    // a HEALPix sphere turning, with halo footprints lighting up
    healpix(ctx, w, h, t, st) {
      sky(ctx, w, h, 4);
      if (!st.pts) {
        st.pts = [];
        const ns = 6;
        for (let p = 0; p < AP.healpix.npix(ns); p++) {
          const [th, ph] = AP.healpix.pix2ang(ns, p);
          const b = Math.PI / 2 - th;
          st.pts.push({ th, ph, v: 0.25 + 0.5 * Math.pow(Math.cos(b), 2) + 0.25 * hash(p) });
        }
      }
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.38, rot = t * 0.35, tilt = 0.35;
      const items = st.pts.map((p, i) => {
        const x = Math.sin(p.th) * Math.cos(p.ph + rot), y = Math.cos(p.th), z = Math.sin(p.th) * Math.sin(p.ph + rot);
        const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
        const pulse = Math.max(0, Math.sin(t * 1.3 + i * 0.37)) ** 24;
        return { x: cx + x * R, y: cy - y2 * R, z: z2, v: p.v, pulse };
      }).sort((a, b) => a.z - b.z);
      items.forEach((q) => {
        const front = q.z > 0;
        const c = AP.lutColor(AP.INFERNO, 0.2 + 0.75 * q.v);
        ctx.globalAlpha = front ? 0.95 : 0.22;
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(q.x, q.y, front ? 2.6 : 1.8, 0, TAU); ctx.fill();
        if (front && q.pulse > 0.05) {
          ctx.globalAlpha = q.pulse;
          ctx.strokeStyle = "#7cc4ff";
          ctx.beginPath(); ctx.arc(q.x, q.y, 4 + 10 * (1 - q.pulse), 0, TAU); ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(238,233,222,0.15)";
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    },

    // a filament glowing, and the Planck curve its colour belongs to
    planck(ctx, w, h, t) {
      ctx.fillStyle = "#05060b";
      ctx.fillRect(0, 0, w, h);
      const T = 2450 + 160 * Math.sin(t * 0.8);
      const tt = T / 100;
      const g = Math.max(0, Math.min(255, 99.47 * Math.log(tt) - 161.12));
      const b = Math.max(0, Math.min(255, 138.52 * Math.log(tt - 10) - 305.04));
      const rgb = `255,${Math.round(g)},${Math.round(b)}`;
      const cx = w * 0.5, cy = h * 0.32;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, cx, cy, w * 0.32, rgb, 0.35);
      ctx.restore();
      ctx.strokeStyle = `rgb(${rgb})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const x = cx - w * 0.22 + (w * 0.44 * i) / 160, y = cy + Math.sin(i * 0.62) * h * 0.06;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      // spectrum
      const x0 = 18, x1 = w - 18, yb = h - 18, ya = h * 0.58;
      const B = (l) => 1 / (Math.pow(l, 5) * (Math.exp(14388 / (l * T)) - 1));
      let mx = 0;
      for (let l = 0.3; l < 3.2; l += 0.02) mx = Math.max(mx, B(l));
      ctx.fillStyle = "rgba(124,196,255,0.08)";
      ctx.fillRect(x0 + ((0.913 - 0.3) / 2.9) * (x1 - x0), ya, ((1.445 - 0.913) / 2.9) * (x1 - x0), yb - ya);
      ctx.strokeStyle = "#f5a524";
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const l = 0.3 + (2.9 * i) / 140, x = x0 + ((x1 - x0) * i) / 140, y = yb - (B(l) / mx) * (yb - ya);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      const lmax = 2897.8 / T;
      const xm = x0 + ((lmax - 0.3) / 2.9) * (x1 - x0);
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(xm, ya); ctx.lineTo(xm, yb); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(188,182,170,0.85)";
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText(`T ≈ ${Math.round(T)} K   peak ${lmax.toFixed(2)} µm`, x0, ya - 6);
    },

    // a signal with a whistle on it, cleaned by a band-stop filter every few seconds
    mixer(ctx, w, h, t) {
      ctx.fillStyle = "#05060b";
      ctx.fillRect(0, 0, w, h);
      const cyc = t % 6, on = cyc > 3, k = on ? Math.min(1, (cyc - 3) / 0.6) : Math.max(0, 1 - cyc / 0.4) * 0;
      const amt = on ? 1 - k : 1;
      const yw = h * 0.33;
      ctx.strokeStyle = on ? "#7cc4ff" : "#e06a95";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 10; x <= w - 10; x++) {
        const s = x / w;
        const y = yw + Math.sin(s * 14 + t * 2) * h * 0.08 + Math.sin(s * 6 - t) * h * 0.05 + amt * Math.sin(s * 190 + t * 40) * h * 0.05;
        x === 10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      // spectrum with the stop band
      const x0 = 14, x1 = w - 14, yb = h - 16, ya = h * 0.6;
      const fx = (f) => x0 + (x1 - x0) * f;
      ctx.fillStyle = `rgba(224,106,149,${0.1 + 0.12 * (on ? 1 : 0)})`;
      ctx.fillRect(fx(0.42), ya - 6, fx(0.78) - fx(0.42), yb - ya + 6);
      ctx.strokeStyle = "#f5a524";
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const f = i / 160;
        let a = 0.9 * Math.exp(-f * 3.2) + 0.08;
        a += amt * 0.75 * Math.exp(-Math.pow((f - 0.6) / 0.05, 2));
        const y = yb - a * (yb - ya);
        i ? ctx.lineTo(fx(f), y) : ctx.moveTo(fx(f), y);
      }
      ctx.stroke();
      ctx.fillStyle = "rgba(188,182,170,0.85)";
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillText(on ? "band-stop on" : "interference", x0, ya - 10);
    },
  };

  document.querySelectorAll(".card[data-anim]").forEach((card) => {
    const cv = card.querySelector("canvas");
    const fn = ANIMS[card.dataset.anim];
    if (!fn || !cv) return;
    let size = null;
    const st = {};
    const fit = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      size = { w: r.width, h: r.height, dpr };
    };
    AP.onResize(cv, fit);
    let t = Math.random() * 3;
    AP.animate(cv, (time, dt) => {
      if (!size || !size.w) fit();
      t += W_reduced() ? 0 : dt;
      const ctx = cv.getContext("2d");
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      fn(ctx, size.w, size.h, t, st);
    });
  });
  function W_reduced() { return !!(window.W && window.W.reduced); }
})();
