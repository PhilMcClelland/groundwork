// A stand-in for a third-party launcher at the end of <body> (Crittable's pin-note-board and its "Notes" button on the
// portfolio). On the portfolio's Flow page, Tab from a citation went to that button and back to the next citation while
// the citation's tooltip was shown, unless the tooltip was both shown without showPopover({ source }) and placed outside
// the running text (docs/components/tooltip.md). This fixture does not reproduce that cycle yet; the components runner's
// Tab check (IE-1 per tooltip) stays so it can once it does.
const l = document.createElement('div');
l.className = 'launcher';
l.innerHTML = '<button type="button" id="launcher-btn">Notes</button>';
for (const [k, v] of [['position', 'fixed'], ['right', '1rem'], ['bottom', '1rem']]) l.style.setProperty(k, v);   // CSSOM: allowed under the strict CSP
l.firstChild.style.setProperty('min-height', '28px');
document.body.append(l);
