/* Opening: a dispersed sweep is tuned in, dedispersed and locked, then the
   observatory is revealed. Plays once per visit; skippable. */
(function () {
  "use strict";
  const el = document.getElementById("intro");
  if (!el) return;
  const W = window.W || {}, AP = window.AP;
  let seen = false;
  try { seen = sessionStorage.getItem("ap-intro") === "1"; } catch (e) { /* private mode */ }
  if (seen || W.reduced) { el.remove(); return; }
  try { sessionStorage.setItem("ap-intro", "1"); } catch (e) { /* ignore */ }

  const cv = el.querySelector("canvas"), ctx = cv.getContext("2d");
  const status = document.getElementById("intro-status"), read = el.querySelector(".intro-read");
  let w = 0, h = 0;
  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  layout();
  window.addEventListener("resize", layout);
  const rnd = AP.rng(240101);
  const dots = [];
  for (let i = 0; i < 1100; i++) dots.push([rnd(), rnd(), rnd()]);

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    el.classList.add("gone");
    setTimeout(() => el.remove(), 900);
  };
  el.querySelector(".intro-skip").addEventListener("click", finish);
  window.addEventListener("keydown", finish, { once: true });
  window.addEventListener("wheel", finish, { once: true, passive: true });
  window.addEventListener("touchmove", finish, { once: true, passive: true });

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const t0 = performance.now();
  let lastLabel = "";
  const say = (s) => { if (s !== lastLabel) { lastLabel = s; status.textContent = s; } };

  function draw(s) {
    ctx.clearRect(0, 0, w, h);
    const y0 = h * 0.24, y1 = h * 0.7, xc = w * 0.5, span = Math.min(w * 0.36, 520);
    // channel grid and receiver noise
    ctx.strokeStyle = "rgba(238,233,222,0.035)";
    ctx.lineWidth = 1;
    for (let k = 0; k <= 32; k++) {
      const y = Math.round(y0 + ((y1 - y0) * k) / 32) + 0.5;
      ctx.beginPath(); ctx.moveTo(xc - span * 1.2, y); ctx.lineTo(xc + span * 1.2, y); ctx.stroke();
    }
    const flick = s * 9;
    dots.forEach((d, i) => {
      const a = 0.05 + 0.2 * Math.abs(Math.sin(d[2] * 50 + flick * (0.3 + d[2])));
      ctx.fillStyle = `rgba(170,130,220,${a})`;
      ctx.fillRect(xc - span * 1.2 + d[0] * span * 2.4, y0 + d[1] * (y1 - y0), 1.5, 1.5);
    });
    ctx.fillStyle = "rgba(188,182,170,0.7)";
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText("800 MHz", xc - span * 1.25, y0 + 4);
    ctx.fillText("400 MHz", xc - span * 1.25, y1 + 4);

    const p = Math.min(1, s / 1.05);
    const K = s < 1.05 ? 1 : Math.max(0, 1 - ease(Math.min(1, (s - 1.05) / 0.9)));
    const N = 90;
    ctx.save();
    ctx.shadowColor = "rgba(245,165,36,0.9)";
    ctx.shadowBlur = 18;
    ctx.strokeStyle = "rgba(255,190,90,0.95)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= N * p; i++) {
      const nu = 0.8 - (0.4 * i) / N;
      const f = (1 / (nu * nu) - 1 / 0.64) / (1 / 0.16 - 1 / 0.64);
      const x = xc + K * (f * span * 2 - span);
      const y = y0 + ((y1 - y0) * i) / N;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // locked: the line blooms into light
    if (s > 1.95) {
      const q = Math.min(1, (s - 1.95) / 0.75);
      const grd = ctx.createRadialGradient(xc, (y0 + y1) / 2, 0, xc, (y0 + y1) / 2, Math.max(w, h) * (0.1 + 0.9 * ease(q)));
      grd.addColorStop(0, `rgba(255,236,200,${0.9 * (1 - q * 0.6)})`);
      grd.addColorStop(0.35, `rgba(245,165,36,${0.35 * (1 - q)})`);
      grd.addColorStop(1, "rgba(3,4,7,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
    }

    if (s < 1.05) say("Tuning 400 to 800 MHz");
    else if (s < 1.95) say(`Dedispersing · trial DM ${(557.4 * ease(Math.min(1, (s - 1.05) / 0.9))).toFixed(1)} pc cm⁻³`);
    else { say("Signal locked"); read.classList.add("locked"); }
  }

  function frame(now) {
    if (done) return;
    const s = (now - t0) / 1000;
    draw(s);
    if (s > 2.75 && (W.readyA || s > 7)) finish();
    else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
