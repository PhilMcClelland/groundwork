// The fixtures' "product" toaster, in plain DOM (React and Svelte pages render their own into the same region). The
// region is created by script, never by a framework: it moves into an open modal dialog and back (src/toast.js).
//   const toast = makeToaster(); toast('Saved')
export function makeToaster(parent = document.body) {
  const region = document.createElement('gw-toast-region');
  region.innerHTML = '<div class="toaster"><div class="toasts" role="status"></div></div>';
  parent.append(region);
  const list = region.querySelector('.toasts');
  let n = 0;
  region.addEventListener('gw-dismiss', e => { region.querySelector(`[data-gw-toast="${e.detail.id}"]`)?.remove(); window.__gwDismissed = (window.__gwDismissed || []).concat(e.detail.reason); });
  region.addEventListener('gw-hold', e => { window.__gwHeld = e.detail.held; });
  return (message, ms = 2500) => {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('data-gw-toast', String(++n)); t.setAttribute('data-gw-duration', String(ms));
    t.innerHTML = '<p></p><button type="button" data-gw-part="close" aria-label="Dismiss">×</button>';
    t.querySelector('p').textContent = message; list.append(t); return n;
  };
}
