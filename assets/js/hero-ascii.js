/* =========================================================
   ASCII dish hero
   A transparent dish cutout cycles through three looks:
     ascii  → typed glyphs in the brand colour
     photo  → the real dish
   Changes dissolve cell by cell. The pointer reveals the
   "other" look underneath, and loose glyphs (# = + × → { })
   drift around the dish and trail the cursor. Dishes rotate
   with an assemble / scatter transition.
   ========================================================= */
(function () {
  const DISHES = window.HERO_DISHES || [];
  const hero = document.querySelector('.hero');
  const canvas = document.querySelector('.ascii-canvas');
  const gcan = document.querySelector('.glyph-canvas');
  if (!DISHES || !DISHES.length || !hero || !canvas) return;

  const wrap = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const g = gcan.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  const css = getComputedStyle(hero);
  const hex = (h) => { h = h.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const INK = hex(css.getPropertyValue('--hero-ink') || '#c8410e');
  const INK_DEEP = hex(css.getPropertyValue('--hero-ink-deep') || '#7a1f05');
  const PAPER = hex(css.getPropertyValue('--hero-paper') || '#f6ecdc');
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  const RAMP = ' .:-=+*#%@';                     // light → dense
  const LOOSE = ['#', '=', '+', '×', '→', '{', '}', '◆', '*', '/', '<', '>', '✦', '·', '%'];
  const CELL = 9;                                  // css px per glyph cell
  const STEPS = [                                  // per-dish timeline: quick glyphs → long look at the real dish → quick glyphs
    { mode: 'ascii', hold: 500 },
    { mode: 'photo', hold: 2800 },
    { mode: 'ascii', hold: 400 },
  ]
  const TRANS = 600;                               // dissolve duration (ms)

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let prepared = [];                               // cut-out canvases per dish
  let layers = null;                               // render layers for the current dish at current size
  let dishIndex = 0, stepIndex = 0;
  let mode = 'none', nextMode = null, transStart = 0, holdUntil = 0;
  let pendingDish = null;
  let w = 0, h = 0;
  let pointer = null;                              // in canvas css px
  let heroPointer = null;                          // in hero css px
  let running = false, visible = true;

  /* ---------- Asset preparation ---------- */
  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const mkCanvas = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };

  async function prepare(d) {
    const [im, mk] = await Promise.all([loadImg(d.img), loadImg(d.mask)]);
    if (!im || !mk) return null;
    const { c, x } = mkCanvas(im.width, im.height);
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(mk, 0, 0, im.width, im.height);
    // Trim to the opaque bounding box
    const px = x.getImageData(0, 0, c.width, c.height).data;
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
    for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) {
      if (px[(y * c.width + xx) * 4 + 3] > 20) { if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    const pad = 8;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(c.width, maxX + pad); maxY = Math.min(c.height, maxY + pad);
    const t = mkCanvas(maxX - minX, maxY - minY);
    t.x.drawImage(c, minX, minY, t.c.width, t.c.height, 0, 0, t.c.width, t.c.height);
    const word = (d.word || d.name.split(' ').pop()).toUpperCase();
    return { name: d.name, word, src: t.c, aspect: t.c.height / t.c.width };
  }

  function sizeFor(dish) {
    const maxW = wrap.clientWidth;
    const maxH = Math.max(220, hero.clientHeight * 0.6);
    let W = maxW, H = W * dish.aspect;
    if (H > maxH) { H = maxH; W = H / dish.aspect; }
    return { W: Math.round(W), H: Math.round(H) };
  }

  function build(dish) {
    ({ W: w, H: h } = sizeFor(dish));
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    canvas.width = W; canvas.height = H;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';

    const photo = mkCanvas(W, H);
    photo.x.imageSmoothingQuality = 'high';
    photo.x.drawImage(dish.src, 0, 0, W, H);

    // Cell grid sampled from the dish
    const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
    const s = mkCanvas(cols, rows);
    s.x.drawImage(dish.src, 0, 0, cols, rows);
    const sd = s.x.getImageData(0, 0, cols, rows).data;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = (r * cols + c) * 4, a = sd[k + 3] / 255;
      if (a < 0.03) continue;
      const l = (0.299 * sd[k] + 0.587 * sd[k + 1] + 0.114 * sd[k + 2]) / 255;
      cells.push({ c, r, l, a, th: Math.random() * 0.7 + (r / rows) * 0.3, rr: Math.random() });
    }

    // Three ASCII variants, so glyphs shimmer
    const cs = CELL * dpr;
    const ascii = [0, 1, 2].map((v) => {
      const L = mkCanvas(W, H);
      L.x.font = `700 ${Math.round(cs * 1.08)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      L.x.textAlign = 'center'; L.x.textBaseline = 'middle';
      for (const cell of cells) {
        if (cell.a < 0.35) continue;
        let i = Math.round((1 - Math.min(1, cell.l * 1.15)) * (RAMP.length - 1));
        if (v && Math.random() < 0.2) i = Math.max(1, Math.min(RAMP.length - 1, i + (Math.random() < 0.5 ? -1 : 1)));
        if (i === 0) i = 1;
        L.x.fillStyle = rgba(cell.l < 0.35 ? INK_DEEP : INK, (0.5 + 0.5 * (1 - cell.l)) * cell.a);
        L.x.fillText(RAMP[i], (cell.c + 0.5) * cs, (cell.r + 0.5) * cs);
      }
      return L.c;
    });

    layers = { photo: photo.c, ascii, cells, cols, rows, cs, dish };
  }

  /* ---------- Timeline ---------- */
  function goTo(m, now) { nextMode = m; transStart = now; }
  function startStep(now) {
    const st = STEPS[stepIndex];
    goTo(st.mode, now);
  }
  function advance(now) {
    stepIndex++;
    if (stepIndex >= STEPS.length) {
      if (prepared.length > 1) { swapDish((dishIndex + 1) % prepared.length, now); return; }
      stepIndex = 0;
    }
    startStep(now);
  }
  function swapDish(i, now) {
    if (!layers) return;
    pendingDish = i;
    burst();
    goTo('none', now);                             // scatter away, then assemble the next dish
  }
  let shownWord = null;
  function setLabel() {
    const d = prepared[dishIndex];
    const el = document.querySelector('.hero-word-text');
    if (el && d && d.word !== shownWord) {
      const first = shownWord === null;
      shownWord = d.word;
      canvas.setAttribute('aria-label', d.name);
      if (first || reduce) { el.textContent = d.word; fitWord(); }
      else {
        el.classList.add('out');                       // roll the old word down…
        setTimeout(() => {
          el.textContent = d.word; fitWord();
          el.classList.remove('out'); el.classList.add('in');
          requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('in'))); // …and the new one up
        }, 420);
      }
    }
    document.querySelectorAll('.now-dots button').forEach((b, k) => { b.classList.toggle('active', k === dishIndex); b.setAttribute('aria-selected', k === dishIndex); });
  }

  /* ---------- Drawing ---------- */
  const layerFor = (m, now) => {
    if (m === 'photo') return layers.photo;
    if (m === 'ascii') return layers.ascii[Math.floor(now / 130) % 3];
    return null;
  };
  const opposite = (m) => (m === 'photo' ? 'ascii' : 'photo');

  function draw(now) {
    if (!layers) return;
    let p = 1;
    if (nextMode) {
      p = Math.min(1, (now - transStart) / TRANS);
      if (p >= 1) {
        mode = nextMode; nextMode = null;
        if (mode === 'none' && pendingDish !== null) {
          dishIndex = pendingDish; pendingDish = null; stepIndex = 0;
          build(prepared[dishIndex]); setLabel(); startStep(now);
        } else {
          holdUntil = now + (STEPS[stepIndex] ? STEPS[stepIndex].hold : 1500);
        }
      }
    } else if (now > holdUntil && !reduce) {
      advance(now);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const near = pointer && pointer.x > -80 && pointer.y > -80 && pointer.x < w + 80 && pointer.y < h + 80;
    if (!nextMode && !near) {
      const L = layerFor(mode, now);
      if (L) ctx.drawImage(L, 0, 0);
      return;
    }
    const cs = layers.cs, R = fine ? 95 : 120;
    for (const cell of layers.cells) {
      let m = nextMode && p > cell.th ? nextMode : mode;
      if (near && m !== 'none') {
        const dx = (cell.c + 0.5) * CELL - pointer.x, dy = (cell.r + 0.5) * CELL - pointer.y;
        if (dx * dx + dy * dy < (R * (0.7 + 0.45 * cell.rr)) ** 2) m = opposite(m);
      }
      const L = layerFor(m, now);
      if (!L) continue;
      const x = cell.c * cs, y = cell.r * cs;
      ctx.drawImage(L, x, y, cs, cs, x, y, cs, cs);
    }
  }

  /* ---------- Loose glyph particles ---------- */
  const parts = [];
  function dishOffset() {
    const hr = hero.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
    return { x: cr.left - hr.left, y: cr.top - hr.top };
  }
  function spawn(x, y, vx, vy, life, size) {
    if (parts.length > 420) return;
    parts.push({ x, y, vx, vy, life, max: life, size, ch: LOOSE[(Math.random() * LOOSE.length) | 0], deep: Math.random() < 0.4 });
  }
  function ambient() {
    if (!layers || mode === 'none') return;
    const off = dishOffset();
    const edge = layers.cells[(Math.random() * layers.cells.length) | 0];
    if (!edge) return;
    const x = off.x + edge.c * CELL + (Math.random() - 0.5) * 120;
    const y = off.y + edge.r * CELL + (Math.random() - 0.5) * 80;
    spawn(x, y, (Math.random() - 0.5) * 12, -6 - Math.random() * 14, 2.2 + Math.random() * 2.4, 13 + Math.random() * 12);
  }
  function burst() {
    if (!layers) return;
    const off = dishOffset(), cx = off.x + w / 2, cy = off.y + h / 2;
    for (let i = 0; i < 160; i++) {
      const cell = layers.cells[(Math.random() * layers.cells.length) | 0];
      if (!cell) continue;
      const x = off.x + cell.c * CELL, y = off.y + cell.r * CELL;
      const a = Math.atan2(y - cy, x - cx), sp = 60 + Math.random() * 220;
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0.9 + Math.random() * 1.2, 12 + Math.random() * 14);
    }
  }
  let lastTrail = 0;
  function trail(now) {
    if (!heroPointer || now - lastTrail < 45) return;
    lastTrail = now;
    spawn(heroPointer.x + (Math.random() - 0.5) * 20, heroPointer.y + (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 70, (Math.random() - 0.5) * 70 - 20, 0.8 + Math.random() * 0.7, 14 + Math.random() * 10);
  }
  function drawParts(dt) {
    g.clearRect(0, 0, gcan.width, gcan.height);
    g.save(); g.scale(dpr, dpr);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life -= dt;
      if (q.life <= 0) { parts.splice(i, 1); continue; }
      q.vx *= 0.985; q.vy *= 0.985;
      q.x += q.vx * dt; q.y += q.vy * dt;
      const t = q.life / q.max, a = Math.min(1, t * 2.2) * Math.min(1, (1 - t) * 6);
      g.font = `700 ${q.size | 0}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      g.fillStyle = rgba(q.deep ? INK_DEEP : INK, a * 0.9);
      g.fillText(q.ch, q.x, q.y);
    }
    g.restore();
  }

  /* ---------- Giant word: fit to the container width ---------- */
  function fitWord() {
    const el = document.querySelector('.hero-word-text');
    const box = document.querySelector('.hero-top');
    if (!el || !box) return;
    const target = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) * 2;
    const maxH = hero.clientHeight * 0.48;
    const measure = (txt) => {
      const keep = el.textContent;
      el.textContent = txt; el.style.fontSize = '100px';
      const wdt = el.getBoundingClientRect().width || 1;
      el.textContent = keep; el.style.fontSize = '';
      return Math.min(100 * target / wdt, maxH);
    };
    // Layout size (controls where the dish sits) comes from the longest word, so nothing jumps
    const words = prepared.length ? prepared.map((d) => d.word) : [el.textContent];
    words.push('BIRYANI');
    const base = Math.min(...words.map(measure));
    hero.style.setProperty('--word-size', base.toFixed(1) + 'px');
    // The visible word fills the container width (short words capped so they don't tower)
    const own = Math.min(measure(el.textContent), base * 1.22);
    el.style.fontSize = own.toFixed(1) + 'px';
  }

  /* ---------- Sizing / events ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    gcan.width = Math.round(hero.clientWidth * dpr);
    gcan.height = Math.round(hero.clientHeight * dpr);
    fitWord();
    if (prepared[dishIndex]) build(prepared[dishIndex]);
  }
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); });

  hero.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(), hr = hero.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    heroPointer = { x: e.clientX - hr.left, y: e.clientY - hr.top };
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer = null; heroPointer = null; });
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

  /* ---------- Dots for choosing a dish ---------- */
  function renderDots() {
    const dots = document.querySelector('.now-dots');
    if (!dots) return;
    dots.innerHTML = prepared.map((d) => `<button type="button" role="tab" aria-label="Show ${d.name}"></button>`).join('');
    dots.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
      if (i !== dishIndex && pendingDish === null) swapDish(i, performance.now());
    }));
    setLabel();
  }

  /* ---------- Arrow buttons ---------- */
  function step(dir) {
    if (prepared.length < 2 || pendingDish !== null || !layers) return;
    swapDish((dishIndex + dir + prepared.length) % prepared.length, performance.now());
  }
  document.querySelector('.hero-arrow.prev')?.addEventListener('click', () => step(-1));
  document.querySelector('.hero-arrow.next')?.addEventListener('click', () => step(1));

  /* ---------- Load the other dishes after the first one is on screen ---------- */
  function loadMore() {
    const files = ['assets/js/hero-dish-2.js', 'assets/js/hero-dish-3.js'];
    files.forEach((src) => {
      const sc = document.createElement('script');
      sc.src = src; sc.async = true;
      sc.onload = async () => {
        const list = (window.HERO_DISHES || []).slice().sort((x, y) => (x.order || 0) - (y.order || 0));
        const known = new Set(prepared.map((d) => d.name));
        for (const d of list) {
          if (known.has(d.name)) continue;
          const pd = await prepare(d);
          if (pd) { pd.order = d.order || 99; prepared.push(pd); known.add(pd.name); }
        }
        const current = prepared[dishIndex];
        prepared.sort((x, y) => (x.order || 0) - (y.order || 0));
        dishIndex = prepared.indexOf(current);
        renderDots();
      };
      document.body.appendChild(sc);
    });
  }

  /* ---------- Boot ---------- */
  (async function boot() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    gcan.width = Math.round(hero.clientWidth * dpr);
    gcan.height = Math.round(hero.clientHeight * dpr);
    fitWord();
    if (document.fonts) document.fonts.ready.then(fitWord); // refit once the serif arrives

    const first = DISHES.slice().sort((x, y) => (x.order || 0) - (y.order || 0))[0];
    const pd = first && await prepare(first);
    if (!pd) return;
    pd.order = first.order || 1;
    prepared = [pd];
    build(pd);
    renderDots();

    if (reduce) { mode = 'photo'; draw(performance.now()); loadMore(); return; }

    running = true;
    startStep(performance.now());
    setTimeout(loadMore, 400);

    let last = performance.now(), lastAmbient = 0;
    (function loop() {
      requestAnimationFrame(loop);
      const now = performance.now(); // one clock for timeline + frames
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!visible || document.hidden || !running) return;
      draw(now);
      if (now - lastAmbient > 70) { ambient(); lastAmbient = now; }
      trail(now);
      drawParts(dt);
    })();
  })();
})();
