import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource-variable/figtree/wght.css';
import 'lenis/dist/lenis.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { CAFE } from './config.js';
import { MENU, DRINKS, LAYERS } from './menu.js';
import { loadAssets } from './assets.js';
import { createStage } from './scene/stage.js';
import { setSound, clink } from './audio.js';

gsap.registerPlugin(ScrollTrigger);

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lite = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
root.classList.toggle('calm', calm);

// ---- Drink selector ----
const state = { name: 'Filter coffee', swap: 1, t: 0 };
let swapTween;
function choose(name) {
  state.name = name;
  const drink = DRINKS[name];
  $$('.picker button').forEach(b => b.setAttribute('aria-pressed', b.textContent === name));
  $('.layers').replaceChildren(...Object.keys(drink.parts).reverse().map(key => {
    const swatch = el('i');
    swatch.style.background = LAYERS[key].color;
    return el('li', {}, swatch, drink.names?.[key] ?? LAYERS[key].label);
  }));
}
for (const name of Object.keys(DRINKS)) {
  $('.picker').append(el('button', {
    type: 'button', textContent: name,
    onclick: () => {
      if (name === state.name) return;
      choose(name);
      clink();
      swapTween?.kill();
      if (!calm) swapTween = gsap.fromTo(state, { swap: 0 }, { swap: 1, duration: 2.4, ease: 'power1.inOut' });
    },
  }));
}
choose(state.name);

// ---- Menu and WhatsApp order ----
const order = new Map();
const prices = new Map(Object.values(MENU).flat().map(([n, , p]) => [n, p]));
for (const [title, items] of Object.entries(MENU)) {
  const rows = items.map(([name, description, price]) => {
    const step = (text, by, label) => el('button', { type: 'button', className: by < 0 ? 'step minus' : 'step', textContent: text, ariaLabel: label, onclick: () => change(name, by) });
    const li = el('li', { className: 'ln' },
      el('div', {}, el('h4', { textContent: name }), el('p', { textContent: description })),
      el('data', { value: price, textContent: `₹${price}` }),
      el('div', { className: 'qty' }, step('−', -1, `Remove one ${name}`), el('output', { textContent: '0' }), step('+', 1, `Add one ${name}`)));
    li.dataset.name = name;
    return li;
  });
  $('.cols').append(el('div', {}, el('h3', { textContent: title, className: 'ln' }), el('ul', {}, ...rows)));
}
function change(name, by) {
  const n = Math.max(0, (order.get(name) ?? 0) + by);
  if (n) order.set(name, n); else order.delete(name);
  clink(0.08);
  renderOrder();
}
function renderOrder() {
  $$('.cols li').forEach(li => {
    const n = order.get(li.dataset.name) ?? 0;
    li.querySelector('output').textContent = n;
    li.classList.toggle('picked', n > 0);
  });
  let count = 0, total = 0;
  const lines = [...order].map(([name, n]) => {
    count += n; total += n * prices.get(name);
    return `${n} × ${name} (₹${n * prices.get(name)})`;
  });
  $('.order').hidden = !count;
  root.classList.toggle('has-order', count > 0);
  $('.order-count').textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  $('.order-total').textContent = `₹${total}`;
  const message = `Hi Sai's Cafe, I'd like to order:\n${lines.join('\n')}\nTotal: ₹${total}`;
  $('.order-send').href = `https://wa.me/${CAFE.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}
$('.order-clear').onclick = () => { order.clear(); renderOrder(); };

// ---- Contact details ----
const address = CAFE.address.length ? CAFE.address : ['[Shop number and street]', '[Area, city and PIN code]'];
$('address').append(...address.flatMap(line => [line, el('br')]));
$('address').append(CAFE.phone ? el('a', { href: `tel:${CAFE.phone.replace(/\s/g, '')}`, textContent: CAFE.phone }) : '[Phone number]');
$('#maps').href = CAFE.mapsLink || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(["Sai's Cafe", ...CAFE.address].join(', '));

// ---- Sound ----
$('#sound').onclick = e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Sound on' : 'Sound off';
  setSound(on);
};

// ---- Scroll: page position to camera position t ----
let lenis;
if (!calm) {
  lenis = new Lenis({ anchors: true, lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
const sections = $$('main > section');
let anchors = [];
function measure() {
  // a screen-tall menu can stay still while the camera glides past behind it
  const menu = $('#menu');
  menu.classList.remove('fits');
  menu.classList.toggle('fits', $('.board').offsetHeight <= innerHeight - 76 && innerWidth >= 900);
  const max = root.scrollHeight - innerHeight;
  anchors = sections.flatMap(s => {
    const top = Math.min(s.offsetTop, max);
    const end = Math.min(Math.max(top, s.offsetTop + s.offsetHeight - innerHeight), max);
    return [[top, +s.dataset.from], [end, +s.dataset.to]];
  });
}
function position(y) {
  for (let i = 1; i < anchors.length; i++) {
    const [y1, t1] = anchors[i];
    if (y <= y1) {
      const [y0, t0] = anchors[i - 1];
      return t0 + (t1 - t0) * (y1 > y0 ? (y - y0) / (y1 - y0) : 1);
    }
  }
  return 6;
}
function onScroll() {
  const max = root.scrollHeight - innerHeight;
  const progress = max > 0 ? Math.min(1, scrollY / max) : 0;
  $('.brew i').style.scale = `${progress} 1`;
  $('.brew span').textContent = `${Math.round(progress * 240)} ml`;
  const t = position(scrollY);
  state.t = calm ? Math.round(t) : t;
  // text arrives once the camera has nearly settled on its stop
  for (const s of sections) {
    const from = +s.dataset.from, to = +s.dataset.to;
    const near = t > from - 0.22 && t < to + 0.22;
    s.classList.toggle('in', near);
  }
  // one steady shade behind the words; the menu uses a lighter one all over
  root.dataset.view = t > 1.4 && t < 3.4 ? 'board' : 'scene';
}
addEventListener('scroll', onScroll, { passive: true });
new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
addEventListener('resize', () => { measure(); onScroll(); });
measure();

// ---- Load, then open ----
function loaderFill(p) {
  $('#percent').textContent = `${Math.round(p * 100)}%`;
  let y = 138;
  for (const [id, share] of [['l-coffee', 0.3], ['l-milk', 0.55], ['l-foam', 0.15]]) {
    const h = Math.min(share, p) * 126;
    p = Math.max(0, p - share);
    y -= h;
    $(`#${id}`).setAttribute('y', y);
    $(`#${id}`).setAttribute('height', h + 0.5);
  }
}
function open() {
  root.classList.remove('loading');
  onScroll();
}

async function start() {
  const textures = await loadAssets(loaderFill);
  await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
  const canvas = $('#scene');
  const stage = createStage(canvas, textures, { lite, calm });
  await stage.compile();

  let last = 0, shown = state.t, frames = 0;
  const loop = ms => {
    const time = ms / 1000;
    const dt = Math.min(0.1, time - last);
    last = time;
    // a little damping so a mouse wheel does not jolt the camera
    shown = calm || lite ? state.t : shown + (state.t - shown) * (1 - Math.exp(-dt * 14));
    stage.render({ t: shown, drink: DRINKS[state.name], swap: state.swap, time });
    if (++frames > 120) stage.adapt(dt);
  };
  stage.renderer.setAnimationLoop(loop);
  document.addEventListener('visibilitychange', () => stage.renderer.setAnimationLoop(document.hidden ? null : loop));
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  setTimeout(open, 350); // let the filled glass settle
}
start().catch(error => {
  console.warn('3D view unavailable:', error);
  root.classList.add('no-3d');
  open();
});
