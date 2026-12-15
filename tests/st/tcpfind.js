const { chromium, devices } = require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext(devices['Pixel 7'])).newPage();
p.on('dialog',d=>d.accept()); p.on('pageerror',e=>{ if(!/Internal S/.test(e.message)) console.log('PAGEERR',e.message)});
await p.goto('http://localhost:8000/'); await p.waitForTimeout(9000);
await p.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>d.close()));
const code = `.qr--buttons {\n    height: 33px !important;\n    opacity: 1 !important;\n}\n\n.qr--button {\n    height: 30px !important;\n    color: red;\n}\n\n#chat .mes {\n    color: red;\n    border: 1px solid red;\n}`;
await p.evaluate((t)=>SillyTavern.getContext().executeSlashCommandsWithOptions('/csss-update name=rtest create=true ' + t), code);
await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelector('.csss--trigger').click()); await p.waitForSelector('#csss--overlay');
// list search: loose
await p.fill('#csss--searchQuery', 'color:red').catch(async()=>{ await p.locator('#csss--overlay input[type="search"]').first().fill('color:red'); });
await p.waitForTimeout(200);
console.log('list loose search shows rtest:', await p.evaluate(()=>[...document.querySelectorAll('.csss--snippet:not(.csss--isHidden) .csss--name')].map(i=>i.value)));
await p.evaluate(()=>{const s=document.querySelector('#csss--searchQuery')||document.querySelector('#csss--overlay input[type="search"]'); s.value=''; s.dispatchEvent(new Event('input'));});
const idx = await p.evaluate(()=>[...document.querySelectorAll('.csss--name')].findIndex(i=>i.value=='rtest'));
await p.locator('.csss--max').nth(idx).tap(); await p.waitForSelector('.csss--blocker textarea');
const val=()=>p.evaluate(()=>document.querySelector('.csss--blocker textarea').value);
await p.locator('.csss--replace').tap(); await p.waitForTimeout(300);
const fq = p.locator('.pce-find input'), fr = p.locator('.pce-replace textarea');
await fq.fill('#chat   .mes  {  color:red'); await p.waitForTimeout(250);
console.log('punct-loose count:', await p.locator('.pce-match-count').textContent());
// 1. multi-line match, one-line replacement keeps line breaks
await fq.fill('.qr--buttons { height: 33px'); await p.waitForTimeout(250);
await fr.fill('.qr--buttons { height: 36px');
await p.locator('.pce-replace button').first().tap(); await p.waitForTimeout(100);
// first tap may only select; tap again if unchanged
if (!(await val()).includes('36px')) { await p.locator('.pce-replace button').first().tap(); await p.waitForTimeout(100); }
console.log('1 line breaks kept:', (await val()).includes('.qr--buttons {\n    height: 36px !important;'));
// 2. multi-line replacement via Enter, Ctrl+Enter replaces
await fq.fill('height: 30px !important;'); await p.waitForTimeout(250);
await fr.fill('height: 30px !important;'); await fr.focus(); await p.keyboard.press('End'); await p.keyboard.press('Enter'); await p.keyboard.type('min-height: 30px;');
console.log('2 enter adds line:', JSON.stringify(await fr.inputValue()), 'box h:', await fr.evaluate(e=>e.offsetHeight));
await p.screenshot({path:'tcp-rep.png'}); console.log('widths', await p.evaluate(()=>['.pce-find','.pce-replace','.pce-find input','.pce-replace textarea','.prism-search'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().width))));
await p.keyboard.press('Control+Enter'); await p.waitForTimeout(100);
if (!(await val()).includes('min-height')) { await p.keyboard.press('Control+Enter'); await p.waitForTimeout(100); }
console.log('2 multi-line written:', (await val()).includes('height: 30px !important;\nmin-height: 30px;'));
// 3. replace all
await fq.fill('red'); await p.waitForTimeout(250);
console.log('3 count:', await p.locator('.pce-match-count').textContent());
await fr.fill('blue'); await p.locator('.pce-replace button').nth(1).tap(); await p.waitForTimeout(100);
console.log('3 all replaced:', !(await val()).includes('red') && ((await val()).match(/blue/g)||[]).length);
await p.locator('.csss--cancel').tap();
await p.evaluate(()=>SillyTavern.getContext().executeSlashCommandsWithOptions('/csss-delete rtest'));
await b.close();})();
