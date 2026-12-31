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
    `<g><g><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}"><image href="assets/petals.webp" width="2000" height="1200"${trim ? ` style="clip-path:polygon(${trim.replace(/\d+/g, '$&px')})"` : ''}/></svg></g></g>`).join('')}</svg>`;
  if (still) return;
  $$(':scope > svg > g', box).forEach((p, i) => {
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

// Petals near the mouse drift away from it, then float back. The inner <g> moves, so the floating loop carries on.
function petalPush(boxes) {
  const fields = boxes.map(box => ({
    box, svg: box.firstElementChild,
    petals: $$(':scope > svg > g > g', box).map((el, i) => {
      const [x, y, w, h] = PETALS[i];
      el.style.transformOrigin = `${x + w / 2}px ${y + h / 2}px`;
      return { el, cx: x + w / 2 - 1000, cy: y + h / 2 - 600, size: Math.max(w, h) / 2, atEdge: x === 0 || x + w >= 2000, x: 0, y: 0, turn: 0 };
    }),
  }));
  let mouse = null, running = false, last = 0;
  const frame = now => {
    const ease = 1 - Math.exp(-Math.min(now - last, 50) / 160);
    last = now;
    let moving = false;
    fields.forEach(({ box, svg, petals }) => {
      const r = svg.getBoundingClientRect();
      const css = getComputedStyle(svg);
      const scale = parseFloat(css.width) / 2000;
      // From the drawing's own directions to the screen's: the petal groups are flipped and turned in the CSS.
      const m = new DOMMatrix(getComputedStyle(box).transform).multiply(new DOMMatrix(css.transform)).scale(scale);
      const back = m.inverse();
      petals.forEach(p => {
        let x = 0, y = 0, turn = 0;
        if (mouse && !motionOff) {
          const dx = r.left + r.width / 2 + m.a * p.cx + m.c * p.cy - mouse.x;
          const dy = r.top + r.height / 2 + m.b * p.cx + m.d * p.cy - mouse.y;
          const d = Math.hypot(dx, dy) || 1;
          const near = Math.max(0, 1 - d / (120 + p.size * scale));
          const push = 70 * near / d;
          x = p.atEdge ? 0 : (back.a * dx + back.c * dy) * push; // edge petals are cut off, so they only slide along the edge
          y = (back.b * dx + back.d * dy) * push;
          turn = p.atEdge ? 0 : 16 * near * Math.sign(dx);
        }
        if (!x && !y && !p.x && !p.y) return;
        p.x += (x - p.x) * ease;
        p.y += (y - p.y) * ease;
        p.turn += (turn - p.turn) * ease;
        if (!x && !y && Math.hypot(p.x, p.y) < .2) p.x = p.y = p.turn = 0;
        else moving = true;
        p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.turn}deg)`;
      });
    });
    running = moving;
    if (moving) requestAnimationFrame(frame);
  };
  const wake = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse = { x: e.clientX, y: e.clientY }; wake(); } });
  document.documentElement.addEventListener('mouseleave', () => { mouse = null; wake(); });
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

// Map cards: [name, flag file, profiles, left %, top %]. India, UAE and Australia sit where the Figma frame has them.
const COUNTRIES = [
  ['Canada', 'ca.svg', '4,890', 21, 17],
  ['United States', 'us.svg', '9,320', 21, 38],
  ['United Kingdom', 'gb.svg', '6,750', 46, 14],
  ['Germany', 'de.svg', '2,340', 52, 25],
  ['Saudi Arabia', 'sa.svg', '11,260', 55, 50],
  ['UAE', 'ae.png', '7,410', 60.4, 60],
  ['Oman', 'om.svg', '1,930', 62, 71],
  ['India', 'in.png', '12,480', 72.2, 40.5],
  ['Singapore', 'sg.svg', '2,760', 80, 61],
  ['Australia', 'au.png', '3,980', 88.8, 79.7],
];
function worldCards(map) {
  const list = $('.countries', map);
  list.innerHTML = COUNTRIES.map(([name, flag, count, x, y], i) =>
    `<li tabindex="0" style="left:${x}%;top:${y}%;animation-delay:${i * .08}s"><span class="slot"><img src="assets/flags/${flag}" alt=""></span><span class="info"><strong>${name}</strong><small><svg class="i i-check" aria-hidden="true"><use href="#i-check"/></svg>${count} verified profiles</small></span></li>`).join('');
  // Small screens: flags mark the map and the cards sit in a list below it.
  $('.slot', map).insertAdjacentHTML('beforeend', COUNTRIES.map(([, flag, , x, y]) =>
    `<i class="pin" style="left:${x}%;top:${y}%;background-image:url(assets/flags/${flag})"></i>`).join(''));
  // Measure how wide each flag opens, and how far it must slide left to stay 8px inside the screen.
  const place = () => {
    const room = document.documentElement.clientWidth - 8 - map.getBoundingClientRect().left;
    $$('li', list).forEach(li => {
      const wide = $('.info', li).scrollWidth;
      li.style.setProperty('--open', `${wide}px`);
      li.style.setProperty('--slide', `${Math.min(0, room - li.offsetLeft - 44 - wide)}px`);
    });
  };
  place();
  addEventListener('resize', place);
  document.fonts.ready.then(place);
}

