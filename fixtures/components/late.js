// define() runs 1.5 s after the markup is in the page, with the dialog's open property already set (as React or
// Svelte set it before the element is defined); conformance waits for it, then runs the same checks
import { render } from './fixture.js'; render(document.body, { label: 'late define()', defineAt: 1500 });
