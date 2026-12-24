// The same markup inside an open shadow root (as Crittable's tool lives): the anatomy is linked inside the root,
// and ids (for=, aria-describedby, aria-controls) resolve within it.
import { render } from './fixture.js';
const host = document.querySelector('fixture-host');
const root = host.attachShadow({ mode: 'open' });
for (const href of ['../../src/dialog.css', '../../src/tooltip.css', '../../src/menu.css', '../../src/toast.css', '../../src/popover.css', '../../src/select.css', '../../src/combobox.css', '../../src/choice.css', '../../src/textfield.css', 'fixture.css']) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(href, import.meta.url).href; root.append(l); }
render(root, { label: 'shadow root' });
