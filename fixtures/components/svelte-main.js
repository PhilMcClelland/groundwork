import { mount } from 'svelte';
import './adapter.js';   // before define(), as Snowlands registers its Escape adapter
import { define } from '/src/core.js';
import { GwDialog } from '/src/dialog.js';
import { GwTooltip } from '/src/tooltip.js';
import { GwMenu } from '/src/menu.js';
import { GwToastRegion } from '/src/toast.js';
import { GwPopover } from '/src/popover.js';
import { GwCombobox } from '/src/combobox.js';
import App from './App.svelte';
import Toaster from './Toaster.svelte';
import { dismiss } from './toasts.svelte.js';
define([GwDialog, GwTooltip, GwMenu, GwToastRegion, GwPopover, GwCombobox]);
const region = document.createElement('gw-toast-region'); document.body.append(region);
region.addEventListener('gw-dismiss', e => { dismiss(e.detail.id); window.__gwDismissed = (window.__gwDismissed || []).concat(e.detail.reason); });
region.addEventListener('gw-hold', e => { window.__gwHeld = e.detail.held; });
mount(Toaster, { target: region });
mount(App, { target: document.getElementById('app') });
