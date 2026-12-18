// A small CSS scanner for custom-property declarations. It keeps exact offsets of every value, so a writer can put
// values back in place, and the comment beside each declaration, which is where these products keep their reasons.
// It is not a CSS parser: it understands comments, strings, blocks and declarations, which is all token files need.

export function scanCss(text) {
  const decls = [];
  const stack = []; // block preludes, outermost first
  let i = 0, n = text.length, prelude = '', preludeStart = 0, lastComment = null, lastCommentEnd = -1;
  const lineAt = (() => {
    const starts = [0];
    for (let k = 0; k < n; k++) if (text[k] === '\n') starts.push(k + 1);
    return off => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= off) lo = m; else hi = m - 1; } return lo + 1; };
  })();
  const comments = [];
  while (i < n) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      comments.push({ start: i, end: stop, text: text.slice(i + 2, stop - 2).trim() });
      i = stop; continue;
    }
    if (c === '"' || c === "'") { const e = skipString(text, i); prelude += text.slice(i, e); i = e; continue; }
    if (c === '{') { stack.push(norm(prelude)); prelude = ''; i++; preludeStart = i; continue; }
    if (c === '}') { stack.pop(); prelude = ''; i++; continue; }
    if (c === ';') { prelude = ''; i++; continue; }
    // a declaration of a custom property, at the start of a declaration inside a block
    if (c === '-' && text[i + 1] === '-' && stack.length && /^\s*$/.test(prelude)) {
      const m = /^--([A-Za-z0-9_-]+\*?)\s*:/.exec(text.slice(i, i + 200));
      if (m) {
        const nameStart = i, name = m[1];
        let j = i + m[0].length;
        while (text[j] === ' ' || text[j] === '\t') j++;
        const vStart = j;
        let depth = 0;
        while (j < n) {
          const d = text[j];
          if (d === '"' || d === "'") { j = skipString(text, j); continue; }
          if (d === '/' && text[j + 1] === '*') { const e = text.indexOf('*/', j + 2); j = e < 0 ? n : e + 2; continue; }
          if (d === '(') depth++;
          else if (d === ')') depth--;
          else if (depth <= 0 && (d === ';' || d === '}')) break;
          j++;
        }
        let vEnd = j;
        while (vEnd > vStart && /\s/.test(text[vEnd - 1])) vEnd--;
        decls.push({ name, value: text.slice(vStart, vEnd), start: vStart, end: vEnd, declStart: nameStart, line: lineAt(nameStart), scope: stack.slice() });
        i = j; prelude = ''; continue;
      }
    }
    prelude += c; i++;
  }
  // attach the nearest comment: a trailing comment on the same line wins, else the block of comment just above
  for (const d of decls) {
    const lineEnd = text.indexOf('\n', d.end) < 0 ? n : text.indexOf('\n', d.end);
    const trailing = comments.find(cm => cm.start > d.end && cm.start < lineEnd);
    if (trailing) { d.comment = trailing.text; continue; }
    const above = comments.filter(cm => cm.end <= d.declStart && /^\s*$/.test(text.slice(cm.end, d.declStart))).pop();
    if (above) d.comment = above.text;
  }
  return { decls, comments, lineAt };
}

function skipString(text, i) {
  const q = text[i]; i++;
  while (i < text.length && text[i] !== q) { if (text[i] === '\\') i++; i++; }
  return i + 1;
}
const norm = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();

// Replace values at their recorded offsets. `edits` is [{start, end, value}]; later offsets first so earlier ones hold.
export function writeAt(text, edits) {
  const sorted = edits.slice().sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of sorted) out = out.slice(0, e.start) + e.value + out.slice(e.end);
  return out;
}
