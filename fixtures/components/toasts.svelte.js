// Svelte fixture toasts: a rune store, rendered by Toaster.svelte into a region created by script (src/toast.js).
export const toasts = $state({ list: [] });
let n = 0;
export const toast = m => { toasts.list.push({ id: String(++n), m }); };
export const dismiss = id => { toasts.list = toasts.list.filter(t => t.id !== id); };
