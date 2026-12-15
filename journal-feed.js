const journalFeed = (() => {
  const siteRoot = new URL('./', document.currentScript.src);
  const noteURL = 'https://note.com/yokosuka_egen';

  async function loadSavedEntries() {
    const response = await fetch(new URL('data/journal.json', siteRoot));
    if (!response.ok) throw new Error('Journal unavailable');
    return response.json();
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
    const recent = new Map();
    for (const entry of latest) {
      const previous = recent.get(entry.url) || blogs.get(entry.url);
      recent.set(entry.url, { ...previous, ...entry, thumbnail: entry.thumbnail || previous?.thumbnail });
      blogs.delete(entry.url);
    }
    return [...records, ...recent.values(), ...blogs.values()].sort((a, b) => b.date.localeCompare(a.date));
  }

  return { noteURL, loadSavedEntries, loadNoteEntries, mergeEntries };
})();
