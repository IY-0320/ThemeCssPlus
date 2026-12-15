const { chromium, devices } = require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext(devices['Pixel 7'])).newPage();
p.on('pageerror',e=>console.log('PAGEERR',e.message));
let dialogAnswer=true; p.on('dialog',d=>{console.log('confirm:',d.message()); dialogAnswer?d.accept():d.dismiss();});
await p.goto('http://localhost:8000/'); await p.waitForTimeout(9000);
await p.evaluate(()=>document.querySelectorAll('dialog').forEach(d=>d.close()));
await p.evaluate(async()=>{ await import('/scripts/slash-commands.js'); });
await p.evaluate(()=>document.querySelector('.csss--trigger').click()); await p.waitForSelector('#csss--overlay');
if (!await p.locator('.csss--snippet').count()) { await p.click('#csss--add'); }
const content=()=>p.evaluate(()=>document.querySelector('.csss--contentSyntaxInner').textContent);
const orig = await content(); console.log('orig:', JSON.stringify(orig));
// 1) edit then phone back -> confirm -> reverted
await p.locator('.csss--max').first().click(); await p.waitForSelector('.csss--blocker textarea');
await p.locator('.csss--blocker textarea').focus(); await p.keyboard.type('body{color:red}');
console.log('live applied while editing:', await p.evaluate(()=>document.querySelector('#csss--css-snippets').textContent.includes('color: red')));
await p.screenshot({path:'b1.png'});
await p.goBack(); await p.waitForTimeout(500);
console.log('after back: editor open?', await p.locator('.csss--blocker').count(), 'manager open?', await p.locator('#csss--overlay').count(), 'content same as orig?', (await content())===orig);
// 2) cancel button, refuse confirm -> stays open
await p.locator('.csss--max').first().click(); await p.locator('.csss--blocker textarea').focus(); await p.keyboard.type('x');
dialogAnswer=false; await p.click('.csss--cancel'); console.log('refused -> editor still open?', await p.locator('.csss--blocker').count());
dialogAnswer=true; await p.click('.csss--cancel'); console.log('accepted -> editor open?', await p.locator('.csss--blocker').count(), 'reverted?', (await content())===orig);
// 3) OK applies
await p.locator('.csss--max').first().click(); await p.locator('.csss--blocker textarea').focus(); await p.keyboard.type('/*ok*/');
await p.click('.csss--ok'); console.log('OK -> saved?', (await content()).includes('/*ok*/'));
// 4) settings + back
await p.click('#csss--settings'); await p.waitForTimeout(600); await p.screenshot({path:'b2.png'});
await p.goBack(); await p.waitForTimeout(400); console.log('settings closed by back?', !(await p.locator('#csss--settings-v2.csss--active').count()), 'manager still open?', await p.locator('#csss--overlay').count());
// 5) back closes manager; page not navigated away
await p.goBack(); await p.waitForTimeout(400); console.log('manager closed by back?', !(await p.locator('#csss--overlay').count()), 'url', p.url());
// 6) X after open still fine, history balanced
await p.evaluate(()=>document.querySelector('.csss--trigger').click()); await p.waitForSelector('#csss--overlay'); await p.click('#csss--close'); await p.waitForTimeout(300);
console.log('history length', await p.evaluate(()=>history.length), 'overlay', await p.locator('#csss--overlay').count());
// cleanup test text
await p.evaluate(()=>document.querySelector('.csss--trigger').click()); await p.waitForSelector('#csss--overlay');
await b.close();})();
