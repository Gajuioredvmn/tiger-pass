// After a race the driving controls must not lie, unseen, over the menus: they once swallowed every tap on 「出發」
import fs from 'node:fs';import assert from 'node:assert/strict';
const css=fs.readFileSync(new URL('../css/ui.css',import.meta.url),'utf8');
assert.match(css,/#hud:not\(\.on\) #touch,#hud:not\(\.on\) #touch \*\{visibility:hidden!important;pointer-events:none!important\}/);
console.log('Driving controls leave with the driving screen');
