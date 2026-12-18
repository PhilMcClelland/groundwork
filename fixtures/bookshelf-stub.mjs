#!/usr/bin/env node
// Stub backend for looking at Bookshelf's UI on the bench. Read-only, no dependencies, 127.0.0.1 only.
// The real server (bookshelf/server.js) starts its schedulers on listen: shopping scrapes stores, magazines scrape
// publishers, EPUB fetch reaches out. It must not be started just to view a screen. This answers with a made-up
// library built to include the awkward cases: long titles and authors, series with indexes, every read status, books
// with no cover, several formats, tags and genres. Writes are answered with success and forgotten.
//   node fixtures/bookshelf-stub.mjs [--port 8876]
// Covered: /api/me, the book list and detail, covers (generated SVG), tags, continue reading. Everything else is answered empty and
// printed once, the way snowlands' ui-stub-backend.py does it.
import http from 'node:http';

const PORT = +(process.argv[process.argv.indexOf('--port') + 1] || 0) || 8876;

// public-domain titles, so nothing here passes for anyone's real library
const SEED = [
  ['Moby-Dick; or, The Whale', 'Herman Melville'], ['Middlemarch: A Study of Provincial Life', 'George Eliot'],
  ['The Count of Monte Cristo', 'Alexandre Dumas'], ['Pride and Prejudice', 'Jane Austen'], ['Emma', 'Jane Austen'],
  ['Persuasion', 'Jane Austen'], ['Bleak House', 'Charles Dickens'], ['Great Expectations', 'Charles Dickens'],
  ['The Brothers Karamazov', 'Fyodor Dostoevsky'], ['Anna Karenina', 'Leo Tolstoy'], ['War and Peace', 'Leo Tolstoy'],
  ['Frankenstein; or, The Modern Prometheus', 'Mary Wollstonecraft Shelley'], ['Dracula', 'Bram Stoker'],
  ['The Picture of Dorian Gray', 'Oscar Wilde'], ['Jane Eyre', 'Charlotte Brontë'], ['Wuthering Heights', 'Emily Brontë'],
  ['The Moonstone', 'Wilkie Collins'], ['The Woman in White', 'Wilkie Collins'], ['Little Women', 'Louisa May Alcott'],
  ['The Age of Innocence', 'Edith Wharton'], ['The House of Mirth', 'Edith Wharton'], ['Heart of Darkness', 'Joseph Conrad'],
  ['Nostromo: A Tale of the Seaboard', 'Joseph Conrad'], ['The Time Machine', 'H. G. Wells'], ['The War of the Worlds', 'H. G. Wells'],
  ['Twenty Thousand Leagues Under the Seas', 'Jules Verne'], ['Around the World in Eighty Days', 'Jules Verne'],
  ['A Study in Scarlet', 'Arthur Conan Doyle', 'Sherlock Holmes', 1], ['The Sign of the Four', 'Arthur Conan Doyle', 'Sherlock Holmes', 2],
  ['The Hound of the Baskervilles', 'Arthur Conan Doyle', 'Sherlock Holmes', 5], ['The Fellowship of the Kitchen Garden, Being a Very Long Subtitle That Wraps Twice', 'Anonymous'],
  ['Barchester Towers', 'Anthony Trollope', 'Chronicles of Barsetshire', 2], ['The Warden', 'Anthony Trollope', 'Chronicles of Barsetshire', 1],
  ['Kim', 'Rudyard Kipling'], ['The Call of the Wild', 'Jack London'], ['Walden; or, Life in the Woods', 'Henry David Thoreau'],
];
const STATUS = ['read', 'reading', 'to-read', null, 'read', 'dnf', 'to-read', 'read'];
const GENRES = ['Fiction', 'Classics', 'Mystery', 'Science Fiction', 'Gothic', 'Adventure', 'Nonfiction'];
const FORMATS = ['epub', 'epub,pdf', 'epub,audio', 'pdf', 'epub'];
const HUES = [12, 28, 45, 160, 200, 220, 250, 330, 0, 95];

