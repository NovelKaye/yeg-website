(() => {
  const list = document.getElementById('home-news-list');
  if (!list) return;

  const empty = document.getElementById('home-news-empty');
  const siteRoot = new URL('./', document.currentScript.src);
  const { loadSavedEntries, loadNoteEntries, mergeEntries } = journalFeed;

  async function loadAnnouncements() {
    const response = await fetch(new URL('data/news.json', siteRoot));
    if (!response.ok) return [];
    const entries = await response.json();
    if (!Array.isArray(entries)) return [];
    return entries.flatMap(entry => {
      if (!entry || typeof entry.title !== 'string' || !entry.title.trim() ||
          typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
          typeof entry.url !== 'string' || !entry.url.trim()) return [];
      try {
        const url = new URL(entry.url, siteRoot);
        if (!['https:', 'http:'].includes(url.protocol)) return [];
        return [{ ...entry, url: url.href, category: 'お知らせ' }];
      } catch {
        return [];
      }
    });
  }

  function newsRow({ date, category, title, url }) {
    const link = document.createElement('a');
    link.href = new URL(url, siteRoot).href;

    const item = document.createElement('li');
    const time = document.createElement('time');
    time.dateTime = date;
    time.textContent = date.replaceAll('-', '.');

    const type = document.createElement('span');
    type.className = 'home-news-kind';
    type.textContent = category;

    const heading = document.createElement('span');
    heading.className = 'home-news-title';
    heading.textContent = title;

    const arrow = document.createElement('span');
    arrow.className = 'home-news-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';

    link.append(time, type, heading, arrow);
    item.append(link);
    return item;
  }

  function render(announcements, entries, showEmpty = true) {
    const rows = [...announcements, ...entries.filter(entry => entry.category === 'ブログ')]
      .sort((first, second) => second.date.localeCompare(first.date))
      .slice(0, 5)
      .map(newsRow);

    const focused = list.contains(document.activeElement) ? document.activeElement.href : null;
    list.replaceChildren(...rows);
    if (focused) {
      const link = [...list.querySelectorAll('a')].find(candidate => candidate.href === focused);
      (link || list.querySelector('a'))?.focus({ preventScroll: true });
    }
    empty.hidden = !showEmpty || rows.length > 0;
  }

  async function start() {
    const latest = loadNoteEntries();
    const [announcements, saved] = await Promise.all([
      loadAnnouncements().catch(() => []),
      loadSavedEntries().catch(() => []),
    ]);
    render(announcements, saved, false);
    const noteEntries = await latest;
    if (noteEntries.length || !list.childElementCount) {
      render(announcements, mergeEntries(saved, noteEntries));
    }
  }

  start().catch(() => { empty.hidden = list.childElementCount > 0; });
})();