// World map leaves: a breeze keeps them floating while the map is in view, and those near the mouse lift higher.
// The map image stays put; a canvas on top draws the lifted leaves.
function leafLift(map) {
  const img = $('.crop-map img', map), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const REACH = 125; // px around the mouse
  const data = new DataView(Uint8Array.from(atob(LEAF_OUTLINES), c => c.charCodeAt(0)).buffer);
  const leaves = Array.from({ length: data.byteLength / 23 }, (_, i) => {
    const edge = Array.from({ length: 18 }, (_, n) => data.getUint8(i * 23 + 4 + n) / 12);
    return { x: data.getUint16(i * 23, true) / 16, y: data.getUint16(i * 23 + 2, true) / 16, flower: data.getUint8(i * 23 + 22), edge, size: Math.ceil(Math.max(...edge)) + 7,
      eager: .35 + .65 * Math.random() ** 1.4, phase: Math.random() * 6.28, axis: Math.random() * 3.14, turn: Math.random() - .5, up: 0, speed: 0, px: 0, py: 0 };
  });
  canvas.className = 'leaves';
  img.after(canvas);

  // Each leaf is cut out once, when first needed, into a strip of three: the leaf, the same leaf in shade, and its soft shadow.
  const sheet = document.createElement('canvas'), cut = sheet.getContext('2d');
  sheet.height = 0;
  let across = 0, down = 0;
  leaves.forEach(l => {
    if (across + l.size * 6 > 2048) { across = 0; down += l.size * 2; }
    l.sx = across; l.sy = down;
    across += l.size * 6;
    l.end = down + l.size * 2;
  });
  const cutOut = l => {
    const s = l.size, shape = new Path2D();
    const at = n => [l.edge[n % 18] * Math.cos(n * Math.PI / 9), l.edge[n % 18] * Math.sin(n * Math.PI / 9)];
    for (let n = 0; n < 18; n++) {
      const [x, y] = at(n), [nx, ny] = at(n + 1);
      if (!n) { const [px, py] = at(17); shape.moveTo((px + x) / 2, (py + y) / 2); }
      shape.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    [0, 1].forEach(shade => {
      cut.save();
      cut.translate(l.sx + s + shade * s * 2, l.sy + s);
      cut.clip(shape);
      // Under a lifted flower there are leaves, so its shaded part comes from the nearest leaf.
      const from = shade && l.flower ? leaves.reduce((a, b) => b.flower || b.size < 17 || Math.hypot(b.x - l.x, b.y - l.y) > Math.hypot(a.x - l.x, a.y - l.y) ? a : b, { x: 1e5, y: 1e5 }) : l;
      const zoom = from === l ? 1 : .55;
      cut.drawImage(img, from.x - s * zoom, from.y - s * zoom, s * 2 * zoom, s * 2 * zoom, -s, -s, s * 2, s * 2);
      if (shade) { cut.fillStyle = 'rgb(9 20 4 / .52)'; cut.fillRect(-s, -s, s * 2, s * 2); }
      cut.restore();
    });
    cut.save();
    cut.translate(l.sx + s * 5 - 9000, l.sy + s); // only the blurred shadow of the shape lands on the sheet
    cut.shadowColor = '#0a1604'; cut.shadowBlur = 5; cut.shadowOffsetX = 9000;
    cut.fill(shape);
    cut.restore();
    l.ready = true;
  };
  const stamp = (l, part) => ctx.drawImage(sheet, l.sx + part * l.size * 2, l.sy, l.size * 2, l.size * 2, -l.size, -l.size, l.size * 2, l.size * 2);

  let mouse = null, running = false, last = 0, breeze = 0; // breeze: when the map came into view, 0 while it is out of view
  const frame = now => {
    const box = canvas.getBoundingClientRect(), unit = box.width / 2000; // screen px per image px
    const wide = Math.round(box.width * Math.min(devicePixelRatio, 2));
    if (canvas.width !== wide) { canvas.width = wide; canvas.height = Math.round(wide * img.naturalHeight / 2000); }
    const k = canvas.width / 2000, dt = Math.min(now - last, 34) / 1000, t = now / 1000;
    const live = mouse && !motionOff, mx = live ? (mouse.x - box.left) / unit : 0, my = live ? (mouse.y - box.top) / unit : 0;
    const blown = breeze && !motionOff ? (now - breeze) / 1000 : 0;
    last = now;
    const lifted = leaves.filter(l => {
      const dx = l.x - mx, dy = l.y - my, d = live ? Math.hypot(dx, dy) * unit / REACH : 1;
      let want = d < 1 ? l.eager * (1 - d * d) ** 1.5 : 0;
      // The breeze reaches the left side first, then passes over in slow waves.
      if (blown > l.x / 900) want = Math.max(want, l.eager * (.2 + .4 * (.5 + .5 * Math.sin(blown * 1.1 - l.x / 260 - l.y / 700 + l.phase / 8)) ** 2));
      if (!want && !l.up) return false;
      // Rises on a soft spring and sinks more slowly, as air would let it.
      l.speed += ((want - l.up) * (want > l.up ? 34 : 15) - l.speed * (want > l.up ? 8 : 7)) * dt;
      l.up = Math.max(0, l.up + l.speed * dt);
      if (d < 1) { const far = Math.hypot(dx, dy) || 1; l.px = dx / far; l.py = dy / far; }
      if (!want && l.up < .006) { l.up = l.speed = 0; return false; }
      if (!l.ready) cutOut(l);
      return true;
    }).sort((a, b) => a.up - b.up);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    lifted.forEach(l => {
      ctx.setTransform(k, 0, 0, k, l.x * k, l.y * k);
      ctx.globalAlpha = Math.min(1, l.up * 4);
      stamp(l, 1);
    });
    lifted.forEach(l => {
      const { up, phase } = l;
      l.dx = up * (4 * l.px + 2.2 * Math.sin(t * 1.1 + phase));
      l.dy = up * (4 * l.py - 11 + 2.4 * Math.sin(t * 1.7 + phase * 2));
      l.lean = up * (.45 + .4 * Math.sin(t * 1.4 + phase * 3)); // tilt out of the page, in radians
      l.spin = up * (l.turn * .7 + .13 * Math.sin(t * .9 + phase));
      const grow = k * (1 + .12 * up);
      ctx.setTransform(grow, 0, 0, grow, (l.x + l.dx + 5 * up) * k, (l.y + l.dy + 17 * up) * k);
      ctx.rotate(l.spin);
      ctx.globalAlpha = Math.min(1, up * 5) * (.6 - .25 * up);
      stamp(l, 2);
    });
    lifted.forEach(l => {
      const grow = k * (1 + .28 * l.up);
      ctx.setTransform(grow, 0, 0, grow, (l.x + l.dx) * k, (l.y + l.dy) * k);
      ctx.rotate(l.axis);
      ctx.scale(Math.cos(l.lean), 1);
      ctx.rotate(l.spin - l.axis);
      ctx.globalAlpha = 1;
      stamp(l, 0);
      if (l.flower) return;
      // The lifted leaf catches more light, changing as it tilts.
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, .1 * l.up + .16 * l.lean * Math.sin(t * 1.4 + l.phase * 3));
      stamp(l, 0);
      ctx.globalCompositeOperation = 'source-over';
    });
    running = !!live || !!blown || lifted.length > 0;
    if (running) requestAnimationFrame(frame);
  };
  const wake = () => {
    if (running || motionOff || !img.naturalWidth || !(mouse || breeze)) return;
    if (!sheet.height) { sheet.width = 2048; sheet.height = leaves.at(-1).end; }
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  img.addEventListener('load', wake);
  $('.motion').addEventListener('click', wake);
  new IntersectionObserver(all => { breeze = all.at(-1).isIntersecting ? performance.now() : 0; wake(); }, { threshold: .4 }).observe($('.crop-map', map));
  map.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mouse = { x: e.clientX, y: e.clientY };
    wake();
  });
  map.addEventListener('pointerleave', () => { mouse = null; });
}

