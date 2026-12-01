const assert = require('node:assert/strict');
const fs = require('node:fs');
const root = require('node:path').resolve(__dirname, '..');
const base = process.env.E2E_BASE || 'http://localhost:3000';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw new Error('Local verification only');
const puppeteer = require(process.env.PUPPETEER_MODULE || root + '/../production/digital-brokerage-v3/tools/render-runtime/node_modules/puppeteer-core');
const {responseFor} = require(root + '/tests/fixtures/details-ui.cjs');
const out = root + '/docs/verification/updates-20-27';
fs.mkdirSync(out, {recursive:true});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
 const browser = await puppeteer.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || require('node:path').join(require('node:os').homedir(), '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const results=[];
 try {
  for (const width of [1440,390]) for (const language of ['ar','en']) for (const reduced of [false,true]) {
   const page = await browser.newPage();
   await page.setViewport({width,height:950});
   await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
   await page.evaluateOnNewDocument(language => {localStorage.setItem('language',language);localStorage.setItem('digital-brokerage-theme','dark');sessionStorage.setItem('db-intro-seen','1');}, language);
   await page.setRequestInterception(true);
   page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname.includes('/api/')) return request.respond({status:200,contentType:'application/json',body:JSON.stringify(responseFor(url.pathname))});
    if (url.hostname==='localhost'||url.hostname==='127.0.0.1'||url.protocol==='data:') return request.continue();
    return request.abort();
   });
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base + '/?view=home', {waitUntil:'networkidle2',timeout:120000});
   await page.waitForSelector('#door-toggle');
   assert.equal(await page.$eval('#door-toggle',el=>el.textContent.trim()),'','door has no label');
   const background = await page.$eval('.platform-background--home',el=>getComputedStyle(el).clipPath);
   assert.notEqual(background,'none');
   assert.ok(await page.$eval('.platform-background--home',el=>parseFloat(el.style.getPropertyValue('--home-background-top'))>=innerHeight-1),'artwork starts below hero');
   await page.$eval('#door-toggle',el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await sleep(300);
   assert.equal(await page.$eval('.platform-background--home',el=>el.style.getPropertyValue('--home-background-top')),'0px','fixed artwork appears after hero');
   await page.focus('#door-toggle');
   const began=Date.now();await page.keyboard.press('Enter');
   if (!reduced) {
    await page.waitForSelector('.db-services-arrival',{visible:true,timeout:5000});
    assert.match(await page.$eval('.db-services-arrival',e=>e.textContent), language==='ar'?/لكل احتياج باب مفتوح\./:/For every need, an open door\./);
   }
   await page.waitForSelector('dialog.is-ready[open]',{visible:true,timeout:5000});
   const duration=Date.now()-began;
   if (!reduced) assert.ok(duration>=1200 && duration<3000, 'short sequential doorway transition: '+duration);
   assert.equal(await page.$eval('dialog[open]',el=>el.matches(':modal')),true);
   assert.match(await page.$eval('.db-inside-header h2',el=>el.textContent),language==='ar'?/حلول خدمية شاملة تدعم عقارك في كل المراحل\./:/Comprehensive service solutions/);
   assert.equal(await page.$('.db-inside-brand'),null);
   assert.equal(await page.$('.db-inside-footer'),null);
   assert.equal(await page.$eval('.db-door-prompt',el=>el.textContent).catch(()=>''),'');
   assert.ok(await page.$eval('dialog[open]',el=>el.contains(document.activeElement)),'focus inside');
   for(let i=0;i<15;i++) await page.keyboard.press('Tab');
   assert.ok(await page.$eval('dialog[open]',el=>el.contains(document.activeElement)),'focus trapped');
   await page.click('.db-inside-tab-item:nth-child(2)');
   assert.equal(await page.$eval('.db-inside-tab-item:nth-child(2)',el=>el.getAttribute('aria-pressed')),'true');
   await page.waitForFunction(()=>{const card=document.querySelector('.db-inside-detail-card');return card && Number(getComputedStyle(card).opacity)>0.99;});
   assert.ok(await page.$('.db-inside-card-actions a'));
   assert.equal(await page.$eval('.db-inside-card-actions a',el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
   const dimensions=await page.$eval('dialog[open]',el=>({scroll:el.scrollWidth,width:el.clientWidth,bg:getComputedStyle(el).backgroundColor}));
   assert.ok(dimensions.scroll<=dimensions.width+1,JSON.stringify(dimensions));
   assert.equal(dimensions.bg,'rgb(245, 247, 250)');
   await sleep(600);
   await page.screenshot({path:out+`/lobby-${width}-${language}-${reduced?'reduced':'motion'}.png`});
   await page.keyboard.press('Escape');
   await page.waitForSelector('dialog[open]',{hidden:true,timeout:3000});
   await sleep(750);
   assert.equal(await page.evaluate(()=>document.body.style.overflow),'');
   assert.equal(await page.evaluate(()=>document.activeElement?.id),'door-toggle');
   await page.focus('#open-door');await page.keyboard.press('Enter');
   await page.waitForSelector('dialog.is-ready[open]',{visible:true});
   await page.click('.db-inside-exit-button');
   await page.waitForSelector('dialog[open]',{hidden:true});await sleep(750);
   assert.equal(await page.evaluate(()=>document.activeElement?.id),'open-door');
   if (!reduced) {
    await page.focus('#door-toggle');await page.keyboard.press('Enter');
    await sleep(100);await page.keyboard.press('Escape');await sleep(1800);
    assert.equal(await page.$('dialog[open]'),null,'Escape cancels pending arrival');
    assert.equal(await page.evaluate(()=>document.body.style.overflow),'');
   }
   assert.deepEqual(errors,[]);
   results.push({width,language,reduced,duration,passed:true});console.log(results.at(-1));
   await page.close();
  }
 } finally {await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
