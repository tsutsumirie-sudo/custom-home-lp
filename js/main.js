// 動きの設計は niwahouzing.com を参考（右からの写真切り替え／文字のマスク表示／写真の幕開け／ヘッダーの出し入れ）
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = !reduceMotion && 'IntersectionObserver' in window;
const root = document.documentElement;
const $$ = (selector) => [...document.querySelectorAll(selector)];

// ---------- FVスライド（4秒ごと。右から切り替わり、表示中はゆっくり拡大） ----------
const slides = $$('.fv__slide');
const dots = $$('.fv__dots button');
const INTERVAL = 4200;
let current = 0;
let timer;

function show(index) {
  const next = (index + slides.length) % slides.length;
  if (next === current) return;
  slides.forEach((el, i) => {
    el.classList.toggle('is-prev', i === current);
    el.classList.toggle('is-active', i === next);
  });
  dots.forEach((el, i) => el.classList.toggle('is-active', i === next));
  current = next;
}

function play() {
  clearInterval(timer);
  if (!reduceMotion) timer = setInterval(() => show(current + 1), INTERVAL);
}

dots.forEach((dot, i) => dot.addEventListener('click', () => { show(i); play(); }));

// ---------- スマホメニュー ----------
const header = document.querySelector('.header');
const toggle = document.querySelector('.header__toggle');
const nav = document.querySelector('.header__nav');
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', open);
});

// ---------- ヘッダー：下へ進むと隠れ、戻ると現れる ----------
let lastY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (Math.abs(y - lastY) < 4) return;
  header.classList.toggle('is-hidden', y > lastY && y > 300 && !nav.classList.contains('is-open'));
  lastY = y;
}, { passive: true });

// ---------- メニューの文字が1文字ずつ上へ入れ替わる ----------
$$('.header__nav a').forEach((link) => {
  const text = link.textContent;
  link.setAttribute('aria-label', text);
  const wrap = document.createElement('span');
  wrap.className = 'roll';
  wrap.setAttribute('aria-hidden', 'true');
  [...text].forEach((char, i) => {
    const span = document.createElement('span');
    span.textContent = char;
    span.style.transitionDelay = `${i * 0.025}s`;
    wrap.append(span);
  });
  link.replaceChildren(wrap);
});

// ---------- スクロール連動 ----------
function setupReveal() {
  const targets = [];
  const add = (selector, type, step = 0) => {
    $$(selector).forEach((el) => {
      // 同じ親の中で順番に遅らせる
      const group = el.closest('.ideas, .case, .crafts, .figures, .features, .hearing dl, .subworks, .manifesto__text, .prose, .places');
      const peers = group ? [...group.querySelectorAll(selector)] : [el];
      el.style.setProperty('--delay', `${Math.max(0, peers.indexOf(el)) * step}s`);
      el.classList.add(type);
      targets.push(el);
    });
  };

  // 見出し：斜めのマスクから文字がせり上がる
  $$('.sec .ttl, .idea__en, .zig__text h3, .timeline h3, .voice p').forEach((el) => {
    const inner = document.createElement('span');
    inner.className = 'mask__text';
    inner.append(...el.childNodes);
    el.append(inner);
  });
  add('.sec .ttl, .zig__text h3, .timeline h3, .voice p', 'mask');
  add('.idea__en', 'mask', 0.15);

  // 写真：下へ向かって幕が閉じるように現れる
  $$('.idea > img').forEach((img) => {
    const box = document.createElement('div');
    box.className = 'ph';
    img.replaceWith(box);
    box.append(img);
  });
  add('main .ph', 'curtain', 0.2);

  // 本文：下からふわっと
  add('.manifesto__text p, .prose p, .places li, .hearing dl > div, .figures li', 'fade', 0.12);
  add('.sec__num, .idea__body h3, .idea__body h3 + p, .land__text p, .case__label, .quality__lead > p, .quality__lead h3, .features article, .quality__more, .case h3, .case li > p, .hearing .eyebrow, .voice cite, .voice__label, .voice-slider, .design__intro p, .zig__text p, .figures__note, .story .eyebrow, .timeline li > div p, .subworks article > p, .craft q, .craft > p, .continuity__inner > p, .closing__lead, .cta, .tel', 'fade');

  // 線：左から（縦線は上から）引かれる
  add('.timeline, .places, .figures, .hearing dl', 'line');

  // 03の実例：01→04の順に現れる
  $$('.case li').forEach((li, i) => {
    li.querySelectorAll('.ph, h3, p').forEach((el) => el.style.setProperty('--delay', `${i * 0.4}s`));
  });

  root.classList.add('js');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  targets.forEach((el) => observer.observe(el));

  // ページ末尾は判定ラインに届かないことがあるので、まとめて表示する
  window.addEventListener('scroll', () => {
    if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) {
      targets.forEach((el) => el.classList.add('is-visible'));
    }
  }, { passive: true });
}