// Footer photos: the first row drifts right and the second left, for ever. A second set follows the first, so the loop has no visible join.
function photoDrift(rows) {
  rows.forEach((row, i) => {
    row.append(...[...row.children].map(photo => photo.cloneNode(true)));
    // One full set is 8 photos and 8 gaps: 1872 of the row's 1868 units.
    row.animate({ transform: ['none', `translateX(${-1872 / 1868 * 100}%)`] }, { duration: 75000, iterations: Infinity, direction: i ? 'normal' : 'reverse' });
  });
}

// Photo stack in the hero. Desktop: the photo clicked grows into the centre, then drag, arrows or keys slide through the rest.
// Phones: it works like Instagram Instants, a pile where a tap or a flick throws the top photo away and shows the next.
const PILE_MIDDLE = .365; // how far down the screen the pile sits
function photoViewer(thumbs, viewer) {
  const phone = matchMedia('(max-width: 760px)');
  const track = $('.viewer-track', viewer), hint = $('.viewer-hint', viewer);
  const cards = thumbs.map((thumb, n) => {
    const card = document.createElement('span');
    card.className = 'slot viewer-card';
    card.append($('img', thumb).cloneNode());
    const slide = document.createElement('li');
    slide.style.zIndex = thumbs.length - n;
    slide.append(card);
    track.append(slide);
    return card;
  });
  const last = cards.length - 1;
  let at = 0, pile = false, drag = null, dragged = false, closing = false;

  const place = (dx = 0, dy = 0) => {
    track.style.transform = pile ? '' : `translateX(calc(${-at * 100}% + ${dx}px))`;
    const moved = pile && (dx || dy);
    cards[at].style.translate = moved ? `${dx}px ${dy}px` : '';
    cards[at].style.rotate = moved ? `${dx / 20}deg` : '';
  };
  const show = i => {
    if (closing) return;
    at = Math.max(0, Math.min(last, i));
    place();
    cards.forEach((card, n) => { card.parentNode.inert = n !== at; card.dataset.depth = n - at; });
    thumbs.forEach((thumb, n) => thumb.classList.toggle('out', pile || n === at));
    $('.viewer-count', viewer).textContent = `${at + 1} / ${cards.length}`;
    $('.prev', viewer).setAttribute('aria-disabled', at === 0);
    $('.next', viewer).setAttribute('aria-disabled', at === last);
    $('span', hint).textContent = at === last ? 'Tap to finish' : 'Tap to go to the next photo in the stack';
  };
  // Moves what is open between the stack on the page and its place in the viewer: one photo, or the whole pile.
  const fly = (back, empty) => {
    const timing = { duration: still ? 0 : back ? 320 : 480, easing: 'cubic-bezier(.2, .8, .2, 1)', direction: back ? 'reverse' : 'normal', fill: back ? 'forwards' : 'none' };
    viewer.animate({ backgroundColor: ['transparent', getComputedStyle(viewer).backgroundColor] }, timing);
    if (!empty) cards.slice(at, pile ? undefined : at + 1).forEach((card, n) => {
      const thumb = thumbs[at + n], box = thumb.getBoundingClientRect();
      const x = box.left + box.width / 2 - viewer.clientWidth / 2;
      const y = box.top + box.height / 2 - viewer.clientHeight * (pile ? PILE_MIDDLE : .5);
      card.animate([{ translate: `${x}px ${y}px`, rotate: getComputedStyle(thumb).rotate, scale: thumb.offsetWidth / card.offsetWidth, borderRadius: '31%' }, {}], timing);
    });
  };
  const open = i => {
    pile = phone.matches;
    viewer.classList.toggle('pile', pile);
    hint.classList.remove('seen');
    track.classList.add('dragging'); // no slide while it opens
    viewer.showModal();
    show(pile ? 0 : i);
    fly(false);
    track.offsetWidth;
    track.classList.remove('dragging');
  };
  const tidy = () => {
    closing = false;
    drag = null;
    place();
    [viewer, ...cards].forEach(el => el.getAnimations().forEach(a => a.cancel()));
    thumbs.forEach(thumb => thumb.classList.remove('out'));
    thumbs[at].focus({ preventScroll: true });
  };
  const close = async empty => {
    if (closing) return;
    closing = true;
    fly(true, empty);
    await new Promise(done => setTimeout(done, still ? 0 : 320)); // a timer, because a held-back animation may never finish
    viewer.close();
    tidy();
  };
  // Pile only: the top photo leaves up and to the right, or the way it was flicked. After the last one the viewer closes.
  const toss = (dx = 1, dy = -1) => {
    if (closing) return;
    const card = cards[at], far = card.offsetWidth / Math.hypot(dx, dy);
    card.animate([
      { translate: card.style.translate || '0px 0px', rotate: card.style.rotate || '0deg', opacity: 1, visibility: 'visible' },
      { translate: `${dx * far}px ${dy * far}px`, rotate: `${dx < 0 ? -12 : 12}deg`, opacity: 0, visibility: 'visible' },
    ], { duration: still ? 0 : 260, easing: 'ease-in', fill: 'forwards' });
    place();
    hint.classList.add('seen');
    if (at === last) close(true);
    else show(at + 1);
  };
  const next = () => pile ? toss() : show(at + 1);

  thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => open(i)));
  $('.prev', viewer).addEventListener('click', () => show(at - 1));
  $('.next', viewer).addEventListener('click', next);
  hint.addEventListener('click', next);
  $('.viewer-close', viewer).addEventListener('click', () => close());
  viewer.addEventListener('cancel', e => { e.preventDefault(); close(); });
  viewer.addEventListener('close', () => { if (!viewer.open) tidy(); }); // when the browser itself closes it
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' && !pile) show(at - 1);
    if (e.key === 'ArrowRight') next();
  });

  viewer.addEventListener('dragstart', e => e.preventDefault());
  track.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || closing) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    dragged = false;
  });
  track.addEventListener('pointermove', e => {
    if (!drag || !e.isPrimary) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = pile ? e.clientY - drag.y : 0;
    if (!dragged && Math.hypot(drag.dx, drag.dy) < 8) return;
    if (!dragged) { dragged = true; track.setPointerCapture(e.pointerId); track.classList.add('dragging'); }
    const atEnd = !pile && (drag.dx > 0 ? at === 0 : at === last);
    place(atEnd ? drag.dx / 4 : drag.dx, drag.dy);
  });
  const drop = e => {
    if (!drag || !e.isPrimary) return;
    const { dx, dy } = drag;
    drag = null;
    track.classList.remove('dragging');
    const far = e.type === 'pointerup' && Math.hypot(dx, dy) > 50;
    if (pile && far) toss(dx, dy);
    else show(far ? at - Math.sign(dx) : at);
  };
  track.addEventListener('pointerup', drop);
  track.addEventListener('pointercancel', drop);
  track.addEventListener('click', e => {
    if (dragged) return;
    if (pile) toss();
    else if (!e.target.closest('.viewer-card')) close();
  });
}

