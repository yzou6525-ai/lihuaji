const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {serve}=require('./ar-local-server.cjs');
const output=path.resolve(__dirname,'../docs/color-atlas/validation');
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const {server,base}=await serve();
 let browser;
 const problems=[],checks=[];
 try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  page.on('pageerror',e=>problems.push(e.message));
  await page.goto(base+'#palette');
  await page.locator('.atlas-scheme').first().waitFor({timeout:30000});
  const total=await page.locator('.atlas-counts').innerText();
  assert(total.includes('228'),total);
  const unique=Number(total.split('\n')[0].replace(/[^0-9]/g,''));
  assert(unique>=300,total);
  checks.push('Palette page presents >300 different HEX values and 228 six-color compositions');
  async function assertIntroFullyVisible(label){
   const bounds=await page.evaluate(()=>{
    const hero=document.querySelector('.atlas-hero'),intro=hero.querySelector('p'),counts=hero.querySelector('.atlas-counts'),title=hero.querySelector('h1'),heroRect=hero.getBoundingClientRect();
    return {display:getComputedStyle(hero).display,containerHeight:heroRect.height,bottom:heroRect.bottom,
      titleBottom:title.getBoundingClientRect().bottom,introBottom:intro.getBoundingClientRect().bottom,countsBottom:counts.getBoundingClientRect().bottom,
      introduction:intro.textContent.trim(),overflow:getComputedStyle(hero).overflow};
   });
   assert(bounds.introduction.includes('从传统色、现代设计色阶与馆藏开放图像'),label+' intro text is missing: '+JSON.stringify(bounds));
   assert(bounds.display==='block',label+' reused fixed-height global header layout: '+JSON.stringify(bounds));
   assert(bounds.containerHeight>175,label+' banner is too short: '+JSON.stringify(bounds));
   assert(bounds.titleBottom<bounds.bottom-8 && bounds.introBottom<bounds.bottom-8 && bounds.countsBottom<=bounds.bottom-10,label+' intro or statistics is visually clipped: '+JSON.stringify(bounds));
   checks.push(label+' introduction heading, full description and statistics fit within visible banner');
  }
  await assertIntroFullyVisible('Desktop 1280px');
  await page.screenshot({path:path.join(output,'01-atlas-desktop.png'),fullPage:true});
  await page.locator('#atlas-source').selectOption('museum');
  assert.match(await page.locator('#atlas-results').innerText(),/找到 100 套/);
  const museumItem=page.locator('.atlas-scheme').first();
  assert((await museumItem.locator('a').last().getAttribute('href')).includes('clevelandart.org'));
  assert(await museumItem.locator('img.atlas-work-img').count()===1);
  await page.screenshot({path:path.join(output,'02-atlas-museum.png'),fullPage:true});
  const targetIndex=await museumItem.locator('[data-use]').getAttribute('data-use');
  assert(Number(targetIndex)>=128);
  checks.push('100 local CC0 artworks have visible six-color cards and original artwork links');
  await page.locator('[data-mode="colors"]').click();
  assert.match(await page.locator('#atlas-results').innerText(),/找到 600 条/);
  await page.locator('#atlas-source').selectOption('chinese');
  assert.match(await page.locator('#atlas-results').innerText(),/找到 161 条/);
  await page.locator('#atlas-query').fill('胭脂');
  assert(await page.locator('.atlas-color-card').count()>=1);
  checks.push('Search, source filter and color list work; Chinese traditional color lookup finds 胭脂');
  await page.locator('#atlas-query').fill('');
  await page.locator('#atlas-source').selectOption('museum');
  await page.locator('[data-mode="schemes"]').click();
  await page.locator('.atlas-scheme [data-use]').first().click();
  await page.locator('#story-form').waitFor();
  assert((await page.locator('#story-form').innerText()).includes('已从东方色谱选用'));
  await page.locator('#story-example').click();
  await page.locator('#story-generate').click();
  await page.locator('[data-choose="0"]').waitFor();
  const stored=await page.evaluate(()=>import('./assets/story-session.js').then(m=>m.getStorySession()));
  assert.equal(stored.candidates[0].palette,Number(targetIndex));
  checks.push('Color combination selected in atlas is applied to first story motif candidate and persisted as explicit palette ID');
  await page.locator('[data-choose="0"]').click();
  await page.goto(base+'#palette');
  await page.locator('.atlas-scheme').first().waitFor();
  await page.locator('[data-use="0"]').first().click();
  await page.locator('#story-editor').waitFor();
  const updated=await page.evaluate(()=>import('./assets/story-session.js').then(m=>m.getStorySession()));
  assert.equal(updated.selected.palette,0);
  assert(updated.actions.some(a=>a.type==='edit'&&a.details?.source==='color-atlas'||a.type==='edit'&&a.data?.source==='color-atlas'),JSON.stringify(updated.actions));
  checks.push('A newly chosen palette updates an existing selected story composition without rewriting the story');
  await page.goto(base+'#palette');
  await page.locator('.atlas-scheme').first().waitFor();
  await page.setViewportSize({width:390,height:844});
  await assertIntroFullyVisible('Mobile 390px');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Unexpected mobile horizontal overflow');
  await page.screenshot({path:path.join(output,'03-atlas-mobile.png'),fullPage:true});
  checks.push('390px browser viewport has no horizontal overflow');
  assert.deepEqual(problems,[]);
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({checks,errors:problems,summary:{uniqueHex:unique,schemeCount:228}},null,2));
  console.log(JSON.stringify({pass:checks.length,checks},null,2));
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