// ---------- 実例の写真：自動で切り替え、スワイプ・ドラッグ・丸い印でも送れる。押すと拡大 ----------
const galleryShow = new Map(); // ギャラリーごとの表示切り替え
const indexOf = (track) => Math.round(track.scrollLeft / (track.clientWidth || 1));
function goTo(track, index, behavior = reduceMotion ? 'instant' : 'smooth') {
  const total = track.children.length;
  const item = track.children[(index + total) % total];
  // 幅に小数が出ても隣の写真がのぞかないよう、実際の位置の差で送る
  const left = track.scrollLeft + item.getBoundingClientRect().left - track.getBoundingClientRect().left;
  track.scrollTo({ left, behavior });
}

const lightbox = document.querySelector('.lightbox');
const boxTrack = lightbox.querySelector('.lightbox__track');
const boxCount = lightbox.querySelector('.lightbox__count');
let source; // 拡大表示の元になったギャラリー

const updateCount = () => { boxCount.textContent = `${indexOf(boxTrack) + 1} / ${boxTrack.children.length}`; };

function openLightbox(gallery, index) {
  source = gallery;
  boxTrack.replaceChildren(...[...gallery.querySelectorAll('img')].map((img) => {
    const slide = document.createElement('div');
    slide.className = 'lightbox__slide';
    const big = new Image();
    big.src = img.getAttribute('src');
    big.alt = img.alt;
    big.loading = 'lazy';
    slide.append(big);
    return slide;
  }));
  lightbox.showModal();
  goTo(boxTrack, index, 'instant');
  updateCount();
}

boxTrack.addEventListener('scroll', updateCount, { passive: true });
lightbox.querySelector('.lightbox__prev').addEventListener('click', () => goTo(boxTrack, indexOf(boxTrack) - 1));
lightbox.querySelector('.lightbox__next').addEventListener('click', () => goTo(boxTrack, indexOf(boxTrack) + 1));
lightbox.querySelector('.lightbox__close').addEventListener('click', () => lightbox.close());
// 写真の外側（黒い部分）を押しても閉じる
boxTrack.addEventListener('click', (event) => {
  const img = event.target.closest('.lightbox__slide')?.querySelector('img');
  if (!img || !img.naturalWidth) return;
  const box = img.getBoundingClientRect();
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const outX = Math.abs(event.clientX - (box.left + box.width / 2)) > (img.naturalWidth * scale) / 2;
  const outY = Math.abs(event.clientY - (box.top + box.height / 2)) > (img.naturalHeight * scale) / 2;
  if (outX || outY) lightbox.close();
});
lightbox.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  goTo(boxTrack, indexOf(boxTrack) + step);
});
// マウスの縦ホイールでも1枚ずつ送る
let boxWheelAt = 0;
boxTrack.addEventListener('wheel', (event) => {
  if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  event.preventDefault();
  const now = Date.now();
  const quiet = now - boxWheelAt > 180;
  boxWheelAt = now;
  if (quiet) goTo(boxTrack, indexOf(boxTrack) + Math.sign(event.deltaY));
}, { passive: false });
// 閉じたら、最後に見ていた写真を一覧側にも反映する
let lastSeen = 0;
boxTrack.addEventListener('scroll', () => { if (lightbox.open) lastSeen = indexOf(boxTrack); }, { passive: true });
lightbox.addEventListener('close', () => { galleryShow.get(source)?.(lastSeen); });

