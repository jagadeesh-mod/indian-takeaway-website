/* =========================================================
   SITE SETTINGS
   Placeholders are kept exactly as in the content sheet.
   Replace them here to fill every spot on the page at once.
   ========================================================= */
const SITE = {
  name: '{TAKEAWAY NAME}',
  town: '{TAKEAWAY TOWN}',
  address: '123 High Street<br>{TAKEAWAY TOWN}, AB1 2CD',
  phone: '0000 000 0000',
  phoneLink: '+440000000000',
  email: 'hello@example.com',
  // Monday first. Format "HH:MM – HH:MM"
  hours: [
    ['Monday', '17:00 – 23:00'],
    ['Tuesday', '17:00 – 23:00'],
    ['Wednesday', '17:00 – 23:00'],
    ['Thursday', '17:00 – 23:00'],
    ['Friday', '17:00 – 23:30'],
    ['Saturday', '12:00 – 23:30'],
    ['Sunday', '12:00 – 22:30'],
  ],
};

/* ---------- Signature dishes (turntable) ---------- */
const DISHES = [
  { name: 'Butter Chicken', cat: 'Curry', spice: 1, img: 'butter-chicken', desc: 'Tandoor-roasted chicken simmered in a velvety tomato, butter and fenugreek sauce.' },
  { name: 'Chicken Biryani', cat: 'Biryani', spice: 2, img: 'chicken-biryani', desc: 'Fragrant basmati layered with marinated chicken, saffron and crispy onions, dum-cooked and served with raita.' },
  { name: 'Tandoori Chicken', cat: 'Tandoor', spice: 2, img: 'tandoori-chicken', desc: 'On the bone, marinated overnight in yoghurt and Kashmiri chilli, then charred in the clay oven.' },
  { name: 'Seekh Kebab', cat: 'Tandoor', spice: 2, img: 'seekh-kebab', desc: 'Minced lamb skewers with fresh herbs, chargrilled in the tandoor and served on warm naan.' },
  { name: 'Lamb Rogan Josh', cat: 'Curry', spice: 2, img: 'lamb-rogan-josh', desc: 'Kashmiri-style lamb braised low and slow with fennel, dried ginger and deep-red chilli.' },
  { name: 'King Prawn Masala', cat: 'Curry', spice: 3, img: 'prawn-masala', desc: 'Juicy king prawns in a coastal masala of tomato, curry leaves and roasted spices.' },
  { name: 'Onion Bhaji', cat: 'Starter', spice: 1, veg: true, img: 'onion-bhaji', desc: 'Crisp, golden onion fritters spiced with cumin and green chilli, with tamarind chutney.' },
  { name: 'Gulab Jamun', cat: 'Dessert', spice: 0, veg: true, img: 'gulab-jamun', desc: 'Warm milk dumplings soaked in rose and cardamom syrup. The perfect sweet finish.' },
];

/* ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;
const dishImg = (slug) => `assets/images/dishes/${slug}.jpg`;
const spiceHtml = (lvl) => Array.from({ length: 3 }, (_, i) => `<svg class="${i < lvl ? '' : 'off'}"><use href="#i-chilli"/></svg>`).join('');

/* ---------- Apply site settings ---------- */
$$('[data-site]').forEach((el) => { const v = SITE[el.dataset.site]; if (v != null) el.innerHTML = v; });
$$('[data-site-href="tel"]').forEach((a) => (a.href = 'tel:' + SITE.phoneLink));
$$('[data-site-href="mail"]').forEach((a) => (a.href = 'mailto:' + SITE.email));
document.title = `${SITE.name} | Indian Restaurant & Takeaway in ${SITE.town}`;

/* ---------- Opening hours + live open/closed status ---------- */
(() => {
  const now = new Date();
  const todayIdx = (now.getDay() + 6) % 7; // Monday = 0
  $('#hours').innerHTML = SITE.hours.map(([d, h], i) =>
    `<li class="${i === todayIdx ? 'today' : ''}"><span>${d}</span><span>${h}</span></li>`).join('');

  const toMin = (s) => { const [h, m] = s.trim().split(':').map(Number); return h * 60 + m; };
  const [open, close] = SITE.hours[todayIdx][1].split('–').map((s) => s.trim());
  const mins = now.getHours() * 60 + now.getMinutes();
  const el = $('#openStatus');
  if (mins >= toMin(open) && mins < toMin(close)) {
    el.classList.add('open');
    el.lastElementChild.textContent = `Open now · until ${close}`;
  } else {
    el.classList.add('closed');
    el.lastElementChild.textContent = mins < toMin(open) ? `Closed · opens ${open}` : `Closed · opens tomorrow`;
  }
})();

