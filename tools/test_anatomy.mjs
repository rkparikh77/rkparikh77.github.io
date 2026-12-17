// "Inside a Franka Panda" (work page): every joint range in the parts list must match the model it is drawn from.
// Usage: node tools/test_anatomy.mjs
import {readFileSync} from 'fs';
const html = readFileSync(new URL('../work/index.html', import.meta.url), 'utf8'), M = JSON.parse(readFileSync(new URL('../models/panda.json', import.meta.url), 'utf8'));
const deg = r => Math.round(r * 180 / Math.PI), fmt = ([a, b], slide) => slide ? `${Math.round(a * 1000)}–${Math.round(b * 1000)} mm`
  : -a === b ? `±${deg(b)}°` : `${deg(a)}° to ${deg(b)}°`.replace(/-/g, '−');
const rows = [...html.matchAll(/data-body="(\w+)" data-joint="(\w+)">.*?<span>([^<]+)<\/span>/g)], bad = [];
for (const [, body, joint, text] of rows) { const b = M.bodies.find(b => b.name === body);
  if (!b || !b.joint || b.joint.name !== joint) bad.push(`${body}: no joint ${joint}`); else if (fmt(b.joint.range, b.joint.slide) !== text) bad.push(`${joint}: says ${text}, model ${fmt(b.joint.range, b.joint.slide)}`); }
console.log(`${rows.length} joint labels checked`);
if (rows.length !== 8 || bad.length) { console.error('FAILED: ' + (bad.join('; ') || `expected 8 labelled joints, found ${rows.length}`)); process.exit(1); }