$$('.gallery').forEach((gallery, order) => {
  // 切り替わりは pr-h.jp/principal-garden と同じ：3秒ごとに、1.2秒かけてふわっと重ねて入れ替える
  const stage = gallery.querySelector('.gallery__stage');
  const items = [...stage.children];
  const dots = [...gallery.querySelectorAll('.gallery__dots button')];
  let current = 0;
  let visible = false;
  let holdUntil = 0;
  const hold = () => { holdUntil = Date.now() + 8000; }; // 自分で操作したら、しばらく自動送りを止める

  function show(index) {
    current = (index + items.length) % items.length;
    gallery.classList.toggle('is-light', items[current].querySelector('img').classList.contains('is-tall'));
    items.forEach((item, i) => {
      const on = i === current;
      item.classList.toggle('is-on', on);
      item.tabIndex = on ? 0 : -1;
      item.setAttribute('aria-hidden', !on);
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-on', i === current);
      dot.toggleAttribute('aria-current', i === current);
    });
  }
  galleryShow.set(gallery, show);

  dots.forEach((dot, i) => dot.addEventListener('click', () => { hold(); show(i); }));
  stage.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    hold();
    show(current + step);
    items[current].focus();
  });

  // 指でのスワイプ、PCのマウスドラッグで前後に送る
  let start = null;
  let swiped = false;
  stage.addEventListener('pointerdown', (event) => {
    swiped = false;
    if (event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY };
    hold();
  });
  window.addEventListener('pointerup', (event) => {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    swiped = true;
    hold();
    show(current - Math.sign(dx));
  });
  window.addEventListener('pointercancel', () => { start = null; });
  // トラックパッドの横スクロールでも送る（1回の操作で1枚）
  let wheelSum = 0;
  let wheelLocked = false;
  let wheelEnd;
  stage.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(() => { wheelSum = 0; wheelLocked = false; }, 180);
    if (wheelLocked) return;
    wheelSum += event.deltaX;
    if (Math.abs(wheelSum) < 40) return;
    wheelLocked = true;
    hold();
    show(current + Math.sign(wheelSum));
  }, { passive: false });

  items.forEach((item, i) => item.addEventListener('click', (event) => {
    if (swiped && event.detail) { swiped = false; return; }
    hold();
    lastSeen = i;
    openLightbox(gallery, i);
  }));

  if (reduceMotion || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.15 }).observe(gallery);
  // 3つが同時に切り替わらないように、始まりを少しずつずらす
  setTimeout(() => setInterval(() => {
    if (!visible || lightbox.open || document.hidden || Date.now() < holdUntil) return;
    if (gallery.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
    show(current + 1);
  }, 3000), order * 800);
});

