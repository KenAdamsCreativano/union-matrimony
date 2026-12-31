const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let motionOff = false; // set by the pause button
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

// Petals: every petal in petals.webp (2000 x 1200) as [x, y, width, height], so each one can float by itself.
// The last value trims off bits of a neighbour that fall inside the box.
const PETALS = [
  [0, 0, 291, 200], [1430, 157, 122, 131], [685, 211, 166, 225], [0, 212, 87, 187], [1844, 214, 156, 208], [377, 280, 58, 62],
  [1298, 335, 189, 253], [1561, 337, 114, 108], [1755, 360, 73, 54], [513, 372, 131, 104], [1114, 372, 122, 117], [123, 380, 119, 93],
  [846, 407, 135, 98], [1968, 463, 32, 97], [344, 485, 231, 187], [1680, 508, 251, 260], [1004, 536, 170, 199], [0, 598, 245, 421, '0 598, 100 598, 100 640, 245 640, 245 960, 166 980, 150 1006, 120 1019, 0 1019'],
  [1582, 600, 56, 62], [1361, 642, 112, 82], [1798, 759, 202, 361, '1935 759, 2000 759, 2000 1120, 1798 1120, 1798 768, 1935 768'],
  [119, 517, 126, 115],
];
function drawPetals(box) {
  box.innerHTML = `<svg viewBox="0 0 2000 1200">${PETALS.map(([x, y, w, h, trim]) =>
    `<g><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}"><image href="assets/petals.webp" width="2000" height="1200"${trim ? ` style="clip-path:polygon(${trim.replace(/\d+/g, '$&px')})"` : ''}/></svg></g>`).join('')}</svg>`;
  if (still) return;
  $$('g', box).forEach((p, i) => {
    const [x, y, w, h] = PETALS[i];
    const atEdge = x === 0 || x + w >= 2000; // cut off in the file, so only move along the edge
    const side = i % 2 ? 1 : -1;
    const rise = 40 + i % 4 * 10;
    // One smooth loop: up and down, side to side, turning a little.
    const loop = Array.from({ length: 17 }, (_, k) => {
      const a = k / 16 * 2 * Math.PI;
      const up = `translateY(${-rise * Math.cos(a)}px)`;
      return { transform: atEdge ? up : `translateX(${32 * side * Math.sin(a)}px) ${up} rotate(${10 * side * Math.sin(a - 1)}deg)` };
    });
    p.style.transformOrigin = `${x + w / 2}px ${y + h / 2}px`;
    const duration = 7000 + i % 5 * 1100;
    p.animate(loop, { duration, delay: -Math.random() * duration, iterations: Infinity });
  });
}

// Success stories: endless, drifts by itself, can be dragged or swiped.
function storyRail(rail) {
  const track = $('.track', rail);
  const cards = [...track.children];
  const setWidth = cards[1].offsetLeft * cards.length;
  let sets = 1;
  // The loop needs two sets to move through, plus enough to fill the screen.
  const fill = () => {
    for (const need = 2 + Math.ceil(rail.clientWidth / setWidth); sets < need; sets++) cards.forEach(c => {
      const copy = c.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.append(copy);
    });
  };
  fill();
  addEventListener('resize', fill);

  let pos = setWidth + (setWidth - 10 - rail.clientWidth) / 2; // six cards centred, as in the frame
  let hover = false, touching = false, drag = null, last = 0, resumeAt = 0, settle;
  rail.scrollLeft = pos;

  const wrap = () => {
    const before = pos;
    if (pos >= setWidth * 2) pos -= setWidth;
    else if (pos < setWidth * .5) pos += setWidth;
    if (pos === before) return;
    if (drag) drag.left += pos - before;
    rail.scrollLeft = pos;
  };
  // Runs for the visitor's own scrolling; wrapping waits for it to settle so a swipe can glide.
  rail.addEventListener('scroll', () => {
    if (Math.abs(rail.scrollLeft - pos) < 2) return;
    pos = rail.scrollLeft;
    resumeAt = performance.now() + 1500;
    clearTimeout(settle);
    if (drag) wrap();
    else settle = setTimeout(() => { if (!touching) wrap(); }, 200);
  });
  rail.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
  rail.addEventListener('pointerleave', () => hover = false);
  rail.addEventListener('touchstart', () => touching = true, { passive: true });
  ['touchend', 'touchcancel'].forEach(type => rail.addEventListener(type, () => {
    touching = false;
    resumeAt = performance.now() + 1500;
  }));
  rail.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button) return;
    drag = { x: e.clientX, left: rail.scrollLeft };
    rail.setPointerCapture(e.pointerId);
    rail.classList.add('dragging');
  });
  rail.addEventListener('pointermove', e => { if (drag) rail.scrollLeft = drag.left - (e.clientX - drag.x); });
  const drop = () => { drag = null; rail.classList.remove('dragging'); };
  rail.addEventListener('pointerup', drop);
  rail.addEventListener('pointercancel', drop);

  if (still) return;
  requestAnimationFrame(function tick(now) {
    const dt = Math.min(now - last, 50);
    last = now;
    const held = motionOff || hover || touching || drag || now < resumeAt || rail.matches(':focus-visible');
    if (!held) { pos += dt * .025; wrap(); rail.scrollLeft = pos; }
    requestAnimationFrame(tick);
  });
}

