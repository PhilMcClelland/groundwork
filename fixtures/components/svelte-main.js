import { mount } from 'svelte';
import { define } from '/src/core.js';
import { GwDialog } from '/src/dialog.js';
import { GwTooltip } from '/src/tooltip.js';
import App from './App.svelte';
define([GwDialog, GwTooltip]);
mount(App, { target: document.getElementById('app') });