// ---------- お客様の写真：ゆっくり横に流れる。指・トラックパッド・ドラッグでも送れる。押すと拡大 ----------
$$('.roll-strip').forEach((strip) => {
  const set = strip.querySelector('.roll-strip__set');
  const originals = [...set.children];
  // 途切れず一周できるように、同じ並びを後ろにもう1組つなぐ
  const copy = set.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  [...copy.children].forEach((item) => { item.tabIndex = -1; });
  strip.append(copy);

  const speed = () => (window.innerWidth <= 560 ? 44 : 36); // 1秒あたりのpx（スマホは少し速め）
  let position = 0;
  let last = 0;
  let holdUntil = 0;
  let hovering = false;
  let visible = false;
  let drag = null;
  let dragged = false;
  const hold = (ms = 2500) => { holdUntil = Date.now() + ms; };
  const wrap = (x) => { const w = set.offsetWidth; return w ? ((x % w) + w) % w : x; };

  strip.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hovering = true; });
  strip.addEventListener('pointerleave', () => { hovering = false; });
  strip.addEventListener('touchstart', () => hold(4000), { passive: true });
  strip.addEventListener('touchmove', () => hold(4000), { passive: true });
  strip.addEventListener('wheel', () => hold(), { passive: true });

  strip.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { x: event.clientX, left: strip.scrollLeft };
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 5) { dragged = true; strip.classList.add('is-dragging'); }
    strip.scrollLeft = wrap(drag.left - dx);
  });
  window.addEventListener('pointerup', () => { drag = null; strip.classList.remove('is-dragging'); });

  strip.addEventListener('click', (event) => {
    const item = event.target.closest('.roll__item');
    if (!item) return;
    if (dragged && event.detail) { dragged = false; return; }
    const index = [...item.parentElement.children].indexOf(item);
    lastSeen = index;
    openLightbox(set, index);
  });
  // 拡大表示を閉じたら、最後に見ていた写真を中央に
  galleryShow.set(set, (index) => {
    const item = originals[index];
    strip.scrollLeft = wrap(item.offsetLeft - set.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2);
    hold();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(strip);
  }
  function tick(now) {
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    const stopped = reduceMotion || !visible || hovering || drag || lightbox.open || Date.now() < holdUntil
      || strip.querySelector(':focus-visible');
    if (stopped) {
      position = strip.scrollLeft;
    } else {
      position = wrap(position + speed() * dt);
      strip.scrollLeft = position;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
});

// ---------- 開始：FVを動かし、スクロール連動を準備する ----------
function start() {
  root.classList.add('is-ready');
  play();
  if (motion) setupReveal();
}

// ---------- 04：お客様の声を、止まらずにゆっくり流す（指・トラックパッド・ドラッグで手動でも動かせる） ----------
(function voiceSlider() {
  const box = document.querySelector('.voice-slider');
  const track = box && box.querySelector('.voice-slider__track');
  if (!track) return;
  const cards = Array.from(track.children);
  const per = () => (window.innerWidth <= 560 ? 1 : window.innerWidth <= 860 ? 2 : window.innerWidth < 1100 ? 3 : 4);
  // 1秒あたりに進むpx。スマホは下の「ここで、暮らしています。」と同じ速さ（少し速め）
  const speed = () => (window.innerWidth <= 560 ? 44 : 28);
  let position = 0;
  let loopW = 0;
  let last = 0;
  let holdUntil = 0;
  let hovering = false;
  let visible = false;
  let drag = null;
  let dragged = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hold = (ms = 2500) => { holdUntil = Date.now() + ms; };
  const wrap = (x) => (loopW ? ((x % loopW) + loopW) % loopW : x);
  const setup = () => {
    box.style.setProperty('--vn', per());
    track.querySelectorAll('[data-clone]').forEach((c) => c.remove());
    cards.slice(0, per()).forEach((c) => {
      const k = c.cloneNode(true);
      k.setAttribute('data-clone', '');
      k.setAttribute('aria-hidden', 'true');
      k.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
      track.append(k);
    });
    const gap = parseFloat(getComputedStyle(track).columnGap) || 16;
    loopW = (cards[0].getBoundingClientRect().width + gap) * cards.length;
    position = 0;
    box.scrollLeft = 0;
  };

  box.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hovering = true; });
  box.addEventListener('pointerleave', () => { hovering = false; });
  box.addEventListener('touchstart', () => hold(4000), { passive: true });
  box.addEventListener('touchmove', () => hold(4000), { passive: true });
  box.addEventListener('wheel', () => hold(), { passive: true });
  box.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { x: event.clientX, left: box.scrollLeft };
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > 5) { dragged = true; box.classList.add('is-dragging'); }
    box.scrollLeft = wrap(drag.left - dx);
  });
  window.addEventListener('pointerup', () => { drag = null; box.classList.remove('is-dragging'); });
  // ドラッグした直後は、リンクを開かない
  box.addEventListener('click', (event) => {
    if (dragged) { event.preventDefault(); event.stopPropagation(); dragged = false; }
  }, true);
  box.addEventListener('dragstart', (event) => event.preventDefault());

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(box);
  } else {
    visible = true;
  }
  const tick = (now) => {
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    const stopped = reduce || !visible || hovering || drag || document.hidden || Date.now() < holdUntil
      || box.querySelector(':focus-visible');
    if (stopped) {
      position = box.scrollLeft;
    } else {
      position = wrap(position + speed() * dt);
      box.scrollLeft = position;
    }
    requestAnimationFrame(tick);
  };
  setup();
  let rw = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth !== rw) { rw = window.innerWidth; setup(); } });
  requestAnimationFrame(tick);
})();

start();