/* ---------- Entrance: no preloader, start on the next frame ---------- */
requestAnimationFrame(() => document.documentElement.classList.add('loaded'));

/* ---------- Cursor halo + magnetic buttons ---------- */
if (finePointer && !reduceMotion) {
  document.documentElement.classList.add('has-cursor');
  const cursor = $('.cursor');
  let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function loop() {
    cx = lerp(cx, tx, .2); cy = lerp(cy, ty, .2);
    cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    requestAnimationFrame(loop);
  })();
  document.addEventListener('pointerover', (e) => cursor.classList.toggle('hover', !!e.target.closest('a, button, .susan-item, label')));

  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * .25;
      const y = (e.clientY - r.top - r.height / 2) * .35;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)';
      el.style.transform = '';
      setTimeout(() => (el.style.transition = ''), 600);
    });
  });
}

/* ---------- Promise cards: 3D tilt + cursor glow ---------- */
if (finePointer && !reduceMotion) {
  $$('.promise').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      card.style.setProperty('--ry', ((px - .5) * 12).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((.5 - py) * 10).toFixed(2) + 'deg');
      card.classList.add('tilting');
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg');
      card.classList.remove('tilting');
    });
  });
}

/* ---------- Reveal on scroll ---------- */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealObserver.unobserve(e.target); } });
}, { threshold: .15, rootMargin: '0px 0px -40px 0px' });
$$('.reveal, .reveal-clip').forEach((el) => {
  const sibs = $$(':scope > .reveal', el.parentElement);
  el.style.setProperty('--d', Math.max(0, Math.min(sibs.indexOf(el), 5)) * 0.09 + 's');
  revealObserver.observe(el);
});

/* ---------- Story banner parallax ---------- */
(() => {
  const banner = $('.story-banner'), bg = $('.story-bg');
  if (reduceMotion) return;
  const update = () => {
    const r = banner.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; // -1..1
    bg.style.setProperty('--py', (p * -40).toFixed(1) + 'px');
  };
  addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  update();
})();

/* ---------- Order bag ---------- */
const cart = new Map(); // name -> { qty, img }
const drawer = $('.drawer'), backdrop = $('.drawer-backdrop'), fab = $('.bag-fab');

function addToCart(d) {
  const line = cart.get(d.name) || { qty: 0, img: d.img };
  line.qty++;
  cart.set(d.name, line);
  renderCart();
  fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump');
  toast(`${d.name} added to your order`);
}
function renderCart() {
  let count = 0;
  $('.drawer-list').innerHTML = [...cart].map(([name, { qty, img }]) => {
    count += qty;
    return `<li>
      <img src="${dishImg(img)}" alt="">
      <span class="d-name">${name}</span><span class="d-price">× ${qty}</span>
      <span class="qty"><button type="button" data-q="-1" data-n="${name}" aria-label="Remove one ${name}">−</button>${qty}<button type="button" data-q="1" data-n="${name}" aria-label="Add one ${name}">+</button></span>
    </li>`;
  }).join('');
  $('.cart-count').textContent = count;
  $('.drawer-empty').hidden = count > 0;
  fab.classList.toggle('show', count > 0);
}
$('.drawer-list').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-q]');
  if (!b) return;
  const line = cart.get(b.dataset.n);
  line.qty += +b.dataset.q;
  if (line.qty <= 0) cart.delete(b.dataset.n);
  renderCart();
});
function openDrawer(open) {
  drawer.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', !open);
  if (open) { backdrop.hidden = false; requestAnimationFrame(() => backdrop.classList.add('show')); $('.drawer-close').focus(); }
  else { backdrop.classList.remove('show'); setTimeout(() => (backdrop.hidden = true), 400); fab.focus(); }
}
fab.addEventListener('click', () => openDrawer(true));
$('.drawer-close').addEventListener('click', () => openDrawer(false));
backdrop.addEventListener('click', () => openDrawer(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) openDrawer(false); });
renderCart();

