(() => {
  const root = document.querySelector('#journal-gallery');
  if (!root) return;
  const siteRoot = new URL('./', document.currentScript.src);
  const noteURL = 'https://note.com/yokosuka_egen';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label) node.textContent = label;
    return node;
  }
  function officialLink() {
    const link = element('a', 'journal-official', '公式noteの記事一覧');
    link.href = noteURL;
    return link;
  }
  function card(entry) {
    const isRecord = entry.category === '活動実績';
    const link = element(isRecord ? 'button' : 'a', 'journal-story');
    if (entry.id) link.id = entry.id;
    if (isRecord) {
      link.type = 'button';
      link.setAttribute('aria-haspopup', 'dialog');
      link.onclick = () => showRecord(entry);
    } else {
      link.href = entry.url;
    }
    const media = element('div', 'journal-art');
    const image = element('img');
    const backupPath = entry.url?.endsWith('n646f22cc70ef') ? 'assets/journal-yec.webp' : 'assets/journal-brand.webp';
    const backup = new URL(backupPath, siteRoot).href;
    media.style.backgroundImage = 'url(' + backup + ')';
    image.alt = '';
    image.loading = 'lazy';
    image.width = 800;
    image.height = 470;
    image.addEventListener('error', () => { image.src = backup; }, {once:true});
    try {
      image.src = new URL(entry.thumbnail || backup, siteRoot).href;
    } catch {
      image.src = backup;
    }
    media.append(image);
    const info = element('div', 'journal-story-text');
    const meta = element('div', 'journal-story-meta');
    const date = element('time', '', entry.date.replaceAll('-', '.'));
    date.dateTime = entry.date;
    meta.append(element('span', 'journal-kind', entry.category), date);
    info.append(meta, element('h2', '', entry.title));
    link.append(media, info);
    return link;
  }
  function showRecord(entry) {
    const dialog = element('dialog', 'journal-dialog');
    const close = element('button', 'journal-close', '閉じる');
    close.onclick = () => dialog.close();
    const title = element('h2', '', entry.title);
    title.id = 'journal-dialog-heading';
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.append(element('p', 'journal-record-meta', '活動実績  /  '+entry.date.replaceAll('-', '.')), title, element('p', '', entry.description));
    const links = element('div', 'journal-record-links');
    if (entry.siteUrl) {
      const eventSite = element('a', 'journal-official', 'YeSF 2026 特設サイトを見る');
      eventSite.href = new URL(entry.siteUrl, siteRoot).href;
      links.append(eventSite);
    }
    if (entry.url) {
      const report = element('a', 'journal-official', entry.linkLabel || 'noteでレポートを読む');
      report.href = entry.url;
      links.append(report);
    }
    if (links.childElementCount) dialog.append(links);
    dialog.append(close);
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    document.body.append(dialog);
    dialog.showModal();
  }
  function noteArticleURL(value) {
    if (typeof value !== 'string') return undefined;
    return value.match(/^https:\/\/note\.com\/yokosuka_egen\/n\/n[0-9a-f]+(?=$|[/?#])/i)?.[0];
  }
  function decodeNoteTitle(title) {
    const named = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
    return title.replace(/&(amp|quot|apos|lt|gt|#(?:x[0-9a-f]+|[0-9]+));/gi, (original, entity) => {
      const key = entity.toLowerCase();
      if (key[0] !== '#') return named[key];
      const hex = key[1] === 'x';
      const codePoint = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      return codePoint > 0 && codePoint <= 0x10FFFF ? String.fromCodePoint(codePoint) : original;
    });
  }
  async function loadNoteEntries() {
    try {
      const url = new URL('https://api.rss2json.com/v1/api.json');
      url.searchParams.set('rss_url', `${noteURL}/rss`);
      const response = await fetch(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return [];
      const feed = await response.json();
      if (feed.status !== 'ok' || !Array.isArray(feed.items)) return [];
      return feed.items.flatMap(({ title, link, pubDate, thumbnail: image, enclosure }) => {
        const articleURL = noteArticleURL(link);
        // RSS2JSON returns a UTC date without a timezone suffix.
        const published = typeof pubDate === 'string' ? Date.parse(`${pubDate.replace(' ', 'T')}Z`) : NaN;
        if (typeof title !== 'string' || !title.trim() || !articleURL || !Number.isFinite(published)) return [];

        const thumbnail = [image, enclosure?.link].find(value =>
          typeof value === 'string' && value.startsWith('https://assets.st-note.com/'));
        const date = new Date(published + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        return [{ title: decodeNoteTitle(title.trim()), date, url: articleURL, thumbnail, category: 'ブログ' }];
      });
    } catch {
      return [];
    }
  }
  function mergeEntries(saved, latest) {
    if (!latest.length) return saved;
    const records = saved.filter(entry => entry.category !== 'ブログ');
    const blogs = new Map(saved.filter(entry => entry.category === 'ブログ')
      .map(entry => [noteArticleURL(entry.url) || entry.url, entry]));
    for (const entry of latest) {
      const previous = blogs.get(entry.url);
      blogs.set(entry.url, { ...previous, ...entry, thumbnail: entry.thumbnail || previous?.thumbnail });
    }
    return [...records, ...blogs.values()].sort((a, b) => b.date.localeCompare(a.date));
  }
  async function start() {
    const latest = loadNoteEntries();
    const response = await fetch(new URL('data/journal.json', siteRoot));
    if (!response.ok) throw new Error('Journal unavailable');
    let entries = await response.json();
    const filter = element('div', 'journal-filter');
    filter.setAttribute('role', 'group');
    filter.setAttribute('aria-label', '記事のカテゴリー');
    const track = element('div', 'journal-track');
    track.setAttribute('role','region');
    track.setAttribute('aria-label','横スクロールの記事一覧');
    track.tabIndex = 0;
    const bar = element('div', 'journal-controls');
    const progress = element('progress','journal-progress');
    progress.setAttribute('aria-label','ギャラリーの表示位置');
    const counter = element('span','journal-count');
    const toolbar = element('div', 'journal-toolbar');
    const tools = element('div', 'journal-tools');
    const buttonPairs = ['上', '下'].map(position => {
      const group = element('div', 'journal-steps');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', `記事送り（${position}）`);
      const previous = element('button', 'journal-prev', '‹');
      const next = element('button', 'journal-next', '›');
      previous.setAttribute('aria-label', '前の記事');
      next.setAttribute('aria-label', '次の記事');
      previous.onclick = () => step(-1);
      next.onclick = () => step(1);
      group.append(previous, next);
      return { group, previous, next };
    });
    tools.append(officialLink(), buttonPairs[0].group);
    toolbar.append(filter, tools);
    bar.append(buttonPairs[1].group, progress, counter);
    root.replaceChildren(toolbar, track, bar);
    let visible = [];
    let currentKind = 'ALL';
    function index() {
      const first = track.firstElementChild;
      if (!first) return 0;
      const start = first.offsetLeft;
      return [...track.children].reduce((closest, child, i) => {
        const position = child.offsetLeft - start;
        return Math.abs(position - track.scrollLeft) < Math.abs(track.children[closest].offsetLeft - start - track.scrollLeft) ? i : closest;
      }, 0);
    }
    function update() {
      for (const { previous, next } of buttonPairs) {
        previous.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
      }
      const bounds = track.getBoundingClientRect();
      const cards = [...track.children].map(child => ({ child, box: child.getBoundingClientRect() }));
      const last = cards.filter(({ box }) => box.left < bounds.right - 12).length;
      if (!reducedMotion.matches) {
        const center = (bounds.left + bounds.right) / 2;
        cards.forEach(({ child, box }) => {
          const distance = (center - box.left - box.width / 2) / bounds.width;
          child.style.setProperty('--story-offset', Math.max(-1, Math.min(1, distance * 2)));
        });
      }
      progress.max = Math.max(1, visible.length);
      progress.value = Math.max(1, last);
      counter.textContent = String(index()+1).padStart(2,'0')+' – '+String(last).padStart(2,'0')+' / '+String(visible.length).padStart(2,'0');
    }
    function step(direction) {
      const target = track.children[index()+direction];
      if (target) track.scrollTo({left:target.offsetLeft-track.firstElementChild.offsetLeft,behavior:reducedMotion.matches?'instant':'smooth'});
    }
    track.addEventListener('keydown', event => {
      if (event.target !== track) return;
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      step(event.key==='ArrowRight'?1:-1);
    });
    track.addEventListener('scroll', update, {passive:true});
    new ResizeObserver(update).observe(track);
    function show(kind, refresh = false) {
      const entryKey = entry => entry?.id || entry?.url;
      const anchor = refresh && track.scrollLeft > 2 ? entryKey(visible[index()]) : null;
      const focusIndex = refresh ? [...track.children].indexOf(document.activeElement) : -1;
      const focused = entryKey(visible[focusIndex]);
      currentKind = kind;
      visible = entries.filter(entry => kind==='ALL' || entry.category===kind);
      track.replaceChildren(...visible.map(card));
      const anchorCard = anchor && track.children[visible.findIndex(entry => entryKey(entry) === anchor)];
      track.scrollLeft = anchorCard ? anchorCard.offsetLeft - track.firstElementChild.offsetLeft : 0;
      if (focused) {
        track.children[visible.findIndex(entry => entryKey(entry) === focused)]?.focus({ preventScroll: true });
      }
      for (const button of filter.children) button.setAttribute('aria-pressed',String(button.textContent===kind));
      update();
      if (!refresh && !reducedMotion.matches) {
        [...track.children].slice(0, progress.value).forEach((story, index) => {
          story.animate([
            { opacity: .2, translate: '28px 0' },
            { opacity: 1, translate: '0 0' }
          ], { duration: 430, delay: index * 70, easing: 'cubic-bezier(.22,.75,.25,1)' });
        });
      }
    }
    for (const kind of ['ALL','活動実績','ブログ']) {
      const button = element('button','',kind);
      button.onclick = () => show(kind);
      filter.append(button);
    }
    show('ALL');
    const linkedRecord = document.getElementById(location.hash.slice(1));
    if (track.contains(linkedRecord) && linkedRecord.matches('button.journal-story')) {
      track.scrollLeft = linkedRecord.offsetLeft - track.firstElementChild.offsetLeft;
      linkedRecord.click();
    }
    const newEntries = await latest;
    if (newEntries.length) {
      entries = mergeEntries(entries, newEntries);
      if (currentKind !== '活動実績') show(currentKind, true);
    }
  }
  start().catch(() => root.replaceChildren(officialLink()));
})();
