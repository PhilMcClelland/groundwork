<!-- Svelte fixture toaster: mounted INTO a gw-toast-region the page created by script (svelte-main.js). -->
<script>
  import { toasts } from './toasts.svelte.js';
</script>
<div class="toaster"><div class="toasts" role="status">
  {#each toasts.list as t (t.id)}<div class="toast" data-gw-toast={t.id} data-gw-duration="2500"><p>{t.m}</p><button type="button" data-gw-part="close" aria-label="Dismiss">×</button></div>{/each}
</div></div>
