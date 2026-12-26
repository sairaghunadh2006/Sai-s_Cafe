import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/figtree/wght.css';
import 'lenis/dist/lenis.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { CAFE } from './config.js';
import { MENU, DRINKS, LAYERS } from './menu.js';
import { createGlass } from './glass.js';

gsap.registerPlugin(ScrollTrigger);

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.toggle('calm', reducedMotion);

// ---- Smooth scrolling ----
let lenis;
if (!reducedMotion) {
  lenis = new Lenis({ anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ---- 3D glass ----
let glass;
try {
  glass = createGlass($('canvas'), { reducedMotion });
} catch (error) {
  console.warn('3D view unavailable:', error);
  $('.scene').classList.add('no-3d');
  glass = { state: { drink: null, pour: 1, scroll: 1, spin: 0 } };
}
const state = glass.state;

// ---- Drink switcher and layer list ----
let current;
let layerRows = [];
let pourTween;

function select(name, { instant = false } = {}) {
  const drink = DRINKS[name];
  if (name === current) return;
  current = name;
  $('.drink-name').textContent = name;
  $('.recipe').textContent = drink.recipe;
  document.querySelectorAll('.picker button').forEach(b => b.setAttribute('aria-pressed', b.textContent === name));
  const chip = document.querySelector('.picker [aria-pressed="true"]');
  const picker = $('.picker');
  picker.scrollTo({ left: chip.offsetLeft - (picker.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });

  // Top of the list is the top of the glass
  layerRows = Object.keys(drink.parts).map(key => {
    const swatch = el('i');
    swatch.style.background = LAYERS[key].color;
    return el('li', {}, swatch, drink.names?.[key] ?? LAYERS[key].label);
  });
  $('.layers').replaceChildren(...[...layerRows].reverse());

  state.drink = drink;
  pourTween?.kill();
  if (instant || reducedMotion) state.pour = 1;
  else pourTween = gsap.fromTo(state, { pour: 0 }, { pour: 1, duration: 2.2, ease: 'power1.inOut', onUpdate: markLayers, onComplete: markLayers });
  markLayers();
}

function markLayers() {
  const parts = Object.values(state.drink.parts);
  const total = parts.reduce((a, b) => a + b, 0);
  const poured = total * Math.min(state.pour, state.scroll);
  let start = 0;
  parts.forEach((n, i) => {
    layerRows[i].classList.toggle('in', poured > start + n * 0.35);
    start += n;
  });
}

Object.keys(DRINKS).forEach(name => {
  $('.picker').append(el('button', { type: 'button', textContent: name, onclick: () => select(name) }));
});
select('Filter coffee');

// ---- Scroll: turn the glass, empty it, then pour it layer by layer ----
if (!reducedMotion && !matchMedia('(max-height: 540px)').matches) {
  const clamp = gsap.utils.clamp(0, 1);
  ScrollTrigger.create({
    trigger: '.stage',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: ({ progress: p }) => {
      state.spin = p * Math.PI * 2;
      // 0–0.12 full, 0.12–0.28 drains, 0.34–0.86 pours back
      state.scroll = p < 0.3 ? 1 - clamp((p - 0.12) / 0.16) : clamp((p - 0.34) / 0.52);
      $('.intro').classList.toggle('is-on', p < 0.16);
      $('.build').classList.toggle('is-on', p >= 0.16);
      markLayers();
    },
  });
}

// ---- Menu and WhatsApp order ----
const order = new Map();
const prices = new Map(Object.values(MENU).flat().map(([name, , price]) => [name, price]));
const digits = CAFE.phone.replace(/\D/g, '');

for (const [title, items] of Object.entries(MENU)) {
  const rows = items.map(([name, description, price]) => {
    const info = el('div', {}, el('h4', { textContent: name }), el('p', { textContent: description }));
    if (DRINKS[name]) {
      info.append(el('button', {
        type: 'button', className: 'see', textContent: 'See it poured',
        onclick: () => {
          state.scroll = 1;
          current = null;
          select(name);
          if (lenis) lenis.scrollTo(0); else scrollTo(0, 0);
        },
      }));
    }
    const count = el('output', { textContent: '0' });
    const minus = el('button', { type: 'button', className: 'step minus', textContent: '−', ariaLabel: `Remove one ${name}` });
    const plus = el('button', { type: 'button', className: 'step', textContent: '+', ariaLabel: `Add one ${name}` });
    const li = el('li', {}, info, el('data', { value: price, textContent: `₹${price}` }), el('div', { className: 'qty' }, minus, count, plus));
    const change = by => {
      const n = Math.max(0, (order.get(name) ?? 0) + by);
      if (n) order.set(name, n); else order.delete(name);
      renderOrder();
    };
    minus.onclick = () => change(-1);
    plus.onclick = () => change(1);
    li.dataset.name = name;
    return li;
  });
  $('.cols').append(el('div', {}, el('h3', { textContent: title }), el('ul', {}, ...rows)));
}

function renderOrder() {
  document.querySelectorAll('.cols li').forEach(li => {
    const n = order.get(li.dataset.name) ?? 0;
    li.querySelector('output').textContent = n;
    li.classList.toggle('picked', n > 0);
  });
  let count = 0, total = 0;
  const lines = [...order].map(([name, n]) => {
    count += n;
    total += n * prices.get(name);
    return `${n} × ${name} (₹${n * prices.get(name)})`;
  });
  $('.order').hidden = count === 0;
  document.body.classList.toggle('has-order', count > 0);
  $('.order-count').textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  $('.order-total').textContent = `₹${total}`;
  const message = `Hi Sai's Cafe, I'd like to order:\n${lines.join('\n')}\nTotal: ₹${total}`;
  // With no phone number set, WhatsApp asks the visitor to choose a chat
  $('.order-send').href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
$('.order-clear').onclick = () => { order.clear(); renderOrder(); };

// ---- Contact details from config ----
const address = CAFE.address.length ? CAFE.address : ['[Shop number and street]', '[Area, city and PIN code]'];
$('address').append(...address.flatMap(line => [line, el('br')]));
$('address').append(CAFE.phone
  ? el('a', { href: `tel:${CAFE.phone.replace(/\s/g, '')}`, textContent: CAFE.phone })
  : 'Phone: [your phone number]');
$('#maps').href = 'https://www.google.com/maps/search/?api=1&query=' +
  encodeURIComponent(["Sai's Cafe", ...CAFE.address].join(', '));
