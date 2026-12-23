/* Anemoia Legal — shared behaviour */
(() => {
'use strict';

/* ─────────────────────────────────────────────────────────────
   BOOKING & GOOGLE ADS
   "Book Consultation" buttons open Calendly in a pop-up on this site.
   A Google Ads conversion is sent only when Calendly confirms a booking
   (also from the calendar on the Contact page). Email and phone clicks
   are sent as a separate, secondary "Contact" conversion.
   ───────────────────────────────────────────────────────────── */
const BOOKING_URL = 'https://calendly.com/jpq-anemoialegal/30min';
const ADS_BOOKED = 'AW-18643513315/ZnjRCNu-kdMdEOPf9blF';   // "Book appointment"
const ADS_CONTACT = 'AW-18643513315/Ahm2CKvcitMdEOPf9blF';                                      // "Contact" (email / phone clicks)
const adsConv = (to, extra) => { if (window.gtag && to) gtag('event', 'conversion', Object.assign({ send_to: to }, extra)); };

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => x * x * (3 - 2 * x);
const small = matchMedia('(max-width:820px),(orientation:portrait)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

const calURL = () => BOOKING_URL + '?embed_type=PopupText&embed_domain=' + location.hostname +
  '&hide_gdpr_banner=1&background_color=e2dcd0&text_color=003528&primary_color=003528';
let pop;
function openBooking() {
  if (!pop) {
    const es = document.documentElement.lang === 'es';
    pop = document.createElement('div');
    pop.className = 'bookpop';
    pop.innerHTML = '<div class="bp-box" role="dialog" aria-modal="true" aria-label="' + (es ? 'Agendar Consulta' : 'Book Consultation') +
      '"><button class="bp-x" type="button">' + (es ? 'Cerrar' : 'Close') + '</button><iframe title="Calendly"></iframe></div>';
    pop.addEventListener('click', e => { if (e.target === pop || e.target.classList.contains('bp-x')) closeBooking(); });
    document.body.appendChild(pop);
  }
  const f = pop.querySelector('iframe');
  if (!f.src) f.src = calURL();
  pop.classList.add('on'); document.documentElement.classList.add('noscroll');
  pop.querySelector('.bp-x').focus();
}
function closeBooking() {
  if (!pop) return;
  pop.classList.toggle('on', false); document.documentElement.classList.toggle('noscroll', false);
}
addEventListener('keydown', e => { if (e.key === 'Escape') closeBooking(); });

$$('[data-book]').forEach(a => {
  a.href = BOOKING_URL; a.target = '_blank'; a.rel = 'noopener';          // fallback if scripts are off
  a.addEventListener('click', e => { e.preventDefault(); openBooking(); });
});

/* Calendly tells the page when a booking is confirmed */
addEventListener('message', e => {
  if (e.origin !== 'https://calendly.com' || !e.data || e.data.event !== 'calendly.event_scheduled') return;
  adsConv(ADS_BOOKED, { value: 1.0, currency: 'USD' });
});

/* Email and phone clicks */
document.addEventListener('click', e => {
  const l = e.target.closest && e.target.closest('a[href^="mailto:"],a[href^="tel:"]');
  if (l) adsConv(ADS_CONTACT);
});

/* mobile menu */
const header = $('header'), menu = $('.menu');
if (menu) {
  menu.addEventListener('click', () => {
    const open = header.classList.toggle('open');
    menu.textContent = open ? (menu.dataset.close || 'Close') : (menu.dataset.open || 'Menu');
    menu.setAttribute('aria-expanded', open);
  });
  $$('header nav a').forEach(a => a.addEventListener('click', () => { header.classList.remove('open'); menu.textContent = menu.dataset.open || 'Menu'; }));
}

/* home hero: the moon fills as you scroll */
const hero = $('#hero');
let heroFrame = null;
if (hero) {
  history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  const sweep = $('#sweep'), moon = $('#moon'), copyA = $('#copyA'), copyB = $('#copyB'), hint = $('#hint');
  const REST = .31, FULL = .96;           // sliver only → whole moon
  let t = 0, last = -1, lastNow = 0, intro = reduced ? 1 : 0, t0 = 0, ready = false;
  setTimeout(() => ready = true, 300);
  heroFrame = now => {
    if (!t0) t0 = now;
    const dt = clamp((now - lastNow) / 1000, 0, .05); lastNow = now;
    if (intro < 1) intro = clamp((now - t0 - 250) / 1300);
    const r = hero.getBoundingClientRect();
    if (r.bottom < -200 && t >= .999 && intro >= 1) return;
    const raw = clamp(-r.top / (r.height - innerHeight));
    const target = clamp(raw / .75);
    t += clamp((target - t) * (1 - Math.exp(-8 * dt)), -2.2 * dt, 2.2 * dt);
    if (Math.abs(target - t) < .001) t = target;
    const p = (REST + (FULL - REST) * smooth(t)) * (1 - Math.pow(1 - intro, 3));
    if (p !== last) {
      sweep.setAttribute('stroke-dasharray', p.toFixed(4) + ' 1');
      moon.style.setProperty('--r', (-10 * (1 - smooth(t))).toFixed(2) + 'deg');
      last = p;
    }
    const b = raw > .55;
    copyA.classList.toggle('off', !ready || b);
    copyB.classList.toggle('off', !ready || !b);
    hint.style.opacity = raw > .03 ? 0 : .5;
  };
}

/* reveals */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
$$('.fu').forEach(el => {
  const sib = [...el.parentElement.children].filter(c => c.classList.contains('fu'));
  el.style.transitionDelay = (Math.min(sib.indexOf(el), 8) * .07) + 's';
  io.observe(el);
});

/* smooth scroll */
let lenis = null;
const scrollToY = y => { if (lenis) lenis.scrollTo(y, { duration: 1.3 }); else scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }); };
if (!reduced) {
  const sc = document.createElement('script');
  sc.src = 'https://unpkg.com/lenis@1.1.13/dist/lenis.min.js';
  sc.onload = () => { try { lenis = new Lenis({ lerp: .09, wheelMultiplier: 1 }); } catch (e) { lenis = null; } };
  document.head.appendChild(sc);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const el = document.getElementById(a.getAttribute('href').slice(1)); if (!el) return;
  e.preventDefault();
  scrollToY(Math.max(0, el.getBoundingClientRect().top + scrollY - header.offsetHeight + 1));
});

(function loop(now) {
  try { lenis && lenis.raf(now); } catch (e) {}
  try { heroFrame && heroFrame(now); } catch (e) {}
  requestAnimationFrame(loop);
})(performance.now());
})();
