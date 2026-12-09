if (/^https?:$/.test(location.protocol) && location.pathname.endsWith('/index.html')) {
  history.replaceState(history.state, '', './' + location.search + location.hash);
}

const menu = document.querySelector('.toggle');
const nav = document.querySelector('.nav');
function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'CLOSE' : 'MENU';
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {setMenu(false); menu.focus();}
});
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const narrowLayout = matchMedia('(max-width: 680px)');
document.querySelectorAll('.member-directory').forEach(directory => {
  const buttons = directory.querySelectorAll('.person');
  const profiles = directory.querySelectorAll('.person-detail');
  buttons.forEach(button => {
    button.addEventListener('click', () => {
      const profile = document.getElementById(button.getAttribute('aria-controls'));
      if (button.getAttribute('aria-pressed') !== 'true') {
        buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        profiles.forEach(item => item.hidden = item !== profile);
        if (!reduceMotion.matches) {
          profile.getAnimations().forEach(animation => animation.cancel());
          profile.animate([
            { opacity: 0, transform: 'translateY(25px)' },
            { opacity: 1, transform: 'none' }
          ], { duration: 440, easing: 'cubic-bezier(.22,.75,.25,1)' });
        }
      }
      if (narrowLayout.matches) {
        const heading = profile.querySelector('.profile-name');
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'start' });
      }
    });
  });
});
document.querySelectorAll('[data-introduction-slides]').forEach(deck => {
  const slides = [...deck.querySelectorAll('[data-slide]')];
  const player = deck.querySelector('[data-slide-player]');
  const playerHome = deck.querySelector('[data-slide-home]');
  const stage = deck.querySelector('#intro-deck-stage');
  const dialog = deck.querySelector('[data-slide-dialog]');
  const controls = deck.querySelector('[data-slide-controls]');
  const previous = controls.querySelector('[data-slide-prev]');
  const next = controls.querySelector('[data-slide-next]');
  const expand = controls.querySelector('[data-slide-expand]');
  const count = controls.querySelector('[data-slide-count]');
  let current = 0;
  let requested = 0;
  let requestVersion = 0;
  let enteringFullscreen = false;
  let controlsTimeout;
  const isPresenting = () => document.fullscreenElement === player || dialog.open;

  async function goTo(target) {
    if (target < 0 || target >= slides.length) return;
    requested = target;
    const version = ++requestVersion;
    const slide = slides[target];
    slide.loading = 'eager';
    try {
      await slide.decode();
    } catch {
      if (version === requestVersion) {
        requested = current;
        count.textContent = '読込エラー';
      }
      return;
    }
    if (version !== requestVersion) return;
    slides[current].hidden = true;
    slide.hidden = false;
    current = target;
    count.textContent = `${current + 1} / ${slides.length}`;
    const focused = document.activeElement;
    previous.disabled = current === 0;
    next.disabled = current === slides.length - 1;
    if (focused === previous && previous.disabled) next.focus({ preventScroll: true });
    if (focused === next && next.disabled) previous.focus({ preventScroll: true });
    slides[current - 1]?.setAttribute('loading', 'eager');
    slides[current + 1]?.setAttribute('loading', 'eager');
  }
  const move = offset => goTo(requested + offset);
  function showControls() {
    clearTimeout(controlsTimeout);
    player.classList.add('has-visible-controls');
    controlsTimeout = setTimeout(() => player.classList.remove('has-visible-controls'), 2500);
  }
  function updatePresentation(active) {
    player.classList.toggle('is-presenting', active);
    expand.textContent = active ? '終了（Esc）' : '拡大表示';
    if (active) {
      showControls();
      stage.focus({ preventScroll: true });
    } else {
      clearTimeout(controlsTimeout);
      player.classList.remove('has-visible-controls');
      expand.focus({ preventScroll: true });
    }
  }
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  stage.addEventListener('click', () => {
    if (!isPresenting()) return;
    stage.focus({ preventScroll: true });
    move(1);
  });
  player.addEventListener('pointermove', () => {
    if (isPresenting()) showControls();
  });
  player.addEventListener('keydown', event => {
    const { key } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const presenting = isPresenting();
    let target;
    if (key === 'ArrowLeft') target = requested - 1;
    if (key === 'ArrowRight') target = requested + 1;
    if (presenting) {
      if (key === 'ArrowUp' || key === 'PageUp') target = requested - 1;
      if (key === 'ArrowDown' || key === 'PageDown') target = requested + 1;
      if (key === 'Home') target = 0;
      if (key === 'End') target = slides.length - 1;
      if (key === 'Escape' && document.fullscreenElement === player) {
        event.preventDefault();
        document.exitFullscreen().catch(() => {});
        return;
      }
      if ((key === ' ' || key === 'Enter') && !event.target.closest('button')) {
        target = requested + (event.shiftKey && key === ' ' ? -1 : 1);
      }
    }
    if (target === undefined) return;
    event.preventDefault();
    goTo(target);
  });
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === player || player.classList.contains('is-presenting')) {
      updatePresentation(isPresenting());
    }
  });

  const supportsDialog = typeof dialog.showModal === 'function';
  expand.hidden = !document.fullscreenEnabled && !supportsDialog;
  expand.addEventListener('click', async () => {
    if (document.fullscreenElement === player) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    if (dialog.open) {
      dialog.close();
      return;
    }
    if (enteringFullscreen) return;
    if (document.fullscreenEnabled && player.requestFullscreen) {
      enteringFullscreen = true;
      try {
        await player.requestFullscreen();
        return;
      } catch {
        // Keep presentation available when fullscreen is denied by the browser.
      } finally {
        enteringFullscreen = false;
      }
    }
    if (!supportsDialog) return;
    playerHome.style.minHeight = `${player.offsetHeight}px`;
    dialog.append(player);
    dialog.showModal();
    updatePresentation(true);
  });
  dialog.addEventListener('close', () => {
    playerHome.append(player);
    playerHome.style.removeProperty('min-height');
    updatePresentation(false);
  });
  slides[1]?.setAttribute('loading', 'eager');
  controls.hidden = false;
});
document.querySelectorAll('.tile').forEach(tile => {
  const detail = tile.querySelector('.tile-detail');
  tile.querySelector('summary').addEventListener('click', () => {
    if (tile.open) return;
    requestAnimationFrame(() => {
      if (tile.open && detail.getBoundingClientRect().bottom > window.innerHeight - 20) {
        detail.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'nearest' });
      }
    });
  });
  tile.addEventListener('toggle', () => {
    if (!tile.open || reduceMotion.matches) return;
    detail.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 230, easing: 'ease-out' });
  });
});
function openActivity() {
  const entry = document.getElementById(location.hash.slice(1));
  if (entry?.matches('details.tile')) entry.open = true;
}
openActivity();
window.addEventListener('hashchange', openActivity);
