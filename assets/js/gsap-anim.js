/* =========================================================
   GSAP + Lenis: smooth scrolling and scroll-driven animation
   - Lenis gives inertia ("buttery") scrolling, synced to GSAP's ticker
   - ScrollTrigger reveals and scrubs every section
   - Falls back to the plain CSS reveals if the libraries don't load
   ========================================================= */
(function () {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) return;                          // CSS reveals stay as fallback
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('gsap');             // hands reveals over from CSS to GSAP
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const EASE = 'power3.out';

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    window.lenis = lenis;
    // in-page links glide instead of jumping
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: 0, duration: 1.4 });
    }));
  }

  /* ---------- Helpers ---------- */
  // Cards whose hover tilt uses `transform`: animate the separate `translate` property so nothing clashes
  const rise = (els, trigger, opts = {}) => gsap.fromTo(els,
    { opacity: 0, translate: `0px ${opts.y ?? 70}px` },
    { opacity: 1, translate: '0px 0px', duration: opts.d ?? 1.1, ease: EASE, stagger: opts.stagger ?? 0.12,
      scrollTrigger: { trigger: trigger || els[0] || els, start: opts.start || 'top 85%' } });

  /* ---------- Hero: parallax out as you scroll away ---------- */
  const hero = $('.hero');
  if (hero) {
    gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } })
      .to('.hero-word', { yPercent: -45, ease: 'none' }, 0)
      .to('.dish-wrap', { yPercent: 18, scale: 0.88, ease: 'none' }, 0)
      .to('.hero-bottom', { yPercent: 60, opacity: 0, ease: 'none' }, 0)
      .to('.hero-top', { yPercent: -80, opacity: 0, ease: 'none' }, 0);
    // intro: bottom row staggers in
    gsap.from('.hero-bottom > *', { opacity: 0, y: 30, duration: 1, ease: EASE, stagger: 0.12, delay: 0.25 });
  }

  /* ---------- Marquee: speeds up and skews with scroll velocity ---------- */
  const track = $('.marquee-track');
  if (track) {
    track.style.animation = 'none';
    let x = 0, skew = 0;
    const half = () => track.scrollWidth / 2;
    gsap.ticker.add((t, dt) => {
      const v = lenis ? lenis.velocity : 0;
      x -= (0.06 + Math.min(Math.abs(v) * 0.02, 1.2)) * dt;
      if (-x > half()) x += half();
      skew += ((gsap.utils.clamp(-12, 12, -v * 0.6)) - skew) * 0.12;
      gsap.set(track, { x, skewX: skew });
    });
  }

  /* ---------- Section headings: eyebrow, title and intro stagger up ---------- */
  $$('.section-head, .steps-head, .exp-head, .visit-copy').forEach((head) => {
    const parts = $$(':scope > .eyebrow, :scope > h2, :scope > p, :scope > .exp-switch', head);
    if (!parts.length) return;
    const quick = head.classList.contains('steps-head');
    gsap.fromTo(parts, { opacity: 0, translate: quick ? '0px 30px' : '0px 50px' }, {
      opacity: 1, translate: '0px 0px', duration: quick ? 0.6 : 1.1, ease: EASE, stagger: quick ? 0.06 : 0.1,
      scrollTrigger: { trigger: head, start: 'top 85%' },
    });
  });

  /* ---------- Signatures: the turntable spins in ---------- */
  const susan = $('.susan');
  if (susan) {
    gsap.fromTo(susan, { opacity: 0, rotate: -120, scale: 0.75 }, {
      opacity: 1, rotate: 0, scale: 1, duration: 1.6, ease: 'expo.out',
      scrollTrigger: { trigger: susan, start: 'top 80%' },
    });
    rise($$('.susan-info > *'), $('.susan-info'), { y: 40, stagger: 0.08 });
  }

  /* ---------- Pick up & delivery: cards rise quickly ---------- */
  const steps = $$('.step');
  if (steps.length) {
    gsap.fromTo(steps, { opacity: 0, translate: '0px 50px' }, {
      opacity: 1, translate: '0px 0px', duration: 0.65, ease: 'power2.out', stagger: 0.07,
      scrollTrigger: { trigger: '.steps', start: 'top 92%' },
    });
    gsap.fromTo('.step-num', { opacity: 0, scale: 0.5 }, {
      opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)', stagger: 0.07, delay: 0.15,
      scrollTrigger: { trigger: '.steps', start: 'top 92%' },
    });
  }

  /* ---------- Our Services: banner opens up, photo drifts, copy staggers ---------- */
  const banner = $('.story-banner');
  if (banner) {
    gsap.fromTo(banner, { clipPath: 'inset(12% 8% 12% 8% round 30px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 30px)', ease: 'none',
      scrollTrigger: { trigger: banner, start: 'top 95%', end: 'top 35%', scrub: 0.8 },
    });
    gsap.fromTo('.story-bg', { scale: 1.18, yPercent: -6 }, {
      scale: 1, yPercent: 6, ease: 'none',
      scrollTrigger: { trigger: banner, start: 'top bottom', end: 'bottom top', scrub: true },
    });
    gsap.from($$('.story-copy > *'), {
      opacity: 0, x: -50, duration: 1, ease: EASE, stagger: 0.09,
      scrollTrigger: { trigger: banner, start: 'top 70%' },
    });
    gsap.from('.service-pills li', {
      opacity: 0, scale: 0.6, duration: 0.7, ease: 'back.out(2.2)', stagger: 0.07,
      scrollTrigger: { trigger: '.service-pills', start: 'top 90%' },
    });
  }
  const promises = $$('.promise');
  if (promises.length) rise(promises, $('.promises'), { y: 80, stagger: 0.14 });

  /* ---------- Dine in / takeaway: arched photo rises, badge rolls with scroll ---------- */
  const frame = $('.exp-frame');
  if (frame) {
    gsap.fromTo(frame, { opacity: 0, translate: '0px 80px', clipPath: 'inset(30% 0% 0% 0% round 400px 400px 30px 30px)' }, {
      opacity: 1, translate: '0px 0px', clipPath: 'inset(0% 0% 0% 0% round 400px 400px 30px 30px)', duration: 1.4, ease: 'expo.out',
      scrollTrigger: { trigger: frame, start: 'top 85%' },
      onComplete: () => gsap.set(frame, { clearProps: 'clipPath' }),
    });
    gsap.to('.exp-photo img', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo($$('.exp-panel.active > *'), { opacity: 0, translate: '0px 40px' }, {
      opacity: 1, translate: '0px 0px', duration: 1, ease: EASE, stagger: 0.08,
      scrollTrigger: { trigger: '.exp-panels', start: 'top 80%' },
    });
  }

  /* ---------- Reservations ---------- */
  if ($('.book-form')) {
    gsap.fromTo('.book-form', { opacity: 0, translate: '80px 0px', rotate: 3 }, {
      opacity: 1, translate: '0px 0px', rotate: 0, duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: '.visit', start: 'top 92%' },
    });
    rise($$('.info-card'), $('.info-cards'), { y: 60, stagger: 0.12 });
  }

  /* ---------- Final CTA: big type scales in, plate rolls with scroll ---------- */
  if ($('.cta')) {
    gsap.fromTo('.cta-title', { opacity: 0, scale: 0.8, translate: '0px 40px' }, {
      opacity: 1, scale: 1, translate: '0px 0px', duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: '.cta', start: 'top 92%' },
    });
    gsap.fromTo($$('.cta-copy > :not(.cta-title)'), { opacity: 0, translate: '0px 30px' }, {
      opacity: 1, translate: '0px 0px', duration: 1, ease: EASE, stagger: 0.1, delay: 0.2,
      scrollTrigger: { trigger: '.cta', start: 'top 92%' },
    });
    gsap.fromTo('.cta-plate', { opacity: 0, rotate: -90, scale: 0.7 }, {
      opacity: 1, rotate: 0, scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.cta', start: 'top 90%', end: 'center center', scrub: 0.8 },
    });
  }

  // Re-measure once fonts/images settle
  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
