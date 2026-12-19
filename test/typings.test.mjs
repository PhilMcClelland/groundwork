// The checked-in typings match the components' metadata (D3). Run: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from '../scripts/typings.mjs';
const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
test('types/*.d.ts are up to date with src/*.js meta', async () => {
  for (const [f, text] of Object.entries(await generate())) assert.equal(fs.readFileSync(path.join(GW, f), 'utf8'), text, `${f} is stale: run node scripts/typings.mjs`);
});
