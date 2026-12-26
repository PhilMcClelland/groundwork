// IndexRow fixture: fills the reading log (enough rows to scroll its box) and applies ?fault=<name> (fixture.css).
const fault = new URLSearchParams(location.search).get('fault');
if (fault) document.documentElement.dataset.fault = fault;
const DAYS = ['2026-12-24', '2026-12-21', '2026-12-18', '2026-11-30', '2026-11-02', '2026-10-09', '2026-09-14', '2026-08-01', '2026-07-12', '2026-06-03'];
const BOOKS = [['Middlemarch: A Study of Provincial Life', 'George Eliot', 'Read'], ['Persuasion', 'Jane Austen', 'Read'], ['The Woman in White', 'Wilkie Collins', 'Listen'], ['Nostromo: A Tale of the Seaboard', 'Joseph Conrad', 'Read'], ['Kim', 'Rudyard Kipling', 'Dnf'], ['Walden; or, Life in the Woods', 'Henry David Thoreau', 'Read'], ['Bleak House', 'Charles Dickens', 'Listen'], ['The Age of Innocence', 'Edith Wharton', 'Read'], ['Dracula', 'Bram Stoker', 'Read'], ['The Time Machine', 'H. G. Wells', 'Read']];
const log = document.getElementById('log');
BOOKS.forEach(([t, author, kind], i) => {
  const li = document.createElement('li'); li.dataset.gwPart = 'index-row';
  const cell = (text, attrs = {}) => { const s = document.createElement('span'); s.dataset.gwPart = 'index-cell'; for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v); if (text) s.textContent = text; li.append(s); return s; };
  cell(DAYS[i], { 'data-gw-fixed': '', class: 'date' });
  cell(kind, { 'data-gw-fixed': '', class: 'kind' });
  const main = cell('', { 'data-gw-grow': '', class: 'detail' });
  const a = document.createElement('a'); a.href = `#book-${i + 1}`; a.dataset.gwPart = 'index-target'; a.className = 'title'; a.textContent = t;
  const by = document.createElement('span'); by.className = 'dim'; by.textContent = ` · by ${author}`;
  main.append(a, by);
  log.append(li);
});
if (fault === 'noroles') for (const ul of document.querySelectorAll('[data-gw-part=index-list]')) ul.removeAttribute('role');
if (fault === 'cliptitle') for (const c of document.querySelectorAll('[data-gw-truncate], .clamp')) c.removeAttribute('title');
window.__irReady = true;
