// 大工インタビューページ用：ヘッダーの開閉・スクロールで隠れる動き・写真のふわっと表示
(() => {
  const header = document.querySelector('.header');
  const toggle = document.querySelector('.header__toggle');
  const nav = document.querySelector('.header__nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open);
  });

  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) < 4) return;
    header.classList.toggle('is-hidden', y > lastY && y > 300 && !nav.classList.contains('is-open'));
    lastY = y;
  }, { passive: true });

  document.querySelectorAll('.header__nav a').forEach((link) => {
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

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    const items = document.querySelectorAll('.iv-photo, .iv-hero, .iv-sec');
    items.forEach((el) => el.classList.add('iv-fade'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  }
})();
