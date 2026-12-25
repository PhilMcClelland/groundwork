// Ledger fixture data: deterministic rows (no network, no randomness), shared by every ledger fixture page.
const NAMES = ['Sol Ring', 'Arcane Signet', 'Rhystic Study', 'Cultivate', 'Swords to Plowshares', 'Command Tower', 'Lightning Greaves', 'Counterspell', 'Beast Within', 'Kodama\u2019s Reach', 'Mind Stone', 'Path to Exile', 'Thought Vessel', 'Smothering Tithe', 'Esper Sentinel', 'Fellwar Stone', 'Chaos Warp', 'Heroic Intervention', 'Blasphemous Act', 'Demonic Tutor'];
const SETS = ['Commander Legends', 'Dominaria United', 'March of the Machine', 'Lord of the Rings', 'Wilds of Eldraine', 'Murders at Karlov Manor', 'Bloomburrow', 'Duskmourn'];
const TAGS = ['ramp', 'draw', 'removal', 'staple', 'protection', 'tutor'];
const money = c => `$${(c / 100).toFixed(2)}`;
export const ROW_H = 40;   // the default density's row height (--gw-ledger-row-height-default, 2.5rem): the virtualiser's estimate
export function makeRow(i) {
  const base = 25 + ((i * 7919) % 4975);
  return {
    key: `r${i}`,
    name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ` #${Math.floor(i / NAMES.length) + 1}` : ''),
    set: SETS[(i * 3) % SETS.length],
    tags: TAGS[i % TAGS.length],
    best: money(base),
    a: money(base + 40 + (i % 9) * 11),
    b: money(base + 15 + (i % 5) * 23),
    unavailable: i % 7 === 5,
    printings: [0, 1, 2].map(j => ({ set: SETS[(i + j) % SETS.length], price: money(base + j * 37) })),
  };
}
export const makeRows = (n, from = 0) => Array.from({ length: n }, (_, j) => makeRow(from + j));
// the template the fixtures use: two frozen columns (the open control, the card), every track definite
export const TEMPLATE = '[open] 40px [name] 220px [tags] 140px [best] 110px [a] 120px [b] minmax(120px, 1fr) [end]';
export const WIDE = '[open] 40px [name] 268px [tags] 140px [best] 110px [a] 120px [b] minmax(120px, 1fr) [end]';
// [line, header text, header text is for assistive tech only]
export const COLS = [['open', 'Details', true], ['name', 'Card'], ['tags', 'Tags'], ['best', 'Best'], ['a', 'Store A'], ['b', 'Store B']];