const BOOKS = SEED.map(([title, author, series, idx], i) => ({
  id: i + 1, title, author, open_library_key: null, calibre_id: null, book_path: `stub/${i + 1}.epub`,
  cover_url: i % 9 === 4 ? null : `/api/books/${i + 1}/cover`,   // every ninth has no cover
  created_at: new Date(Date.UTC(2026, 0, 1) + i * 86400000 * 7).toISOString().replace('T', ' ').slice(0, 19),
  series: series || null, series_index: idx ?? null, epub_fetch_skip: 0, cover_version: 1,
  description_length: 300 + (i * 37) % 900,
  read_status: STATUS[i % STATUS.length], rating: i % 3 === 0 ? 3 + (i % 3) : null,
  read_date: STATUS[i % STATUS.length] === 'read' ? `2026-${String(1 + (i % 11)).padStart(2, '0')}-1${i % 9}` : null,
  formats: FORMATS[i % FORMATS.length], tag_list: i % 4 === 0 ? 'favourites,book club' : i % 5 === 0 ? 'reread' : null,
  genres: [GENRES[i % GENRES.length], GENRES[(i + 3) % GENRES.length]].join(','),
}));

function cover(b) {
  const h = HUES[b.id % HUES.length];
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const words = b.title.split(/[;:]/)[0].split(' '), lines = [];
  for (const w of words) { const l = lines.at(-1); if (l && (l + ' ' + w).length <= 14) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="400" height="600">
<rect width="200" height="300" fill="hsl(${h} 35% 30%)"/><rect x="12" y="12" width="176" height="276" fill="none" stroke="hsl(${h} 40% 70%)" stroke-width="1.5"/>
${lines.slice(0, 5).map((l, i) => `<text x="100" y="${80 + i * 24}" text-anchor="middle" font-family="Georgia,serif" font-size="19" fill="hsl(${h} 30% 92%)">${esc(l)}</text>`).join('')}
<text x="100" y="262" text-anchor="middle" font-family="Georgia,serif" font-size="12" fill="hsl(${h} 30% 80%)">${esc(b.author)}</text></svg>`;
}

const seen = new Set();
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  if (req.method !== 'GET') return json(res, 200, { success: true });
  if (p === '/api/me') return json(res, 200, { id: 1, email: 'reader@example.com', display_name: 'Stub Reader', kindle_email: null, is_admin: true, preferences: {} });
  if (p === '/api/books') {
    const q = (url.searchParams.get('search') || '').toLowerCase();
    const books = BOOKS.filter(b => !q || (b.title + b.author + (b.series || '')).toLowerCase().includes(q));
    return json(res, 200, { books, total: books.length, limit: books.length, offset: 0 });
  }
  let m = /^\/api\/books\/(\d+)\/cover/.exec(p);
  if (m) { const b = BOOKS[+m[1] - 1]; if (!b || !b.cover_url) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }); return res.end(cover(b)); }
  m = /^\/api\/books\/(\d+)$/.exec(p);
  if (m) { const b = BOOKS[+m[1] - 1]; if (!b) return json(res, 404, { error: 'Not found' }); return json(res, 200, { ...b, description: `${b.title} by ${b.author}. A stub description long enough to wrap across several lines, so the detail page shows its paragraph rhythm and its measure. `.repeat(3) }); }
  if (p === '/api/tags') { const n = {}; for (const b of BOOKS) for (const t of (b.tag_list || '').split(',').filter(Boolean)) n[t] = (n[t] || 0) + 1; return json(res, 200, Object.entries(n).map(([tag, count]) => ({ tag, count }))); }
  if (p === '/api/continue-reading') return json(res, 200, BOOKS.filter(b => b.read_status === 'reading').slice(0, 3).map(b => ({ ...b, progress: 0.2 + (b.id % 7) / 10 })));
  if (!seen.has(p)) { seen.add(p); console.log('not covered, answered empty:', p); }
  return json(res, 200, /s$|log|queue|activity/.test(p) ? [] : {});
}).listen(PORT, '127.0.0.1', () => console.log(`bookshelf stub on http://127.0.0.1:${PORT} (${BOOKS.length} books)`));