let toastTimer;
function toast(msg, ms = 2400) {
  const t = $('.toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- Signature turntable ---------- */
(() => {
  const susan = $('.susan'), track = $('.susan-track'), hero = $('.susan-hero');
  const info = $('.susan-info'), progress = $('.susan-progress span');
  const n = DISHES.length, step = 360 / n, AUTO_MS = 6000;
  let index = 0, rot = 0, timer = null, autoplay = !reduceMotion, inView = false;

  track.innerHTML = DISHES.map((d, i) =>
    `<button type="button" class="susan-item" style="--a:${i * step}deg" data-i="${i}" aria-label="Show ${d.name}">
      <img src="${dishImg(d.img)}" alt="" loading="lazy" width="640" height="640">
    </button>`).join('');
  $('.tot', info).textContent = String(n).padStart(2, '0');
  DISHES.forEach((d) => { new Image().src = dishImg(d.img); });

  function show(i, user) {
    i = (i + n) % n;
    let delta = (i - index) * step;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    rot -= delta; // brings the chosen dish round to 3 o'clock, facing the info panel
    index = i;
    susan.style.setProperty('--rot', rot + 'deg');
    $$('.susan-item', track).forEach((el, k) => el.classList.toggle('active', k === i));

    const d = DISHES[i];
    hero.classList.add('swap');
    setTimeout(() => { hero.src = dishImg(d.img); hero.alt = d.name; hero.classList.remove('swap'); }, 420);

    $('.cur', info).textContent = String(i + 1).padStart(2, '0');
    const nameEl = $('.susan-name', info), descEl = $('.susan-desc', info);
    nameEl.textContent = d.name; descEl.textContent = d.desc;
    [nameEl, descEl].forEach((el) => { el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade'); });
    $('.susan-cat', info).textContent = d.cat;
    const sp = $('.spice', info);
    sp.innerHTML = d.spice ? spiceHtml(d.spice) : '';
    sp.setAttribute('aria-label', d.spice ? `Spice level ${d.spice} of 3` : 'Not spicy');
    $('.veg-tag', info).hidden = !d.veg;

    if (user) autoplay = false;
    restart();
  }
  function restart() {
    clearTimeout(timer);
    progress.classList.remove('run'); void progress.offsetWidth;
    if (!autoplay || !inView) return;
    progress.style.setProperty('--dur', AUTO_MS + 'ms');
    progress.classList.add('run');
    timer = setTimeout(() => show(index + 1), AUTO_MS);
  }

  let dragX = null, dragged = false;
  susan.addEventListener('pointerdown', (e) => { dragX = e.clientX; dragged = false; });
  addEventListener('pointerup', (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX; dragX = null;
    if (Math.abs(dx) > 40) { dragged = true; show(index + (dx < 0 ? 1 : -1), true); }
  });
  track.addEventListener('click', (e) => {
    const b = e.target.closest('.susan-item');
    if (b && !dragged) show(+b.dataset.i, true);
  });
  $('.prev', info).addEventListener('click', () => show(index - 1, true));
  $('.next', info).addEventListener('click', () => show(index + 1, true));
  susan.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); show(index + 1, true); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); show(index - 1, true); }
  });
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; restart(); }, { threshold: .35 }).observe(susan);

  show(0);
})();

/* ---------- Dine in / Takeaway switch ---------- */
(() => {
  const section = $('#experience');
  $$('.exp-tab', section).forEach((tab) => tab.addEventListener('click', () => {
    const mode = tab.dataset.mode;
    if (section.dataset.mode === mode) return;
    section.dataset.mode = mode;
    $$('.exp-tab', section).forEach((t) => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', t === tab); });
    $$('.exp-panel', section).forEach((p) => p.classList.toggle('active', p.dataset.panel === mode));
    $$('.exp-photo', section).forEach((p) => p.classList.toggle('active', p.dataset.photo === mode));
    $$('.exp-label span', section).forEach((s) => s.classList.toggle('active', s.dataset.label === mode));
  }));
})();

/* ---------- Booking form ---------- */
(() => {
  const form = $('#bookForm'), msg = $('.form-msg', form), out = $('#guestCount');
  let guests = 2;
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date();
  form.date.min = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  $$('[data-guest]', form).forEach((b) => b.addEventListener('click', () => {
    guests = Math.max(1, Math.min(20, guests + +b.dataset.guest));
    out.textContent = guests;
  }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = true;
    ['name', 'phone', 'date', 'time'].forEach((f) => {
      const valid = form[f].checkValidity() && form[f].value.trim() !== '';
      form[f].closest('.field').classList.toggle('invalid', !valid);
      if (!valid) ok = false;
    });
    msg.hidden = false;
    if (!ok) { msg.className = 'form-msg error'; msg.textContent = 'Please fill in your name, phone, date and time.'; return; }
    msg.className = 'form-msg';
    msg.textContent = `Thank you, ${form.name.value.trim()}! Your request for ${guests} on ${form.date.value} at ${form.time.value} is in. We'll call to confirm. (Bookings aren't connected to a system yet.)`;
    form.reset(); guests = 2; out.textContent = 2;
  });
})();

/* ---------- Layout guide: press "G" ---------- */
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'g' && !e.target.closest('input, textarea, select')) document.body.classList.toggle('show-guide');
});
