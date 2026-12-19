// served with a strict Content-Security-Policy (scripts/fixture-server.mjs): no inline script or style, no style attributes
import { render } from './fixture.js'; render(document.body, { label: 'strict CSP' });