// Map cards: [name, flag file, profiles, left %, top %]. The extra sets are the cards beside the Figma frame.
const COUNTRIES = [
  [['India', 'in.png', '12,480', 72.2, 40.5], ['UAE', 'ae.png', '7,410', 60.4, 60], ['Australia', 'au.png', '3,980', 88.8, 79.7]],
  [['United States', 'us.svg', '9,320', 21, 38], ['Singapore', 'sg.svg', '2,760', 77, 60]],
  [['United Kingdom', 'gb.svg', '6,750', 46, 14]],
  [['Canada', 'ca.svg', '4,890', 21, 17], ['Oman', 'om.svg', '1,930', 63, 48]],
  [['Saudi Arabia', 'sa.svg', '11,260', 58, 46], ['Germany', 'de.svg', '2,340', 52, 22]],
];
function worldCards(map) {
  const list = $('.countries', map);
  // Keep every card at least 8px inside the screen.
  const place = () => {
    const room = document.documentElement.clientWidth - 8 - map.getBoundingClientRect().left;
    $$('li', list).forEach(li => li.style.left = `min(${li.dataset.x}%, ${room - li.offsetWidth}px)`);
  };
  const show = set => {
    list.innerHTML = set.map(([name, flag, count, x, y], i) =>
      `<li data-x="${x}" style="top:${y}%;animation-delay:${i * .12}s"><span class="slot"><img src="assets/flags/${flag}" alt=""></span><span><strong>${name}</strong><small><svg class="i i-check" aria-hidden="true"><use href="#i-check"/></svg>${count} verified profiles</small></span></li>`).join('');
    place();
  };
  let n = 0, hover = false, resumeAt = 0;
  show(COUNTRIES[0]);
  addEventListener('resize', place);
  document.fonts.ready.then(place);
  map.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
  map.addEventListener('pointerleave', () => hover = false);
  map.addEventListener('touchstart', () => resumeAt = performance.now() + 10000, { passive: true }); // a tap holds the cards
  if (still) return;
  setInterval(() => {
    if (motionOff || hover || document.hidden || performance.now() < resumeAt) return;
    show(COUNTRIES[n = (n + 1) % COUNTRIES.length]);
  }, 4500);
}

// Pause button: appears when reached with the keyboard and stops all moving content.
function motionButton(button) {
  if (still) return button.remove();
  button.addEventListener('click', () => {
    motionOff = !motionOff;
    button.textContent = motionOff ? 'Play motion' : 'Pause motion';
    $$('.petals g').forEach(p => p.getAnimations().forEach(a => motionOff ? a.pause() : a.play()));
  });
}

// Mother tongue and city. Only Tamil & Kerala has a match count in the design.
const MATCHES = { 'Tamil & Kerala': '2,768' };
function pickers(section) {
  const picked = {};
  const sync = () => {
    const key = `${picked.language} & ${picked.city}`;
    const count = document.createElement('b');
    count.textContent = MATCHES[key] || '';
    $('.result').replaceChildren(`${key} - `, count, `${MATCHES[key] ? ' v' : 'V'}erified profiles are matching your criteria`);
    if (!still) $('.result').animate({ opacity: [.2, 1] }, { duration: 350, easing: 'ease-out' });
  };
  [['language', '#more-language'], ['city', '#more-city']].forEach(([group, id]) => {
    const radios = $$(`input[name=${group}]`, section);
    const more = $(id, section);
    let last = radios.find(r => r.checked); // what the blank option goes back to
    picked[group] = last.value;
    radios.forEach(r => r.addEventListener('change', () => { last = r; picked[group] = r.value; more.value = ''; sync(); }));
    more.addEventListener('change', () => {
      if (more.value) radios.forEach(r => r.checked = false);
      else last.checked = true;
      picked[group] = more.value || last.value;
      sync();
    });
  });
}

// Founder figures count up once when they come into view.
function countUp(el) {
  const end = +el.dataset.count;
  const start = performance.now();
  requestAnimationFrame(function tick(now) {
    const t = Math.min(Math.max(now - start, 0) / 1200, 1);
    el.textContent = Math.round(end * (1 - (1 - t) ** 3)).toLocaleString('en-US') + el.dataset.suffix;
    if (t < 1) requestAnimationFrame(tick);
  });
}

// Blocks below the first screen fade up once as they scroll into view; ones side by side follow each other.
function reveal(blocks) {
  const watch = new IntersectionObserver(entries => entries.filter(e => e.isIntersecting).forEach(({ target }, i) => {
    watch.unobserve(target);
    target.classList.remove('wait');
    if (motionOff) return;
    target.animate({ opacity: [0, 1], transform: ['translateY(16px)', 'none'] },
      { duration: 700, delay: i * 90, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' });
  }), { threshold: .15 });
  blocks.filter(b => b.getBoundingClientRect().top > innerHeight).forEach(b => { b.classList.add('wait'); watch.observe(b); });
}

$$('.petals').forEach(drawPetals);
storyRail($('.rail'));
worldCards($('.map'));
pickers($('.tongue'));
motionButton($('.motion'));
if (!still) {
  reveal($$('.head, .steps li, .map, .groups fieldset, .letter, .portrait, .facts, .plan, .foot-lead'));
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { seen.unobserve(e.target); countUp(e.target); }
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => seen.observe(el));
}
