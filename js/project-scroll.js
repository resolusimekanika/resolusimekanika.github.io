(() => {
  const button = document.querySelector('.project-back-top');
  const header = document.querySelector('.site-header');
  if (!button || !header) return;
  function update() {
    const scrolled = window.scrollY > Math.max(160, header.offsetHeight / 2);
    button.hidden = !scrolled;
    document.body.classList.toggle('has-scrolled', scrolled);
  }
  function language() {
    const label = document.documentElement.lang === 'en' ? 'Back to top' : 'Kembali ke atas';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  window.addEventListener('site-language-change', language);
  button.addEventListener('click', () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    const first = header.querySelector('.primary-nav a');
    if (first) first.focus({ preventScroll: true });
  });
  language();
  update();
})();
