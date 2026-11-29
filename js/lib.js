/* Shared helpers for the figures on this page.
   Plain browser JavaScript, no build step, works from file:// too. */
(function () {
  "use strict";
  const AP = (window.AP = window.AP || {});

  /* ---------------------------------------------------------------- env */
  AP.reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  AP.dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  AP.css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  AP.C = {};
  AP.readPalette = function () {
    [
      "bg", "panel", "ink", "ink-2", "ink-3", "line", "line-2", "grid",
      "amber", "flame", "rose", "violet", "sky", "mint",
      "ph-cold", "ph-cool", "ph-warm", "ph-wh", "ph-hot",
    ].forEach((n) => (AP.C[n] = AP.css("--" + n)));
  };

  AP.font = {
    mono: (px, w) => `${w || 400} ${px}px "IBM Plex Mono", ui-monospace, Menlo, monospace`,
    serif: (px, w, italic) => `${italic ? "italic " : ""}${w || 400} ${px}px "Newsreader", Georgia, serif`,
  };

  /* ------------------------------------------------------------- canvas */
  // Match a canvas backing store to its CSS box. Returns {ctx, w, h, dpr}.
  AP.fit = function (canvas) {
    const r = canvas.getBoundingClientRect();
    const dpr = AP.dpr();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
  };

  // Call init() once, shortly before el scrolls into view.
  AP.whenNear = function (el, init) {
    if (!el) return;
    if (!("IntersectionObserver" in window)) return init();
    const io = new IntersectionObserver(
      (ents) => {
        if (ents.some((e) => e.isIntersecting)) {
          io.disconnect();
          init();
        }
      },
      { rootMargin: "500px 0px" }
    );
    io.observe(el);
  };

  // Re-run cb when el changes size (also fires once at start).
  AP.onResize = function (el, cb) {
    let raf = 0;
    if (!("ResizeObserver" in window)) {
      window.addEventListener("resize", cb);
      cb();
      return;
    }
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(cb);
    });
    ro.observe(el);
  };

  // Run frame(t, dt) every animation frame, but only while el is on screen
  // and the tab is visible. Returns {kick} to restart after a pause.
  AP.animate = function (el, frame) {
    let visible = false, raf = 0, last = 0;
    const tick = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const keep = frame(now / 1000, dt);
      if (keep !== false) raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf && visible && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    const io = new IntersectionObserver((ents) => {
      visible = ents[0].isIntersecting;
      if (visible) kick();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", kick);
    return { kick };
  };

  // Unified mouse / touch / pen handling relative to an element.
  AP.pointer = function (el, h, touchAction) {
    el.style.touchAction = touchAction || "none";
    let down = false;
    const pos = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    };
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      down = true;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      h.down && h.down(pos(e), e);
    });
    el.addEventListener("pointermove", (e) => {
      const p = pos(e);
      if (down) h.drag && h.drag(p, e);
      else h.hover && h.hover(p, e);
    });
    const up = (e) => {
      if (!down) return;
      down = false;
      h.up && h.up(pos(e), e);
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", (e) => {
      if (!down) h.leave && h.leave(e);
    });
  };

  /* --------------------------------------------------------------- math */
  AP.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  AP.lerp = (a, b, t) => a + (b - a) * t;
  AP.ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  AP.deg = Math.PI / 180;

  AP.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  AP.gauss = function (rand) {
    let u = 0;
    while (u === 0) u = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  };

  // Smooth 3D value noise in [-1, 1], plus fractal sum.
  AP.makeNoise3 = function (seed) {
    const rand = AP.rng(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) vals[i] = rand() * 2 - 1;
    const fade = (t) => t * t * (3 - 2 * t);
    const h = (x, y, z) => vals[perm[perm[perm[x] + y] + z]];
    function n3(x, y, z) {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const X = xi & 255, Y = yi & 255, Z = zi & 255;
      const X1 = (X + 1) & 255, Y1 = (Y + 1) & 255, Z1 = (Z + 1) & 255;
      const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
      const a = h(X, Y, Z) + u * (h(X1, Y, Z) - h(X, Y, Z));
      const b = h(X, Y1, Z) + u * (h(X1, Y1, Z) - h(X, Y1, Z));
      const c = h(X, Y, Z1) + u * (h(X1, Y, Z1) - h(X, Y, Z1));
      const d = h(X, Y1, Z1) + u * (h(X1, Y1, Z1) - h(X, Y1, Z1));
      const e = a + v * (b - a);
      const f = c + v * (d - c);
      return e + w * (f - e);
    }
    function fbm(x, y, z, oct) {
      let s = 0, amp = 1, norm = 0, fx = x, fy = y, fz = z;
      for (let o = 0; o < (oct || 4); o++) {
        s += amp * n3(fx, fy, fz);
        norm += amp;
        amp *= 0.5;
        fx = fx * 2.03 + 17.1; fy = fy * 2.03 + 3.7; fz = fz * 2.03 + 9.3;
      }
      return s / norm;
    }
    return { n3, fbm };
  };

  // Cyclic Jacobi eigen-solver for a real symmetric n x n matrix (row-major).
  // Returns {values, vectors}; eigenvector i is column i: vectors[k*n + i].
  AP.jacobi = function (A, n, wantVectors) {
    const a = Float64Array.from(A);
    const v = wantVectors ? new Float64Array(n * n) : null;
    if (v) for (let i = 0; i < n; i++) v[i * n + i] = 1;
    for (let sweep = 0; sweep < 50; sweep++) {
      let off = 0;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p * n + q] * a[p * n + q];
      if (off < 1e-24) break;
      for (let p = 0; p < n - 1; p++) {
        for (let q = p + 1; q < n; q++) {
          const apq = a[p * n + q];
          if (Math.abs(apq) < 1e-300) continue;
          const theta = (a[q * n + q] - a[p * n + p]) / (2 * apq);
          const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
          const c = 1 / Math.sqrt(t * t + 1), s = t * c;
          for (let k = 0; k < n; k++) {
            const akp = a[k * n + p], akq = a[k * n + q];
            a[k * n + p] = c * akp - s * akq;
            a[k * n + q] = s * akp + c * akq;
          }
          for (let k = 0; k < n; k++) {
            const apk = a[p * n + k], aqk = a[q * n + k];
            a[p * n + k] = c * apk - s * aqk;
            a[q * n + k] = s * apk + c * aqk;
          }
          if (v) {
            for (let k = 0; k < n; k++) {
              const vkp = v[k * n + p], vkq = v[k * n + q];
              v[k * n + p] = c * vkp - s * vkq;
              v[k * n + q] = s * vkp + c * vkq;
            }
          }
        }
      }
    }
    const values = new Float64Array(n);
    for (let i = 0; i < n; i++) values[i] = a[i * n + i];
    return { values, vectors: v };
  };

  /* ---------------------------------------------------------- colormaps */
  function hexToRgb(h) {
    const n = parseInt(h.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  AP.hexToRgb = hexToRgb;
  AP.makeLUT = function (stops, n) {
    n = n || 256;
    const rgb = stops.map(hexToRgb);
    const lut = new Uint8ClampedArray(n * 3);
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * (rgb.length - 1);
      const k = Math.min(rgb.length - 2, Math.floor(t));
      const f = t - k;
      for (let c = 0; c < 3; c++) lut[i * 3 + c] = rgb[k][c] + (rgb[k + 1][c] - rgb[k][c]) * f;
    }
    return lut;
  };
  AP.INFERNO = AP.makeLUT([
    "#000004", "#160b39", "#420a68", "#6a176e", "#932667", "#bc3754",
    "#dd513a", "#f37819", "#fca50a", "#f6d746", "#fcffa4",
  ]);
  AP.lutColor = function (lut, t) {
    const i = Math.round(AP.clamp(t, 0, 1) * (lut.length / 3 - 1)) * 3;
    return `rgb(${lut[i]},${lut[i + 1]},${lut[i + 2]})`;
  };
  AP.rgba = function (hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };

  /* ------------------------------------------------------------- scales */
  AP.lin = function (d0, d1, r0, r1) {
    const k = (r1 - r0) / (d1 - d0);
    const f = (v) => r0 + (v - d0) * k;
    f.inv = (p) => d0 + (p - r0) / k;
    f.d = [d0, d1];
    return f;
  };
  AP.logScale = function (d0, d1, r0, r1) {
    const l0 = Math.log10(d0), l1 = Math.log10(d1);
    const k = (r1 - r0) / (l1 - l0);
    const f = (v) => r0 + (Math.log10(v) - l0) * k;
    f.inv = (p) => Math.pow(10, l0 + (p - r0) / k);
    f.d = [d0, d1];
    f.log = true;
    return f;
  };
  AP.niceTicks = function (d0, d1, n) {
    const lo = Math.min(d0, d1), hi = Math.max(d0, d1);
    const span = hi - lo;
    if (!(span > 0)) return [lo];
    let step = Math.pow(10, Math.floor(Math.log10(span / n)));
    const err = (n / span) * step;
    if (err <= 0.15) step *= 10;
    else if (err <= 0.35) step *= 5;
    else if (err <= 0.75) step *= 2;
    const out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  };

  // Draw a hairline plot frame with ticks and labels.
  // o = {x, y: scales; box: [x0, y0, x1, y1]; xticks, yticks; xfmt, yfmt; xlabel, ylabel; grid}
  AP.frame = function (ctx, o) {
    const [x0, y0, x1, y1] = o.box;
    const C = AP.C;
    ctx.save();
    ctx.lineWidth = 1;
    if (o.grid !== false) {
      ctx.strokeStyle = C.grid;
      ctx.beginPath();
      (o.xticks || []).forEach((t) => {
        const px = Math.round(o.x(t)) + 0.5;
        if (px > x0 + 1 && px < x1 - 1) { ctx.moveTo(px, y0); ctx.lineTo(px, y1); }
      });
      (o.yticks || []).forEach((t) => {
        const py = Math.round(o.y(t)) + 0.5;
        if (py > y0 + 1 && py < y1 - 1) { ctx.moveTo(x0, py); ctx.lineTo(x1, py); }
      });
      ctx.stroke();
    }
    ctx.strokeStyle = C["line-2"];
    ctx.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(x1 - x0), Math.round(y1 - y0));
    ctx.fillStyle = C["ink-3"];
    ctx.font = AP.font.mono(10.5);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const xf = o.xfmt || ((v) => String(v));
    const yf = o.yfmt || ((v) => String(v));
    ctx.strokeStyle = C["line-2"];
    ctx.beginPath();
    (o.xticks || []).forEach((t) => {
      const px = Math.round(o.x(t)) + 0.5;
      if (px < x0 - 0.5 || px > x1 + 0.5) return;
      ctx.moveTo(px, y1); ctx.lineTo(px, y1 + 4);
      if (!o.noXLabels) ctx.fillText(xf(t), px, y1 + 6);
    });
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    (o.yticks || []).forEach((t) => {
      const py = Math.round(o.y(t)) + 0.5;
      if (py < y0 - 0.5 || py > y1 + 0.5) return;
      ctx.moveTo(x0 - 4, py); ctx.lineTo(x0, py);
      if (!o.noYLabels) ctx.fillText(yf(t), x0 - 7, py);
    });
    ctx.stroke();
    ctx.fillStyle = C["ink-2"];
    ctx.font = AP.font.mono(11);
    if (o.xlabel) {
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(o.xlabel, (x0 + x1) / 2, o.xlabelY || y1 + 36);
    }
    if (o.ylabel) {
      ctx.save();
      ctx.translate(o.ylabelX || x0 - 44, (y0 + y1) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(o.ylabel, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  AP.fmt = function (v, d) {
    if (!isFinite(v)) return "-";
    return v.toFixed(d === undefined ? 1 : d);
  };
  AP.sup = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", ".": "·" };
  AP.pow10 = function (e) {
    return "10" + String(e).split("").map((c) => AP.sup[c] || c).join("");
  };

  /* ------------------------------------------------------------ HEALPix */
  // RING-scheme pixelisation (Gorski et al. 2005), as in the HEALPix C library.
  AP.healpix = {
    npix: (nside) => 12 * nside * nside,
    ang2pix(nside, theta, phi) {
      const z = Math.cos(theta), za = Math.abs(z);
      let tt = phi % (2 * Math.PI);
      if (tt < 0) tt += 2 * Math.PI;
      tt /= Math.PI / 2;
      if (za <= 2 / 3) {
        const t1 = nside * (0.5 + tt), t2 = nside * z * 0.75;
        const jp = Math.floor(t1 - t2), jm = Math.floor(t1 + t2);
        const ir = nside + 1 + jp - jm;
        const kshift = 1 - (ir & 1);
        let ip = Math.floor((jp + jm - nside + kshift + 1) / 2);
        const m = 4 * nside;
        ip = ((ip % m) + m) % m;
        return 2 * nside * (nside - 1) + (ir - 1) * m + ip;
      }
      const tp = tt - Math.floor(tt);
      const tmp = nside * Math.sqrt(3 * (1 - za));
      const jp = Math.floor(tp * tmp), jm = Math.floor((1 - tp) * tmp);
      const ir = jp + jm + 1;
      let ip = Math.floor(tt * ir);
      const m = 4 * ir;
      ip = ((ip % m) + m) % m;
      if (z > 0) return 2 * ir * (ir - 1) + ip;
      return 12 * nside * nside - 2 * ir * (ir + 1) + ip;
    },
    pix2ang(nside, ipix) {
      const ncap = 2 * nside * (nside - 1), npix = 12 * nside * nside;
      let z, phi;
      if (ipix < ncap) {
        const iring = (1 + Math.floor(Math.sqrt(1 + 2 * ipix))) >> 1;
        const iphi = ipix + 1 - 2 * iring * (iring - 1);
        z = 1 - (iring * iring) / (3 * nside * nside);
        phi = ((iphi - 0.5) * Math.PI) / (2 * iring);
      } else if (ipix < npix - ncap) {
        const ip = ipix - ncap;
        const iring = Math.floor(ip / (4 * nside)) + nside;
        const iphi = (ip % (4 * nside)) + 1;
        const fodd = (iring + nside) & 1 ? 1 : 0.5;
        z = ((2 * nside - iring) * 2) / (3 * nside);
        phi = ((iphi - fodd) * Math.PI) / (2 * nside);
      } else {
        const ip = npix - ipix;
        const iring = (1 + Math.floor(Math.sqrt(2 * ip - 1))) >> 1;
        const iphi = 4 * iring + 1 - (ip - 2 * iring * (iring - 1));
        z = -1 + (iring * iring) / (3 * nside * nside);
        phi = ((iphi - 0.5) * Math.PI) / (2 * iring);
      }
      return [Math.acos(AP.clamp(z, -1, 1)), phi];
    },
  };

  // Mollweide projection on the unit ellipse x in [-2, 2], y in [-1, 1].
  AP.mollweide = {
    inv(x, y) {
      if (Math.abs(y) > 1) return null;
      const t = Math.asin(y);
      const c = Math.cos(t);
      const lon = (Math.PI * x) / (2 * (c || 1e-9));
      if (Math.abs(lon) > Math.PI) return null;
      const lat = Math.asin(AP.clamp((2 * t + Math.sin(2 * t)) / Math.PI, -1, 1));
      return [lon, lat];
    },
    fwd(lon, lat) {
      let t = lat;
      const target = Math.PI * Math.sin(lat);
      for (let i = 0; i < 12; i++) {
        const f = 2 * t + Math.sin(2 * t) - target;
        const d = 2 + 2 * Math.cos(2 * t);
        if (Math.abs(d) < 1e-9) break;
        t -= f / d;
      }
      return [(2 * lon * Math.cos(t)) / Math.PI, Math.sin(t)];
    },
  };

  /* ----------------------------------------------------------- DOM bits */
  AP.$ = (sel, root) => (root || document).querySelector(sel);
  AP.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  AP.setText = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };

  AP.registry = [];
  AP.register = function (selector, init) {
    AP.registry.push({ selector, init });
  };
})();
