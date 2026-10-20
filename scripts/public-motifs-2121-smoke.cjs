const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const latest=JSON.parse(fs.readFileSync('content/world-motifs-cma-expansion.json','utf8')).records;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1360,height:900}}),errors=[];
 page.setDefaultTimeout(40000);page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('https://yzou6525-ai.github.io/lihuaji/?check=2121#home',{waitUntil:'domcontentloaded',timeout:50000});
  await page.locator('#home-library-metrics.is-ready').waitFor();
  const home=await page.evaluate(()=>({total:document.querySelector('[data-home-motifs-total]')?.innerText,added:document.querySelector('[data-home-motifs-new]')?.innerText,regions:document.querySelector('[data-home-motifs-regions]')?.innerText}));
  assert.equal(home.total.replaceAll(',',''),'2121');assert.equal(home.added.replaceAll(',',''),'990');assert.equal(home.regions,'9');console.log('PUBLIC_HOME',JSON.stringify(home));
  await page.goto('https://yzou6525-ai.github.io/lihuaji/?check=2121#library',{waitUntil:'domcontentloaded',timeout:50000});
  await page.waitForFunction(()=>document.querySelector('#pattern-count')?.textContent.includes('2121'));
  const details=await page.evaluate(()=>({heading:document.querySelector('.page-title')?.innerText,count:document.querySelector('#pattern-count')?.innerText,first:[...document.querySelectorAll('#patterns [data-pattern]')].map(el=>el.dataset.pattern),controls:[...document.querySelectorAll('.filter-bar label')].map(x=>x.textContent.trim())}));
  const ids=new Set(latest.map(x=>x.id));const newInFront=details.first.filter(x=>ids.has(x));assert(newInFront.length>0);assert(details.heading.includes('2,121'));assert(details.heading.includes('540'));assert(details.first.some(id=>id.startsWith('met-cloud-')||id.startsWith('pattern-')||id.startsWith('met-')));assert.equal(details.controls.length,3);
  const chosen=page.locator('[data-pattern="'+newInFront[0]+'"]');await chosen.scrollIntoViewIfNeeded();await chosen.locator('img').waitFor({timeout:60000});
  const proof=await chosen.locator('img').evaluate(async img=>{if(!img.complete)await new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});setTimeout(resolve,30000)});return {source:img.currentSrc,width:img.naturalWidth,complete:img.complete}});
  assert(proof.source.startsWith('https://openaccess-cdn.clevelandart.org/'));assert(proof.width>0);console.log('PUBLIC_LIBRARY',JSON.stringify({count:details.count,newestOnFirstPage:newInFront.length,firstCard:newInFront[0],firstVerifiedImage:proof,controls:details.controls.length}));
  const hit=latest.find(x=>x.id===newInFront[0]);await page.locator('#pattern-search').fill(String(hit.museumObjectId));await page.locator('[data-pattern="'+hit.id+'"]').waitFor();console.log('PUBLIC_SEARCH',await page.locator('#pattern-count').innerText());
  await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
  console.log('PUBLIC_SMOKE_PASSED',JSON.stringify({ok:true,region:hit.region,museumObjectId:hit.museumObjectId,consoleErrors:errors.length}));
 }finally{await browser.close()}
})().catch(e=>{console.error('PUBLIC_SMOKE_FAILED',e.stack);process.exit(1)});