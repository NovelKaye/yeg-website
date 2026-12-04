(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const chapters = [...document.querySelectorAll('.chapters a')];
  const chapterStatus = document.querySelector('.chapter-status');
  const sections = chapters.map(link => document.getElementById(link.hash.slice(1)));
  const photo = document.querySelector('[data-parallax]');
  const progressBar = document.querySelector('.reading-progress');
  const clamp = n => Math.max(0, Math.min(1, n));

  let frame = 0;
  function renderScroll() {
    frame = 0;
    const height = innerHeight;
    const scrollRange = document.documentElement.scrollHeight - height;
    const reduced = reduceMotion.matches;
    progressBar.style.setProperty('--reading-progress', clamp(scrollY / Math.max(1, scrollRange)));

    if (hero) {
      const heroBox = hero.getBoundingClientRect();
      const progress = clamp((hero.offsetTop - heroBox.top) / heroBox.height);
      hero.style.setProperty('--hero-progress', reduced ? 0 : progress);

      let current = 0;
      sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top < height * .5) current = index;
      });
      chapterStatus.textContent = String(current + 1).padStart(2, '0') + ' / ' + String(chapters.length).padStart(2, '0');
      chapters.forEach((link, index) => {
        if (index === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    if (photo && !reduced) {
      const box = photo.parentElement.getBoundingClientRect();
      photo.style.setProperty('--photo-progress', clamp((height - box.top) / (height + box.height)) * 2 - 1);
    }
  }

  function scheduleScroll() {
    if (!frame) frame = requestAnimationFrame(renderScroll);
  }

  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', scheduleScroll, { passive: true });
  reduceMotion.addEventListener('change', scheduleScroll);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleScroll).observe(document.querySelector('main'));
  renderScroll();

  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      if (reduceMotion.matches) return;
      const stagger = target.parentElement.hasAttribute('data-stagger');
      const siblings = [...target.parentElement.children];
      const delay = stagger ? (siblings.indexOf(target) % 3) * 80 : 0;
      target.animate([
        { opacity: .25, translate: '0 46px' },
        { opacity: 1, translate: '0 0' }
      ], { duration: 570, delay, fill: 'backwards', easing: 'cubic-bezier(.22,.75,.25,1)' });
    });
  }, { threshold: .12 });
  document.querySelectorAll('.wrap .section-title, .wrap.split > img, .quote h2, .quote > b, [data-stagger] > *')
    .forEach(element => observer.observe(element));
})();
