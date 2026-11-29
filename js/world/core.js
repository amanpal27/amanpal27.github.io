/* 3D engine core: renderer, bloom, shared particle shaders, quality governor.
   Uses Three.js r128 (classic build) loaded from jsDelivr. */
(function () {
  "use strict";
  const W = (window.W = window.W || {});
  W.isMobile = window.matchMedia("(max-width: 760px)").matches || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  W.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  W.deg = Math.PI / 180;

  /* ------------------------------------------------------ point shaders */
  // Soft round sprites, additive. size is in pixels at distance uScale.
  const VS_ATT = `
    attribute float size;
    attribute vec3 color;
    attribute float phase;
    uniform float uTime, uOpacity, uPx, uScale, uTwinkle, uMaxSize, uSpin;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      if (uSpin != 0.0) {
        float r = length(p.xz);
        float a = uTime * uSpin / (1.0 + 0.35 * r);
        float c = cos(a), s = sin(a);
        p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z);
      }
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float sz = size * uPx * uScale / max(-mv.z, 0.0001);
      float alpha = uOpacity * (1.0 + uTwinkle * sin(uTime * (1.3 + 2.1 * phase) + 37.0 * phase));
      if (sz < 1.6) { alpha *= sz / 1.6; sz = 1.6; }
      gl_PointSize = min(sz, uMaxSize * uPx);
      vColor = color;
      vAlpha = alpha;
    }`;
  const VS_FIX = `
    attribute float size;
    attribute vec3 color;
    attribute float phase;
    uniform float uTime, uOpacity, uPx, uTwinkle;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float tw = 1.0 + uTwinkle * sin(uTime * (0.7 + 2.3 * phase) + 61.0 * phase) * smoothstep(1.2, 3.5, size);
      gl_PointSize = max(size * uPx, 1.0);
      vColor = color;
      vAlpha = uOpacity * tw;
    }`;
  const FS_SOFT = `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = dot(c, c) * 4.0;
      if (d > 1.0) discard;
      float a = exp(-d * 5.5) + 0.25 * (1.0 - d) * (1.0 - d);
      gl_FragColor = vec4(vColor, a * vAlpha);
    }`;

  W.pointsMaterial = function (o) {
    o = o || {};
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: o.opacity === undefined ? 1 : o.opacity },
        uPx: { value: W.px || 1 },
        uScale: { value: o.scale || 300 },
        uTwinkle: { value: o.twinkle || 0 },
        uMaxSize: { value: o.maxSize || 48 },
        uSpin: { value: o.spin || 0 },
      },
      vertexShader: o.fixed ? VS_FIX : VS_ATT,
      fragmentShader: FS_SOFT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  };

  // Build a Points object from typed arrays.
  W.makePoints = function (pos, col, size, phase, matOpts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    if (!phase) {
      phase = new Float32Array(size.length);
      for (let i = 0; i < phase.length; i++) phase[i] = Math.random();
    }
    g.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
    const p = new THREE.Points(g, W.pointsMaterial(matOpts));
    p.frustumCulled = false;
    W.allPointMats.push(p.material);
    return p;
  };
  W.allPointMats = [];

  // Radial-gradient texture for glows and flashes.
  W.glowTexture = function (stops, size) {
    size = size || 128;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(([o, col]) => grd.addColorStop(o, col));
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c);
    return t;
  };
  W.ringTexture = function (size) {
    size = size || 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size / 2);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(0.72, "rgba(255,255,255,0.0)");
    grd.addColorStop(0.86, "rgba(255,255,255,0.9)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  };

  W.sprite = function (tex, color, opacity) {
    const m = new THREE.SpriteMaterial({
      map: tex,
      color: new THREE.Color(color || 0xffffff),
      transparent: true,
      opacity: opacity === undefined ? 1 : opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return new THREE.Sprite(m);
  };

  W.smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  W.lerp = (a, b, t) => a + (b - a) * t;
  W.v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // Catmull-Rom path through keyframes, t in [0, 1].
  W.path = function (points) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    return (t) => curve.getPoint(Math.min(1, Math.max(0, t)));
  };

  /* ---------------------------------------------------------- renderer */
  W.start = function (canvas) {
    if (!window.THREE) return false;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !W.isMobile, powerPreference: "high-performance" });
    } catch (e) {
      return false;
    }
    if (!renderer.getContext()) return false;
    W.maxPx = W.isMobile ? 1.3 : 1.6;
    W.px = Math.min(window.devicePixelRatio || 1, W.maxPx);
    renderer.setPixelRatio(W.px);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x020306, 1);
    const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 40000);
    const composer = new THREE.EffectComposer(renderer);
    const renderPass = new THREE.RenderPass(new THREE.Scene(), camera);
    composer.addPass(renderPass);
    const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 1.05, 0.55, 0.18);
    composer.addPass(bloom);
    W.renderer = renderer;
    W.camera = camera;
    W.composer = composer;
    W.renderPass = renderPass;
    W.bloom = bloom;
    W.useBloom = true;

    const resize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setPixelRatio(W.px);
      renderer.setSize(w, h, false);
      composer.setPixelRatio ? composer.setPixelRatio(W.px) : null;
      composer.setSize(w, h);
      bloom.setSize(Math.round((w * W.px) / 2), Math.round((h * W.px) / 2));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      W.allPointMats.forEach((m) => (m.uniforms.uPx.value = W.px));
    };
    window.addEventListener("resize", resize);
    W.resize = resize;
    resize();
    return true;
  };

  // Drop resolution, then bloom, if the frame rate sags.
  W.governor = (function () {
    let acc = 0, frames = 0, stage = 0;
    return function (dt) {
      acc += dt;
      frames++;
      if (acc < 2.5) return;
      const fps = frames / acc;
      acc = 0;
      frames = 0;
      if (fps < 34 && stage === 0 && W.px > 1) {
        W.px = 1;
        W.resize();
        stage = 1;
      } else if (fps < 30 && stage <= 1) {
        W.useBloom = false;
        stage = 2;
      }
    };
  })();

  W.render = function (scene) {
    W.renderPass.scene = scene;
    if (W.useBloom) W.composer.render();
    else W.renderer.render(scene, W.camera);
  };
})();
