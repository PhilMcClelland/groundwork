// Find quoted string values in a region of a JS/TS source, with their keys and exact offsets, so token literals
// (Crittable's TOKENS/SCALE, Snowlands' Mantine tuples) can be read and written in place without evaluating code.

// Scan `text` between offsets [from, to). Returns [{ path: ['light','base'] | ['dark', 3], value, start, end, line }].
// Objects contribute keys (identifiers or quoted), arrays contribute indexes. Comments are kept as `comment` on the
// entry that follows them.
export function scanLiteral(text, from, to, lineAt) {
  const out = [];
  const stack = []; // {type:'obj'|'arr', key, index}
  let i = from, pendingKey = null, comment = null;
  const top = () => stack[stack.length - 1];
  while (i < to) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); comment = text.slice(i + 2, e).trim(); i = e + 2; continue; }
    if (c === '/' && text[i + 1] === '/') { const e = text.indexOf('\n', i); comment = text.slice(i + 2, e).trim(); i = e; continue; }
    if (c === '{' || c === '[') {
      const parent = top();
      const key = parent ? (parent.type === 'arr' ? parent.index : pendingKey) : null;
      stack.push({ type: c === '{' ? 'obj' : 'arr', key, index: 0 }); pendingKey = null; i++; continue;
    }
    if (c === '}' || c === ']') { stack.pop(); i++; continue; }
    if (c === ',') { const t = top(); if (t && t.type === 'arr') t.index++; pendingKey = null; i++; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < to && text[j] !== c) { if (text[j] === '\\') j++; j++; }
      const raw = text.slice(i + 1, j);
      // a quoted key?
      let k = j + 1; while (/\s/.test(text[k])) k++;
      const t = top();
      if (t && t.type === 'obj' && pendingKey === null && text[k] === ':') { pendingKey = raw; i = k + 1; continue; }
      const path = stack.slice(1).map(s => s.key).concat(t && t.type === 'arr' ? [t.index] : [pendingKey]);
      out.push({ path, value: raw, start: i + 1, end: j, line: lineAt ? lineAt(i) : null, comment });
      comment = null; pendingKey = null; i = j + 1; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z_$][\w$]*/.exec(text.slice(i, i + 80));
      let k = i + m[0].length; while (/\s/.test(text[k])) k++;
      const t = top();
      if (t && t.type === 'obj' && text[k] === ':') { pendingKey = m[0]; i = k + 1; continue; }
      i += m[0].length; continue;
    }
    i++;
  }
  return out;
}

// Offsets of the balanced { } or [ ] that starts at the first opener after `startIndex`.
export function balanced(text, startIndex, open = '{') {
  const close = open === '{' ? '}' : ']';
  let i = text.indexOf(open, startIndex), depth = 0;
  const from = i;
  for (; i < text.length; i++) {
    const c = text[i];
    if (c === "'" || c === '"' || c === '`') { i++; while (text[i] !== c) { if (text[i] === '\\') i++; i++; } continue; }
    if (c === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i + 2) + 1; continue; }
    if (c === '/' && text[i + 1] === '/') { i = text.indexOf('\n', i); continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return [from, i + 1];
  }
  throw new Error('unbalanced literal');
}
