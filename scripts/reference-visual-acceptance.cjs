// Visual acceptance of actual interactive DOM. Screenshots are artifacts, not
// baked-in interface images. Reference: ten user-supplied 1672x941 mockups.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {serve}=require('./ar-local-server.cjs');
(async()=>{
 let browser,server;
 const dest=path.resolve(__dirname,'../docs/game-park/validation');
 fs.mkdirSync(dest,{recursive:true});
 const report={ok:false,screens:[],errors:[]};
 try{
  const local=await serve();server=local.server;
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1672,height:941},deviceScaleFactor:1});
  page.on('pageerror',error=>report.errors.push(error.message));
  const capture=async(name)=>{
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('[data-reference-scene]')].map(el=>{const url=getComputedStyle(el).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];return !url?Promise.resolve():new Promise((resolve,reject)=>{const img=new Image();img.onload=resolve;img.onerror=()=>reject(Error('Missing scene '+url));img.src=url})}))});
   await page.screenshot({path:path.join(dest,'ref-'+name+'.png'),fullPage:false,animations:'disabled'});
   report.screens.push(name);
   if(name!=='00-interactive-world'&&name!=='05-memory-level-map'){
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:path.join(dest,'ref-mobile-'+name+'.png'),fullPage:true,animations:'disabled'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Mobile overflow: '+name);
    await page.setViewportSize({width:1672,height:941});
   }
  };
  await page.goto(local.base+'#game',{waitUntil:'domcontentloaded'});
  await page.locator('#world-duel-open').waitFor({timeout:25000});
  assert.equal(await page.locator('[data-park-open]').count(),6);
  await capture('00-interactive-world');
  await page.locator('#park-shop-open').click();
  await page.locator('.park-shop-catalog').waitFor();
  assert.equal(await page.locator('.park-shop-product').count(),5,'Shop must follow screenshot five-card layout');
  assert.equal(await page.locator('[data-shop-buy]').count(),2,'Only genuine boosters can be bought');
  assert.equal(await page.locator('.park-shop-product button:disabled').count()>=3,true);
  await capture('01-points-shop');
  await page.locator('#park-shop-back').click();
  await page.locator('#world-duel-open').click();
  await page.locator('#ref-duel-code').waitFor({timeout:20000});
  assert.equal(await page.locator('[data-duel-cell]').count(),36);
  await capture('02-real-friend-duel');
  await page.locator('#ref-duel-create').click();
  await page.waitForFunction(()=>document.querySelector('#ref-duel-feedback')?.textContent.includes('请先前往'),null,{timeout:7000});
  await page.locator('#ref-duel-back').click();
  await page.locator('[data-park-open="match3"]').click();
  await page.locator('.world-stage-node').first().waitFor();
  assert.equal(await page.locator('[data-park-level]').count(),20);
  assert.equal(await page.locator('.ref-chapter-progress').count(),1);
  assert.equal(await page.locator('.ref-chapter-rewards').count(),1);
  await capture('04-chapter-garden');
  await page.locator('#park-start:not([disabled])').waitFor({timeout:20000});
  await page.locator('#park-start').click();
  await page.locator('#park-match-grid .park-match-tile').first().waitFor({timeout:20000});
  await capture('10-match-three');
  for(let turn=0;turn<24&&await page.locator('#park-match-hint').count();turn++){
   await page.locator('#park-match-hint').click();
   const pair=await page.locator('.park-hint').evaluateAll(nodes=>nodes.map(n=>n.dataset.matchTile));
   assert.equal(pair.length,2);
   for(const i of pair)await page.locator('[data-match-tile="'+i+'"]').click();
   await page.waitForFunction(()=>!!document.querySelector('#park-result')||document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle');
  }
  await page.locator('#park-result').waitFor();
  await capture('03-real-level-result');
  await page.locator('#park-map').click();
  await page.locator('#park-back').click();
  for(const [id,name] of [['link','09-link-up'],['jigsaw','08-jigsaw'],['color','07-coloring'],['studio','06-pattern-designer']]){
   await page.locator('[data-park-open="'+id+'"]').click();
   await page.locator('#park-start:not([disabled])').waitFor({timeout:20000});
   await page.locator('#park-start').click();
   await page.locator('#park-playing').waitFor({timeout:22000});
   const mode=await page.locator('#park-playing').getAttribute('data-park-mode');
   assert.equal(mode,id);
   await capture(name);
   await page.locator('#park-back').click();
   await page.locator('#park-back').click();
  }
  await page.locator('[data-park-open="memory"]').click();
  await page.locator('#motif-game-home').waitFor({timeout:20000});
  // The map has forty real buttons, not painted placeholders.
  assert.equal(await page.locator('[data-game-level]').count(),40);
  await capture('05-memory-level-map');
  await page.locator('#motif-game-start').click();
  await page.locator('#motif-game-board [data-game-card]').first().waitFor({timeout:20000});
  assert.equal(await page.locator('#motif-game-board [data-game-card]').count()>0,true);
  await capture('05-memory-real-board');
  await page.locator('#park-memory-return').click();
  assert.deepEqual(report.errors,[],'No front-end JavaScript errors across screenshot screens');
  report.ok=true;
  console.log('REFERENCE_VISUAL_INTERACTIVE_PASSED',JSON.stringify(report));
 }catch(error){
  report.errors.push(error.stack);
  console.error('REFERENCE_VISUAL_INTERACTIVE_FAILED',error.stack);
  process.exitCode=1;
 }finally{
  fs.writeFileSync(path.join(dest,'reference-visual-report.json'),JSON.stringify(report,null,2));
  await browser?.close();server?.close();
 }
})();