// Pause button: appears when reached with the keyboard and stops all moving content.
function motionButton(button) {
  if (still) return button.remove();
  button.addEventListener('click', () => {
    motionOff = !motionOff;
    button.textContent = motionOff ? 'Play motion' : 'Pause motion';
    $$('.petals g, .foot-photos div').forEach(p => p.getAnimations().forEach(a => motionOff ? a.pause() : a.play()));
  });
}

// Mother tongue and city: matching profiles, one row per language and one column per city.
// SAMPLE FIGURES, except Tamil & Kerala (from the design). Replace with real counts before launch.
const CITIES = ['Tamil Nadu', 'Kerala', 'Karnataka', 'Chennai', 'Bengaluru', 'Hyderabad', 'Mumbai', 'Delhi', 'Kochi'];
const MATCHES = {
  Tamil:     [4860, 2768, 742, 2415, 486, 186, 248, 152, 614],
  English:   [986, 214, 1042, 612, 784, 386, 572, 518, 126],
  Malayalam: [1124, 640, 1468, 538, 862, 412, 936, 624, 318],
  Telugu:    [874, 58, 1386, 462, 914, 5218, 718, 462, 24],
  Kannada:   [392, 72, 5624, 164, 2873, 543, 687, 259, 28],
  Hindi:     [436, 96, 968, 287, 643, 1847, 4926, 7385, 52],
  Marathi:   [118, 31, 524, 72, 268, 498, 5874, 526, 14],
  Bengali:   [146, 44, 286, 94, 197, 365, 1157, 1628, 19],
  Gujarati:  [132, 27, 214, 86, 142, 294, 4318, 873, 12],
  Punjabi:   [84, 18, 148, 53, 96, 238, 1074, 3952, 9],
};
function pickers(section) {
  const picked = {};
  const sync = () => {
    const matches = MATCHES[picked.language]?.[CITIES.indexOf(picked.city)];
    const count = document.createElement('b');
    count.textContent = matches?.toLocaleString('en-US') ?? '';
    $('.result').replaceChildren(`${picked.language} & ${picked.city} - `, count, `${matches === undefined ? 'V' : ' v'}erified profiles are matching your criteria`);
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

// Step drawings: each image is cut into parts that move into place once, then the plain image takes over.
// Part: [outline in % of the image (or a box: left, top, right, bottom), move, start ms, index of the part it sits inside].
const MOVES = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  row: [{ opacity: 0, transform: 'translateX(-3%)' }, { opacity: 1, transform: 'none' }],
  fromLeft: [{ opacity: 0, transform: 'translateX(-9%)' }, { opacity: 1, transform: 'none' }],
  fromRight: [{ opacity: 0, transform: 'translateX(9%)' }, { opacity: 1, transform: 'none' }],
  pop: [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.15)', offset: .6 }, { opacity: 1, transform: 'none' }],
  tap: [{ opacity: 0, transform: 'translate(14%, 3%)' }, { opacity: 1, transform: 'translateX(2%)', offset: .6 }, { transform: 'translateX(-.8%)', offset: .8 }, { opacity: 1, transform: 'none' }],
  beat: [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.2)', offset: .25 }, { transform: 'none', offset: .45 }, { transform: 'scale(1.2)', offset: .6 }, { transform: 'none', offset: .75 }, { transform: 'scale(1.12)', offset: .87 }, { opacity: 1, transform: 'none' }],
};
const LENGTH = { fade: 700, row: 400, fromLeft: 800, fromRight: 800, pop: 450, tap: 1000, beat: 1500 };
const DRAWINGS = {
  'looking-for': { rest: 1300, parts: [
    [[12, 47, 22.5, 47, 30, 28, 34.5, 14, 53, 18, 53, 26, 57.5, 27, 57.5, 42.5, 56.2, 42.8, 56.2, 45.2, 54, 45.2, 54, 50.4, 56.2, 50.4, 56.2, 52.8, 57.5, 53, 57, 61, 50, 61, 49, 72.5, 32, 70, 31, 66, 14, 71], 'fromLeft', 0], // hand and phone
    [[36.8, 33, 55.9, 36, 55.4, 42.6, 36.3, 40], 'row', 600, 0],
    [[36, 42, 50, 43.6, 50, 48.7, 35.8, 47], 'row', 750, 0],
    [[35.6, 50.5, 51.5, 52.5, 51.5, 57.3, 35.4, 55], 'row', 900, 0],
    [[54, 45.4, 65, 44.4, 68, 43, 77, 49, 80, 53, 88.5, 56, 88.5, 82, 85, 85, 80, 82, 76, 76, 71, 68, 70.5, 60.5, 63, 60.5, 60.5, 57, 60.5, 50.3, 54, 50.2], 'tap', 900], // pointing hand
    [[51.7, 42.8, 53.9, 46.6], 'pop', 1650, 0], // tap marks
    [[56.3, 42.9, 58.6, 45.1], 'pop', 1650],
    [[56.3, 50.6, 58.6, 52.7], 'pop', 1650],
    [[57, 20, 59.8, 34], 'pop', 1800], // star and dot
    [[60.3, 60.9, 66, 60.9, 66, 69, 63.2, 69.6, 60.3, 66.5], 'beat', 1700], // heart
  ] },
  'verified-matches': { rest: 1200, parts: [
    [[14.5, 22, 46, 77.3], 'fromLeft', 0],
    [[54, 22, 85.5, 77.3], 'fromRight', 0],
    [[39.1, 25, 43.7, 31], 'pop', 900, 0], // ticks
    [[78.6, 25, 83.2, 31], 'pop', 1100, 1],
    [[47.9, 79.8, 52.1, 85.5], 'beat', 1700],
  ] },
  talk: { rest: 1000, parts: [
    [[0, 60, 7, 58, 11, 57, 24, 25, 27, 25.5, 37.1, 29, 37.1, 35, 36.2, 42, 36.7, 43, 36.7, 47, 35.3, 49, 35.5, 54, 34.2, 56, 34.2, 61, 33, 62, 33, 66, 31, 69.5, 29.5, 71, 13, 79, 8, 83, 0, 89], 'fromLeft', 0],
    [[100, 60, 93, 58, 89, 57, 76, 25, 73, 25.5, 62.85, 29, 62.85, 35, 63.6, 40, 63.6, 42, 62.7, 42.6, 62.7, 47, 64.4, 49, 64.2, 54, 65.5, 56, 65.5, 61, 66.8, 62, 66.8, 66, 69, 69.5, 70.5, 71, 87, 79, 92, 83, 100, 89], 'fromRight', 0],
    [[37.2, 35.3, 45.75, 35.3, 45.75, 45.2, 36.85, 45.2, 36.85, 43.9], 'pop', 800], // chat bubbles
    [[55.2, 35, 62.8, 35, 62.8, 40, 63.4, 41.8, 55.2, 41.8], 'pop', 1200],
    [[45.75, 42.8, 52.9, 49.8], 'pop', 1600],
    [[47.2, 26.5, 52.7, 35], 'beat', 1900],
  ] },
};
function stepDrawings(slots) {
  const outline = s => {
    if (s.length === 4) s = [s[0], s[1], s[2], s[1], s[2], s[3], s[0], s[3]];
    return s.reduce((list, n, i) => i % 2 ? list : [...list, `${n}% ${s[i + 1]}%`], []);
  };
  // An outline with holes: after each hole the path returns to where it started, so the joins have no width.
  const cut = (shape, holes) => `polygon(evenodd, ${[...shape, shape[0], ...holes.flatMap(h => [...h, h[0], shape[0]])].join()})`;
  const play = async (slot, wait) => {
    const img = $('img', slot);
    const drawing = DRAWINGS[img.src.match(/([\w-]+)\.webp/)[1]];
    try { await img.decode(); } catch { return slot.classList.remove('drawing'); }
    const parts = drawing.parts.map(([shape, move, start, inside]) => ({ shape: outline(shape), move, start, inside }));
    const layer = (clip, move, start, origin) => {
      const copy = img.cloneNode();
      copy.className = 'part';
      copy.style.clipPath = clip;
      if (origin) copy.style.transformOrigin = origin;
      slot.append(copy);
      return copy.animate(MOVES[move], { duration: LENGTH[move], delay: wait + start, easing: move === 'beat' ? 'ease-in-out' : 'cubic-bezier(.2, .7, .2, 1)', fill: 'both' }).finished;
    };
    const holes = i => parts.filter(p => p.inside === i).map(p => p.shape);
    const done = [layer(cut(outline([0, 0, 100, 100]), holes(undefined)), 'fade', drawing.rest)];
    parts.forEach((p, i) => {
      const at = k => { const v = p.shape.map(pt => parseFloat(pt.split(' ')[k])); return (Math.min(...v) + Math.max(...v)) / 2; };
      done.push(layer(cut(p.shape, holes(i)), p.move, p.start, `${at(0)}% ${at(1)}%`));
    });
    await Promise.all(done);
    slot.classList.remove('drawing');
    $$('.part', slot).forEach(p => p.remove());
  };
  const watch = new IntersectionObserver(entries => entries.filter(e => e.isIntersecting).forEach(({ target }, i) => {
    watch.unobserve(target);
    if (motionOff) target.classList.remove('drawing');
    else play(target, i * 250);
  }), { threshold: .6 });
  slots.forEach(slot => { slot.classList.add('drawing'); watch.observe(slot); });
}

$$('.petals').forEach(drawPetals);
storyRail($('.rail'));
worldCards($('.map'));
pickers($('.tongue'));
photoViewer($$('.instant'), $('.viewer'));
motionButton($('.motion'));
new IntersectionObserver(all => $('.instants').classList.toggle('tucked', all.at(-1).isIntersecting), { rootMargin: '99999px 0px 0px' }).observe($('.plans')); // the margin keeps it tucked below the bars too
if (!still) {
  petalPush($$('.petals'));
  leafLift($('.map'));
  stepDrawings($$('.steps .slot'));
  photoDrift($$('.foot-photos div'));
  reveal($$('.head, .steps li, .map, .groups fieldset, .letter, .portrait, .facts, .plan, .foot-lead'));
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { seen.unobserve(e.target); countUp(e.target); }
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => seen.observe(el));
}
