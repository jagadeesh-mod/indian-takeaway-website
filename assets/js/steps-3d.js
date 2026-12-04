/* =========================================================
   "Pick Up & Delivery" in 3D
   - Each card tilts in 3D toward the pointer (CSS perspective)
     with a moving glare; its layers sit at different depths.
   - Each icon is a real Three.js object built in code:
       01 copper handi with curry + rising steam
       02 stack of gold mohur coins (payment)
       03 steel & brass Indian tiffin carrier
   Three.js is only downloaded when the section comes near the
   viewport, so the hero stays fast. If WebGL is unavailable the
   flat SVG icons stay in place.
   ========================================================= */
(function () {
  const section = document.querySelector('.steps-section');
  if (!section) return;
  const steps = [...section.querySelectorAll('.step')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* ---------- 1. CSS 3D tilt + glare ---------- */
  steps.forEach((card) => {
    card.insertAdjacentHTML('beforeend', '<span class="step-glare" aria-hidden="true"></span>');
    if (!fine || reduce) return;
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (px * 14).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-py * 12).toFixed(2) + 'deg');
      card.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(1) + '%');
      card.classList.add('tilting');
      card._pointer = { x: px, y: py };
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg');
      card.classList.remove('tilting');
      card._pointer = null;
    });
  });

  /* ---------- 2. Lazy-load Three.js near the section ---------- */
  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    if (window.THREE) return init();
    const s = document.createElement('script');
    s.src = THREE_URL; s.async = true; s.onload = init;
    document.head.appendChild(s);
  }, { rootMargin: '1200px 0px' });
  io.observe(section);

  function init() {
    const THREE = window.THREE;
    if (!THREE) return;

    // Shared environment map: dim, warm "restaurant" light so metals never blow out to white
    function makeEnv(renderer) {
      const pm = new THREE.PMREMGenerator(renderer);
      const env = new THREE.Scene();
      env.background = new THREE.Color(0x0c0b0b);
      const panel = (w, h, color, pos, rot) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
        m.position.set(...pos); if (rot) m.rotation.set(...rot); env.add(m);
      };
      panel(2.6, 1, 0xe6dccc, [0.6, 5, 0.8], [Math.PI / 2, 0, 0]); // small bright softbox (crisp highlight)
      panel(1.2, 3, 0x7a7268, [5, 1.2, 2], [0, -Math.PI / 2, 0]);  // dim side strip
      panel(0.8, 2.2, 0x8a6430, [-5, 1, 1], [0, Math.PI / 2, 0]);  // amber kicker
      panel(6, 3, 0x070606, [0, -1, -5]);                          // near-black back
      const tex = pm.fromScene(env, 0.06).texture;
      pm.dispose();
      return tex;
    }

    // Procedural "hand-hammered" texture: fine dents for metal, breaks up the CG look
    const hammered = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const x = c.getContext('2d');
      x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const r = 3 + Math.random() * 9, px = Math.random() * 256, py = Math.random() * 256;
        const gr = x.createRadialGradient(px, py, 0, px, py, r);
        const v = Math.random() < 0.5 ? 255 : 0;
        gr.addColorStop(0, `rgba(${v},${v},${v},.22)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
        x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
      return t;
    })();

    // Soft contact shadow under each object
    const shadowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(0.55, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();

    const metal = (color, rough, bump = 0.012, envI = 0.75) => new THREE.MeshStandardMaterial({
      color, metalness: 1, roughness: rough, bumpMap: hammered, bumpScale: bump, roughnessMap: hammered, envMapIntensity: envI,
    });
    const MAT = {
      copper: () => {
        const m = new THREE.MeshPhysicalMaterial({
          color: 0x9a3410, metalness: 0.78, roughness: 0.27, bumpMap: hammered, bumpScale: 0.035, roughnessMap: hammered,
          envMapIntensity: 0.32, clearcoat: 0.45, clearcoatRoughness: 0.16,
        });
        return m;
      },
      brass: () => metal(0xbf8f38, 0.36, 0.008),
      gold: () => metal(0xd8a338, 0.3, 0.004, 1.0),
      goldDeep: () => metal(0xb07f24, 0.38, 0.006, 0.9),
      steel: () => metal(0x8d9298, 0.24, 0.008, 1.0),
      curry: () => new THREE.MeshStandardMaterial({ color: 0x8f2e10, metalness: 0, roughness: 0.6 }),
      leaf: () => new THREE.MeshStandardMaterial({ color: 0x3d7a33, metalness: 0, roughness: 0.65 }),
      ink: () => new THREE.MeshStandardMaterial({ color: 0x1a0709, metalness: 0.2, roughness: 0.5 }),
    };
    const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

    /* ----- 01 Handi with curry + steam ----- */
    function buildHandi() {
      const g = new THREE.Group();
      const body = new THREE.Mesh(lathe([[0, 0], [0.42, 0], [0.6, 0.07], [0.77, 0.27], [0.82, 0.48], [0.76, 0.7], [0.6, 0.85], [0.52, 0.9], [0.53, 0.96], [0.63, 1.0], [0.66, 1.04], [0.6, 1.06], [0.5, 1.0]]), MAT.copper());
      body.material.side = THREE.DoubleSide;
      // Tonal gradient: darker, oxidised base → bright shoulder → slightly darker neck (reads as real copper)
      {
        const pos = body.geometry.attributes.position, cols = new Float32Array(pos.count * 3);
        for (let k = 0; k < pos.count; k++) {
          const y = pos.getY(k);
          let v = y < 0.55 ? 0.32 + (y / 0.55) * 0.68 : 1 - Math.min(0.3, (y - 0.55) * 0.6);
          cols[k * 3] = v; cols[k * 3 + 1] = v * 0.92; cols[k * 3 + 2] = v * 0.85;
        }
        body.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        body.material.vertexColors = true;
      }
      g.add(body);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.815, 0.022, 12, 80), MAT.brass());
      band.rotation.x = Math.PI / 2; band.position.y = 0.5; g.add(band);
      const band2 = band.clone(); band2.scale.setScalar(0.94); band2.position.y = 0.36; g.add(band2);
      const curry = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), MAT.curry());
      curry.rotation.x = -Math.PI / 2; curry.position.y = 0.95; g.add(curry);
      // garnish: a few coriander leaves + chicken pieces
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, r = 0.1 + Math.random() * 0.28;
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), MAT.leaf());
        lf.scale.set(1, 0.25, 0.6); lf.position.set(Math.cos(a) * r, 0.965, Math.sin(a) * r); lf.rotation.y = a; g.add(lf);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.6, r = 0.22;
        const ch = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshStandardMaterial({ color: 0xa8502a, roughness: 0.62 }));
        ch.scale.set(1, 0.6, 0.8); ch.position.set(Math.cos(a) * r, 0.97, Math.sin(a) * r); g.add(ch);
      }
      // steam puffs
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(235,215,190,.7)'); gr.addColorStop(1, 'rgba(235,215,190,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c);
      const puffs = [];
      for (let i = 0; i < 9; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
        s.userData = { off: i / 9, x: (Math.random() - 0.5) * 0.4 };
        g.add(s); puffs.push(s);
      }
      g.userData.tick = (t) => {
        puffs.forEach((s) => {
          const k = (t * 0.25 + s.userData.off) % 1;
          s.position.set(s.userData.x + Math.sin(k * 6 + s.userData.off * 10) * 0.12, 1.05 + k * 1.0, 0);
          s.scale.setScalar(0.25 + k * 0.55);
          s.material.opacity = Math.sin(k * Math.PI) * 0.22;
        });
      };
      g.position.y = -0.62;
      return g;
    }

    /* ----- 02 Gold mohur coins (payment) ----- */
    function starShape(rOut, rIn, n) {
      const sh = new THREE.Shape();
      for (let i = 0; i <= n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? rIn : rOut;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        i ? sh.lineTo(x, y) : sh.moveTo(x, y);
      }
      return sh;
    }
    function buildCoin(face) {
      const c = new THREE.Group();
      // body with raised rim and recessed field
      const body = new THREE.Mesh(lathe([[0, 0], [0.47, 0], [0.5, 0.012], [0.51, 0.04], [0.5, 0.068], [0.47, 0.08], [0.43, 0.08], [0.415, 0.066], [0, 0.066]], 72), MAT.gold());
      c.add(body);
      // reeded edge
      const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.512, 0.512, 0.05, 72, 1, true), MAT.goldDeep());
      edge.position.y = 0.04; c.add(edge);
      if (face) {
        // beaded border + embossed eight-point star + centre boss
        for (let i = 0; i < 32; i++) {
          const a = (i / 32) * Math.PI * 2;
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), MAT.gold());
          b.position.set(Math.cos(a) * 0.37, 0.07, Math.sin(a) * 0.37); c.add(b);
        }
        const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.27, 0.13, 8), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }), MAT.gold());
        star.rotation.x = -Math.PI / 2; star.position.y = 0.066; c.add(star);
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.goldDeep());
        boss.position.y = 0.09; c.add(boss);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.008, 8, 60), MAT.goldDeep());
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; c.add(ring);
      }
      return c;
    }
    function buildCoins() {
      const g = new THREE.Group();
      // stack
      for (let i = 0; i < 6; i++) {
        const coin = buildCoin(i === 5);
        coin.position.set((Math.random() - 0.5) * 0.05 - 0.42, i * 0.082, (Math.random() - 0.5) * 0.05 - 0.15);
        coin.rotation.y = Math.random() * Math.PI;
        g.add(coin);
      }
      // two coins standing in front, showing the embossed face
      const a = buildCoin(true);
      a.rotation.set(Math.PI / 2 - 0.25, 0, 0.18); a.scale.setScalar(0.92); a.position.set(0.42, 0.47, 0.05); g.add(a);
      const b = buildCoin(true);
      b.rotation.set(Math.PI / 2 - 0.4, 0.3, -0.2); b.scale.setScalar(0.7); b.position.set(0.18, 0.3, 0.6); g.add(b);
      g.position.y = -0.5;
      g.userData.base = -0.5;
      g.userData.tick = () => {};
      return g;
    }

    /* ----- 03 Tiffin carrier ----- */
    function buildTiffin() {
      const g = new THREE.Group();
      const tier = () => lathe([[0, 0], [0.42, 0], [0.47, 0.02], [0.5, 0.06], [0.5, 0.28], [0.47, 0.32], [0, 0.32]], 56);
      const steel = MAT.steel(), brass = MAT.brass();
      for (let i = 0; i < 3; i++) {
        const t = new THREE.Mesh(tier(), steel); t.position.y = i * 0.35; g.add(t);
        const b = new THREE.Mesh(new THREE.TorusGeometry(0.503, 0.016, 10, 72), brass);
        b.rotation.x = Math.PI / 2; b.position.y = i * 0.35 + 0.16; g.add(b);
      }
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), steel);
      lid.scale.y = 0.25; lid.position.y = 1.02; g.add(lid);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), brass); knob.position.y = 1.15; g.add(knob);
      [-1, 1].forEach((sd) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.38, 12), brass);
        rod.position.set(sd * 0.56, 0.62, 0); g.add(rod);
        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.12), brass);
        clip.position.set(sd * 0.53, 0.02, 0); g.add(clip);
      });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.16, 12), brass);
      bar.rotation.z = Math.PI / 2; bar.position.y = 1.31; g.add(bar);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 12, 40, Math.PI), brass);
      handle.position.y = 1.31; g.add(handle);
      g.position.y = -0.72; g.scale.setScalar(0.92);
      g.userData.tick = () => {};
      return g;
    }

    const builders = [buildHandi, buildCoins, buildTiffin];
    const scenes = [];

    steps.forEach((card, i) => {
      const icon = card.querySelector('.step-icon');
      if (!icon || !builders[i]) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'step-3d';
      canvas.setAttribute('aria-hidden', 'true');
      icon.appendChild(canvas);
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      } catch (e) { canvas.remove(); return; }
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.LinearToneMapping;
      renderer.toneMappingExposure = 0.82;
      renderer.physicallyCorrectLights = false;

      const scene = new THREE.Scene();
      scene.environment = makeEnv(renderer);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      cam.position.set(0, 0.62, 5.7); cam.lookAt(0, 0.05, 0);
      scene.add(new THREE.HemisphereLight(0xffe6c8, 0x0a0605, 0.1));
      const key = new THREE.DirectionalLight(0xffe9cc, 1.6); key.position.set(3.5, 3.2, 1.6); scene.add(key);
      const rim = new THREE.DirectionalLight(0xff9a3c, 0.85); rim.position.set(-3, 1.5, -2.5); scene.add(rim);

      const obj = builders[i]();
      const pivot = new THREE.Group(); pivot.add(obj); scene.add(pivot);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = (obj.userData.base ?? obj.position.y) - 0.01;
      scene.add(shadow);

      const size = () => {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      };
      size();
      icon.classList.add('is-3d');
      scenes.push({ card, renderer, scene, cam, pivot, obj, size, spin: 0, ry: 0, rx: 0, phase: i * 1.7 });
    });

    addEventListener('resize', () => scenes.forEach((s) => s.size()));
    let visible = true;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '100px 0px' }).observe(section);

    const clock = new THREE.Clock();
    function frame() {
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
      scenes.forEach((s) => {
        const p = s.card._pointer;
        const hovering = !!p;
        s.spin += dt * (hovering ? 0.9 : 0.35);
        const targetY = hovering ? p.x * 1.1 : Math.sin(t * 0.5 + s.phase) * 0.5;
        const targetX = hovering ? p.y * 0.5 : 0;
        s.ry += (targetY - s.ry) * 0.08; s.rx += (targetX - s.rx) * 0.08;
        // handi + tiffin spin around their axis; the card sways instead
        s.pivot.rotation.y = s.ry + (s.card === steps[1] ? Math.sin(t * 0.6) * 0.35 - 0.15 : s.spin);
        s.pivot.rotation.x = s.rx;
        s.pivot.position.y = Math.sin(t * 1.4 + s.phase) * 0.05;
        const sc = hovering ? 1.08 : 1; s.pivot.scale.setScalar(s.pivot.scale.x + (sc - s.pivot.scale.x) * 0.1);
        s.obj.userData.tick && s.obj.userData.tick(t);
        s.renderer.render(s.scene, s.cam);
      });
    }
    if (reduce) { frame(); return; }
    (function loop() {
      requestAnimationFrame(loop);
      if (visible && !document.hidden) frame();
    })();
  }
})();
