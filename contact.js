(() => {
  const deck = document.querySelector('.contacts');
  const cards = Array.from(deck.querySelectorAll('.contact-card'));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 520px)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = value => Math.max(0, Math.min(1, value));

  let frame = 0;
  function render() {
    frame = 0;
    const viewport = window.innerHeight;
    const deckTop = deck.getBoundingClientRect().top;
    const deckLeft = deck.offsetWidth / 2;
    const deckMiddle = deck.offsetHeight / 2;
    const pageHeight = document.documentElement.scrollHeight;
    const remainingScroll = pageHeight - viewport - window.scrollY;
    const settleAt = Math.max(viewport * .28, deckTop - remainingScroll + 24);
    const deckTravel = Math.max(40, viewport * .92 - settleAt);
    const deckProgress = clamp((viewport * .92 - deckTop) / deckTravel);
    const geometry = cards.map(card => ({
      top: card.offsetTop,
      centerX: card.offsetLeft + card.offsetWidth / 2,
      centerY: card.offsetTop + card.offsetHeight / 2
    }));

    cards.forEach((card, index) => {
      const { top, centerX, centerY } = geometry[index];
      // Keep the mobile cards in their own rows so all links stay reachable.
      const progress = narrow.matches
        ? clamp((viewport * .94 - deckTop - top) / (viewport * .39))
        : clamp((deckProgress - index * .13) / (1 - index * .13));
      const amount = reduceMotion.matches ? 0 : (1 - progress) ** 1.5;
      const side = index % 2 === 0 ? -1 : 1;
      const x = narrow.matches ? 0 : (deckLeft - centerX) * .91;
      const y = narrow.matches ? 42 : (deckMiddle - centerY) * .94;

      card.style.setProperty('--stack-x', `${x * amount}px`);
      card.style.setProperty('--stack-y', `${y * amount}px`);
      card.style.setProperty('--stack-roll', `${side * (narrow.matches ? 4 : 18) * amount}deg`);
      card.style.setProperty('--stack-yaw', `${side * (narrow.matches ? 9 : 31) * amount}deg`);
      card.style.setProperty('--stack-scale', 1 - (narrow.matches ? .05 : .25) * amount);
    });
  }

  function scheduleRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  window.addEventListener('scroll', scheduleRender, { passive: true });
  window.addEventListener('resize', scheduleRender, { passive: true });
  reduceMotion.addEventListener('change', scheduleRender);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleRender).observe(deck);
  render();

  for (const card of cards) {
    card.addEventListener('pointermove', event => {
      if (!finePointer.matches || reduceMotion.matches || event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left) / rect.width) - .5;
      const y = clamp((event.clientY - rect.top) / rect.height) - .5;
      card.style.setProperty('--tilt-x', `${-y * 26}deg`);
      card.style.setProperty('--tilt-y', `${x * 32}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--tilt-x');
      card.style.removeProperty('--tilt-y');
    });
  }
})();
